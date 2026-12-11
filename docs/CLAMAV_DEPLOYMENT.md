# ClamAV deployment for Qayyum API

Book uploads are fail-closed. Both `POST /api/catalog/submissions` and
`POST /api/files` require a reachable ClamAV daemon and an explicit
`stream: OK` response before a file is written to private storage.

## Docker Compose

1. Create a local `.env` file with the API's existing required settings:
   `DATABASE_URL` and a strong `JWT_SECRET`. Set `PGSSL=true` and
   `SUPABASE_CA_CERT` when the database requires verified TLS.
2. Start the stack with:

   ```sh
   docker compose -f compose.clamav.yml up -d --build
   ```

3. Wait for the ClamAV health check and then verify `GET /api/ready`.
   Readiness is false unless the database, durable private storage, and
   ClamAV version probe all succeed.

ClamAV's TCP port is exposed only to the Compose network; it is not published
to the host. The Compose example caps uploads at 20 MiB to stay below common
ClamAV stream defaults. If you raise `MAX_UPLOAD_BYTES`, configure clamd's
`StreamMaxLength`, `MaxFileSize`, and `MaxScanSize` above that limit (including
archive expansion headroom), then test a file at the configured maximum.
Keep clamd private in any other deployment as well.

## Other container platforms

Deploy a ClamAV daemon as a separate private-network service and configure the
API service with:

- `CLAMAV_HOST`: private DNS/service name for clamd
- `CLAMAV_PORT`: clamd TCP port (normally `3310`)
- `CLAMAV_TIMEOUT_MS`: bounded scan timeout (defaults to 15000)

Do not expose clamd publicly. Do not set these variables to an internet-facing
host. Keep the API's existing private durable-storage configuration.

The application does not change production secrets or service topology by
itself. Uploads remain unavailable until the scanner is actually deployed,
reachable, and passes `/api/ready`.

## Fail-closed behavior

- Clean: store privately and record scanner name, version, and scan time.
- Infected: reject with HTTP 422; do not store the submitted bytes.
- Missing scanner, timeout, malformed response, or connection error: reject
  with HTTP 503; do not store the submitted bytes.
- Rights review remains a separate owner-controlled step. A clean malware
  result never grants permission to read or distribute a copyrighted work.
- Existing records previously marked clean are reset to pending by migration
  `034_clamav_scan_audit.sql`, because they were not checked by this scanner.

CI builds the API Docker image and runs scanner protocol, failure-mode, and upload-route contract tests on this feature branch and on pull requests into the service branch.
