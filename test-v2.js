const http = require('http');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhZG1pbiIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc3MjQxODI5NywiZXhwIjoxNzcyNDI1NDk3fQ.UoMYRTsjtZjJB-h0KNuwRoK9tvBq-zQWVKHejaYgc7E';

// Тест v2 с фильтрами
const options = {
  hostname: 'localhost',
  port: 3001,
  path: '/api/v2/books?page=1&limit=5&genre=novel&status=available&includeAuthor=true',
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
};

const req = http.request(options, (res) => {
  console.log('STATUS:', res.statusCode);
  
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    console.log('BODY:', data);
  });
});

req.on('error', (e) => console.error('ERROR:', e.message));
req.end();
