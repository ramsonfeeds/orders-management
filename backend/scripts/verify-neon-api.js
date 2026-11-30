require('dotenv').config({ path: process.env.NEON_ENV_FILE || '.env.neon.local', quiet: true });
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('../generated/neon');

const prisma = new PrismaClient();
const baseUrl = process.env.VERIFY_API_URL || 'http://localhost:5098';
const paths = [
  '/products', '/parties', '/orders', '/orders/low-stock', '/orders/product-summary',
  '/dashboard/stats', '/dashboard/bag-shortages', '/stock/factory/R/details',
  '/stock/available-products/R', '/production/summary/R', '/bag-stock/categories',
  '/bag-stock/categories/with-items', '/raw-materials?factory=R',
  '/raw-materials/inward?factory=R', '/rates/defaults', '/wage/2026-05-30',
];

async function main() {
  const user = await prisma.users.findFirst({ where: { status: 'approved' } });
  if (!user) throw new Error('No approved user found in Neon');
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET || 'change-this-secret');
  for (const path of paths) {
    const response = await fetch(`${baseUrl}/api${path}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}: ${await response.text()}`);
    const body = await response.json();
    console.log(`${path}: ${Array.isArray(body) ? `${body.length} rows` : 'ok'}`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
