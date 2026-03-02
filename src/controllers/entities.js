const { createCrudController } = require('./crudFactory');
const db = require('../models/db');
const ALLOWED_BOOK_STATUSES = new Set(['available', 'borrowed', 'reserved']);

function parseInclude(req) {
  const raw = req?.query?.include;
  if (!raw) {
    return new Set();
  }

  return new Set(
    String(raw)
      .split(',')
      .map((token) => token.trim())
      .filter(Boolean)
  );
}

function ensureAuthorExists(body, db) {
  if (body.authorId === undefined) {
    return null;
  }
  const author = db.authors.find((row) => row.id === Number(body.authorId));
  if (!author) {
    return 'authorId does not exist';
  }
  return null;
}

function ensureLoanLinksExist(body, db) {
  if (body.bookId !== undefined) {
    const book = db.books.find((row) => row.id === Number(body.bookId));
    if (!book) {
      return 'bookId does not exist';
    }
  }
  if (body.patronId !== undefined) {
    const patron = db.patrons.find((row) => row.id === Number(body.patronId));
    if (!patron) {
      return 'patronId does not exist';
    }
  }
  return null;
}

const authorsController = createCrudController({
  entity: 'authors',
  requiredFields: ['name']
});

const patronsController = createCrudController({
  entity: 'patrons',
  requiredFields: ['name', 'email', 'cardNumber']
});

const loansController = createCrudController({
  entity: 'loans',
  requiredFields: ['bookId', 'patronId', 'loanDate', 'dueDate'],
  beforeCreate: ensureLoanLinksExist,
  beforeUpdate: ensureLoanLinksExist,
  serialize: (loan, req) => {
    const include = parseInclude(req);
    const output = { ...loan };

    if (include.has('book')) {
      output.book = db.books.find((row) => row.id === Number(loan.bookId)) || null;
    }
    if (include.has('patron')) {
      output.patron = db.patrons.find((row) => row.id === Number(loan.patronId)) || null;
    }

    return output;
  }
});

const booksV1Controller = createCrudController({
  entity: 'books',
  requiredFields: ['title', 'authorId'],
  beforeCreate: ensureAuthorExists,
  beforeUpdate: ensureAuthorExists,
  serialize: (book) => ({
    id: book.id,
    title: book.title,
    authorId: book.authorId,
    year: book.year,
    genre: book.genre
  })
});

const booksV2Controller = createCrudController({
  entity: 'books',
  requiredFields: ['title', 'authorId'],
  beforeCreate: (body, db) => {
    const authorError = ensureAuthorExists(body, db);
    if (authorError) {
      return authorError;
    }
    if (!body.status) {
      body.status = 'available';
    } else if (!ALLOWED_BOOK_STATUSES.has(body.status)) {
      return 'status must be one of: available, borrowed, reserved';
    }
    return null;
  },
  beforeUpdate: (body, db) => {
    const authorError = ensureAuthorExists(body, db);
    if (authorError) {
      return authorError;
    }
    if (body.status !== undefined && !ALLOWED_BOOK_STATUSES.has(body.status)) {
      return 'status must be one of: available, borrowed, reserved';
    }
    return null;
  },
  listFilter: (books, query) => {
    let output = books;
    if (query.genre) {
      output = output.filter((b) => b.genre === query.genre);
    }
    if (query.status) {
      output = output.filter((b) => b.status === query.status);
    }
    return output;
  },
  serialize: (book, req) => {
    const include = parseInclude(req);
    const output = {
      id: book.id,
      title: book.title,
      authorId: book.authorId,
      year: book.year,
      genre: book.genre,
      status: book.status || 'available'
    };

    if (include.has('author')) {
      output.author = db.authors.find((row) => row.id === Number(book.authorId)) || null;
    }

    return output;
  }
});

module.exports = {
  authorsController,
  patronsController,
  loansController,
  booksV1Controller,
  booksV2Controller
};
