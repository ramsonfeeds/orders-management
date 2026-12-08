// backend/models/Order.js
const db = require('../config/database');

class Order {
  static create(orderData, callback) {
    const { party_id, order_items, location = null, source = 'Manual' } = orderData;
    
    // Generate order number (e.g., ORD-20250216-001)
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const dateStr = `${year}${month}${day}`;
    const randomNum = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    const orderNumber = `ORD-${dateStr}-${randomNum}`;
    
    const sql = `INSERT INTO orders (party_id, order_number, order_items, location, source) VALUES (?, ?, ?, ?, ?)`;
    
    db.run(sql, [party_id, orderNumber, JSON.stringify(order_items), location, source], function(err) {
      if (err) {
        console.error('Error creating order:', err);
        return callback(err);
      }
      callback(null, this.lastID);
    });
  }

  static getAll(callback) {
    const sql = `
      SELECT o.*, p.name as party_name,
      (SELECT SUM(json_extract(value, '$.quantity')) 
       FROM json_each(o.order_items)) as total_quantity
      FROM orders o
      LEFT JOIN parties p ON o.party_id = p.id
      ORDER BY o.created_at DESC
    `;
    db.all(sql, [], (err, rows) => {
      if (err) {
        console.error('Error fetching orders:', err);
        return callback(err);
      }
      callback(null, rows);
    });
  }

  static updateStatus(orderId, status, callback) {
    const sql = 'UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?';
    db.run(sql, [status, orderId], function(err) {
      if (err) {
        console.error('Error updating order status:', err);
        return callback(err);
      }
      callback(null, this.changes);
    });
  }

  static delete(orderId, callback) {
    const sql = 'DELETE FROM orders WHERE id = ?';
    db.run(sql, [orderId], function(err) {
      if (err) {
        console.error('Error deleting order:', err);
        return callback(err);
      }
      callback(null, this.changes);
    });
  }

  static getOrdersWithLowStock(callback) {
    const sql = `
      WITH order_items_expanded AS (
        SELECT 
          json_extract(value, '$.product_id') as product_id,
          CAST(json_extract(value, '$.quantity') as INTEGER) as quantity
        FROM orders o,
        json_each(o.order_items)
        WHERE o.status = 'New'
      ),
      order_totals AS (
        SELECT 
          product_id,
          SUM(quantity) as total_ordered
        FROM order_items_expanded
        GROUP BY product_id
      ),
      stock_totals AS (
        SELECT 
          product_id,
          SUM(quantity) as total_available_stock  -- Changed from available_bags to quantity
        FROM stock
        GROUP BY product_id
      )
      SELECT 
        COALESCE(NULLIF(p.name_tamil, ''), p.name) as product_name,
        COALESCE(ot.total_ordered, 0) as total_ordered,
        COALESCE(st.total_available_stock, 0) as available_stock
      FROM products p
      LEFT JOIN order_totals ot ON p.id = ot.product_id
      LEFT JOIN stock_totals st ON p.id = st.product_id
      WHERE COALESCE(ot.total_ordered, 0) > COALESCE(st.total_available_stock, 0)
    `;
    db.all(sql, [], (err, rows) => {
      if (err) {
        console.error('Error checking low stock:', err);
        return callback(err);
      }
      callback(null, rows || []);
    });
  }

  static getProductOrdersSummary(callback) {
    const sql = `
      WITH order_items_expanded AS (
        SELECT 
          json_extract(value, '$.product_id') as product_id,
          CAST(json_extract(value, '$.quantity') as INTEGER) as quantity,
          o.status as order_status
        FROM orders o,
        json_each(o.order_items)
        WHERE o.status != 'Cancelled'
      ),
      order_totals AS (
        SELECT 
          product_id,
          SUM(CASE WHEN order_status = 'New' THEN quantity ELSE 0 END) as new_orders_qty,
          SUM(quantity) as total_ordered
        FROM order_items_expanded
        GROUP BY product_id
      ),
      stock_totals AS (
        SELECT 
          product_id,
          SUM(quantity) as total_available_stock  -- Changed from available_bags to quantity
        FROM stock
        GROUP BY product_id
      )
      SELECT 
        p.id as product_id,
        COALESCE(NULLIF(p.name_tamil, ''), p.name) as product_name,
        COALESCE(st.total_available_stock, 0) as total_available_stock,
        COALESCE(ot.new_orders_qty, 0) as new_orders_qty,
        COALESCE(ot.total_ordered, 0) as total_ordered
      FROM products p
      LEFT JOIN order_totals ot ON p.id = ot.product_id
      LEFT JOIN stock_totals st ON p.id = st.product_id
      ORDER BY p.sort_order
    `;
    db.all(sql, [], (err, rows) => {
      if (err) {
        console.error('Error fetching product summary:', err);
        return callback(err);
      }
      callback(null, rows || []);
    });
  }

  // New method to check bag stock for orders
  static checkBagStockForOrders(callback) {
    const sql = `
      WITH order_items_expanded AS (
        SELECT 
          json_extract(value, '$.product_id') as product_id,
          CAST(json_extract(value, '$.quantity') as INTEGER) as quantity
        FROM orders o,
        json_each(o.order_items)
        WHERE o.status = 'New'
      ),
      order_totals AS (
        SELECT 
          product_id,
          SUM(quantity) as bags_needed
        FROM order_items_expanded
        GROUP BY product_id
      ),
      bag_stock_totals AS (
        SELECT 
          product_id,
          SUM(quantity) as bags_available
        FROM bag_stock
        WHERE status = 'Available' AND product_id IS NOT NULL
        GROUP BY product_id
      )
      SELECT 
        COALESCE(NULLIF(p.name_tamil, ''), p.name) as product_name,
        COALESCE(ot.bags_needed, 0) as bags_needed,
        COALESCE(bst.bags_available, 0) as bags_available,
        CASE 
          WHEN COALESCE(bst.bags_available, 0) >= COALESCE(ot.bags_needed, 0) THEN 'OK'
          ELSE 'INSUFFICIENT_BAGS'
        END as status
      FROM products p
      LEFT JOIN order_totals ot ON p.id = ot.product_id
      LEFT JOIN bag_stock_totals bst ON p.id = bst.product_id
      WHERE ot.bags_needed IS NOT NULL 
        AND bst.bags_available IS NOT NULL
        AND bst.bags_available < ot.bags_needed
    `;
    db.all(sql, [], (err, rows) => {
      if (err) {
        console.error('Error checking bag stock:', err);
        return callback(err);
      }
      callback(null, rows || []);
    });
  }
}

module.exports = Order;
