const path = require('path');
const fs = require('fs');
const { AsyncLocalStorage } = require('async_hooks');
const prisma = require('./prisma');
const { translate } = require('./postgresDialect');
const isNeon = process.env.DATABASE_MODE !== 'sqlite';

const defaultDatabaseDir = path.join(__dirname, '../database');
const configuredDatabasePath = process.env.DATABASE_PATH;
const databaseDir = configuredDatabasePath
  ? path.dirname(path.resolve(configuredDatabasePath))
  : path.resolve(process.env.DATA_DIR || defaultDatabaseDir);

if (!isNeon && !fs.existsSync(databaseDir)) {
  fs.mkdirSync(databaseDir, { recursive: true });
}

const dbPath = configuredDatabasePath
  ? path.resolve(configuredDatabasePath)
  : path.join(databaseDir, 'orders.db');
console.log(isNeon ? 'Database: Supabase PostgreSQL' : `Database path: ${dbPath}`);

const context = new AsyncLocalStorage();
const queue = [];
let running = false;
let transactionOwner = null;
let transactionClient = null;
let transactionFinish = null;
let transactionPromise = null;

const insertIdTables = new Set([
  'parties', 'products', 'orders', 'stock', 'production_history', 'bag_stock',
  'bag_categories', 'stock_adjustments', 'raw_material_stock', 'raw_material_inward',
  'users', 'attendance_employees',
]);

async function beginNeonTransaction() {
  let opened;
  let failed;
  const ready = new Promise((resolve, reject) => { opened = resolve; failed = reject; });
  transactionPromise = prisma.$transaction(async (tx) => {
    transactionClient = tx;
    opened();
    await new Promise((resolve, reject) => { transactionFinish = { resolve, reject }; });
  }, { timeout: 120000, maxWait: 30000 });
  transactionPromise.catch(failed);
  await ready;
}

async function endNeonTransaction(rollback) {
  if (!transactionFinish) throw new Error('No active transaction');
  if (rollback) transactionFinish.reject(new Error('Rollback requested'));
  else transactionFinish.resolve();
  try {
    await transactionPromise;
  } catch (error) {
    if (!rollback) throw error;
  } finally {
    transactionClient = null;
    transactionFinish = null;
    transactionPromise = null;
  }
}

function normalize(value) {
  if (typeof value === 'bigint') return Number(value);
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, normalize(entry)]));
  }
  return value;
}

async function pump() {
  if (running) return;
  const index = transactionOwner === null ? 0 : queue.findIndex((task) => task.owner === transactionOwner);
  if (index < 0 || queue.length === 0) return;
  running = true;
  const [task] = queue.splice(index, 1);
  let result;
  let error;
  try {
    const { sql, params, kind } = task;
    const transactionStart = /^\s*BEGIN\b/i.test(sql);
    const transactionEnd = /^\s*(COMMIT|ROLLBACK)\b/i.test(sql);
    const pragma = /^\s*PRAGMA\b/i.test(sql);
    if (kind === 'prisma') {
      result = await task.operation(transactionClient || prisma);
    } else if (isNeon && transactionStart) {
      await beginNeonTransaction();
      transactionOwner = task.owner;
      result = { changes: 0 };
    } else if (isNeon && transactionEnd) {
      await endNeonTransaction(/^\s*ROLLBACK\b/i.test(sql));
      transactionOwner = null;
      result = { changes: 0 };
    } else {
      const command = isNeon ? translate(sql, params) : { sql, params };
      const client = transactionClient || prisma;
      const insert = /^\s*INSERT\s+INTO\s+(\w+)/i.exec(sql);
      const returnsId = isNeon && kind === 'run' && insert && insertIdTables.has(insert[1].toLowerCase());
      const rows = kind === 'all' || kind === 'get' || pragma || returnsId
        ? normalize(await client.$queryRawUnsafe(returnsId ? `${command.sql} RETURNING id` : command.sql, ...command.params))
        : null;
      const changes = rows === null ? await client.$executeRawUnsafe(command.sql, ...command.params) : (returnsId ? rows.length : 0);
      if (!isNeon && transactionStart) transactionOwner = task.owner;
      if (!isNeon && transactionEnd) transactionOwner = null;
      const idRows = !isNeon && kind === 'run' && /^\s*(INSERT|REPLACE)\b/i.test(sql)
        ? await client.$queryRawUnsafe('SELECT last_insert_rowid() AS id')
        : null;
      result = kind === 'get' ? rows[0] : kind === 'all' ? rows : {
        lastID: returnsId ? Number(rows[0]?.id) : idRows ? Number(idRows[0].id) : undefined,
        changes,
      };
    }
  } catch (caught) {
    error = caught;
    if (/^\s*(COMMIT|ROLLBACK)\b/i.test(task.sql || '')) transactionOwner = null;
  }
  running = false;
  try {
    context.run(task.owner, () => task.callback.call(result || {}, error || null, result));
  } catch (callbackError) {
    console.error('Database callback failed:', callbackError);
  }
  queueMicrotask(pump);
}

