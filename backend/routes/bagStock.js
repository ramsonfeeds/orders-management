// backend/routes/bagStock.js
const express = require('express');
const router = express.Router();
const db = require('../config/database');

function parseItemIds(body) {
  if (Array.isArray(body.item_ids)) return body.item_ids;
  if (Array.isArray(body.items)) return body.items;
  return [];
}

function validateUniqueCategoryAssignments(itemIds, currentCategoryId, callback) {
  if (!itemIds.length) return callback(null);

  const placeholders = itemIds.map(() => '?').join(',');
  const params = [...itemIds];
  let sql = `
    SELECT bci.bag_stock_id, bc.name AS category_name
    FROM bag_category_items bci
    JOIN bag_categories bc ON bc.id = bci.category_id
    WHERE bci.bag_stock_id IN (${placeholders})
  `;

  if (currentCategoryId) {
    sql += ' AND bci.category_id != ?';
    params.push(currentCategoryId);
  }

  db.all(sql, params, (err, rows) => {
    if (err) return callback(err);
    if (rows.length > 0) {
      const conflictText = rows
        .map((r) => `Bag ${r.bag_stock_id} already exists in "${r.category_name}"`)
        .join(', ');
      return callback(new Error(conflictText));
    }
    return callback(null);
  });
}

// ============= CATEGORY ROUTES =============

// Get all bag categories with their items
router.get('/categories/with-items', (req, res) => {
  const sql = db.isNeon ? `
    SELECT bc.*,
      COALESCE(json_agg(json_build_object(
        'id', bs.id,
        'name', bs.name,
        'quantity', bs.quantity,
        'status', bs.status,
        'color_code', bs.color_code,
        'product_id', bs.product_id
      )) FILTER (WHERE bs.id IS NOT NULL), '[]'::json)::text AS items
    FROM bag_categories bc
    LEFT JOIN bag_category_items bci ON bc.id = bci.category_id
    LEFT JOIN bag_stock bs ON bci.bag_stock_id = bs.id
    GROUP BY bc.id
    ORDER BY bc.sort_order
  ` : `
    SELECT 
      bc.*,
      json_group_array(
        json_object(
          'id', bs.id,
          'name', bs.name,
          'quantity', bs.quantity,
          'status', bs.status,
          'color_code', bs.color_code,
          'product_id', bs.product_id
        )
      ) as items
    FROM bag_categories bc
    LEFT JOIN bag_category_items bci ON bc.id = bci.category_id
    LEFT JOIN bag_stock bs ON bci.bag_stock_id = bs.id
    GROUP BY bc.id
    ORDER BY bc.sort_order
  `;
  
  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error('Error fetching categories with items:', err);
      return res.status(500).json({ error: err.message });
    }
    // Parse the JSON string for items
    const categories = rows.map(row => ({
      ...row,
      items: JSON.parse(row.items || '[]').filter(item => item.id !== null)
    }));
    res.json(categories);
  });
});

