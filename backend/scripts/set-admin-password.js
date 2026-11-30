require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');

const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';
if (!email || password.length < 12) {
  throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters) in the shell for this one-time command');
}

async function main() {
  const password_hash = await bcrypt.hash(password, 12);
  await prisma.users.upsert({
    where: { email },
    create: { email, password_hash, role: 'superadmin', status: 'approved', approved_at: new Date() },
    update: { password_hash, role: 'superadmin', status: 'approved', approved_at: new Date(), updated_at: new Date() },
  });
  console.log(`Administrator credentials set for ${email}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
