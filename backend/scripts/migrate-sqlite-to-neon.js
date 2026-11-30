require('dotenv').config({ path: process.env.NEON_ENV_FILE || '.env' });
const { execFileSync } = require('child_process');
const path = require('path');
const { PrismaClient } = require('../generated/neon');

const url = process.env.NEON_DATABASE_URL;
const source = process.argv[2];
if (!url || !source) {
  throw new Error('Usage: set NEON_DATABASE_URL, then run node scripts/migrate-sqlite-to-neon.js <verified-sqlite-backup.db>');
}

const tables = [
  'parties', 'products', 'bag_stock', 'orders', 'stock', 'production_history',
  'bag_categories', 'bag_category_items', 'stock_adjustments',
  'raw_material_stock', 'raw_material_inward', 'users', 'wage_entries',
  'attendance_employees', 'attendance_marks',
];
const idTables = tables.filter((table) => !['bag_category_items', 'wage_entries', 'attendance_marks'].includes(table));
const dateColumns = new Set([
  'created_at', 'updated_at', 'approved_at', 'rejected_at', 'last_production_date',
  'last_delivery_date', 'order_date', 'join_date', 'deleted_at', 'attendance_date',
]);
function valueFor(column, value) {
  if (value == null || !dateColumns.has(column)) return value;
  return new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}${value.includes(' ') ? 'Z' : 'T00:00:00Z'}`);
}
const sourceRows = JSON.parse(execFileSync('python', [path.join(__dirname, 'export-sqlite.py'), source], { maxBuffer: 100 * 1024 * 1024 }).toString());
const prisma = new PrismaClient({ datasources: { db: { url } } });

async function main() {
  for (const table of tables) {
    if (!Array.isArray(sourceRows[table])) throw new Error(`Source table missing: ${table}`);
    const [count] = await prisma.$queryRawUnsafe(`SELECT COUNT(*) AS count FROM "${table}"`);
    if (Number(count.count) !== 0) throw new Error(`Target ${table} is not empty; import stopped without writes`);
  }

  await prisma.$transaction(async (tx) => {
    for (const table of tables) {
      for (const original of sourceRows[table]) {
        const row = { ...original };
        if (table === 'products') row.bag_type_id = null;
        const columns = Object.keys(row);
        const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
        const names = columns.map((column) => `"${column}"`).join(', ');
        await tx.$executeRawUnsafe(
          `INSERT INTO "${table}" (${names}) VALUES (${placeholders})`,
          ...columns.map((column) => valueFor(column, row[column]))
        );
      }
      console.log(`${table}: ${sourceRows[table].length} rows copied`);
      if (table === 'bag_stock') {
        for (const product of sourceRows.products) {
          if (product.bag_type_id != null) {
            await tx.$executeRawUnsafe('UPDATE products SET bag_type_id = $1 WHERE id = $2', product.bag_type_id, product.id);
          }
        }
      }
    }
    for (const table of idTables) {
      await tx.$queryRawUnsafe(`SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), COALESCE((SELECT MAX(id) FROM "${table}"), 1), EXISTS(SELECT 1 FROM "${table}"))`);
    }
    for (const table of tables) {
      const [count] = await tx.$queryRawUnsafe(`SELECT COUNT(*) AS count FROM "${table}"`);
      if (Number(count.count) !== sourceRows[table].length) throw new Error(`Row count mismatch in ${table}`);
    }
  }, { timeout: 300000, maxWait: 30000 });
  console.log('Neon import committed; all table counts match the source snapshot.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