// Get all categories (simple list)
router.get('/categories', (req, res) => {
  const sql = 'SELECT * FROM bag_categories ORDER BY sort_order';
  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error('Error fetching categories:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Create bag category
router.post('/categories', (req, res) => {
  const { name } = req.body;
  const item_ids = parseItemIds(req.body);
  
  if (!name) {
    return res.status(400).json({ error: 'Category name is required' });
  }

  validateUniqueCategoryAssignments(item_ids, null, (validationErr) => {
    if (validationErr) {
      return res.status(400).json({ error: validationErr.message });
    }

    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

      db.run('INSERT INTO bag_categories (name) VALUES (?)', [name], function(err) {
      if (err) {
        db.run('ROLLBACK');
        console.error('Error creating category:', err);
        return res.status(500).json({ error: err.message });
      }
      
      const categoryId = this.lastID;
      
      if (item_ids.length > 0) {
        const placeholders = item_ids.map(() => '(?, ?)').join(',');
        const values = item_ids.flatMap(id => [categoryId, id]);
        
        db.run(
          `INSERT INTO bag_category_items (category_id, bag_stock_id) VALUES ${placeholders}`,
          values,
          function(err) {
            if (err) {
              db.run('ROLLBACK');
              console.error('Error adding items to category:', err);
              return res.status(500).json({ error: err.message });
            }
            db.run('COMMIT');
            res.json({ id: categoryId, message: 'Category created successfully' });
          }
        );
      } else {
        db.run('COMMIT');
        res.json({ id: categoryId, message: 'Category created successfully' });
      }
      });
    });
  });
});

// Update category
router.put('/categories/:id', (req, res) => {
  const { id } = req.params;
  const { name } = req.body;
  const item_ids = parseItemIds(req.body);
  
  if (!name) {
    return res.status(400).json({ error: 'Category name is required' });
  }

  validateUniqueCategoryAssignments(item_ids, id, (validationErr) => {
    if (validationErr) {
      return res.status(400).json({ error: validationErr.message });
    }

    db.serialize(() => {
      db.run('BEGIN TRANSACTION');

      db.run('UPDATE bag_categories SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', 
      [name, id], function(err) {
      if (err) {
        db.run('ROLLBACK');
        console.error('Error updating category:', err);
        return res.status(500).json({ error: err.message });
      }
      
      // Delete existing items
      db.run('DELETE FROM bag_category_items WHERE category_id = ?', [id], function(err) {
        if (err) {
          db.run('ROLLBACK');
          console.error('Error deleting category items:', err);
          return res.status(500).json({ error: err.message });
        }
        
        if (item_ids.length > 0) {
          const placeholders = item_ids.map(() => '(?, ?)').join(',');
          const values = item_ids.flatMap(itemId => [id, itemId]);
          
          db.run(
            `INSERT INTO bag_category_items (category_id, bag_stock_id) VALUES ${placeholders}`,
            values,
            function(err) {
              if (err) {
                db.run('ROLLBACK');
                console.error('Error adding items to category:', err);
                return res.status(500).json({ error: err.message });
              }
              db.run('COMMIT');
              res.json({ message: 'Category updated successfully' });
            }
          );
        } else {
          db.run('COMMIT');
          res.json({ message: 'Category updated successfully' });
        }
      });
    });
  });
  });
});

// Delete category
router.delete('/categories/:id', (req, res) => {
  const { id } = req.params;
  
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    db.run('DELETE FROM bag_category_items WHERE category_id = ?', [id], function(err) {
      if (err) {
        db.run('ROLLBACK');
        console.error('Error deleting category items:', err);
        return res.status(500).json({ error: err.message });
      }
      
      db.run('DELETE FROM bag_categories WHERE id = ?', [id], function(err) {
        if (err) {
          db.run('ROLLBACK');
          console.error('Error deleting category:', err);
          return res.status(500).json({ error: err.message });
        }
        db.run('COMMIT');
        res.json({ message: 'Category deleted successfully' });
      });
    });
  });
});

