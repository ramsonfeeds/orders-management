// backend/routes/production.js
const express = require('express');
const router = express.Router();
const Production = require('../models/Production'); // Add this import
const db = require('../config/database');

// Get today's production for a factory
router.get('/today/:factory', (req, res) => {
  const { factory } = req.params;
  if (!['R', 'S'].includes(factory)) {
    return res.status(400).json({ error: 'Factory must be R or S' });
  }
  
  Production.getTodayProduction(factory, (err, entries) => {
    if (err) {
      console.error('Error fetching today production:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json(entries);
  });
});

router.get('/summary/:factory', (req, res) => {
  const { factory } = req.params;
  const date = req.query.date || new Date().toISOString().slice(0, 10);
  if (!['R', 'S'].includes(factory)) {
    return res.status(400).json({ error: 'Factory must be R or S' });
  }

  const sql = `
    SELECT
      ph.product_id,
      COALESCE(NULLIF(p.name_tamil, ''), p.name) AS product_name,
      COALESCE(p.weight_per_bag_kg, 50) AS weight_per_bag_kg,
      SUM(COALESCE(ph.produced_quantity, 0)) AS produced,
      SUM(COALESCE(ph.delivered_quantity, 0)) AS delivered
    FROM production_history ph
    JOIN products p ON p.id = ph.product_id
    WHERE ph.factory = ?
      AND date(ph.created_at, '+5 hours', '+30 minutes') = ?
    GROUP BY ph.product_id, p.name, p.name_tamil, p.weight_per_bag_kg
    ORDER BY product_name
  `;

  db.all(sql, [factory, date], (err, rows) => {
    if (err) {
      console.error('Error fetching production summary:', err);
      return res.status(500).json({ error: err.message });
    }
    return res.json(rows || []);
  });
});

// Add production entry
router.post('/:factory', (req, res) => {
  const { factory } = req.params;
  const { entries } = req.body;
  
  if (!['R', 'S'].includes(factory)) {
    return res.status(400).json({ error: 'Factory must be R or S' });
  }
  
  if (!Array.isArray(entries) || entries.length === 0) {
    return res.status(400).json({ error: 'Entries must be a non-empty array' });
  }
  
  Production.addProductionEntry(factory, entries, (err, results) => {
    if (err) {
      console.error('Error adding production entry:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json({ message: 'Production entries added successfully', results });
  });
});

// Delete production entry
router.delete('/entry/:id', (req, res) => {
  const { id } = req.params;
  
  // First get the entry details to reverse stock changes
  db.get('SELECT * FROM production_history WHERE id = ?', [id], (err, entry) => {
    if (err) {
      console.error('Error fetching production entry:', err);
      return res.status(500).json({ error: err.message });
    }
    if (!entry) {
      return res.status(404).json({ error: 'Production entry not found' });
    }

    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

      // Reverse stock changes
      db.run(
        `UPDATE stock 
         SET quantity = quantity - ? + ?,
             last_production_date = CASE WHEN ? > 0 THEN NULL ELSE last_production_date END,
             last_delivery_date = CASE WHEN ? > 0 THEN NULL ELSE last_delivery_date END
         WHERE product_id = ? AND factory = ?`,
        [entry.produced_quantity, entry.delivered_quantity,
         entry.produced_quantity, entry.delivered_quantity,
         entry.product_id, entry.factory],
        (err) => {
          if (err) {
            db.run('ROLLBACK');
            console.error('Error reversing stock:', err);
            return res.status(500).json({ error: err.message });
          }

          db.get(
            'SELECT quantity FROM stock WHERE product_id = ? AND factory = ?',
            [entry.product_id, entry.factory],
            (stockErr, stockRow) => {
              if (stockErr) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: stockErr.message });
              }

              if ((stockRow?.quantity || 0) < 0) {
                db.run('ROLLBACK');
                return res.status(400).json({
                  error: 'Deletion would result in negative stock. Entry cannot be deleted.',
                });
              }

              // Restore bag stock if bags were consumed
              if (entry.bags_consumed > 0) {
                db.run(
                  `UPDATE bag_stock 
                   SET quantity = quantity + ?
                   WHERE id = (SELECT bag_type_id FROM products WHERE id = ?)`,
                  [entry.bags_consumed, entry.product_id],
                  (bagErr) => {
                    if (bagErr) {
                      db.run('ROLLBACK');
                      console.error('Error restoring bag stock:', bagErr);
                      return res.status(500).json({ error: bagErr.message });
                    }

                    // Delete the production entry
                    db.run('DELETE FROM production_history WHERE id = ?', [id], (deleteErr) => {
                      if (deleteErr) {
                        db.run('ROLLBACK');
                        console.error('Error deleting production entry:', deleteErr);
                        return res.status(500).json({ error: deleteErr.message });
                      }

                      db.run('COMMIT');
                      return res.json({ message: 'Production entry deleted successfully' });
                    });
                  }
                );
              } else {
                // Delete the production entry
                db.run('DELETE FROM production_history WHERE id = ?', [id], (deleteErr) => {
                  if (deleteErr) {
                    db.run('ROLLBACK');
                    console.error('Error deleting production entry:', deleteErr);
                    return res.status(500).json({ error: deleteErr.message });
                  }

                  db.run('COMMIT');
                  return res.json({ message: 'Production entry deleted successfully' });
                });
              }
            }
          );
        }
      );
    });
  });
});

module.exports = router;
