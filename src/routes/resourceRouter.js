const express = require('express');

function makeResourceRouter(controller) {
  const router = express.Router();

  router.get('/', controller.list);
  router.get('/:id', controller.getById);
  router.post('/', controller.create);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.remove);

  return router;
}

module.exports = { makeResourceRouter };
