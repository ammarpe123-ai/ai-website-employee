# Security model

## MVP guarantees

- Read-only HTTP GET requests; no form submission, login, write API, or site mutation.
- HTTPS/HTTP URLs only.
- Reject URL credentials and non-public destinations, including loopback, private, link-local, and reserved IP ranges.
- Re-check DNS resolution at connection time where supported; defend against redirects to forbidden destinations.
- Same-origin crawling only.
- Bounded page count, response bytes, redirect count, concurrency, and total runtime.
- Conservative request pacing and robots.txt awareness.
- Treat all remote HTML as untrusted input; never execute downloaded scripts.

## Future repair safety gates

No repair feature may be enabled until all are implemented:
1. Verified backup/checkpoint.
2. Isolated staging environment or reproducible snapshot.
3. Explicit change plan and bounded file/database scope.
4. Automated unit, integration, and critical-path regression tests.
5. Human approval for production deployment and all high-risk operations.
6. Health checks after deployment and automatic rollback on regression.
7. Audit log with actor, timestamp, diff, test evidence, and rollback reference.

Payment flows, customer data, authentication, databases, infrastructure, and security-sensitive configuration require human review. The system must never claim zero risk or perfect autonomy.
