// persist.js - MongoDB persistence for CivicSync.
//
// Design: the API keeps working on the in-memory `db` arrays (fast, simple), and this module
//   1. loads every collection from MongoDB into those arrays at startup, and
//   2. writes each change back to MongoDB right after it happens.
// Without MONGODB_URI everything stays in memory (data resets on restart).
// This is a good fit for a single server instance; to run several instances you would
// switch the route handlers to query MongoDB directly.

const { MongoClient } = require('mongodb');

let client = null;
let cols = null;

const stripMongoId = ({ _id, ...rest }) => rest;
const logErr = (what) => (err) => console.error(`MongoDB write failed (${what}):`, err.message);

// Returns true when connected to MongoDB, false when running in memory.
async function init(db, seed) {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    seed();
    return false;
  }

  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect(); // throws with a clear message if the URI/network/password is wrong
  const database = client.db(process.env.MONGODB_DB || 'civicsync');
  cols = {
    users: database.collection('users'),
    issues: database.collection('issues'),
    votes: database.collection('votes'),
  };

  await cols.users.createIndex({ email: 1 }, { unique: true });
  await cols.votes.createIndex({ userId: 1, issueId: 1 });

  db.users = (await cols.users.find().toArray()).map(stripMongoId);
  db.issues = (await cols.issues.find().toArray()).map(stripMongoId);
  db.votes = (await cols.votes.find().toArray()).map(stripMongoId);

  // First run on an empty database: insert the demo data once.
  if (db.users.length === 0 && db.issues.length === 0) {
    seed();
    await Promise.all(['users', 'issues', 'votes'].map((c) => saveMany(c, db[c])));
    console.log('Empty database: inserted sample data');
  }
  return true;
}

async function saveMany(coll, docs) {
  if (!cols || docs.length === 0) return;
  await cols[coll].bulkWrite(
    docs.map((d) => ({ replaceOne: { filter: { _id: d.id }, replacement: { ...d, _id: d.id }, upsert: true } }))
  );
}

// Insert or update one document (fire-and-forget; failures are logged).
function save(coll, doc) {
  if (!cols) return;
  cols[coll].replaceOne({ _id: doc.id }, { ...doc, _id: doc.id }, { upsert: true }).catch(logErr(`save ${coll}`));
}

function remove(coll, id) {
  if (!cols) return;
  cols[coll].deleteOne({ _id: id }).catch(logErr(`remove ${coll}`));
}

function removeWhere(coll, filter) {
  if (!cols) return;
  cols[coll].deleteMany(filter).catch(logErr(`removeWhere ${coll}`));
}

async function close() {
  if (client) await client.close();
}

module.exports = { init, save, remove, removeWhere, close };
