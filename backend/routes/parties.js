const express = require('express');
const router = express.Router();
const db = require('../config/database');

// backend/routes/parties.js - Add order count
router.get('/', (req, res) => {
  const sql = `
    SELECT 
      p.*,
      COUNT(o.id) as order_count
    FROM parties p
    LEFT JOIN orders o ON p.id = o.party_id
    GROUP BY p.id
    ORDER BY p.name
  `;
  db.all(sql, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Create new party (simplified)
router.post('/', (req, res) => {
  const { name, keywords, area } = req.body;
  const sql = `INSERT INTO parties (name, keywords, area) VALUES (?, ?, ?)`;
  
  db.run(sql, [name, keywords, area], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ id: this.lastID, message: 'Party created successfully' });
  });
});

// Update party
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { name, keywords, area } = req.body;
  const sql = `UPDATE parties SET name=?, keywords=?, area=? WHERE id=?`;
  
  db.run(sql, [name, keywords, area, id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ message: 'Party updated successfully' });
  });
});

// Delete party
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const sql = 'DELETE FROM parties WHERE id=?';
  
  db.run(sql, [id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ message: 'Party deleted successfully' });
  });
});

module.exports = router;