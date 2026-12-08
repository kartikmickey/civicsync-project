// Usage:  npm run set-admin -- you@email.com 'a-strong-password' ["Display Name"]
// Creates the account (or updates it), makes it an admin and sets its password - directly in the
// database named by MONGODB_URI. Run it locally with the production .env, then restart the server.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { MongoClient } = require('mongodb');

(async () => {
  const [email, password, name] = process.argv.slice(2);
  if (!email || !password) {
    console.error("Usage: npm run set-admin -- email 'password' [\"Display Name\"]");
    process.exit(1);
  }
  if (password.length < 10) {
    console.error('Use a password of at least 10 characters.');
    process.exit(1);
  }
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is not set (backend/.env).');
    process.exit(1);
  }

  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const users = client.db(process.env.MONGODB_DB || 'civicsync').collection('users');
  const key = email.toLowerCase();
  const hash = await bcrypt.hash(password, 10);

  const existing = await users.findOne({ email: key });
  if (existing) {
    await users.updateOne({ _id: existing._id }, { $set: { role: 'admin', password: hash, ...(name ? { name } : {}) } });
    console.log(`Updated ${key}: role=admin, password changed.`);
  } else {
    const id = 'admin-' + Date.now();
    await users.insertOne({ _id: id, id, email: key, name: name || 'Admin', role: 'admin', password: hash, createdAt: new Date().toISOString() });
    console.log(`Created admin ${key}.`);
  }
  await client.close();
})().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
