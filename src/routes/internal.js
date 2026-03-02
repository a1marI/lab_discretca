const express = require('express');
const db = require('../models/db');
const { internalAuthMiddleware } = require('../middleware/internalAuth');

const router = express.Router();

router.get('/v1/stats', internalAuthMiddleware, (req, res) => {
  const now = new Date().toISOString().slice(0, 10);
  const overdueLoans = db.loans.filter((loan) => !loan.returned && loan.dueDate < now).length;

  return res.json({
    generatedAt: new Date().toISOString(),
    counters: {
      books: db.books.length,
      authors: db.authors.length,
      patrons: db.patrons.length,
      loans: db.loans.length
    },
    overdueLoans
  });
});

module.exports = router;
