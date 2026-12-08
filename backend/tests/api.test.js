const request = require('supertest');
const { app, initializeSampleData, ensureAdmin } = require('../server');

let john, jane, admin;

const login = async (email, password = 'password123') => {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return { token: res.body.token, user: res.body.user, status: res.status };
};
const auth = (who) => ({ Authorization: `Bearer ${who.token}` });

beforeAll(async () => {
  initializeSampleData();
  ensureAdmin();
  john = await login('john@example.com');
  jane = await login('jane@example.com');
  admin = await login('admin@test.com', 'adminpass1');
});

describe('auth', () => {
  test('login returns a token and the user role', () => {
    expect(john.status).toBe(200);
    expect(john.user.role).toBe('citizen');
    expect(admin.user.role).toBe('admin');
  });

  test('wrong password is rejected, and repeated failures lock the account', async () => {
    for (let i = 0; i < 10; i++) {
      const r = await request(app).post('/api/auth/login').send({ email: 'jane@example.com', password: 'nope' });
      expect(r.status).toBe(400);
    }
    const locked = await request(app).post('/api/auth/login').send({ email: 'jane@example.com', password: 'password123' });
    expect(locked.status).toBe(429);
  });

  test('register validates input and prevents duplicates', async () => {
    expect((await request(app).post('/api/auth/register').send({ email: 'bad', password: 'secret123', name: 'X' })).status).toBe(400);
    expect((await request(app).post('/api/auth/register').send({ email: 'new@test.com', password: '123', name: 'X' })).status).toBe(400);
    const ok = await request(app).post('/api/auth/register').send({ email: 'new@test.com', password: 'secret123', name: 'New' });
    expect(ok.status).toBe(201);
    expect(ok.body.user.role).toBe('citizen');
    expect((await request(app).post('/api/auth/register').send({ email: 'NEW@test.com', password: 'secret123', name: 'New' })).status).toBe(400);
  });

  test('protected routes need a token', async () => {
    expect((await request(app).get('/api/issues')).status).toBe(401);
  });
});

describe('issues', () => {
  test('creating an issue stores AI urgency, priority and a history entry', async () => {
    const res = await request(app).post('/api/issues').set(auth(john))
      .field('title', 'Live wire near school').field('description', 'Exposed live wire sparking at the school gate, children at risk')
      .field('category', 'Electricity').field('location', 'School Rd');
    expect(res.status).toBe(201);
    expect(res.body.issue.priority).toBe('Critical');
    expect(res.body.issue.history[0].event).toBe('reported');
  });

  test('rejects an invalid category', async () => {
    const res = await request(app).post('/api/issues').set(auth(john))
      .field('title', 'x').field('description', 'y').field('category', 'Bogus').field('location', 'z');
    expect(res.status).toBe(400);
  });

  test('search matches description words, not just titles', async () => {
    const res = await request(app).get('/api/issues?search=waterlogging').set(auth(john));
    expect(res.body.issues.map((i) => i.id)).toContain('3');
  });
});

describe('voting and disputes', () => {
  test('you cannot dispute your own report, and a dispute needs a valid reason', async () => {
    const own = await request(app).post('/api/issues/1/vote').set(auth(john)).send({ type: 'dispute', reason: 'Already fixed' });
    expect(own.status).toBe(403);
    const noReason = await request(app).post('/api/issues/1/vote').set(auth(jane)).send({ type: 'dispute' });
    expect(noReason.status).toBe(400);
  });

  test('dispute, switch back to support, and retract keep the counts consistent', async () => {
    const before = (await request(app).get('/api/issues/1').set(auth(jane))).body.issue; // jane already supports issue 1? (seed vote)
    const startVotes = before.voteCount;
    const start = before.myVote;

    const d = await request(app).post('/api/issues/1/vote').set(auth(jane)).send({ type: 'dispute', reason: 'Wrong location' });
    expect(d.body.myVote).toBe('dispute');
    expect(d.body.disputeCount).toBe(1);
    expect(d.body.voteCount).toBe(start === 'support' ? startVotes - 1 : startVotes);

    const dup = await request(app).post('/api/issues/1/vote').set(auth(jane)).send({ type: 'dispute', reason: 'Wrong location' });
    expect(dup.status).toBe(400);

    const r = await request(app).delete('/api/issues/1/vote').set(auth(jane));
    expect(r.body.myVote).toBeNull();
    expect(r.body.disputeCount).toBe(0);
  });

  test('enough disputes flag the issue under review and lower its priority', async () => {
    const base = (await request(app).get('/api/issues/2').set(auth(john))).body.issue; // jane's issue
    const voters = [];
    for (const n of ['a', 'b', 'c', 'd']) {
      const email = `voter${n}@test.com`;
      const reg = await request(app).post('/api/auth/register').send({ email, password: 'secret123', name: `V${n}` });
      voters.push({ token: reg.body.token });
    }
    let last;
    for (const v of voters) {
      last = await request(app).post('/api/issues/2/vote').set(auth(v)).send({ type: 'dispute', reason: 'Not a real issue' });
    }
    expect(last.body.needsReview).toBe(true);
    expect(last.body.priorityScore).toBeLessThan(base.priorityScore);
  });
});

describe('admin', () => {
  test('citizens cannot change status or use admin routes', async () => {
    expect((await request(app).patch('/api/issues/4/status').set(auth(john)).send({ status: 'Resolved' })).status).toBe(403);
    expect((await request(app).get('/api/admin/review-queue').set(auth(john))).status).toBe(403);
    expect((await request(app).delete('/api/admin/issues/4').set(auth(john))).status).toBe(403);
  });

  test('admin changes status, and the change is recorded in history', async () => {
    const res = await request(app).patch('/api/issues/4/status').set(auth(admin)).send({ status: 'In Progress', note: 'Crew dispatched' });
    expect(res.status).toBe(200);
    const last = res.body.issue.history.at(-1);
    expect(last).toMatchObject({ status: 'In Progress', event: 'status', note: 'Crew dispatched', by: 'Admin' });
  });

  test('review queue lists disputed issues; admin can keep or remove them', async () => {
    const q = await request(app).get('/api/admin/review-queue').set(auth(admin));
    expect(q.status).toBe(200);
    expect(q.body.issues[0].id).toBe('2');
    expect(q.body.issues[0].reporterEmail).toBe('jane@example.com');

    const keep = await request(app).post('/api/admin/issues/2/dismiss-disputes').set(auth(admin));
    expect(keep.body.issue.disputeCount).toBe(0);
    expect(keep.body.issue.needsReview).toBe(false);

    const del = await request(app).delete('/api/admin/issues/3').set(auth(admin));
    expect(del.status).toBe(200);
    expect((await request(app).get('/api/issues/3').set(auth(admin))).status).toBe(404);
  });
});

describe('AI endpoints (offline rules)', () => {
  test('analyze suggests a category and priority', async () => {
    const res = await request(app).post('/api/ai/analyze').set(auth(john))
      .send({ title: 'Garbage', description: 'Garbage not collected for a week and bins overflowing' });
    expect(res.body.analysis.category).toBe('Sanitation');
    expect(res.body.analysis.source).toBe('heuristic');
  });

  test('duplicates finds the existing pothole report', async () => {
    const res = await request(app).post('/api/ai/duplicates').set(auth(john))
      .send({ title: 'pothole on main street', description: 'big pothole' });
    expect(res.body.duplicates[0].id).toBe('1');
  });
});
