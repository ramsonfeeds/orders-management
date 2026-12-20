const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { authMiddleware, requireRoles, JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

function issueToken(user, remember = false) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, status: user.status },
    JWT_SECRET,
    { expiresIn: remember ? '30d' : '1d' }
  );
}

function getUserByEmail(email, callback) {
  db.get(
    'SELECT id, email, name, password_hash, role, status FROM users WHERE email = ?',
    [email.toLowerCase().trim()],
    callback
  );
}

router.post('/signup', async (req, res) => {
  const { email, password, name } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    const normalizedEmail = email.toLowerCase().trim();
    const passwordHash = await bcrypt.hash(password, 10);
    const role = 'user';
    const status = 'pending';

    db.run(
      `INSERT INTO users (email, password_hash, name, role, status, approved_at)
       VALUES (?, ?, ?, ?, ?, CASE WHEN ? = 'approved' THEN CURRENT_TIMESTAMP ELSE NULL END)`,
      [normalizedEmail, passwordHash, name || null, role, status, status],
      function onInsert(err) {
        if (err) {
          if (err.message.includes('UNIQUE')) {
            return res.status(409).json({ error: 'Email already exists' });
          }
          return res.status(500).json({ error: err.message });
        }

        if (status !== 'approved') {
          return res.json({
            pending: true,
            message: 'Signup request submitted. Wait for SuperAdmin approval.',
          });
        }

        const user = {
          id: this.lastID,
          email: normalizedEmail,
          name: name || '',
          role,
          status,
        };
        const token = issueToken(user);
        return res.json({ token, user });
      }
    );
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

router.post('/login', (req, res) => {
  const { email, password, remember } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  getUserByEmail(email, async (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(401).json({ error: 'Invalid credentials' });
    if (row.status !== 'approved') {
      return res.status(403).json({ error: `Account is ${row.status}. Contact SuperAdmin.` });
    }

    const matched = await bcrypt.compare(password, row.password_hash);
    if (!matched) return res.status(401).json({ error: 'Invalid credentials' });

    const token = issueToken(row, remember === true);
    return res.json({
      token,
      user: {
        id: row.id,
        email: row.email,
        name: row.name || '',
        role: row.role,
        status: row.status,
      },
    });
  });
});

router.get('/me', authMiddleware, (req, res) => {
  return res.json({ user: req.user });
});

router.get('/users', authMiddleware, requireRoles('superadmin'), (req, res) => {
  db.all(
    `SELECT id, email, name, role, status, approved_at, rejected_at, created_at, updated_at
     FROM users
     ORDER BY
       CASE status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END,
       created_at DESC`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      return res.json(rows || []);
    }
  );
});

router.post('/users/:id/approve', authMiddleware, requireRoles('superadmin'), (req, res) => {
  const { id } = req.params;
  const { role = 'user' } = req.body;
  const normalizedRole = ['user', 'admin', 'superadmin'].includes(role) ? role : 'user';

  db.run(
    `UPDATE users
     SET status = 'approved',
         role = ?,
         approved_at = CURRENT_TIMESTAMP,
         approved_by = ?,
         rejected_at = NULL,
         rejected_by = NULL,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [normalizedRole, req.user.id, id],
    function onApprove(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'User not found' });
      return res.json({ message: 'User approved successfully' });
    }
  );
});

router.post('/users/:id/reject', authMiddleware, requireRoles('superadmin'), (req, res) => {
  const { id } = req.params;

  db.run(
    `UPDATE users
     SET status = 'rejected',
         rejected_at = CURRENT_TIMESTAMP,
         rejected_by = ?,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [req.user.id, id],
    function onReject(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'User not found' });
      return res.json({ message: 'User rejected successfully' });
    }
  );
});

router.put('/users/:id/role', authMiddleware, requireRoles('superadmin'), (req, res) => {
  const { id } = req.params;
  const { role } = req.body;

  if (!['user', 'admin', 'superadmin'].includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }

  db.run(
    `UPDATE users
     SET role = ?, updated_at = CURRENT_TIMESTAMP
     WHERE id = ? AND status = 'approved'`,
    [role, id],
    function onUpdate(err) {
      if (err) return res.status(500).json({ error: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'Approved user not found' });
      return res.json({ message: 'Role updated successfully' });
    }
  );
});

module.exports = router;
