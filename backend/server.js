// server.js - Complete Backend Server for CivicSync
require('dotenv').config(); // loads backend/.env (PORT, GEMINI_API_KEY, ...)
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const helmet = require('helmet');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const ai = require('./ai');
const imageStore = require('./storage');
const persist = require('./persist');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'civicsync-secret-key-2024';
if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  console.warn('WARNING: JWT_SECRET is not set - tokens are signed with a publicly known default. Set it in production.');
}

// Middleware
app.set('trust proxy', 1); // correct client IPs behind Render's proxy (used by the login limiter)
// cross-origin resource policy must allow the React app (another origin) to display /uploads images
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
// CORS_ORIGINS="https://my-app.vercel.app,http://localhost:4000" restricts who may call the API.
// Unset = allow any origin (fine for local development).
const allowedOrigins = (process.env.CORS_ORIGINS || '').split(',').map(o => o.trim()).filter(Boolean);
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined));
app.use(express.json({ limit: '100kb' }));
app.use('/uploads', express.static('uploads'));

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
  console.log('Created uploads directory');
}

// Multer: memory storage for Cloudinary, disk storage otherwise (see storage.js)
const storage = imageStore.multerStorage;

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files (jpeg, jpg, png, gif) are allowed'));
    }
  }
});

// In-memory database (replace with real database in production)
const db = {
  users: [],
  issues: [],
  votes: []
};

// Sample data for testing
const initializeSampleData = () => {
  // Sample users
  const sampleUsers = [
    {
      id: '1',
      email: 'john@example.com',
      name: 'John Doe',
      password: bcrypt.hashSync('password123', 10),
      createdAt: new Date('2024-01-01').toISOString()
    },
    {
      id: '2',
      email: 'jane@example.com',
      name: 'Jane Smith',
      password: bcrypt.hashSync('password123', 10),
      createdAt: new Date('2024-01-02').toISOString()
    }
  ];

  // Sample issues with different statuses and categories
  const sampleIssues = [
    {
      id: '1',
      userId: '1',
      title: 'Huge pothole on Main Street',
      description: 'There is a dangerous pothole on Main Street near the intersection with 5th Avenue. It\'s about 2 feet wide and causing damage to vehicles.',
      category: 'Road',
      location: 'Main Street & 5th Avenue, Sector 15',
      latitude: 30.7333,
      longitude: 76.7794,
      status: 'In Progress',
      imageUrl: null,
      voteCount: 15,
      createdAt: new Date('2024-01-10').toISOString(),
      updatedAt: new Date('2024-01-15').toISOString()
    },
    {
      id: '2',
      userId: '2',
      title: 'Street light not working',
      description: 'The street light outside house #45 has been broken for 2 weeks. The area is very dark at night and poses a safety risk.',
      category: 'Electricity',
      location: 'House #45, Block C, Sector 22',
      latitude: 30.7283,
      longitude: 76.7744,
      status: 'Pending',
      imageUrl: null,
      voteCount: 8,
      createdAt: new Date('2024-01-12').toISOString(),
      updatedAt: new Date('2024-01-12').toISOString()
    },
    {
      id: '3',
      userId: '1',
      title: 'Water leakage from main pipeline',
      description: 'Major water leakage from the main pipeline causing waterlogging and water wastage. Immediate attention required.',
      category: 'Water',
      location: 'Near Park, Sector 18',
      latitude: 30.7383,
      longitude: 76.7844,
      status: 'Resolved',
      imageUrl: null,
      voteCount: 25,
      createdAt: new Date('2024-01-05').toISOString(),
      updatedAt: new Date('2024-01-20').toISOString()
    },
    {
      id: '4',
      userId: '2',
      title: 'Garbage not collected for a week',
      description: 'The garbage collection truck has not visited our area for over a week. The garbage bins are overflowing and creating unhygienic conditions.',
      category: 'Sanitation',
      location: 'Block A, Sector 19',
      latitude: 30.7433,
      longitude: 76.7894,
      status: 'Pending',
      imageUrl: null,
      voteCount: 20,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  ];

  // Sample votes
  const sampleVotes = [
    { id: '1', userId: '1', issueId: '2', createdAt: new Date('2024-01-13').toISOString() },
    { id: '2', userId: '1', issueId: '4', createdAt: new Date('2024-01-14').toISOString() },
    { id: '3', userId: '2', issueId: '1', createdAt: new Date('2024-01-11').toISOString() },
    { id: '4', userId: '2', issueId: '3', createdAt: new Date('2024-01-06').toISOString() }
  ];

  db.users = sampleUsers;
  db.issues = sampleIssues;
  db.votes = sampleVotes;
  
  console.log('Sample data initialized');
};


const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role || 'citizen' });

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Attach AI-derived fields (priority score/label) to an issue for API responses
// History of an issue; issues created before history existed get a synthetic first entry
const historyOf = (issue) =>
  issue.history && issue.history.length
    ? issue.history
    : [{ status: 'Pending', event: 'reported', by: null, at: issue.createdAt, note: 'Issue reported' }];

