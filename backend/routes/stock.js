// backend/routes/stock.js - COMPLETE UPDATED VERSION
const express = require('express');
const router = express.Router();
const db = require('../config/database');

// Get stock by factory with details
router.get('/factory/:factory/details', (req, res) => {
  const { factory } = req.params;
  
  if (!['R', 'S'].includes(factory)) {
    return res.status(400).json({ error: 'Factory must be R or S' });
  }
  
  const sql = `
    SELECT 
      s.id,
      p.id as product_id,
      ? as factory,
      COALESCE(s.quantity, 0) as quantity,
      s.last_production_date,
      s.last_delivery_date,
      COALESCE(s.sort_order, p.sort_order, 0) as sort_order,
      s.created_at,
      s.updated_at,
      COALESCE(NULLIF(p.name_tamil, ''), p.name) as product_name,
      p.name_tamil,
      p.name_english,
      p.weight_per_bag_kg,
      p.is_active,
      p.bag_type_id,
      b.name as bag_name
    FROM products p
    LEFT JOIN stock s ON s.product_id = p.id AND s.factory = ?
    LEFT JOIN bag_stock b ON p.bag_type_id = b.id
    ORDER BY COALESCE(s.sort_order, p.sort_order, 0), p.name
  `;
  
  db.all(sql, [factory, factory], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Get stock by factory (simplified)
router.get('/factory/:factory', (req, res) => {
  const { factory } = req.params;
  
  if (!['R', 'S'].includes(factory)) {
    return res.status(400).json({ error: 'Factory must be R or S' });
  }
  
  const sql = `
    SELECT
      s.id,
      p.id as product_id,
      ? as factory,
      COALESCE(s.quantity, 0) as quantity,
      s.last_production_date,
      s.last_delivery_date,
      COALESCE(s.sort_order, p.sort_order, 0) as sort_order,
      s.created_at,
      s.updated_at,
      COALESCE(NULLIF(p.name_tamil, ''), p.name) as product_name,
      p.name_tamil,
      p.name_english,
      p.weight_per_bag_kg,
      p.is_active
    FROM products p
    LEFT JOIN stock s ON s.product_id = p.id AND s.factory = ?
    ORDER BY COALESCE(s.sort_order, p.sort_order, 0), p.name
  `;
  
  db.all(sql, [factory, factory], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Get stock by product and factory
router.get('/product/:productId/factory/:factory', (req, res) => {
  const { productId, factory } = req.params;
  
  if (!['R', 'S'].includes(factory)) {
    return res.status(400).json({ error: 'Factory must be R or S' });
  }
  
  const sql = 'SELECT * FROM stock WHERE product_id = ? AND factory = ?';
  
  db.get(sql, [productId, factory], (err, row) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(row || { quantity: 0 });
  });
});

// Get product history
router.get('/product/:productId/history/:factory', (req, res) => {
  const { productId, factory } = req.params;
  
  const sql = `
    SELECT 
      'production' as type,
      created_at,
      produced_quantity as quantity,
      notes,
      created_by
    FROM production_history
    WHERE product_id = ? AND factory = ?
    UNION ALL
    SELECT 
      'adjustment' as type,
      created_at,
      new_quantity - previous_quantity as quantity,
      reason as notes,
      adjusted_by as created_by
    FROM stock_adjustments
    WHERE stock_type = 'factory' AND item_id IN (
      SELECT id FROM stock WHERE product_id = ? AND factory = ?
    )
    ORDER BY created_at DESC
  `;
  
  db.all(sql, [productId, factory, productId, factory], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Add or update stock item
router.post('/', (req, res) => {
  const { product_id, factory, quantity, reason } = req.body;
  
  if (!['R', 'S'].includes(factory)) {
    return res.status(400).json({ error: 'Factory must be R or S' });
  }
  
  db.get('SELECT id FROM products WHERE id = ?', [product_id], (err, product) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!product) return res.status(404).json({ error: 'Product not found' });

    db.get('SELECT id FROM stock WHERE product_id = ? AND factory = ?', 
      [product_id, factory], (err, existing) => {
      if (err) return res.status(500).json({ error: err.message });
      
      if (existing) {
        db.run('UPDATE stock SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ? AND factory = ?', 
          [quantity, product_id, factory], function(err) {
          if (err) return res.status(500).json({ error: err.message });

          if (reason) {
            db.run(
              `INSERT INTO stock_adjustments (stock_type, item_id, previous_quantity, new_quantity, reason)
               VALUES (?, ?, ?, ?, ?)`,
              ['factory', existing.id, null, quantity, reason]
            );
          }

          res.json({ message: 'Stock updated successfully' });
        });
      } else {
        const sql = `INSERT INTO stock (product_id, factory, quantity) VALUES (?, ?, ?)`;
        db.run(sql, [product_id, factory, quantity], function(err) {
          if (err) return res.status(500).json({ error: err.message });

          if (reason) {
            db.run(
              `INSERT INTO stock_adjustments (stock_type, item_id, previous_quantity, new_quantity, reason)
               VALUES (?, ?, ?, ?, ?)`,
              ['factory', this.lastID, 0, quantity, reason]
            );
          }

          res.json({ id: this.lastID, message: 'Stock added successfully' });
        });
      }
    });
  });
});

// Adjust stock with reason
router.post('/adjust/:id', (req, res) => {
  const { id } = req.params;
  const { newQuantity, reason } = req.body;
  
  db.serialize(() => {
    db.get('SELECT quantity FROM stock WHERE id = ?', [id], (err, stock) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!stock) return res.status(404).json({ error: 'Stock not found' });
      
      const oldQuantity = stock.quantity;
      
      db.run('UPDATE stock SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', 
        [newQuantity, id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        
        db.run(
          `INSERT INTO stock_adjustments (stock_type, item_id, previous_quantity, new_quantity, reason)
           VALUES (?, ?, ?, ?, ?)`,
          ['factory', id, oldQuantity, newQuantity, reason]
        );
        
        res.json({ message: 'Stock adjusted successfully' });
      });
    });
  });
});

// Update stock quantity
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { quantity } = req.body;
  const sql = 'UPDATE stock SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?';
  
  db.run(sql, [quantity, id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ message: 'Stock updated successfully' });
  });
});

