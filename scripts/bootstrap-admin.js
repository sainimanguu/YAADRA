import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../server/db.js';
import AuthUser from '../server/models/AuthUser.js';
import { hashPassword, normalizeLogin } from '../server/services/authSecurity.js';

const { BOOTSTRAP_ADMIN_USERNAME, BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_PASSWORD } = process.env;

if (!BOOTSTRAP_ADMIN_USERNAME || !BOOTSTRAP_ADMIN_PASSWORD) {
  console.error('Set BOOTSTRAP_ADMIN_USERNAME and BOOTSTRAP_ADMIN_PASSWORD before running this setup command.');
  process.exit(1);
}

try {
  await connectDB();
  const username = normalizeLogin(BOOTSTRAP_ADMIN_USERNAME);
  const existing = await AuthUser.findOne({ username });
  if (existing) throw new Error('An account already uses that administrator username.');
  await AuthUser.create({
    username,
    email: BOOTSTRAP_ADMIN_EMAIL ? normalizeLogin(BOOTSTRAP_ADMIN_EMAIL) : undefined,
    displayName: String(BOOTSTRAP_ADMIN_NAME || 'YAADRA Administrator').trim(),
    passwordHash: await hashPassword(BOOTSTRAP_ADMIN_PASSWORD),
    role: 'admin',
    patientIds: [],
    active: true
  });
  console.log('Administrator account created. Sign in through the YAADRA welcome screen.');
} catch (error) {
  console.error(error.message || 'Administrator setup failed.');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
