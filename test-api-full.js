const http = require('http');

// Токен из предыдущего запроса
const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhZG1pbiIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc3MjQxODI5NywiZXhwIjoxNzcyNDI1NDk3fQ.UoMYRTsjtZjJB-h0KNuwRoK9tvBq-zQWVKHejaYgc7E';

function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, headers: res.headers, body: data });
        }
      });
    });
    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function testAPI() {
  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };
  
  console.log('=== Books (v1) ===');
  const books = await makeRequest({
    hostname: 'localhost', port: 3001, path: '/api/v1/books?page=1&limit=2', method: 'GET', headers
  });
  console.log('Status:', books.status);
  console.log('Data:', JSON.stringify(books.body, null, 2));
  console.log('Pagination:', books.headers['x-pagination']);
  
  console.log('\n=== Authors (v1) ===');
  const authors = await makeRequest({
    hostname: 'localhost', port: 3001, path: '/api/v1/authors?page=1&limit=2', method: 'GET', headers
  });
  console.log('Status:', authors.status);
  console.log('Data:', JSON.stringify(authors.body, null, 2));
  
  console.log('\n=== Create Book ===');
  const newBook = await makeRequest({
    hostname: 'localhost', port: 3001, path: '/api/v1/books', method: 'POST', headers
  }, JSON.stringify({
    title: 'Тестовая книга',
    author: 'Тестовый автор',
    year: 2024
  }));
  console.log('Status:', newBook.status);
  console.log('Data:', JSON.stringify(newBook.body, null, 2));
  
  console.log('\n=== Idempotency Test ===');
  const idempotencyKey = 'test-key-' + Date.now();
  const book1 = await makeRequest({
    hostname: 'localhost', port: 3001, path: '/api/v1/books', method: 'POST', headers,
    headers: { ...headers, 'Idempotency-Key': idempotencyKey }
  }, JSON.stringify({ title: 'Идемпотентная книга', author: 'Автор', year: 2024 }));
  console.log('Book 1 ID:', book1.body?.id);
  
  const book2 = await makeRequest({
    hostname: 'localhost', port: 3001, path: '/api/v1/books', method: 'POST', headers,
    headers: { ...headers, 'Idempotency-Key': idempotencyKey }
  }, JSON.stringify({ title: 'Идемпотентная книга', author: 'Автор', year: 2024 }));
  console.log('Book 2 ID:', book2.body?.id);
  console.log('Same ID:', book1.body?.id === book2.body?.id ? 'YES ✓' : 'NO ✗');
}

testAPI().catch(console.error);
