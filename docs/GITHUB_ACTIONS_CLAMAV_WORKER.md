# Zero-cost ClamAV worker design

## Decision

Do not run clamd inside the Railway API service. Railway's Free plan limits each service to 0.5 GB RAM, while ClamAV documents a 3 GiB minimum recommendation and substantially higher transient memory use while reloading signatures. The current API deployment has a 1 GB observed memory limit, so colocating clamd would put the API at risk.

Use a scheduled, ephemeral GitHub-hosted Actions runner as the scanner worker instead. This repository is public, and GitHub documents standard hosted runners for public repositories as free and unlimited; the current Ubuntu runner class provides 16 GB RAM. This avoids creating another Railway service or volume.

## Processing model

1. The API accepts only PDF/EPUB files up to 20 MiB, validates file signatures, and stores them only in private quarantine.
2. The database row starts with `scan_status='pending'`. It must never be treated as clean while waiting.
3. A scheduled workflow starts a temporary ClamAV daemon on a GitHub-hosted runner, confirms the daemon version, and polls a small bounded batch of pending file IDs from the API.
4. The worker downloads each file over HTTPS from an authenticated internal API route, checks the exact byte count and SHA-256 against database metadata, scans the bytes, and posts only the result and scanner version back.
5. The API marks a file `clean` only after a valid, authenticated callback for that exact file and checksum. Infected files become `infected`; unavailable, malformed, or failed scans remain non-readable and retryable.
6. Reading and distribution remain blocked unless scan status is clean and the separate owner-controlled rights review permits the requested access.

## Authentication and secrets

Use one randomly generated, high-entropy worker token, stored only as:
- Railway API variable: `QAYYUM_SCAN_WORKER_TOKEN`
- GitHub Actions repository secret: `QAYYUM_SCAN_WORKER_TOKEN`

Never put the token in workflow inputs, repository_dispatch payloads, logs, source code, or a URL. Compare tokens in constant time. Internal routes must return no file metadata or bytes without valid authentication. Do not send the token to the user or commit it.

The workflow needs only `contents: read`; it does not need a personal access token, repository write permission, or deployment permission.

## Availability and fail-closed behavior

- The API's Railway health endpoint should check only API/database/durable-storage health, not the ephemeral worker. A temporary GitHub Actions delay must not make Railway restart the API.
- The upload middleware, before Multer reads the body, must require a recent successful worker heartbeat. If the worker is stale or unconfigured, uploads return 503 before accepting file bytes.
- The worker updates its heartbeat only after ClamAV is healthy and its version probe succeeds.
- A missed schedule or failed run leaves files pending and unavailable. It must never promote a file to clean.
- Use one workflow concurrency group to prevent overlapping queue processors. Process a small bounded batch per run and cap retries.
- Keep the ClamAV TCP port private to the runner's service network. Never expose it publicly.
- Do not log filenames, file bytes, user details, tokens, signed URLs, or file contents.

## Implementation boundary

Implement and test this on an isolated feature branch only. Do not add Railway services, volumes, paid resources, production variables, or deploy anything as part of this work. Production secret setup and rollout require a separate explicit approval after all tests and review pass.

## Acceptance tests

- Missing/incorrect worker token cannot list, download, or complete a scan job.
- Stale/missing heartbeat blocks uploads before multipart parsing.
- Only pending/error jobs are offered to the worker; batch size and retries are bounded.
- File size and SHA-256 mismatch fail closed.
- A clean result requires an authenticated callback matching the exact file ID and checksum.
- Infected, timeout, malformed result, API outage, or worker crash never yields clean.
- Existing reading and rights-review routes continue to require clean scan status and independent rights approval.
- A worker outage does not fail the Railway API health check.
- Integration test exercises a real ClamAV daemon on the ephemeral runner.
