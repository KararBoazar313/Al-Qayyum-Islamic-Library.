import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { scanWithClamAV } from '../server/src/clamav-scanner.js';

async function fakeClam(response, { delayMs = 0, closeEarly = false } = {}) {
  const server = net.createServer(socket => {
    let pending = Buffer.alloc(0);
    let headerSeen = false;
    socket.on('data', chunk => {
      pending = Buffer.concat([pending, chunk]);
      if (!headerSeen) {
        const header = Buffer.from('zINSTREAM\0');
        if (pending.length < header.length) return;
        assert.equal(pending.subarray(0, header.length).toString('ascii'), header.toString('ascii'));
        pending = pending.subarray(header.length);
        headerSeen = true;
      }
      while (pending.length >= 4) {
        const size = pending.readUInt32BE(0);
        if (pending.length < 4 + size) return;
        pending = pending.subarray(4 + size);
        if (size === 0) {
          if (closeEarly) return socket.destroy();
          setTimeout(() => socket.end(Buffer.from(response + '\0')), delayMs);
          return;
        }
      }
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return { server, host: '127.0.0.1', port: server.address().port, close: () => new Promise(resolve => server.close(resolve)) };
}

test('ClamAV accepts a clean stream', async () => {
  const fake = await fakeClam('stream: OK');
  try {
    const result = await scanWithClamAV(Buffer.from('%PDF-test'), { host: fake.host, port: fake.port });
    assert.equal(result.status, 'clean');
    assert.equal(result.engine, 'clamav');
  } finally { await fake.close(); }
});

test('ClamAV rejects an infected stream', async () => {
  const fake = await fakeClam('stream: Eicar-Test-Signature FOUND');
  try {
    await assert.rejects(
      scanWithClamAV(Buffer.from('%PDF-test'), { host: fake.host, port: fake.port }),
      error => error.code === 'clamav_infected_file_rejected' && error.status === 422
    );
  } finally { await fake.close(); }
});

test('ClamAV protocol errors are not treated as clean', async () => {
  const fake = await fakeClam('stream: ERROR');
  try {
    await assert.rejects(
      scanWithClamAV(Buffer.from('%PDF-test'), { host: fake.host, port: fake.port }),
      error => error.code === 'clamav_scan_error'
    );
  } finally { await fake.close(); }
});

test('missing scanner configuration fails closed', async () => {
  await assert.rejects(
    scanWithClamAV(Buffer.from('%PDF-test'), { host: '', port: 3310 }),
    error => error.code === 'clamav_not_configured' && error.status === 503
  );
});

test('oversized payload is rejected before connecting', async () => {
  await assert.rejects(
    scanWithClamAV(Buffer.alloc(10), { host: '127.0.0.1', port: 1, maxBytes: 9 }),
    error => error.code === 'clamav_upload_size_limit_exceeded' && error.status === 413
  );
});

test('scanner timeout fails closed', async () => {
  const fake = await fakeClam('stream: OK', { delayMs: 200 });
  try {
    await assert.rejects(
      scanWithClamAV(Buffer.from('%PDF-test'), { host: fake.host, port: fake.port, timeoutMs: 100 }),
      error => error.code === 'clamav_timeout'
    );
  } finally { await fake.close(); }
});

test('unexpected connection close fails closed', async () => {
  const fake = await fakeClam('stream: OK', { closeEarly: true });
  try {
    await assert.rejects(
      scanWithClamAV(Buffer.from('%PDF-test'), { host: fake.host, port: fake.port }),
      error => error.code === 'clamav_connection_closed_without_verdict'
    );
  } finally { await fake.close(); }
});

test('connection refusal fails closed as unavailable', async () => {
  const fake = await fakeClam('stream: OK');
  await fake.close();
  await assert.rejects(
    scanWithClamAV(Buffer.from('%PDF-test'), { host: fake.host, port: fake.port, timeoutMs: 1000 }),
    error => error.code === 'clamav_unavailable' || error.code === 'clamav_connection_closed_without_verdict'
  );
});

test('invalid configured size ceiling fails closed', async () => {
  await assert.rejects(
    scanWithClamAV(Buffer.from('%PDF-test'), { host: '127.0.0.1', port: 1, maxBytes: Number.NaN }),
    error => error.code === 'clamav_invalid_size_configuration'
  );
});

test('non-canonical OK-like text is not accepted as a clean verdict', async () => {
  const fake = await fakeClam('untrusted proxy says OK');
  try {
    await assert.rejects(
      scanWithClamAV(Buffer.from('%PDF-test'), { host: fake.host, port: fake.port }),
      error => error.code === 'clamav_scan_error'
    );
  } finally { await fake.close(); }
});
