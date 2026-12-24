import { connect } from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
dotenv.config();
import { User } from '../models/User.js';

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is required');
  const email = (process.env.ADMIN_BOOTSTRAP_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD || '';
  const name = process.env.ADMIN_BOOTSTRAP_NAME || 'ZEVRANO Admin';
  if (!email || !password) throw new Error('ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD are required');
  if (password.length < 8) throw new Error('ADMIN_BOOTSTRAP_PASSWORD must be at least 8 characters');
  await connect(uri);
  const existing = await User.findOne({ normalizedEmail: email });
  if (existing) {
    console.log('Admin/user already exists for this email. No changes made.');
    process.exit(0);
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await User.create({ name, email, normalizedEmail: email, passwordHash, role: 'admin', accountStatus: 'active', emailVerified: true, phone: '', phoneVerified: false });
  console.log('Admin user created:', email);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });


