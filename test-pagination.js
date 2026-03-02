const http = require('http');

const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJhZG1pbiIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTc3MjQxODI5NywiZXhwIjoxNzcyNDI1NDk3fQ.UoMYRTsjtZjJB-h0KNuwRoK9tvBq-zQWVKHejaYgc7E';

const options = {
  hostname: 'localhost',
  port: 3001,
  path: '/api/v1/books?page=1&limit=5',
  method: 'GET',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
};

const req = http.request(options, (res) => {
  console.log('STATUS:', res.statusCode);
  console.log('HEADERS:');
  for (const [key, value] of Object.entries(res.headers)) {
    if (key.includes('pagination') || key.includes('limit') || key.includes('x-')) {
      console.log(`  ${key}: ${value}`);
    }
  }
  
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    console.log('BODY:', data);
  });
});

req.on('error', (e) => console.error('ERROR:', e.message));
req.end();