// Update category sort order
router.put('/categories/sort/update', (req, res) => {
  const { sortedCategories } = req.body;
  
  if (!Array.isArray(sortedCategories)) {
    return res.status(400).json({ error: 'sortedCategories must be an array' });
  }

  const updatePromises = sortedCategories.map((category, index) => {
    return new Promise((resolve, reject) => {
      db.run('UPDATE bag_categories SET sort_order = ? WHERE id = ?', 
        [index, category.id], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  });

  Promise.all(updatePromises)
    .then(() => res.json({ message: 'Category sort order updated' }))
    .catch(err => {
      console.error('Error updating sort order:', err);
      res.status(500).json({ error: err.message });
    });
});

// ============= BAG STOCK ROUTES =============

// Get bag stock by category (using junction table)
router.get('/category/:categoryId', (req, res) => {
  const { categoryId } = req.params;
  const sql = `
    SELECT bs.* 
    FROM bag_stock bs
    JOIN bag_category_items bci ON bs.id = bci.bag_stock_id
    WHERE bci.category_id = ?
    ORDER BY bs.name
  `;
  
  db.all(sql, [categoryId], (err, rows) => {
    if (err) {
      console.error('Error fetching bag stock by category:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Get all bag stock with product links
router.get('/all', (req, res) => {
  const sql = `
    SELECT 
      bs.*,
      p.name as product_name,
      p.name_tamil as product_name_tamil,
      p.id as product_id
    FROM bag_stock bs
    LEFT JOIN products p ON bs.product_id = p.id
    ORDER BY bs.name
  `;
  
  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error('Error fetching bag stock:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Add bag stock item
router.post('/', (req, res) => {
  const { name, product_id, quantity, min_threshold, max_threshold, status } = req.body;
  
  if (!name) {
    return res.status(400).json({ error: 'Bag name is required' });
  }

  // Determine color based on quantity
  let color_code;
  if (quantity <= 100) {
    color_code = '#ffcccc';
  } else if (quantity <= 200) {
    color_code = '#fff3cd';
  } else {
    color_code = '#d4edda';
  }
  
  const sql = `
    INSERT INTO bag_stock (name, product_id, quantity, min_threshold, max_threshold, status, color_code) 
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;
  
  db.run(sql, [
    name, 
    product_id || null, 
    quantity || 0, 
    min_threshold || 100, 
    max_threshold || 200, 
    status || 'Available', 
    color_code
  ], function(err) {
    if (err) {
      console.error('Error adding bag stock:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json({ id: this.lastID, message: 'Bag stock added successfully' });
  });
});

// Update bag stock item
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { name, product_id, quantity, min_threshold, max_threshold, status } = req.body;
  
  // Determine color based on quantity
  let color_code;
  if (quantity <= 100) {
    color_code = '#ffcccc';
  } else if (quantity <= 200) {
    color_code = '#fff3cd';
  } else {
    color_code = '#d4edda';
  }
  
  const sql = `
    UPDATE bag_stock 
    SET name = ?, product_id = ?, quantity = ?, min_threshold = ?, 
        max_threshold = ?, status = ?, color_code = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;
  
  db.run(sql, [name, product_id || null, quantity, min_threshold, max_threshold, status, color_code, id], function(err) {
    if (err) {
      console.error('Error updating bag stock:', err);
      return res.status(500).json({ error: err.message });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Bag stock not found' });
    }
    res.json({ message: 'Bag stock updated successfully' });
  });
});

// Adjust bag stock (with reason)
router.post('/adjust/:id', (req, res) => {
  const { id } = req.params;
  const { newQuantity, reason } = req.body;
  
  if (!reason) {
    return res.status(400).json({ error: 'Reason is required for adjustment' });
  }

  db.serialize(() => {
    db.get('SELECT quantity FROM bag_stock WHERE id = ?', [id], (err, bag) => {
      if (err) {
        console.error('Error fetching bag stock:', err);
        return res.status(500).json({ error: err.message });
      }
      if (!bag) {
        return res.status(404).json({ error: 'Bag stock not found' });
      }
      
      const oldQuantity = bag.quantity;
      
      // Update color based on new quantity
      let color_code;
      if (newQuantity <= 100) {
        color_code = '#ffcccc';
      } else if (newQuantity <= 200) {
        color_code = '#fff3cd';
      } else {
        color_code = '#d4edda';
      }
      
      db.run(
        'UPDATE bag_stock SET quantity = ?, color_code = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', 
        [newQuantity, color_code, id], function(err) {
        if (err) {
          console.error('Error updating bag stock:', err);
          return res.status(500).json({ error: err.message });
        }
        
        // Log adjustment
        db.run(
          `INSERT INTO stock_adjustments (stock_type, item_id, previous_quantity, new_quantity, reason, adjusted_by)
           VALUES (?, ?, ?, ?, ?, ?)`,
          ['bag', id, oldQuantity, newQuantity, reason, 'manual'],
          (err) => {
            if (err) console.error('Error logging adjustment:', err);
          }
        );
        
        res.json({ 
          message: 'Bag stock adjusted successfully',
          previous: oldQuantity,
          current: newQuantity
        });
      });
    });
  });
});

// Delete bag stock item
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  
  db.serialize(() => {
    db.run('DELETE FROM bag_category_items WHERE bag_stock_id = ?', [id], function(err) {
      if (err) {
        console.error('Error deleting category items:', err);
        return res.status(500).json({ error: err.message });
      }
      
      db.run('DELETE FROM bag_stock WHERE id = ?', [id], function(err) {
        if (err) {
          console.error('Error deleting bag stock:', err);
          return res.status(500).json({ error: err.message });
        }
        if (this.changes === 0) {
          return res.status(404).json({ error: 'Bag stock not found' });
        }
        res.json({ message: 'Bag stock deleted successfully' });
      });
    });
  });
});

module.exports = router;