const DISPUTE_REASONS = ['Not a real issue', 'Already fixed', 'Duplicate report', 'Wrong location', 'Spam or inappropriate'];

// Admin-only routes. The role is read from the database (not the token) so demoting an admin takes effect at once.
const requireAdmin = (req, res, next) => {
  const user = db.users.find(u => u.id === req.user.id);
  if (!user || user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  req.adminUser = user;
  next();
};

// Brute-force protection for login: 10 failures per 15 minutes per IP + email
const loginFailures = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const loginKey = (req, email) => `${req.ip}|${String(email).toLowerCase()}`;
const loginLocked = (req, email) => {
  const hits = (loginFailures.get(loginKey(req, email)) || []).filter(t => Date.now() - t < LOGIN_WINDOW_MS);
  loginFailures.set(loginKey(req, email), hits);
  return hits.length >= 10;
};
const failLogin = (req, res, email) => {
  const hits = loginFailures.get(loginKey(req, email)) || [];
  hits.push(Date.now());
  loginFailures.set(loginKey(req, email), hits);
  return res.status(400).json({ error: 'Invalid email or password' });
};

// Attach AI priority + community-trust fields. `userId` adds the viewer's own vote state.
const withPriority = (issue, userId) => {
  const score = ai.priorityScore(issue);
  const myVoteRec = userId ? db.votes.find(v => v.userId === userId && v.issueId === issue.id) : null;
  const myVote = myVoteRec ? (myVoteRec.type || 'support') : null;
  const disputeReasons = {};
  db.votes.filter(v => v.issueId === issue.id && v.type === 'dispute').forEach(v => {
    disputeReasons[v.reason] = (disputeReasons[v.reason] || 0) + 1;
  });
  return {
    ...issue,
    disputeCount: issue.disputeCount || 0,
    history: historyOf(issue),
    priorityScore: score,
    priority: issue.status === 'Resolved' ? 'Low' : ai.priorityLabel(score),
    needsReview: ai.isUnderReview(issue),
    disputeReasons,
    myVote,
    hasVoted: myVote === 'support'
  };
};

// Tiny in-memory rate limiter so the AI endpoints (which may call a paid API) can't be spammed
const aiHits = new Map();
// `max` per minute per user. LLM-backed endpoints are limited tighter than the local duplicate check.
const aiRateLimit = (bucket, max) => (req, res, next) => {
  const key = `${bucket}:${req.user.id}`;
  const now = Date.now();
  const recent = (aiHits.get(key) || []).filter((t) => now - t < 60000);
  if (recent.length >= max) {
    return res.status(429).json({ error: 'Too many AI requests. Please wait a minute.' });
  }
  recent.push(now);
  aiHits.set(key, recent);
  next();
};

// Routes

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'CivicSync API is running',
    timestamp: new Date().toISOString(),
    endpoints: {
      auth: ['/api/auth/register', '/api/auth/login', '/api/auth/me'],
      issues: ['/api/issues', '/api/issues/my', '/api/issues/:id'],
      voting: ['/api/issues/:id/vote'],
      ai: ['/api/ai/analyze', '/api/ai/duplicates', '/api/ai/insights'],
      analytics: ['/api/analytics']
    }
  });
});

