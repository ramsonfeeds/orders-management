const express = require('express');
const router = express.Router();
const Dashboard = require('../models/Dashboard');

router.get('/stats', (req, res) => {
  Dashboard.getStats((err, stats) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(stats);
  });
});

router.get('/bag-shortages', (req, res) => {
  Dashboard.getBagShortageWarnings((err, warnings) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(warnings);
  });
});

router.post('/recalculate-shortages', (req, res) => {
  Dashboard.getBagShortageWarnings((err, warnings) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ recalculated: true, warnings });
  });
});

module.exports = router;