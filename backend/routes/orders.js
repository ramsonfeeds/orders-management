const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const db = require('../config/database');

const EDITABLE_STATUSES = ['New', 'Processing'];
const VALID_STATUSES = ['New', 'Processing', 'Produced', 'Delivered', 'Cancelled'];

function validateOrderItems(orderItems) {
  if (!Array.isArray(orderItems) || orderItems.length === 0) {
    return 'Order items must be a non-empty array';
  }

  for (const item of orderItems) {
    if (!item.product_id || !item.quantity) {
      return 'Each order item must have product_id and quantity';
    }

    const qty = parseInt(item.quantity, 10);
    if (Number.isNaN(qty) || qty <= 0) {
      return 'Quantity must be a positive number';
    }
  }

  return null;
}

function ensureProductsExist(orderItems, callback) {
  const productIds = [...new Set(orderItems.map((item) => parseInt(item.product_id, 10)))];

  if (productIds.length === 0) {
    return callback(new Error('No valid products selected'));
  }

  const placeholders = productIds.map(() => '?').join(',');
  db.all(
    `SELECT id, name, is_active FROM products WHERE id IN (${placeholders})`,
    productIds,
    (err, rows) => {
      if (err) return callback(err);

      const map = new Map(rows.map((r) => [r.id, r]));
      for (const id of productIds) {
        const p = map.get(id);
        if (!p) return callback(new Error(`Product ${id} not found`));
      }

      callback(null);
    }
  );
}

router.get('/', (req, res) => {
  const { limit, status, party_id, start_date, end_date } = req.query;

  let sql = `
    SELECT o.*, p.name as party_name,
    (SELECT SUM(json_extract(value, '$.quantity'))
     FROM json_each(o.order_items)) as total_quantity
    FROM orders o
    LEFT JOIN parties p ON o.party_id = p.id
    WHERE 1=1
  `;
  const params = [];

  if (status && status !== 'all') {
    sql += ' AND o.status = ?';
    params.push(status);
  }

  if (party_id && party_id !== 'all') {
    sql += ' AND o.party_id = ?';
    params.push(party_id);
  }

  if (start_date) {
    sql += ' AND date(o.order_date) >= date(?)';
    params.push(start_date);
  }

  if (end_date) {
    sql += ' AND date(o.order_date) <= date(?)';
    params.push(end_date);
  }

  sql += ' ORDER BY o.created_at DESC';

  if (limit) {
    sql += ' LIMIT ?';
    params.push(parseInt(limit, 10));
  }

  db.all(sql, params, (err, orders) => {
    if (err) {
      console.error('Error fetching orders:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json(orders);
  });
});

router.post('/', (req, res) => {
  const { party_id, order_items, location } = req.body;

  const validationError = validateOrderItems(order_items);
  if (validationError) return res.status(400).json({ error: validationError });

  ensureProductsExist(order_items, (productErr) => {
    if (productErr) return res.status(400).json({ error: productErr.message });

    const orderData = { party_id, order_items, location: String(location || '').trim() || null };
    Order.create(orderData, (err, orderId) => {
      if (err) {
        console.error('Error creating order:', err);
        return res.status(500).json({ error: err.message });
      }

      Order.getOrdersWithLowStock((stockErr, lowStockItems) => {
        if (stockErr) {
          console.error('Error checking stock:', stockErr);
          return res.json({ id: orderId, message: 'Order created successfully', low_stock_warning: null });
        }

        res.json({
          id: orderId,
          message: 'Order created successfully',
          low_stock_warning: lowStockItems && lowStockItems.length > 0 ? lowStockItems : null,
        });
      });
    });
  });
});

router.put('/:id', (req, res) => {
  const { id } = req.params;
  const { party_id, order_items, location } = req.body;

  const validationError = validateOrderItems(order_items);
  if (validationError) return res.status(400).json({ error: validationError });

  db.get('SELECT id, status FROM orders WHERE id = ?', [id], (findErr, order) => {
    if (findErr) return res.status(500).json({ error: findErr.message });
    if (!order) return res.status(404).json({ error: 'Order not found' });

    if (!EDITABLE_STATUSES.includes(order.status)) {
      return res.status(400).json({
        error: `Only ${EDITABLE_STATUSES.join('/')} orders can be edited`,
      });
    }

    ensureProductsExist(order_items, (productErr) => {
      if (productErr) return res.status(400).json({ error: productErr.message });

      db.run(
        `UPDATE orders
         SET party_id = ?, order_items = ?, location = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [party_id, JSON.stringify(order_items), String(location || '').trim() || null, id],
        function onUpdate(err) {
          if (err) {
            console.error('Error updating order:', err);
            return res.status(500).json({ error: err.message });
          }
          return res.json({ message: 'Order updated successfully', changes: this.changes });
        }
      );
    });
  });
});

router.put('/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  if (!status) {
    return res.status(400).json({ error: 'Status is required' });
  }

  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${VALID_STATUSES.join(', ')}` });
  }

  Order.updateStatus(id, status, (err) => {
    if (err) {
      console.error('Error updating order status:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json({ message: 'Order status updated successfully' });
  });
});

router.delete('/:id', (req, res) => {
  const { id } = req.params;

  Order.delete(id, (err) => {
    if (err) {
      console.error('Error deleting order:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json({ message: 'Order deleted successfully' });
  });
});

router.get('/low-stock', (req, res) => {
  Order.getOrdersWithLowStock((err, items) => {
    if (err) {
      console.error('Error fetching low stock warnings:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json(items || []);
  });
});

router.get('/product-summary', (req, res) => {
  Order.getProductOrdersSummary((err, summary) => {
    if (err) {
      console.error('Error fetching product summary:', err);
      return res.status(500).json({ error: err.message });
    }
    res.json(summary || []);
  });
});

module.exports = router;