// User Registration
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;

    // Validate input
    if (!email || !password || !name) {
      return res.status(400).json({ error: 'All fields (email, password, name) are required' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' });
    }

    // Validate password length
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long' });
    }

    // Check if user already exists
    const existingUser = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (existingUser) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = {
      id: Date.now().toString(),
      email: email.toLowerCase(),
      name,
      password: hashedPassword,
      role: 'citizen',
      createdAt: new Date().toISOString()
    };

    db.users.push(user);
    persist.save('users', user);

    // Generate token
    const token = jwt.sign(
      { id: user.id, email: user.email }, 
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: publicUser(user)
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// User Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    if (loginLocked(req, email)) {
      return res.status(429).json({ error: 'Too many failed attempts. Try again in 15 minutes.' });
    }

    // Find user
    const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      return failLogin(req, res, email);
    }

    // Check password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return failLogin(req, res, email);
    }
    loginFailures.delete(loginKey(req, email));

    // Generate token
    const token = jwt.sign(
      { id: user.id, email: user.email }, 
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login successful',
      token,
      user: publicUser(user)
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// Get current user
app.get('/api/auth/me', authenticateToken, (req, res) => {
  const user = db.users.find(u => u.id === req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  
  res.json({
    user: publicUser(user)
  });
});

// ---------- AI endpoints ----------

// Analyze a draft report: suggested category, priority, summary and cleaner title
app.post('/api/ai/analyze', authenticateToken, aiRateLimit('analyze', 40), async (req, res) => {
  const { title = '', description = '', location = '' } = req.body || {};
  if (`${title} ${description}`.trim().length < 10) {
    return res.status(400).json({ error: 'Write a little more so the AI has something to analyze' });
  }
  const analysis = await ai.analyzeReport({ title, description, location });
  res.json({ analysis });
});

// Find already-reported issues similar to a draft (text similarity + GPS proximity)
app.post('/api/ai/duplicates', authenticateToken, aiRateLimit('dup', 120), (req, res) => {
  const { title = '', description = '', location = '', category, latitude, longitude } = req.body || {};
  const duplicates = ai.findDuplicates(
    {
      title,
      description,
      location,
      category,
      latitude: latitude == null || latitude === '' ? null : parseFloat(latitude),
      longitude: longitude == null || longitude === '' ? null : parseFloat(longitude),
    },
    db.issues
  );
  res.json({ duplicates });
});

// Executive summary + most urgent open issues
app.get('/api/ai/insights', authenticateToken, aiRateLimit('insights', 20), async (req, res) => {
  res.json({ insights: await ai.generateInsights(db.issues) });
});

// Create Issue
app.post('/api/issues', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    const { title, description, category, location, latitude, longitude } = req.body;

    // Validate required fields
    if (!title || !description || !category || !location) {
      return res.status(400).json({ error: 'Title, description, category, and location are required' });
    }

    // Validate category
    const validCategories = ['Road', 'Water', 'Sanitation', 'Electricity', 'Other'];
    if (!validCategories.includes(category)) {
      return res.status(400).json({ error: 'Invalid category' });
    }

    // Don't make the user wait for the LLM: score instantly with the local rules, upload the photo,
    // and refine the score with the LLM in the background after responding (see below).
    const analysis = ai.heuristicAnalyze({ title, description, location });
    const image = req.file ? await imageStore.saveImage(req.file) : { imageUrl: null, imagePublicId: null };

    const issue = {
      id: Date.now().toString(),
      userId: req.user.id,
      urgencyScore: analysis.urgencyScore,
      aiSummary: analysis.summary,
      title: title.trim(),
      description: description.trim(),
      category,
      location: location.trim(),
      latitude: latitude ? parseFloat(latitude) : null,
      longitude: longitude ? parseFloat(longitude) : null,
      status: 'Pending',
      imageUrl: image.imageUrl,
      imagePublicId: image.imagePublicId,
      history: [{ status: 'Pending', event: 'reported', by: null, at: new Date().toISOString(), note: 'Issue reported' }],
      voteCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    db.issues.push(issue);
    persist.save('issues', issue);

    // Get user info to include in response
    const user = db.users.find(u => u.id === req.user.id);

    // Background refinement: if an LLM is configured, replace the rule-based score/summary with its answer.
    if (process.env.GEMINI_API_KEY || process.env.ANTHROPIC_API_KEY) {
      ai.analyzeReport({ title, description, location })
        .then((better) => {
          if (better.source === 'heuristic' || !db.issues.includes(issue)) return; // LLM failed, or issue was deleted meanwhile
          issue.urgencyScore = better.urgencyScore;
          issue.aiSummary = better.summary;
          persist.save('issues', issue);
        })
        .catch(() => {});
    }

    res.status(201).json({
      message: 'Issue created successfully',
      issue: {
        ...withPriority(issue, req.user.id),
        userName: user.name,
        userEmail: user.email,
        hasVoted: false,
        isOwner: true
      }
    });
  } catch (error) {
    console.error('Create issue error:', error);
    res.status(500).json({ error: 'Server error while creating issue' });
  }
});

// Get all issues (with pagination, filtering, and sorting)
app.get('/api/issues', authenticateToken, (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      category, 
      status, 
      search, 
      sortBy = 'newest' 
    } = req.query;
    
    let filteredIssues = [...db.issues];

    // Filter by category
    if (category && category !== 'all') {
      filteredIssues = filteredIssues.filter(issue => issue.category === category);
    }

    // Filter by status
    if (status && status !== 'all') {
      filteredIssues = filteredIssues.filter(issue => issue.status === status);
    }

    // Search: every word must appear somewhere in title, description or location
    if (search) {
      const words = search.toLowerCase().split(/\s+/).filter(Boolean);
      filteredIssues = filteredIssues.filter(issue => {
        const haystack = `${issue.title} ${issue.description} ${issue.location} ${issue.category}`.toLowerCase();
        return words.every(w => haystack.includes(w));
      });
    }

    // Sort
    if (sortBy === 'newest') {
      filteredIssues.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else if (sortBy === 'most-voted') {
      filteredIssues.sort((a, b) => b.voteCount - a.voteCount);
    } else if (sortBy === 'priority') {
      filteredIssues.sort((a, b) => ai.priorityScore(b) - ai.priorityScore(a));
    }

    // Add user info and vote status to each issue
    const issuesWithDetails = filteredIssues.map(issue => {
      const user = db.users.find(u => u.id === issue.userId);
      const hasVoted = db.votes.some(v => v.userId === req.user.id && v.issueId === issue.id && v.type !== 'dispute');
      
      return {
        ...withPriority(issue, req.user.id),
        userName: user?.name || 'Unknown User',
        userEmail: user?.email || 'unknown@example.com',
        hasVoted,
        isOwner: issue.userId === req.user.id
      };
    });

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedIssues = issuesWithDetails.slice(startIndex, endIndex);

    res.json({
      issues: paginatedIssues,
      totalCount: issuesWithDetails.length,
      currentPage: parseInt(page),
      totalPages: Math.ceil(issuesWithDetails.length / limit),
      hasMore: endIndex < issuesWithDetails.length
    });
  } catch (error) {
    console.error('Get issues error:', error);
    res.status(500).json({ error: 'Server error while fetching issues' });
  }
});

