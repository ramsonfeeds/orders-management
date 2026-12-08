const path = require('path');
const sqliteMode = process.env.DATABASE_MODE === 'sqlite';
if (sqliteMode && process.env.NODE_ENV === 'production') {
  throw new Error('SQLite is disabled in production');
}
if (!sqliteMode && !process.env.SUPABASE_DATABASE_URL) {
  throw new Error('SUPABASE_DATABASE_URL is required; set DATABASE_MODE=sqlite only for an isolated local database');
}
const { PrismaClient } = sqliteMode ? require('@prisma/client') : require('../generated/neon');

const databasePath = path.resolve(process.env.DATABASE_PATH || path.join(process.env.DATA_DIR || path.join(__dirname, '../database'), 'orders.db'));
const databaseUrl = sqliteMode ? `file:${databasePath.replace(/\\/g, '/')}` : process.env.SUPABASE_DATABASE_URL;

const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

module.exports = prisma;
