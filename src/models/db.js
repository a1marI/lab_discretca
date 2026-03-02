const db = {
  books: [
    { id: 1, title: 'War and Peace', authorId: 1, year: 1869, genre: 'novel', status: 'available' },
    { id: 2, title: 'Crime and Punishment', authorId: 2, year: 1866, genre: 'novel', status: 'borrowed' }
  ],
  authors: [
    { id: 1, name: 'Leo Tolstoy', birthYear: 1828 },
    { id: 2, name: 'Fyodor Dostoevsky', birthYear: 1821 }
  ],
  patrons: [
    { id: 1, name: 'Ivan Petrov', email: 'ivan@example.com', cardNumber: '12345' }
  ],
  loans: [
    { id: 1, bookId: 2, patronId: 1, loanDate: '2026-02-20', dueDate: '2026-03-20', returned: false }
  ],
  counters: {
    books: 3,
    authors: 3,
    patrons: 2,
    loans: 2
  },
  idempotency: new Map()
};

module.exports = db;