// Get user's issues
app.get('/api/issues/my', authenticateToken, (req, res) => {
  try {
    const userIssues = db.issues.filter(issue => issue.userId === req.user.id);
    
    // Sort by newest first
    userIssues.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Add vote status and user info
    const issuesWithDetails = userIssues.map(issue => {
      const hasVoted = db.votes.some(v => v.userId === req.user.id && v.issueId === issue.id && v.type !== 'dispute');
      const user = db.users.find(u => u.id === issue.userId);
      
      return {
        ...withPriority(issue, req.user.id),
        hasVoted,
        isOwner: true,
        userName: user?.name || 'Unknown User',
        userEmail: user?.email || 'unknown@example.com'
      };
    });

    res.json({ 
      issues: issuesWithDetails,
      totalCount: issuesWithDetails.length
    });
  } catch (error) {
    console.error('Get my issues error:', error);
    res.status(500).json({ error: 'Server error while fetching your issues' });
  }
});

// Get single issue by ID
app.get('/api/issues/:id', authenticateToken, (req, res) => {
  try {
    const issue = db.issues.find(i => i.id === req.params.id);
    
    if (!issue) {
      return res.status(404).json({ error: 'Issue not found' });
    }

    const user = db.users.find(u => u.id === issue.userId);
    const hasVoted = db.votes.some(v => v.userId === req.user.id && v.issueId === issue.id && v.type !== 'dispute');

    res.json({
      issue: {
        ...withPriority(issue, req.user.id),
        userName: user?.name || 'Unknown User',
        userEmail: user?.email || 'unknown@example.com',
        hasVoted,
        isOwner: issue.userId === req.user.id
      }
    });
  } catch (error) {
    console.error('Get issue error:', error);
    res.status(500).json({ error: 'Server error while fetching issue' });
  }
});

