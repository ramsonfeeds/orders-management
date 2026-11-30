require('dotenv').config();
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');

if (!/test/i.test(process.env.DATABASE_PATH || '') && !/^postgresql:\/\/[^@]+@127\.0\.0\.1:55432\/orders_test$/.test(process.env.NEON_DATABASE_URL || '')) {
  throw new Error('Smoke test requires a disposable local test database');
}

async function main() {
  const baseUrl = process.env.SMOKE_URL || 'http://localhost:5099';
  const user = await prisma.users.findFirst({ where: { status: 'approved' } });
  if (!user) throw new Error('No approved user in test database');
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET || 'change-this-secret');
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const check = async (path, options = {}) => {
    const response = await fetch(`${baseUrl}/api${path}`, { headers, ...options });
    const body = await response.json();
    if (!response.ok) throw new Error(`${path}: ${response.status} ${JSON.stringify(body)}`);
    console.log(path, Array.isArray(body) ? `${body.length} rows` : 'ok');
    return body;
  };
  await check('/products');
  await check('/orders');
  await check('/orders/low-stock');
  await check('/orders/product-summary');
  await check('/dashboard/stats');
  await check('/dashboard/bag-shortages');
  await check('/stock/factory/R/details');
  await check('/stock/available-products/R');
  await check('/production/summary/R');
  await check('/bag-stock/categories');
  await check('/bag-stock/categories/with-items');
  await check('/raw-materials?factory=R');
  await check('/raw-materials/inward?factory=R');
  await check('/rates/defaults');
  await check('/wage/2026-05-30');
  const created = await check('/products', {
    method: 'POST',
    body: JSON.stringify({ name: 'Prisma adapter smoke product', price_per_unit: 10 }),
  });
  if (!created.id || !created.bag_id) throw new Error('Product transaction did not return linked IDs');
  let product;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    product = await prisma.products.findUnique({ where: { id: created.id } });
    if (product?.bag_type_id === created.bag_id) break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  if (product?.bag_type_id !== created.bag_id) throw new Error('Product and bag link was not committed');
  console.log('Product transaction committed');
  await prisma.bag_stock.update({ where: { id: created.bag_id }, data: { quantity: 10 } });
  await check('/production/R', {
    method: 'POST',
    body: JSON.stringify({ entries: [{ product_id: created.id, produced: 2, delivered: 1, notes: 'Smoke test' }] }),
  });
  const factoryStock = await prisma.stock.findUnique({ where: { product_id_factory: { product_id: created.id, factory: 'R' } } });
  const bags = await prisma.bag_stock.findUnique({ where: { id: created.bag_id } });
  if (factoryStock?.quantity !== 1 || bags?.quantity !== 8) throw new Error('Production stock transaction failed');
  console.log('Production transaction committed');
  const party = await check('/parties', {
    method: 'POST',
    body: JSON.stringify({ name: 'Prisma adapter smoke party', area: 'Test' }),
  });
  const order = await check('/orders', {
    method: 'POST',
    body: JSON.stringify({ party_id: party.id, order_items: [{ product_id: created.id, quantity: 3 }] }),
  });
  if (!order.id) throw new Error('Order insert failed');
  console.log('Order creation committed');
  await check('/wage/2099-01-02', {
    method: 'PUT',
    body: JSON.stringify({ forms: { R: {}, S: {} }, amounts: { R: {}, S: {} }, finals: { tea: 125, advance: 99 } }),
  });
  const wage = await check('/wage/2099-01-02');
  if (wage.finals.tea !== 125 || 'advance' in wage.finals) throw new Error('Wage save did not preserve the tea-only final');
  console.log('Wage upsert committed');
  const pair = await Promise.all(['A', 'B'].map((suffix) => check('/products', {
    method: 'POST',
    body: JSON.stringify({ name: `Concurrent smoke product ${suffix}` }),
  })));
  for (const item of pair) {
    let linked = false;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const candidate = await prisma.products.findUnique({ where: { id: item.id } });
      if (candidate?.bag_type_id === item.bag_id) { linked = true; break; }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    if (!linked) throw new Error('Concurrent product transaction failed');
  }
  console.log('Concurrent product transactions committed');
  const category = await check('/bag-stock/categories', {
    method: 'POST',
    body: JSON.stringify({ name: 'Smoke category', item_ids: [] }),
  });
  if (!category.id) throw new Error('Bag category transaction failed');
  const inward = await check('/raw-materials/inward', {
    method: 'POST',
    body: JSON.stringify({ factory: 'R', name: 'Smoke raw material', bags: 2 }),
  });
  if (!inward.id) throw new Error('Raw material inward transaction failed');
  console.log('Bag category and raw material transactions committed');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
