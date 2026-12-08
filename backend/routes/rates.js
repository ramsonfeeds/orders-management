const express = require('express');
const router = express.Router();
const db = require('../config/database');

router.get('/defaults', async (req, res) => {
  try {
    const rows = await db.prisma((prisma) => prisma.products.findMany({
      select: { id: true, name: true, name_tamil: true, name_english: true, price_per_unit: true },
      orderBy: [{ sort_order: 'asc' }, { name: 'asc' }],
    }));
    const result = rows.map((r) => ({
      product_id: r.id,
      product_name: r.name_tamil || r.name,
      name_tamil: r.name_tamil || '',
      name_english: r.name_english || '',
      quantity: 0,
      rate: Number(r.price_per_unit) || 0,
    }));

    return res.json(result);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