// Update issue
app.put('/api/issues/:id', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    const issue = db.issues.find(i => i.id === req.params.id);
    
    if (!issue) {
      return res.status(404).json({ error: 'Issue not found' });
    }

    // Check ownership
    if (issue.userId !== req.user.id) {
      return res.status(403).json({ error: 'You can only edit your own issues' });
    }

    // Check status - can only edit pending issues
    if (issue.status !== 'Pending') {
      return res.status(403).json({ error: 'You can only edit pending issues' });
    }

    // Update fields
    const { title, description, category, location, latitude, longitude } = req.body;
    
    if (title) issue.title = title.trim();
    if (description) issue.description = description.trim();
    if (category) {
      const validCategories = ['Road', 'Water', 'Sanitation', 'Electricity', 'Other'];
      if (validCategories.includes(category)) {
        issue.category = category;
      }
    }
    if (location) issue.location = location.trim();
    if (latitude !== undefined) issue.latitude = latitude ? parseFloat(latitude) : null;
    if (longitude !== undefined) issue.longitude = longitude ? parseFloat(longitude) : null;
    
    // Update image if new one is uploaded
    if (req.file) {
      const oldImage = { imageUrl: issue.imageUrl, imagePublicId: issue.imagePublicId };
      const image = await imageStore.saveImage(req.file);
      issue.imageUrl = image.imageUrl;
      issue.imagePublicId = image.imagePublicId;
      imageStore.deleteImage(oldImage); // remove the replaced image in the background (never throws)
    }

    issue.updatedAt = new Date().toISOString();
    persist.save('issues', issue);

    res.json({
      message: 'Issue updated successfully',
      issue
    });
  } catch (error) {
    console.error('Update issue error:', error);
    res.status(500).json({ error: 'Server error while updating issue' });
  }
});

// Delete issue
app.delete('/api/issues/:id', authenticateToken, async (req, res) => {
  try {
    const issueIndex = db.issues.findIndex(i => i.id === req.params.id);
    
    if (issueIndex === -1) {
      return res.status(404).json({ error: 'Issue not found' });
    }

    const issue = db.issues[issueIndex];

    // Check ownership
    if (issue.userId !== req.user.id) {
      return res.status(403).json({ error: 'You can only delete your own issues' });
    }

    // Check status - can only delete pending issues
    if (issue.status !== 'Pending') {
      return res.status(403).json({ error: 'You can only delete pending issues' });
    }

    imageStore.deleteImage(issue); // background cleanup: the user needn't wait for Cloudinary

    // Remove issue and related votes
    db.issues.splice(issueIndex, 1);
    db.votes = db.votes.filter(v => v.issueId !== req.params.id);
    persist.remove('issues', issue.id);
    persist.removeWhere('votes', { issueId: issue.id });

    res.json({ message: 'Issue deleted successfully' });
  } catch (error) {
    console.error('Delete issue error:', error);
    res.status(500).json({ error: 'Server error while deleting issue' });
  }
});

