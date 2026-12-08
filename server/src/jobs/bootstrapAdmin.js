import { connectDatabase, disconnectDatabase } from '../config/db.js';
import User from '../models/User.js';
import { hashPassword } from '../utils/crypto.js';

async function bootstrapAdmin() {
  const name = process.env.ADMIN_BOOTSTRAP_NAME || 'Jalify Administrator';
  const email = (process.env.ADMIN_BOOTSTRAP_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD || '';

  if (!email || !password || password.includes('replace_with') || password.length < 10) {
    console.error(
      '[Admin Bootstrap] Set ADMIN_BOOTSTRAP_EMAIL and a strong ADMIN_BOOTSTRAP_PASSWORD (min 10 chars) in server/.env.'
    );
    process.exit(1);
  }

  await connectDatabase();

  const existing = await User.findOne({ email });
  const passwordHash = await hashPassword(password);

  if (existing) {
    existing.name = name;
    existing.role = 'admin';
    existing.isEmailVerified = true;
    existing.accountStatus = 'active';
    existing.passwordHash = passwordHash;
    await existing.save();
    console.log(`[Admin Bootstrap] Updated existing admin account: ${email}`);
  } else {
    await User.create({
      name,
      email,
      passwordHash,
      role: 'admin',
      isEmailVerified: true,
      accountStatus: 'active',
    });
    console.log(`[Admin Bootstrap] Created admin account: ${email}`);
  }

  await disconnectDatabase();
}

bootstrapAdmin().catch((err) => {
  console.error('[Admin Bootstrap Error]', err);
  process.exit(1);
});
