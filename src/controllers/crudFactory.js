const db = require('../models/db');

function toInt(value) {
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
}

function createCrudController(options) {
  const {
    entity,
    requiredFields = [],
    beforeCreate,
    beforeUpdate,
    serialize = (item) => item,
    listFilter
  } = options;

  function parsePagination(query) {
    const hasPage = query.page !== undefined;
    const hasLimit = query.limit !== undefined;
    if (!hasPage && !hasLimit) {
      return { enabled: false };
    }

    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);

    if (!Number.isInteger(page) || page < 1) {
      return { error: 'page must be a positive integer' };
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return { error: 'limit must be an integer between 1 and 100' };
    }

    return { enabled: true, page, limit };
  }

  function list(req, res) {
    const collection = db[entity];
    const filtered = listFilter ? listFilter(collection, req.query) : collection;
    const pagination = parsePagination(req.query);

    if (pagination.error) {
      return res.status(400).json({ error: pagination.error });
    }

    let output = filtered;
    if (pagination.enabled) {
      const total = filtered.length;
      const totalPages = Math.ceil(total / pagination.limit);
      const offset = (pagination.page - 1) * pagination.limit;
      output = filtered.slice(offset, offset + pagination.limit);

      res.setHeader('X-Pagination-Page', String(pagination.page));
      res.setHeader('X-Pagination-Limit', String(pagination.limit));
      res.setHeader('X-Pagination-Total', String(total));
      res.setHeader('X-Pagination-Total-Pages', String(totalPages));
    }

    return res.json(output.map((item) => serialize(item, req)));
  }

  function getById(req, res) {
    const id = toInt(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid id' });
    }

    const item = db[entity].find((row) => row.id === id);
    if (!item) {
      return res.status(404).json({ error: `${entity.slice(0, -1)} not found` });
    }
    return res.json(serialize(item, req));
  }

  function create(req, res) {
    const body = req.body || {};
    const missing = requiredFields.filter((field) => body[field] === undefined || body[field] === null || body[field] === '');
    if (missing.length > 0) {
      return res.status(400).json({ error: `Missing fields: ${missing.join(', ')}` });
    }

    if (beforeCreate) {
      const error = beforeCreate(body, db);
      if (error) {
        return res.status(400).json({ error });
      }
    }

    const nextId = db.counters[entity];
    db.counters[entity] += 1;

    const newItem = { id: nextId, ...body };
    db[entity].push(newItem);
    return res.status(201).json(serialize(newItem, req));
  }

  function update(req, res) {
    const id = toInt(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid id' });
    }

    const item = db[entity].find((row) => row.id === id);
    if (!item) {
      return res.status(404).json({ error: `${entity.slice(0, -1)} not found` });
    }

    if (beforeUpdate) {
      const error = beforeUpdate(req.body || {}, db, item);
      if (error) {
        return res.status(400).json({ error });
      }
    }

    Object.keys(req.body || {}).forEach((key) => {
      if (key !== 'id') {
        item[key] = req.body[key];
      }
    });

    return res.json(serialize(item, req));
  }

  function remove(req, res) {
    const id = toInt(req.params.id);
    if (!id) {
      return res.status(400).json({ error: 'Invalid id' });
    }

    const idx = db[entity].findIndex((row) => row.id === id);
    if (idx === -1) {
      return res.status(404).json({ error: `${entity.slice(0, -1)} not found` });
    }

    db[entity].splice(idx, 1);
    return res.status(204).send();
  }

  return { list, getById, create, update, remove };
}

module.exports = { createCrudController };
