// backend/models/Production.js
const db = require('../config/database');

class Production {
  // Get today's production entries
  static getTodayProduction(factory, callback) {
    const sql = `
      SELECT ph.*, COALESCE(NULLIF(p.name_tamil, ''), p.name) as product_name
      FROM production_history ph
      JOIN products p ON ph.product_id = p.id
      WHERE ph.factory = ? 
        AND date(ph.created_at, '+5 hours', '+30 minutes') = date('now', '+5 hours', '+30 minutes')
      ORDER BY ph.created_at DESC
    `;
    db.all(sql, [factory], callback);
  }

  // Get products with current stock
  static getProductsWithStock(factory, callback) {
    const sql = `
      SELECT 
        p.id,
        p.name,
        p.weight_per_bag_kg,
        p.bag_type_id,
        b.name as bag_name,
        COALESCE(s.quantity, 0) as current_stock,
        COALESCE(s.last_production_date, 'Never') as last_production,
        COALESCE(s.last_delivery_date, 'Never') as last_delivery
      FROM products p
      LEFT JOIN stock s ON p.id = s.product_id AND s.factory = ?
      LEFT JOIN bag_stock b ON p.bag_type_id = b.id
      ORDER BY p.name
    `;
    db.all(sql, [factory], callback);
  }

  // Atomic transaction for production entry
  static async addProductionEntry(factory, entries, callback) {
    const dbRun = (sql, params) => {
      return new Promise((resolve, reject) => {
        db.run(sql, params, function(err) {
          if (err) reject(err);
          else resolve(this);
        });
      });
    };

    const dbGet = (sql, params) => {
      return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
          if (err) reject(err);
          else resolve(row);
        });
      });
    };

    return db.serialize(async () => {
    try {
      await dbRun('BEGIN TRANSACTION', []);

      const results = [];
      
      for (const entry of entries) {
        const { product_id, produced, delivered, order_id, notes } = entry;
        
        // Validation
        if (produced < 0 || delivered < 0) {
          throw new Error('Quantities cannot be negative');
        }

        // Get current stock
        const stock = await dbGet(
          'SELECT quantity FROM stock WHERE product_id = ? AND factory = ?',
          [product_id, factory]
        );
        
        const currentStock = stock?.quantity || 0;
        
        // Check bag stock if production is happening
        if (produced > 0) {
          const product = await dbGet(
            'SELECT bag_type_id, name FROM products WHERE id = ?',
            [product_id]
          );

          if (!product) {
            throw new Error(`Product ${product_id} not found`);
          }
          
          if (product.bag_type_id) {
            const bagStock = await dbGet(
              'SELECT quantity FROM bag_stock WHERE id = ?',
              [product.bag_type_id]
            );
            
            if (!bagStock || bagStock.quantity < produced) {
              throw new Error(`Insufficient bag stock for ${produced} bags`);
            }
            
            // Deduct bags
            await dbRun(
              'UPDATE bag_stock SET quantity = quantity - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
              [produced, product.bag_type_id]
            );
            
            // Log bag adjustment
            await dbRun(
              `INSERT INTO stock_adjustments 
               (stock_type, item_id, previous_quantity, new_quantity, reason)
               VALUES (?, ?, ?, ?, ?)`,
              ['bag', product.bag_type_id, bagStock.quantity, bagStock.quantity - produced, 
               `Production consumption for product ${product_id}`]
            );
          }
        }
        
        // Calculate stock after production
        const stockAfterProduction = currentStock + produced;
        
        // Validate delivery doesn't exceed available stock
        if (delivered > stockAfterProduction) {
          throw new Error(
            `Delivery quantity (${delivered}) exceeds available stock after production (${stockAfterProduction})`
          );
        }
        
        // Update stock
        const finalStock = stockAfterProduction - delivered;
        
        if (stock) {
          await dbRun(
            `UPDATE stock 
             SET quantity = ?,
                 last_production_date = CASE WHEN ? > 0 THEN CURRENT_TIMESTAMP ELSE last_production_date END,
                 last_delivery_date = CASE WHEN ? > 0 THEN CURRENT_TIMESTAMP ELSE last_delivery_date END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE product_id = ? AND factory = ?`,
            [finalStock, produced, delivered, product_id, factory]
          );
        } else {
          await dbRun(
            `INSERT INTO stock 
             (product_id, factory, quantity, last_production_date, last_delivery_date)
             VALUES (?, ?, ?, 
                     CASE WHEN ? > 0 THEN CURRENT_TIMESTAMP ELSE NULL END,
                     CASE WHEN ? > 0 THEN CURRENT_TIMESTAMP ELSE NULL END)`,
            [product_id, factory, finalStock, produced, delivered]
          );
        }
        
        // Log production history
        const result = await dbRun(
          `INSERT INTO production_history 
           (factory, product_id, produced_quantity, delivered_quantity, order_id, notes, bags_consumed)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [factory, product_id, produced, delivered, order_id, notes, produced]
        );
        
        results.push({
          id: result.lastID,
          product_id,
          produced,
          delivered,
          final_stock: finalStock
        });
      }
      
      await dbRun('COMMIT', []);
      callback(null, results);
      
    } catch (error) {
      await dbRun('ROLLBACK', []);
      callback(error);
    }
    });
  }

  // Edit today's entry
  static editProductionEntry(entryId, updates, callback) {
    // Similar transaction logic for editing
    // Must handle stock reversal and reapplication
  }

  // Delete today's entry
  static deleteProductionEntry(entryId, callback) {
    // Transaction to reverse stock changes
  }
}

module.exports = Production;