// Vote on an issue: type "support" (default) or "dispute" (needs a reason).
// A user has one vote per issue; sending a different type switches it.
const applyVoteCounts = (issue, type, delta) => {
  if (type === 'dispute') issue.disputeCount = Math.max(0, (issue.disputeCount || 0) + delta);
  else issue.voteCount = Math.max(0, issue.voteCount + delta);
};
const voteResponse = (issue, userId) => {
  const v = withPriority(issue, userId);
  return {
    voteCount: v.voteCount, disputeCount: v.disputeCount, myVote: v.myVote, hasVoted: v.hasVoted,
    needsReview: v.needsReview, disputeReasons: v.disputeReasons, priority: v.priority, priorityScore: v.priorityScore
  };
};

app.post('/api/issues/:id/vote', authenticateToken, (req, res) => {
  try {
    const issue = db.issues.find(i => i.id === req.params.id);
    if (!issue) return res.status(404).json({ error: 'Issue not found' });

    const type = (req.body && req.body.type) || 'support';
    if (!['support', 'dispute'].includes(type)) {
      return res.status(400).json({ error: 'Vote type must be "support" or "dispute"' });
    }

    let reason = null;
    if (type === 'dispute') {
      if (issue.userId === req.user.id) {
        return res.status(403).json({ error: 'You cannot dispute your own report' });
      }
      reason = req.body.reason;
      if (!DISPUTE_REASONS.includes(reason)) {
        return res.status(400).json({ error: 'Please choose a reason', reasons: DISPUTE_REASONS });
      }
    }

    const existing = db.votes.find(v => v.userId === req.user.id && v.issueId === issue.id);
    if (existing) {
      const existingType = existing.type || 'support';
      if (existingType === type && (type === 'support' || existing.reason === reason)) {
        return res.status(400).json({ error: type === 'support' ? 'You have already supported this issue' : 'You have already disputed this issue' });
      }
      applyVoteCounts(issue, existingType, -1);
      existing.type = type;
      existing.reason = reason;
      existing.createdAt = new Date().toISOString();
      persist.save('votes', existing);
    } else {
      const vote = { id: Date.now().toString(), userId: req.user.id, issueId: issue.id, type, reason, createdAt: new Date().toISOString() };
      db.votes.push(vote);
      persist.save('votes', vote);
    }
    applyVoteCounts(issue, type, 1);
    issue.updatedAt = new Date().toISOString();
    persist.save('issues', issue);

    res.json({ message: type === 'dispute' ? 'Dispute recorded' : 'Vote recorded successfully', ...voteResponse(issue, req.user.id) });
  } catch (error) {
    console.error('Vote error:', error);
    res.status(500).json({ error: 'Server error while recording vote' });
  }
});

// Retract your vote (support or dispute)
app.delete('/api/issues/:id/vote', authenticateToken, (req, res) => {
  const issue = db.issues.find(i => i.id === req.params.id);
  if (!issue) return res.status(404).json({ error: 'Issue not found' });
  const idx = db.votes.findIndex(v => v.userId === req.user.id && v.issueId === issue.id);
  if (idx === -1) return res.status(400).json({ error: 'You have not voted on this issue' });
  applyVoteCounts(issue, db.votes[idx].type || 'support', -1);
  const [removed] = db.votes.splice(idx, 1);
  persist.remove('votes', removed.id);
  persist.save('issues', issue);
  res.json({ message: 'Vote removed', ...voteResponse(issue, req.user.id) });
});

// List of dispute reasons for the UI
app.get('/api/dispute-reasons', authenticateToken, (req, res) => res.json({ reasons: DISPUTE_REASONS }));