// Update stock sort order
router.put('/sort/update/:factory', (req, res) => {
  const { factory } = req.params;
  const { sortedStock } = req.body;
  
  if (!['R', 'S'].includes(factory)) {
    return res.status(400).json({ error: 'Factory must be R or S' });
  }
  
  if (!Array.isArray(sortedStock)) {
    return res.status(400).json({ error: 'sortedStock must be an array' });
  }

  const updatePromises = sortedStock.map((item, index) => {
    return new Promise((resolve, reject) => {
      db.run('UPDATE stock SET sort_order = ? WHERE id = ? AND factory = ?', 
        [index, item.id, factory], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  });

  Promise.all(updatePromises)
    .then(() => res.json({ message: 'Sort order updated successfully' }))
    .catch(err => res.status(500).json({ error: err.message }));
});

// Delete stock item
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  const sql = 'DELETE FROM stock WHERE id = ?';
  
  db.run(sql, [id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json({ message: 'Stock item deleted successfully' });
  });
});

// Get products not in stock for factory
router.get('/available-products/:factory', (req, res) => {
  const { factory } = req.params;
  
  if (!['R', 'S'].includes(factory)) {
    return res.status(400).json({ error: 'Factory must be R or S' });
  }
  
  const sql = `
    SELECT p.* 
    FROM products p
    WHERE p.id NOT IN (
      SELECT s.product_id 
      FROM stock s 
      WHERE s.factory = ?
    ) AND p.is_active = 1
    ORDER BY p.sort_order, p.name
  `;
  
  db.all(sql, [factory], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

module.exports = router;
