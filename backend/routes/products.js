// backend/routes/products.js
const express = require('express');
const router = express.Router();
const db = require('../config/database');
const Product = require('../models/Product');

// Get all products
router.get('/', (req, res) => {
  const sql = `
    SELECT p.*, b.name as bag_name, b.quantity as bag_quantity, b.id as bag_id
    FROM products p
    LEFT JOIN bag_stock b ON p.bag_type_id = b.id
    ORDER BY p.sort_order, p.name
  `;
  db.all(sql, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Get active products only
router.get('/active', (req, res) => {
  const sql = `
    SELECT p.*, b.name as bag_name, b.quantity as bag_quantity, b.id as bag_id
    FROM products p
    LEFT JOIN bag_stock b ON p.bag_type_id = b.id
    WHERE p.is_active = 1
    ORDER BY p.sort_order, p.name
  `;
  db.all(sql, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Create new product with automatic bag creation
router.post('/', (req, res) => {
  const { name, name_tamil, name_english, keywords, weight_per_bag_kg, is_active, price_per_unit } = req.body;
  
  if (!name) {
    return res.status(400).json({ error: 'Product name is required' });
  }

  let activeStatus = 1; // default to active
  if (is_active !== undefined && is_active !== null) {
    // Convert to boolean first, then to 0/1
    const isActiveBool = is_active === true || is_active === 1 || is_active === '1' || is_active === 'true';
    activeStatus = isActiveBool ? 1 : 0;
  }

  // Start a transaction
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');

    // First create the product
    Product.create({
      name, 
      name_tamil: name_tamil || null,
      name_english: name_english || null,
      keywords, 
      weight_per_bag_kg: weight_per_bag_kg || 50, 
      is_active: activeStatus,
      price_per_unit: price_per_unit || 0
    }, (err, productId) => {
      if (err) {
        db.run('ROLLBACK');
        console.error('Error creating product:', err);
        return res.status(500).json({ error: err.message });
      }

      // Then create a corresponding bag stock entry with the same name
      const bagName = `${name} Bag`; // e.g., "Sugar Bag"
      const initialQuantity = 0; // User manages bag stock manually
      
      // Determine color based on quantity
      let color_code;
      if (initialQuantity <= 100) {
        color_code = '#ffcccc';
      } else if (initialQuantity <= 200) {
        color_code = '#fff3cd';
      } else {
        color_code = '#d4edda';
      }

      db.run(
        `INSERT INTO bag_stock (name, product_id, quantity, min_threshold, max_threshold, status, color_code) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [bagName, productId, initialQuantity, 100, 200, 'Available', color_code],
        function(err) {
          if (err) {
            db.run('ROLLBACK');
            console.error('Error creating bag stock:', err);
            return res.status(500).json({ error: err.message });
          }

          const bagId = this.lastID;

          // Update the product with the bag_type_id
          db.run(
            'UPDATE products SET bag_type_id = ?, price_per_unit = ? WHERE id = ?',
            [bagId, price_per_unit || 0, productId],
            (err) => {
              if (err) {
                db.run('ROLLBACK');
                console.error('Error linking bag to product:', err);
                return res.status(500).json({ error: err.message });
              }

              db.run('COMMIT');
              res.json({ 
                id: productId, 
                bag_id: bagId,
                message: 'Product and bag stock created successfully' 
              });
            }
          );
        }
      );
    });
  });
});

// Update product
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { name, name_tamil, name_english, keywords, weight_per_bag_kg, is_active, sort_order, price_per_unit } = req.body;

  let activeStatus;
  if (is_active !== undefined && is_active !== null) {
    activeStatus = (is_active === true || is_active === 1 || is_active === '1' || is_active === 'true') ? 1 : 0;
  } else {
    activeStatus = 1; // default to active if not provided
  }
  
  Product.update(id, {
    name, 
    name_tamil: name_tamil || null,
    name_english: name_english || null,
    keywords, 
    weight_per_bag_kg, 
    is_active: activeStatus,
    sort_order,
    price_per_unit
  }, (err) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    
    // Also update the associated bag name if product name changed
    if (name) {
      db.run(
        'UPDATE bag_stock SET name = ? WHERE product_id = ?',
        [`${name} Bag`, id],
        (err) => {
          if (err) console.error('Error updating bag name:', err);
        }
      );
    }
    
    res.json({ message: 'Product updated successfully' });
  });
});

// Delete product
router.delete('/:id', (req, res) => {
  const { id } = req.params;
  
  // Start transaction
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');

    db.get('SELECT bag_type_id FROM products WHERE id = ?', [id], (fetchErr, product) => {
      if (fetchErr) {
        db.run('ROLLBACK');
        return res.status(500).json({ error: fetchErr.message });
      }

      const bagId = product?.bag_type_id || null;

      const rollbackAndSend = (err, context) => {
        db.run('ROLLBACK');
        console.error(context, err);
        return res.status(500).json({ error: err.message });
      };

      const deleteProductRecord = () => {
        Product.delete(id, (deleteErr) => {
          if (deleteErr) {
            return rollbackAndSend(deleteErr, 'Error deleting product:');
          }

          db.run('COMMIT');
          return res.json({ message: 'Product and associated data deleted successfully' });
        });
      };

      const deleteBagStock = () => {
        db.run('UPDATE products SET bag_type_id = NULL WHERE id = ?', [id], (unlinkErr) => {
          if (unlinkErr) {
            return rollbackAndSend(unlinkErr, 'Error unlinking bag from product:');
          }

        db.run('DELETE FROM bag_stock WHERE product_id = ?', [id], (bagErr) => {
          if (bagErr) {
            return rollbackAndSend(bagErr, 'Error deleting bag stock:');
          }
          deleteProductRecord();
        });
        });
      };

      const deleteBagAdjustments = () => {
        if (!bagId) {
          return deleteBagStock();
        }

        db.run('DELETE FROM stock_adjustments WHERE stock_type = ? AND item_id = ?', ['bag', bagId], (bagAdjErr) => {
          if (bagAdjErr) {
            return rollbackAndSend(bagAdjErr, 'Error deleting bag adjustments:');
          }
          deleteBagStock();
        });
      };

      const deleteCategoryLinks = () => {
        if (!bagId) {
          return deleteBagAdjustments();
        }

        db.run('DELETE FROM bag_category_items WHERE bag_stock_id = ?', [bagId], (categoryErr) => {
          if (categoryErr) {
            return rollbackAndSend(categoryErr, 'Error deleting bag category links:');
          }
          deleteBagAdjustments();
        });
      };

      db.run('DELETE FROM stock_adjustments WHERE stock_type = ? AND item_id IN (SELECT id FROM stock WHERE product_id = ?)', ['factory', id], (stockAdjErr) => {
        if (stockAdjErr) {
          return rollbackAndSend(stockAdjErr, 'Error deleting stock adjustments:');
        }

        db.run('DELETE FROM production_history WHERE product_id = ?', [id], (historyErr) => {
          if (historyErr) {
            return rollbackAndSend(historyErr, 'Error deleting production history:');
          }

          db.run('DELETE FROM stock WHERE product_id = ?', [id], (stockErr) => {
            if (stockErr) {
              return rollbackAndSend(stockErr, 'Error deleting stock rows:');
            }
            deleteCategoryLinks();
          });
        });
      });
    });
  });
});

// Update sort order for multiple products
router.put('/sort/update', (req, res) => {
  const { sortedProducts } = req.body;
  
  if (!Array.isArray(sortedProducts)) {
    return res.status(400).json({ error: 'sortedProducts must be an array' });
  }

  const updatePromises = sortedProducts.map((product, index) => {
    return new Promise((resolve, reject) => {
      db.run('UPDATE products SET sort_order = ? WHERE id = ?', [index, product.id], (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  });

  Promise.all(updatePromises)
    .then(() => res.json({ message: 'Sort order updated successfully' }))
    .catch(err => res.status(500).json({ error: err.message }));
});

module.exports = router;
