// Runs before every test file: force the offline, in-memory configuration so tests
// never call Gemini/Cloudinary/Atlas, even though backend/.env has real keys.
// (dotenv does not override variables that are already defined, even as empty strings.)
for (const k of ['GEMINI_API_KEY', 'ANTHROPIC_API_KEY', 'MONGODB_URI', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) {
  process.env[k] = '';
}
process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_EMAIL = 'admin@test.com';
process.env.ADMIN_PASSWORD = 'adminpass1';
