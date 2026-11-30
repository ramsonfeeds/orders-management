const express = require('express');
const router = express.Router();
const db = require('../config/database');

router.get('/:date', async (req, res) => {
  try {
    const row = await db.prisma((prisma) => prisma.wage_entries.findUnique({ where: { wage_date: req.params.date } }));
    if (!row) return res.json(null);
    return res.json({
      date: row.wage_date,
      forms: JSON.parse(row.forms || '{}'),
      amounts: JSON.parse(row.amounts || '{}'),
      finals: JSON.parse(row.finals || '{}'),
      updated_at: row.updated_at,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.put('/:date', async (req, res) => {
  const { forms, amounts, finals } = req.body;
  try {
    const data = {
      forms: JSON.stringify(forms || {}),
      amounts: JSON.stringify(amounts || {}),
      finals: JSON.stringify({ tea: Number(finals?.tea) || 0 }),
      updated_at: new Date(),
    };
    await db.prisma((prisma) => prisma.wage_entries.upsert({
      where: { wage_date: req.params.date },
      create: { wage_date: req.params.date, ...data },
      update: data,
    }));
    return res.json({ message: 'Wage saved successfully' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
