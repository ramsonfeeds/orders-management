// backend/routes/rawMaterials.js
const express = require('express');
const router = express.Router();
const db = require('../config/database');

// Get all raw materials
router.get('/', (req, res) => {
  const factory = req.query.factory || 'R';
  const sql = 'SELECT * FROM raw_material_stock WHERE factory = ? ORDER BY name';
  db.all(sql, [factory], (err, rows) => {
    if (err) {
      console.error('Error fetching raw materials:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Create raw material
router.post('/', (req, res) => {
  const { factory = 'R', name, quantity, unit, min_threshold, supplier, purchase_rate, qualities, notes } = req.body;
  
  if (!name) {
    return res.status(400).json({ error: 'Material name is required' });
  }

  const sql = `
    INSERT INTO raw_material_stock (factory, name, quantity, unit, min_threshold, supplier, purchase_rate, qualities, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;
  
  db.run(sql, [
    factory,
    name, 
    quantity || 0, 
    unit || 'kg', 
    min_threshold || 0, 
    supplier || null, 
    purchase_rate || 0,
    Array.isArray(qualities) ? qualities.join(',') : (qualities || null),
    notes || null
  ], function(err) {
    if (err) {
      console.error('Error creating raw material:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json({ 
      id: this.lastID, 
      message: 'Raw material added successfully' 
    });
  });
});

// Update raw material
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { factory = 'R', name, quantity, unit, min_threshold, supplier, purchase_rate, qualities, notes } = req.body;
  
  const sql = `
    UPDATE raw_material_stock 
    SET factory = ?, name = ?, quantity = ?, unit = ?, min_threshold = ?, supplier = ?, purchase_rate = ?, qualities = ?, notes = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;
  
  db.run(sql, [
    factory,
    name, 
    quantity, 
    unit, 
    min_threshold, 
    supplier || null, 
    purchase_rate || 0,
    Array.isArray(qualities) ? qualities.join(',') : (qualities || null),
    notes || null, 
    id
  ], function(err) {
    if (err) {
      console.error('Error updating raw material:', err);
      return res.status(500).json({ error: err.message });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Raw material not found' });
    }
    res.json({ message: 'Raw material updated successfully' });
  });
});

// Delete raw material
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const sql = 'DELETE FROM raw_material_stock WHERE id = ?';
  
  db.run(sql, [id], function(err) {
    if (err) {
      console.error('Error deleting raw material:', err);
      return res.status(500).json({ error: err.message });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Raw material not found' });
    }
    res.json({ message: 'Raw material deleted successfully' });
  });
});

// Adjust stock with reason
router.post('/adjust/:id', (req, res) => {
  const { id } = req.params;
  const { newQuantity, reason } = req.body;
  
  if (!reason) {
    return res.status(400).json({ error: 'Reason is required for adjustment' });
  }

  db.serialize(() => {
    db.get('SELECT quantity FROM raw_material_stock WHERE id = ?', [id], (err, material) => {
      if (err) {
        console.error('Error fetching material:', err);
        return res.status(500).json({ error: err.message });
      }
      if (!material) {
        return res.status(404).json({ error: 'Material not found' });
      }
      
      const oldQuantity = material.quantity;
      
      db.run('UPDATE raw_material_stock SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', 
        [newQuantity, id], function(err) {
        if (err) {
          console.error('Error updating stock:', err);
          return res.status(500).json({ error: err.message });
        }
        
        // Log adjustment
        db.run(
          `INSERT INTO stock_adjustments (stock_type, item_id, previous_quantity, new_quantity, reason, adjusted_by)
           VALUES (?, ?, ?, ?, ?, ?)`,
          ['raw_material', id, oldQuantity, newQuantity, reason, 'manual'],
          (err) => {
            if (err) console.error('Error logging adjustment:', err);
          }
        );
        
        res.json({ 
          message: 'Stock adjusted successfully',
          previous: oldQuantity,
          current: newQuantity
        });
      });
    });
  });
});

router.post('/inward', (req, res) => {
  const { factory = 'R', material_id, name, bags, unit = 'bags', min_threshold = 0, supplier, purchase_rate, qualities, notes } = req.body;
  const inwardBags = Number(bags || 0);

  if (!name && !material_id) {
    return res.status(400).json({ error: 'Material is required' });
  }
  if (inwardBags <= 0) {
    return res.status(400).json({ error: 'Bags must be greater than 0' });
  }

  const qualityText = Array.isArray(qualities) ? qualities.join(',') : (qualities || null);

  db.serialize(() => {
    db.run('BEGIN TRANSACTION');

    const finish = (materialId, materialName, previousQuantity) => {
      const newQuantity = Number(previousQuantity || 0) + inwardBags;
      db.run(
        `UPDATE raw_material_stock
         SET quantity = ?, supplier = ?, purchase_rate = ?, qualities = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [newQuantity, supplier || null, purchase_rate || 0, qualityText, materialId],
        (updateErr) => {
          if (updateErr) {
            db.run('ROLLBACK');
            return res.status(500).json({ error: updateErr.message });
          }

          db.run(
            `INSERT INTO raw_material_inward
             (raw_material_id, factory, name, bags, supplier, purchase_rate, qualities, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [materialId, factory, materialName, inwardBags, supplier || null, purchase_rate || 0, qualityText, notes || null],
            (inwardErr) => {
              if (inwardErr) {
                db.run('ROLLBACK');
                return res.status(500).json({ error: inwardErr.message });
              }

              db.run(
                `INSERT INTO stock_adjustments (stock_type, item_id, previous_quantity, new_quantity, reason, adjusted_by)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                ['raw_material', materialId, previousQuantity || 0, newQuantity, notes || 'Raw material inward', 'manual'],
                (adjustErr) => {
                  if (adjustErr) {
                    db.run('ROLLBACK');
                    return res.status(500).json({ error: adjustErr.message });
                  }
                  db.run('COMMIT');
                  return res.json({ message: 'Raw material inward saved', id: materialId });
                }
              );
            }
          );
        }
      );
    };

    if (material_id) {
      db.get('SELECT id, name, quantity FROM raw_material_stock WHERE id = ?', [material_id], (err, row) => {
        if (err) {
          db.run('ROLLBACK');
          return res.status(500).json({ error: err.message });
        }
        if (!row) {
          db.run('ROLLBACK');
          return res.status(404).json({ error: 'Material not found' });
        }
        finish(row.id, row.name, row.quantity);
      });
      return;
    }

    db.run(
      `INSERT INTO raw_material_stock
       (factory, name, quantity, unit, min_threshold, supplier, purchase_rate, qualities, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [factory, name, 0, unit, min_threshold || 0, supplier || null, purchase_rate || 0, qualityText, notes || null],
      function onInsert(err) {
        if (err) {
          db.run('ROLLBACK');
          return res.status(500).json({ error: err.message });
        }
        finish(this.lastID, name, 0);
      }
    );
  });
});

router.get('/inward', (req, res) => {
  const factory = req.query.factory || 'R';
  db.all(
    `SELECT * FROM raw_material_inward WHERE factory = ? ORDER BY created_at DESC LIMIT 200`,
    [factory],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      return res.json(rows || []);
    }
  );
});

// Material adjustment history
router.get('/history/:id', (req, res) => {
  const { id } = req.params;
  const sql = `
    SELECT id, previous_quantity, new_quantity, reason, adjusted_by, created_at
    FROM stock_adjustments
    WHERE stock_type = 'raw_material' AND item_id = ?
    ORDER BY created_at DESC
  `;

  db.all(sql, [id], (err, rows) => {
    if (err) {
      console.error('Error fetching raw material history:', err);
      return res.status(500).json({ error: err.message });
    }
    return res.json(rows || []);
  });
});

module.exports = router;