// Get analytics data
app.get('/api/analytics', authenticateToken, (req, res) => {
  try {
    // Issues by category
    const categoryCount = {};
    const categories = ['Road', 'Water', 'Sanitation', 'Electricity', 'Other'];
    categories.forEach(cat => {
      categoryCount[cat] = db.issues.filter(issue => issue.category === cat).length;
    });

    // Issues by status
    const statusCount = {};
    const statuses = ['Pending', 'In Progress', 'Resolved'];
    statuses.forEach(status => {
      statusCount[status] = db.issues.filter(issue => issue.status === status).length;
    });

    // Daily submissions for last 7 days
    const dailySubmissions = [];
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      
      const count = db.issues.filter(issue => {
        const issueDate = new Date(issue.createdAt);
        return issueDate >= date && issueDate < nextDate;
      }).length;
      
      dailySubmissions.push({
        date: date.toISOString().split('T')[0],
        count
      });
    }

    // Most voted issues by category
    const mostVotedByCategory = {};
    
    categories.forEach(category => {
      const categoryIssues = db.issues
        .filter(issue => issue.category === category)
        .sort((a, b) => b.voteCount - a.voteCount)
        .slice(0, 5);
      
      mostVotedByCategory[category] = categoryIssues.map(issue => ({
        id: issue.id,
        title: issue.title,
        voteCount: issue.voteCount,
        status: issue.status
      }));
    });

    // Recent activity
    const recentIssues = [...db.issues]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5)
      .map(issue => ({
        id: issue.id,
        title: issue.title,
        category: issue.category,
        createdAt: issue.createdAt
      }));

    res.json({
      categoryCount,
      statusCount,
      dailySubmissions,
      mostVotedByCategory,
      recentIssues,
      totalIssues: db.issues.length,
      totalVotes: db.votes.length,
      totalUsers: db.users.length,
      averageVotesPerIssue: db.issues.length > 0 ? 
        (db.votes.length / db.issues.length).toFixed(2) : 0
    });
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({ error: 'Server error while fetching analytics' });
  }
});

// Update issue status - admins only. Every change is recorded in the issue's history.
app.patch('/api/issues/:id/status', authenticateToken, requireAdmin, (req, res) => {
  try {
    const { status, note } = req.body;
    const validStatuses = ['Pending', 'In Progress', 'Resolved'];

    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status. Must be one of: Pending, In Progress, Resolved' });
    }

    const issue = db.issues.find(i => i.id === req.params.id);
    if (!issue) {
      return res.status(404).json({ error: 'Issue not found' });
    }

    if (issue.status !== status) {
      issue.history = [...historyOf(issue), {
        status, event: 'status', by: req.adminUser.name, at: new Date().toISOString(),
        note: typeof note === 'string' ? note.trim().slice(0, 200) : ''
      }];
    }
    issue.status = status;
    issue.updatedAt = new Date().toISOString();
    persist.save('issues', issue);

    res.json({ message: 'Status updated successfully', issue: withPriority(issue, req.user.id) });
  } catch (error) {
    console.error('Update status error:', error);
    res.status(500).json({ error: 'Server error while updating status' });
  }
});

// ---------- Admin: moderation ----------

// Disputed reports waiting for a human decision (flagged "under review" first)
app.get('/api/admin/review-queue', authenticateToken, requireAdmin, (req, res) => {
  const queue = db.issues
    .filter(i => (i.disputeCount || 0) > 0)
    .map(i => {
      const reporter = db.users.find(u => u.id === i.userId);
      return { ...withPriority(i, req.user.id), reporterName: reporter?.name || 'Unknown', reporterEmail: reporter?.email || '' };
    })
    .sort((a, b) => (b.needsReview - a.needsReview) || (b.disputeCount - a.disputeCount));
  res.json({ issues: queue, totalCount: queue.length });
});

