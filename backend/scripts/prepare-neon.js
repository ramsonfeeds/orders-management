require('dotenv').config({ path: process.env.NEON_ENV_FILE || '.env.neon.local', quiet: true });
const { spawnSync } = require('child_process');
const path = require('path');

if (!process.env.NEON_DATABASE_URL) throw new Error('NEON_DATABASE_URL is missing');
const source = process.argv[2];
if (!source) throw new Error('Usage: node scripts/prepare-neon.js <verified-sqlite-backup.db>');

function run(script, args) {
  const result = spawnSync(process.execPath, [script, ...args], { stdio: 'inherit', env: process.env });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

run(require.resolve('prisma/build/index.js'), ['migrate', 'deploy', '--schema', 'prisma/neon.prisma']);
run(path.join(__dirname, 'migrate-sqlite-to-neon.js'), [source]);
