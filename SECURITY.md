# Security Policy

QueueScope is an operations console for BullMQ queues. It can pause queues, retry jobs, remove jobs, and edit payloads before retrying. Treat access to QueueScope as privileged access.

## Supported Versions

QueueScope is currently in `v0.1.0-alpha`. Security fixes are handled on the `main` branch until stable releases begin.

## Before Production Use

- Replace `JWT_SECRET` with a long random value.
- Replace the seeded admin email and password.
- Run behind TLS.
- Restrict network access to trusted operators.
- Avoid exposing Redis, Postgres, or the API directly to the public internet.
- Review audit logs regularly.

## Reporting a Vulnerability

Please do not open a public issue for sensitive security reports. Contact the maintainer privately with:

- Affected version or commit
- Clear reproduction steps
- Impact
- Suggested fix, if known

The maintainer should acknowledge the report before publishing details.
