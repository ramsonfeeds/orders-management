const db = require('../config/database');

function normalizeText(value = '') {
  return String(value).trim().toLowerCase();
}

class Product {
  static getAll(callback) {
    db.all('SELECT * FROM products ORDER BY sort_order, name', [], callback);
  }

  static getById(id, callback) {
    db.get('SELECT * FROM products WHERE id = ?', [id], callback);
  }

  static create(productData, callback) {
    const {
      name,
      name_tamil,
      name_english,
      keywords,
      weight_per_bag_kg,
      is_active,
      sort_order,
      price_per_unit,
    } = productData;

    const activeStatus = is_active === undefined || is_active === null
      ? 1
      : Number(is_active === true || is_active === 1 || is_active === '1');

    db.run(
      `INSERT INTO products
       (name, name_tamil, name_english, keywords, weight_per_bag_kg, is_active, sort_order, price_per_unit)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        name_tamil || null,
        name_english || null,
        keywords || '',
        weight_per_bag_kg || 50,
        activeStatus,
        sort_order || 0,
        price_per_unit || 0,
      ],
      function onInsert(err) {
        if (err) return callback(err, null);
        return callback(null, this.lastID);
      }
    );
  }

  static update(id, productData, callback) {
    const {
      name,
      name_tamil,
      name_english,
      keywords,
      weight_per_bag_kg,
      is_active,
      sort_order,
      price_per_unit,
    } = productData;

    const activeStatus = is_active === undefined || is_active === null
      ? 1
      : Number(is_active === true || is_active === 1 || is_active === '1');

    db.run(
      `UPDATE products
       SET name = ?,
           name_tamil = ?,
           name_english = ?,
           keywords = ?,
           weight_per_bag_kg = ?,
           is_active = ?,
           sort_order = ?,
           price_per_unit = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        name,
        name_tamil || null,
        name_english || null,
        keywords || '',
        weight_per_bag_kg || 50,
        activeStatus,
        sort_order || 0,
        price_per_unit || 0,
        id,
      ],
      function onUpdate(err) {
        if (err) return callback(err);
        return callback(null, this.changes);
      }
    );
  }

  static delete(id, callback) {
    db.run('DELETE FROM products WHERE id = ?', [id], function onDelete(err) {
      if (err) return callback(err);
      return callback(null, this.changes);
    });
  }

  static findBySearchTerm(searchTerm, callback) {
    const term = normalizeText(searchTerm);
    if (!term) return callback(null, null);

    db.all('SELECT * FROM products', [], (err, rows) => {
      if (err) return callback(err, null);

      let bestMatch = null;
      let bestScore = 0;

      rows.forEach((product) => {
        const candidates = [
          product.name,
          product.name_tamil,
          product.name_english,
          ...(product.keywords || '').split(','),
        ]
          .map(normalizeText)
          .filter(Boolean);

        let score = 0;
        candidates.forEach((candidate) => {
          if (candidate === term) score = Math.max(score, 100);
          else if (candidate.includes(term) || term.includes(candidate)) score = Math.max(score, 80);
          else if (candidate.split(/\s+/).some((word) => word && term.includes(word))) score = Math.max(score, 60);
        });

        if (score > bestScore) {
          bestScore = score;
          bestMatch = product;
        }
      });

      return callback(null, bestScore >= 60 ? bestMatch : null);
    });
  }
}

module.exports = Product;
