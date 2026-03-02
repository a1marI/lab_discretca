const express = require('express');

const { login } = require('../controllers/authController');
const {
  authorsController,
  patronsController,
  loansController,
  booksV2Controller
} = require('../controllers/entities');
const { makeResourceRouter } = require('./resourceRouter');

const router = express.Router();

router.post('/auth/login', login);
router.use('/books', makeResourceRouter(booksV2Controller));
router.use('/authors', makeResourceRouter(authorsController));
router.use('/patrons', makeResourceRouter(patronsController));
router.use('/loans', makeResourceRouter(loansController));

module.exports = router;
