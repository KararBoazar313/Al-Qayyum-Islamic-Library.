import net from 'node:net';

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_BYTES = 20 * 1024 * 1024;

function scannerError(code, status = 503) {
  return Object.assign(new Error(code), { code, status });
}

function writeSocket(socket, chunk) {
  return new Promise((resolve, reject) => {
    socket.write(chunk, error => error ? reject(error) : resolve());
  });
}

export async function scanWithClamAV(buffer, options = {}) {
  const host = options.host ?? process.env.CLAMAV_HOST;
  const port = Number(options.port ?? process.env.CLAMAV_PORT ?? 3310);
  const timeoutMs = Number(options.timeoutMs ?? process.env.CLAMAV_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);
  const maxBytes = Number(options.maxBytes ?? process.env.CLAMAV_MAX_BYTES ?? DEFAULT_MAX_BYTES);

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw scannerError('invalid_scan_payload', 400);
  }
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw scannerError('clamav_invalid_size_configuration', 503);
  }
  if (buffer.length > maxBytes) {
    throw scannerError('clamav_upload_size_limit_exceeded', 413);
  }
  if (typeof host !== 'string' || !host.trim() || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw scannerError('clamav_not_configured', 503);
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs < 100 || timeoutMs > 120_000) {
    throw scannerError('clamav_invalid_timeout_configuration', 503);
  }

  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: host.trim(), port });
    let settled = false;
    let response = Buffer.alloc(0);

    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      if (error) reject(error);
      else resolve(result);
    };

    socket.setTimeout(timeoutMs, () => finish(scannerError('clamav_timeout', 503)));
    socket.on('error', () => finish(scannerError('clamav_unavailable', 503)));
    socket.on('close', () => {
      if (!settled) finish(scannerError('clamav_connection_closed_without_verdict', 502));
    });
    socket.on('data', chunk => {
      response = Buffer.concat([response, chunk]);
      if (response.length > 4096) return finish(scannerError('clamav_response_too_large', 502));
      const end = response.indexOf(0);
      if (end < 0) return;
      const verdict = response.subarray(0, end).toString('utf8').trim();
      if (/^stream:\\s*OK$/i.test(verdict)) return finish(null, { status: 'clean', engine: 'clamav', verdict });
      if (/^stream:\\s*.+\\s+FOUND$/i.test(verdict)) return finish(scannerError('clamav_infected_file_rejected', 422));
      finish(scannerError('clamav_scan_error', 502));
    });

    socket.once('connect', async () => {
      try {
        await writeSocket(socket, Buffer.from('zINSTREAM\0', 'ascii'));
        const chunkSize = 64 * 1024;
        for (let offset = 0; offset < buffer.length; offset += chunkSize) {
          const chunk = buffer.subarray(offset, Math.min(offset + chunkSize, buffer.length));
          const size = Buffer.allocUnsafe(4);
          size.writeUInt32BE(chunk.length, 0);
          await writeSocket(socket, size);
          await writeSocket(socket, chunk);
        }
        await writeSocket(socket, Buffer.alloc(4));
      } catch {
        finish(scannerError('clamav_stream_failed', 503));
      }
    });
  });
}
,'i').test(verdict)) return finish(null, { status: 'clean', engine: 'clamav', verdict });
      if (/^stream:\\s*.+\\s+FOUND$/i.test(verdict)) return finish(scannerError('clamav_infected_file_rejected', 422));
      finish(scannerError('clamav_scan_error', 502));
    });

    socket.once('connect', async () => {
      try {
        await writeSocket(socket, Buffer.from('zINSTREAM\0', 'ascii'));
        const chunkSize = 64 * 1024;
        for (let offset = 0; offset < buffer.length; offset += chunkSize) {
          const chunk = buffer.subarray(offset, Math.min(offset + chunkSize, buffer.length));
          const size = Buffer.allocUnsafe(4);
          size.writeUInt32BE(chunk.length, 0);
          await writeSocket(socket, size);
          await writeSocket(socket, chunk);
        }
        await writeSocket(socket, Buffer.alloc(4));
      } catch {
        finish(scannerError('clamav_stream_failed', 503));
      }
    });
  });
}
,'i').test(verdict)) return finish(scannerError('clamav_infected_file_rejected', 422));
      finish(scannerError('clamav_scan_error', 502));
    });

    socket.once('connect', async () => {
      try {
        await writeSocket(socket, Buffer.from('zINSTREAM\0', 'ascii'));
        const chunkSize = 64 * 1024;
        for (let offset = 0; offset < buffer.length; offset += chunkSize) {
          const chunk = buffer.subarray(offset, Math.min(offset + chunkSize, buffer.length));
          const size = Buffer.allocUnsafe(4);
          size.writeUInt32BE(chunk.length, 0);
          await writeSocket(socket, size);
          await writeSocket(socket, chunk);
        }
        await writeSocket(socket, Buffer.alloc(4));
      } catch {
        finish(scannerError('clamav_stream_failed', 503));
      }
    });
  });
}
,'i').test(verdict)) return finish(null, { status: 'clean', engine: 'clamav', verdict });
      if (/^stream:\\s*.+\\s+FOUND$/i.test(verdict)) return finish(scannerError('clamav_infected_file_rejected', 422));
      finish(scannerError('clamav_scan_error', 502));
    });

    socket.once('connect', async () => {
      try {
        await writeSocket(socket, Buffer.from('zINSTREAM\0', 'ascii'));
        const chunkSize = 64 * 1024;
        for (let offset = 0; offset < buffer.length; offset += chunkSize) {
          const chunk = buffer.subarray(offset, Math.min(offset + chunkSize, buffer.length));
          const size = Buffer.allocUnsafe(4);
          size.writeUInt32BE(chunk.length, 0);
          await writeSocket(socket, size);
          await writeSocket(socket, chunk);
        }
        await writeSocket(socket, Buffer.alloc(4));
      } catch {
        finish(scannerError('clamav_stream_failed', 503));
      }
    });
  });
}
