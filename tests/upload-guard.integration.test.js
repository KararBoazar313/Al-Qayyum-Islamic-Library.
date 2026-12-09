import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHmac } from 'node:crypto';

// Import the API without a database so the test exercises the real Express middleware
// chain while keeping all requests and data local to this test process.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = '';
process.env.JWT_SECRET = 'test-only-upload-guard-secret-with-more-than-32-characters';
const { app } = await import('../server/src/index.js');

function signTestToken() {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({
    sub: '00000000-0000-4000-8000-000000000001',
    account_type: 'member',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 120
  });
  const input = `${header}.${payload}`;
  const signature = createHmac('sha256', process.env.JWT_SECRET).update(input).digest('base64url');
  return `${input}.${signature}`;
}

test('production upload guard rejects book uploads before Multer on both routes', async () => {
  const server = createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  const token = signTestToken();
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';

  try {
    for (const route of ['/api/catalog/submissions', '/api/files']) {
      const form = new FormData();
      form.append('file', new Blob(['untrusted upload probe'], { type: 'application/pdf' }), 'probe.pdf');

      const response = await fetch(`http://127.0.0.1:${address.port}${route}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form
      });

      assert.equal(response.status, 503, `${route} must fail closed in production`);
      assert.deepEqual(await response.json(), {
        error: 'secure_file_scanner_unavailable',
        message: 'Book uploads are temporarily disabled because the malware scanner is unavailable.'
      });
    }
  } finally {
    process.env.NODE_ENV = previousEnvironment;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
