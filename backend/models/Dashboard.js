const db = require('../config/database');

class Dashboard {
  static getStats(callback) {
    const sql = `
      SELECT
        (SELECT COUNT(*) FROM orders) as total_orders,
        (SELECT COUNT(*) FROM orders WHERE status = 'New') as new_orders,
        (SELECT COUNT(*) FROM orders WHERE date(order_date) = date('now', '+5 hours', '+30 minutes')) as today_orders,
        (SELECT COUNT(*) FROM parties) as total_parties,
        (SELECT COUNT(*) FROM products WHERE is_active = 1) as active_products,
        (SELECT SUM(quantity) FROM stock) as total_stock,
        (SELECT SUM(quantity) FROM bag_stock) as total_bag_stock
    `;
    
    db.get(sql, [], callback);
  }

  static getBagShortageWarnings(callback) {
    const sql = `
      WITH new_order_items AS (
        SELECT 
          json_extract(value, '$.product_id') as product_id,
          CAST(json_extract(value, '$.quantity') as INTEGER) as quantity,
          p.bag_type_id
        FROM orders o,
        json_each(o.order_items)
        JOIN products p ON json_extract(value, '$.product_id') = p.id
        WHERE o.status = 'New'
      ),
      product_bag_requirements AS (
        SELECT 
          product_id,
          bag_type_id,
          SUM(quantity) as total_bags_needed
        FROM new_order_items
        GROUP BY product_id, bag_type_id
      )
      SELECT 
        p.name as product_name,
        b.name as bag_name,
        COALESCE(pbr.total_bags_needed, 0) as bags_needed,
        COALESCE(bs.quantity, 0) as bags_available,
        CASE 
          WHEN COALESCE(bs.quantity, 0) < COALESCE(pbr.total_bags_needed, 0) 
          THEN COALESCE(pbr.total_bags_needed, 0) - COALESCE(bs.quantity, 0)
          ELSE 0
        END as shortage_quantity
      FROM products p
      LEFT JOIN bag_stock b ON p.bag_type_id = b.id
      LEFT JOIN product_bag_requirements pbr ON p.id = pbr.product_id
      LEFT JOIN bag_stock bs ON p.bag_type_id = bs.id
      WHERE p.is_active = 1
        AND COALESCE(bs.quantity, 0) < COALESCE(pbr.total_bags_needed, 0)
    `;
    
    db.all(sql, [], callback);
  }
}

module.exports = Dashboard;
