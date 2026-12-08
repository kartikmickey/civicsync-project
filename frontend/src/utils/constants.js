// API base URL: set REACT_APP_API_URL to override (e.g. the Render deployment).
export const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

export const CATEGORIES = ['Road', 'Water', 'Sanitation', 'Electricity', 'Other'];

export const STATUSES = ['Pending', 'In Progress', 'Resolved'];

export const COLORS = {
  categories: {
    'Road': '#F97316',
    'Water': '#3B82F6',
    'Sanitation': '#10B981',
    'Electricity': '#F59E0B',
    'Other': '#6B7280'
  },
  chart: ['#F97316', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6']
};

export const DEMO_CREDENTIALS = {
  email: 'john@example.com',
  password: 'password123'
};
// Origin that serves uploaded images (API_URL without the /api suffix)
export const FILE_BASE = API_URL.replace(/\/api\/?$/, '');

// Must match DISPUTE_REASONS in backend/server.js (the server validates)
export const DISPUTE_REASONS = ['Not a real issue', 'Already fixed', 'Duplicate report', 'Wrong location', 'Spam or inappropriate'];

// Cloudinary returns full https URLs; local-disk mode returns "/uploads/..." paths
export const imageSrc = (url) => (!url ? null : /^https?:\/\//.test(url) ? url : `${FILE_BASE}${url}`);

// Demo admin account (created by the backend on first start; change via ADMIN_EMAIL / ADMIN_PASSWORD)
export const DEMO_ADMIN = { email: 'admin@civicsync.com', password: 'admin12345' };
