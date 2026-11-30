const path = require('path');
const isNeon = Boolean(process.env.NEON_DATABASE_URL);
const { PrismaClient } = isNeon ? require('../generated/neon') : require('@prisma/client');

const databasePath = path.resolve(process.env.DATABASE_PATH || path.join(process.env.DATA_DIR || path.join(__dirname, '../database'), 'orders.db'));
const databaseUrl = isNeon ? process.env.NEON_DATABASE_URL : `file:${databasePath.replace(/\\/g, '/')}`;

const prisma = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

module.exports = prisma;