// Decision: the report is fine - clear the disputes
app.post('/api/admin/issues/:id/dismiss-disputes', authenticateToken, requireAdmin, (req, res) => {
  const issue = db.issues.find(i => i.id === req.params.id);
  if (!issue) return res.status(404).json({ error: 'Issue not found' });

  db.votes = db.votes.filter(v => !(v.issueId === issue.id && v.type === 'dispute'));
  persist.removeWhere('votes', { issueId: issue.id, type: 'dispute' });
  issue.disputeCount = 0;
  issue.history = [...historyOf(issue), {
    status: issue.status, event: 'review', by: req.adminUser.name, at: new Date().toISOString(),
    note: 'Disputes reviewed - report kept'
  }];
  issue.updatedAt = new Date().toISOString();
  persist.save('issues', issue);
  res.json({ message: 'Disputes cleared', issue: withPriority(issue, req.user.id) });
});

// Decision: the report is spam/fake - remove it (any status)
app.delete('/api/admin/issues/:id', authenticateToken, requireAdmin, async (req, res) => {
  const idx = db.issues.findIndex(i => i.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Issue not found' });
  const issue = db.issues[idx];

  imageStore.deleteImage(issue); // background cleanup
  db.issues.splice(idx, 1);
  db.votes = db.votes.filter(v => v.issueId !== issue.id);
  persist.remove('issues', issue.id);
  persist.removeWhere('votes', { issueId: issue.id });
  res.json({ message: 'Issue removed' });
});

// Error handling middleware
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File size too large. Maximum size is 5MB.' });
    }
    return res.status(400).json({ error: error.message });
  }
  console.error('Server error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
let server;

// Make sure at least one admin exists (created from ADMIN_EMAIL / ADMIN_PASSWORD, with safe-for-demo defaults)
function ensureAdmin() {
  if (db.users.some(u => u.role === 'admin')) return;
  const email = (process.env.ADMIN_EMAIL || 'admin@civicsync.com').toLowerCase();
  const existing = db.users.find(u => u.email === email);
  if (existing) {
    existing.role = 'admin';
    persist.save('users', existing);
    return;
  }
  const admin = {
    id: 'admin-' + Date.now(),
    email,
    name: 'Admin',
    role: 'admin',
    password: bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'admin12345', 10),
    createdAt: new Date().toISOString()
  };
  db.users.push(admin);
  persist.save('users', admin);
  console.log(`Created admin account: ${email}` + (process.env.ADMIN_PASSWORD ? '' : ' (default password - set ADMIN_PASSWORD)'));
}

// Connect to MongoDB (if MONGODB_URI is set) and load data, then start listening.
async function start() {
  try {
    const usingMongo = await persist.init(db, initializeSampleData);
    console.log(`Database: ${usingMongo ? 'MongoDB' : 'in-memory (resets on restart)'}`);
  } catch (err) {
    console.error('Could not connect to MongoDB:', err.message);
    console.error('Check MONGODB_URI in backend/.env, the database user password, and Atlas Network Access.');
    process.exit(1);
  }
  ensureAdmin();
  server = app.listen(PORT, () => {
    console.log(`Image storage: ${imageStore.useCloud ? 'Cloudinary' : 'local disk (./uploads)'} | AI: ${process.env.GEMINI_API_KEY ? 'Gemini' : process.env.ANTHROPIC_API_KEY ? 'Claude' : 'built-in rules'}`);
    console.log(`
    ╔═══════════════════════════════════════════════════════╗
    ║           CivicSync Backend Server Started            ║
    ╠═══════════════════════════════════════════════════════╣
    ║  Server running on: http://localhost:${PORT}            ║
    ║  Health check: http://localhost:${PORT}/api/health     ║
    ╠═══════════════════════════════════════════════════════╣
    ║  Sample Login Credentials:                            ║
    ║  Email: john@example.com | Password: password123      ║
    ║  Email: jane@example.com | Password: password123      ║
    ╚═══════════════════════════════════════════════════════╝
    `);
  });
}

if (require.main === module) start();

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received: closing HTTP server');
  if (!server) return process.exit(0);
  server.close(async () => {
    await persist.close();
    console.log('HTTP server closed');
  });
});

// Exported for tests (supertest) - importing this file does not start the server
module.exports = { app, db, initializeSampleData, ensureAdmin };