function enqueue(kind, sql, params, callback) {
  if (typeof params === 'function') {
    callback = params;
    params = [];
  }
  queue.push({ kind, sql, params: params || [], callback: callback || (() => {}), owner: context.getStore() || null });
  queueMicrotask(pump);
}

const db = {
  run(sql, params, callback) { enqueue('run', sql, params, callback); return this; },
  get(sql, params, callback) { enqueue('get', sql, params, callback); return this; },
  all(sql, params, callback) { enqueue('all', sql, params, callback); return this; },
  serialize(callback) { return context.run(Symbol('transaction'), callback); },
  isNeon,
  provider: isNeon ? 'supabase' : 'sqlite',
  prisma(operation) {
    return new Promise((resolve, reject) => {
      queue.push({
        kind: 'prisma',
        owner: context.getStore() || null,
        operation,
        callback(error, value) { if (error) reject(error); else resolve(value); },
      });
      queueMicrotask(pump);
    });
  },
};

const ready = isNeon
  ? prisma.$queryRawUnsafe('SELECT 1 FROM products LIMIT 1')
  : initializeDatabase();

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

async function ensureColumn(tableName, columnName, definitionSql) {
  const columns = await all(`PRAGMA table_info(${tableName})`);
  const exists = columns.some((col) => col.name === columnName);
  if (!exists) {
    await run(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definitionSql}`);
    console.log(`Added column ${tableName}.${columnName}`);
  }
}

async function initializeDatabase() {
  try {
    await run('PRAGMA journal_mode = WAL');
    await run('PRAGMA busy_timeout = 5000');
    await run('PRAGMA foreign_keys = ON');

    await run(`
      CREATE TABLE IF NOT EXISTS parties (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        keywords TEXT,
        area TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        name_tamil TEXT,
        name_english TEXT,
        keywords TEXT,
        weight_per_bag_kg REAL DEFAULT 50,
        bag_type_id INTEGER,
        is_active BOOLEAN DEFAULT 1,
        sort_order INTEGER DEFAULT 0,
        price_per_unit REAL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (bag_type_id) REFERENCES bag_stock(id)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        party_id INTEGER,
        order_number TEXT UNIQUE,
        order_date DATE DEFAULT CURRENT_DATE,
        order_items TEXT,
        location TEXT,
        status TEXT DEFAULT 'New',
        source TEXT DEFAULT 'Manual',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (party_id) REFERENCES parties (id)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS stock (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER,
        factory TEXT NOT NULL CHECK(factory IN ('R', 'S')),
        quantity INTEGER DEFAULT 0,
        last_production_date DATETIME,
        last_delivery_date DATETIME,
        sort_order INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products (id),
        UNIQUE(product_id, factory)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS production_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        factory TEXT NOT NULL CHECK(factory IN ('R', 'S')),
        product_id INTEGER,
        produced_quantity INTEGER DEFAULT 0,
        delivered_quantity INTEGER DEFAULT 0,
        order_id INTEGER,
        bags_consumed INTEGER DEFAULT 0,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_by TEXT DEFAULT 'system',
        FOREIGN KEY (product_id) REFERENCES products (id),
        FOREIGN KEY (order_id) REFERENCES orders (id)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS bag_stock (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        product_id INTEGER UNIQUE,
        quantity INTEGER DEFAULT 0,
        min_threshold INTEGER DEFAULT 100,
        max_threshold INTEGER DEFAULT 200,
        status TEXT DEFAULT 'Available',
        color_code TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products (id)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS bag_categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        sort_order INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS bag_category_items (
        category_id INTEGER,
        bag_stock_id INTEGER,
        PRIMARY KEY (category_id, bag_stock_id),
        FOREIGN KEY (category_id) REFERENCES bag_categories (id),
        FOREIGN KEY (bag_stock_id) REFERENCES bag_stock (id)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS stock_adjustments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        stock_type TEXT CHECK(stock_type IN ('factory', 'bag', 'raw_material')),
        item_id INTEGER,
        previous_quantity INTEGER,
        new_quantity INTEGER,
        reason TEXT,
        adjusted_by TEXT DEFAULT 'system',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS raw_material_stock (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        factory TEXT NOT NULL DEFAULT 'R' CHECK(factory IN ('R', 'S')),
        name TEXT NOT NULL,
        quantity INTEGER DEFAULT 0,
        unit TEXT DEFAULT 'kg',
        min_threshold INTEGER DEFAULT 0,
        supplier TEXT,
        purchase_rate REAL DEFAULT 0,
        qualities TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS raw_material_inward (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        raw_material_id INTEGER,
        factory TEXT NOT NULL DEFAULT 'R' CHECK(factory IN ('R', 'S')),
        name TEXT NOT NULL,
        bags INTEGER DEFAULT 0,
        supplier TEXT,
        purchase_rate REAL DEFAULT 0,
        qualities TEXT,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (raw_material_id) REFERENCES raw_material_stock (id)
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        name TEXT,
        role TEXT NOT NULL DEFAULT 'user',
        status TEXT NOT NULL DEFAULT 'pending',
        approved_at DATETIME,
        approved_by INTEGER,
        rejected_at DATETIME,
        rejected_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS wage_entries (
        wage_date DATE PRIMARY KEY,
        forms TEXT NOT NULL,
        amounts TEXT NOT NULL,
        finals TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS attendance_employees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        join_date DATE NOT NULL,
        deleted_at DATE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await run(`
      CREATE TABLE IF NOT EXISTS attendance_marks (
        attendance_date DATE NOT NULL,
        employee_id INTEGER NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('P', 'A', 'L')),
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (attendance_date, employee_id),
        FOREIGN KEY (employee_id) REFERENCES attendance_employees (id)
      )
    `);

    await ensureColumn('products', 'price_per_unit', 'REAL DEFAULT 0');
    await ensureColumn('products', 'name_tamil', 'TEXT');
    await ensureColumn('products', 'name_english', 'TEXT');
    await ensureColumn('orders', 'order_number', 'TEXT');
    await ensureColumn('orders', 'source', "TEXT DEFAULT 'Manual'");
    await ensureColumn('orders', 'location', 'TEXT');
    await ensureColumn('orders', 'updated_at', 'DATETIME DEFAULT CURRENT_TIMESTAMP');
    await ensureColumn(
      'raw_material_stock',
      'factory',
      "TEXT NOT NULL DEFAULT 'R' CHECK(factory IN ('R', 'S'))"
    );
    await ensureColumn('raw_material_stock', 'purchase_rate', 'REAL DEFAULT 0');
    await ensureColumn('raw_material_stock', 'qualities', 'TEXT');
    await ensureColumn('users', 'role', "TEXT NOT NULL DEFAULT 'user'");
    await ensureColumn('users', 'status', "TEXT NOT NULL DEFAULT 'pending'");
    await ensureColumn('users', 'approved_at', 'DATETIME');
    await ensureColumn('users', 'approved_by', 'INTEGER');
    await ensureColumn('users', 'rejected_at', 'DATETIME');
    await ensureColumn('users', 'rejected_by', 'INTEGER');

    await run('CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number)');
    await run('CREATE INDEX IF NOT EXISTS idx_stock_product ON stock(product_id)');
    await run('CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)');
    await run('CREATE INDEX IF NOT EXISTS idx_orders_party ON orders(party_id)');
    await run('CREATE INDEX IF NOT EXISTS idx_orders_date ON orders(order_date)');
    await run('CREATE INDEX IF NOT EXISTS idx_stock_factory ON stock(factory, product_id)');
    await run('CREATE INDEX IF NOT EXISTS idx_ph_date ON production_history(created_at)');
    await run('CREATE INDEX IF NOT EXISTS idx_ph_factory ON production_history(factory)');
    await run('CREATE INDEX IF NOT EXISTS idx_bag_stock_product ON bag_stock(product_id)');
    await run('CREATE INDEX IF NOT EXISTS idx_rm_factory_name ON raw_material_stock(factory, name)');
    await run('CREATE INDEX IF NOT EXISTS idx_rm_inward_factory_date ON raw_material_inward(factory, created_at)');
    await run('CREATE INDEX IF NOT EXISTS idx_products_name_tamil ON products(name_tamil)');
    await run('CREATE INDEX IF NOT EXISTS idx_products_name_english ON products(name_english)');
    await run('CREATE INDEX IF NOT EXISTS idx_users_status_role ON users(status, role)');
    await run('CREATE INDEX IF NOT EXISTS idx_attendance_marks_date ON attendance_marks(attendance_date)');
    await run('CREATE INDEX IF NOT EXISTS idx_attendance_employees_dates ON attendance_employees(join_date, deleted_at)');

    if (process.env.SEED_SAMPLE_DATA === 'true') {
      const partyCount = await get('SELECT COUNT(*) AS count FROM parties');
      if ((partyCount?.count || 0) === 0) {
        await run(
          'INSERT INTO parties (name, keywords, area) VALUES (?, ?, ?)',
          ['ABC Traders', 'abc,traders', 'T.Nagar']
        );
      }
    }

    console.log('Database initialized without destructive reset');
  } catch (err) {
    console.error('Database initialization error:', err.message);
    throw err;
  }
}

module.exports = db;
module.exports.dbPath = dbPath;
module.exports.ready = ready;
