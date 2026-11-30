require('dotenv').config({ path: process.env.NEON_ENV_FILE || '.env.neon.local', quiet: true });
const { PrismaClient } = require('../generated/neon');

if (!process.env.NEON_DATABASE_URL) throw new Error('NEON_DATABASE_URL is missing');
const prisma = new PrismaClient();

async function main() {
  const tables = await prisma.$queryRawUnsafe(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name"
  );
  console.log(`Application tables: ${tables.filter((row) => row.table_name !== '_prisma_migrations').length}`);
  for (const { table_name } of tables) {
    if (table_name === '_prisma_migrations') continue;
    const [{ count }] = await prisma.$queryRawUnsafe(`SELECT COUNT(*) AS count FROM "${table_name}"`);
    console.log(`${table_name}: ${count}`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
