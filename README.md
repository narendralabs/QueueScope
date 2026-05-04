# QueueScope

QueueScope is a self-hosted BullMQ observability and control panel. Connect it to Redis and it gives your team queue discovery, job inspection, retry/promote/remove controls, pause/resume controls, metrics, and an audit trail.

> Current status: `v0.1.0-alpha`. The core MVP is usable for local and internal environments, but you should review the security notes before exposing it to a shared network.

## Screenshots

![QueueScope dashboard preview](docs/screenshots/dashboard-preview.svg)

## Architecture

```text
React/Vite dashboard
  -> shared Zod contracts (@queuescope/schemas)
  -> NestJS API
  -> BullMQ + Redis for live queue/job control
  -> Prisma + PostgreSQL for users, Redis connections, audit logs, and future filters/snapshots
```

## Run In 2 Minutes

Requirements:

- Docker with Docker Compose

```bash
cp .env.example .env
docker compose up
```

Then open `http://localhost:5173`.

Default seeded login:

```text
admin@queuescope.local / queuescope
```

The Docker setup starts:

- Web dashboard on `localhost:5173`
- API on `localhost:4000`
- PostgreSQL on host port `5433`
- Redis on host port `6380`

## Integrating With Your BullMQ App

Run QueueScope as a separate service next to your existing BullMQ API/workers and point it at the same Redis instance.

```env
REDIS_URL=redis://your-redis-host:6379
BULLMQ_PREFIX=bull
READ_ONLY_MODE=false
```

Most BullMQ apps use the default prefix:

```ts
new Queue("email", {
  connection: { host: "localhost", port: 6379 }
});
```

QueueScope discovers queues from Redis keys like:

```text
<BULLMQ_PREFIX>:<queueName>:id
```

If your app uses a custom BullMQ prefix, set `BULLMQ_PREFIX` to the same value:

```ts
new Queue("email", {
  prefix: "tenant-a",
  connection: { host: "localhost", port: 6379 }
});
```

```env
BULLMQ_PREFIX=tenant-a
```

No code changes are required in your BullMQ app when QueueScope can reach the same Redis instance and uses the same prefix.

## Local Development

Requirements:

- Node.js 22+
- pnpm through Corepack
- PostgreSQL
- Redis

```bash
corepack enable
pnpm install
cp .env.example .env
pnpm --filter @queuescope/api prisma:generate
pnpm --filter @queuescope/api prisma:push
pnpm --filter @queuescope/api seed
pnpm dev
```

Seed demo BullMQ jobs when Redis is empty:

```bash
pnpm --filter @queuescope/api demo:queue
```

## Local App With Existing Docker Database

If you already run Postgres and Redis through tools like Devilbox, Docker, or Adminer, point `.env` at those services and run the app directly.

```env
POSTGRES_URL=postgresql://postgres:postgres@localhost:5432/queuescope
REDIS_URL=redis://localhost:6379
BULLMQ_PREFIX=bull
JWT_SECRET=replace-with-a-long-random-secret
READ_ONLY_MODE=false
API_PORT=4000
WEB_PORT=5173
SEED_USER_EMAIL=admin@queuescope.local
SEED_USER_PASSWORD=queuescope
SNAPSHOT_JOBS=false
```

Prepare the database:

```bash
pnpm --filter @queuescope/api prisma:generate
pnpm --filter @queuescope/api prisma:push
pnpm --filter @queuescope/api seed
```

Run the app:

```bash
pnpm dev
```

## Features

- Discover BullMQ queues from Redis
- Inspect waiting, active, completed, failed, delayed, and paused jobs
- View payloads, return values, stack traces, timestamps, and attempts
- Create jobs with JSON payloads
- Retry failed jobs
- Retry with edited payload through the API and dashboard
- Promote delayed jobs
- Remove jobs
- Bulk retry, promote, and remove selected jobs
- Pause and resume queues
- View queue metrics and state counts
- View queue health cards and recent metric snapshots
- Record audit logs for destructive/control actions
- Filter the audit log by action and job ID
- See the user behind audited actions
- Share Zod schemas between API and web
- Manage saved Redis connection records
- Activate, test, and delete Redis connections
- Support custom BullMQ key prefixes with `BULLMQ_PREFIX`
- Save and reapply queue/state/search filters
- Copy and download job payload JSON
- Enforce read-only mode with `READ_ONLY_MODE=true`
- Include basic `admin`, `operator`, and `viewer` roles

## Current Status

Implemented in this alpha:

- Auth with seeded admin user and JWT guard
- Queue discovery using BullMQ Redis keys
- Queue metrics, pause, and resume
- Create jobs from the dashboard and API
- Job list/detail by state
- Retry, retry with edited payload, promote, and remove
- Audit log persistence
- Actor email in audit history
- Shared schema package
- Docker Compose and local development flow
- Configurable BullMQ queue prefix
- Active Redis connection switching and connection health checks
- Server-enforced read-only mode
- Basic RBAC in the JWT session
- Saved filters
- Full audit view with filters
- Queue health cards and lightweight queue snapshots
- Bulk selected-job operations
- Payload copy/download tools
- CI for lint, build, and release checks

Not implemented yet:

- Worker heartbeat dashboard
- QueueEvents-based historical snapshots
- User management UI for creating non-admin users
- Production deployment manifests
- Full unit/integration test suite

## Security Notes

QueueScope can mutate production queues. Treat it like an operations console.

- Change `JWT_SECRET` before real use.
- Change `SEED_USER_EMAIL` and `SEED_USER_PASSWORD` before real use.
- Do not expose the API publicly without TLS, strong credentials, and network controls.
- Review Redis URLs before adding shared or production connections.
- Match `BULLMQ_PREFIX` to your existing BullMQ workers before mutating queues.
- Use `READ_ONLY_MODE=true` for production observation-only installs.
- Viewer users and read-only mode cannot mutate queues, jobs, or Redis connections.
- Audit logs are stored in Postgres, but they are not a replacement for infrastructure-level access logging.

## Scripts

```bash
pnpm dev       # run API and web in development mode
pnpm build     # type-check and build all workspaces
pnpm lint      # run TypeScript checks
pnpm test      # run repository release checks
pnpm check     # lint, build, and release checks
```

## Roadmap

- Add integration tests with Postgres and Redis services
- Add screenshots generated from the running dashboard
- Add user management UI for admin/operator/viewer accounts
- Add QueueEvents snapshot persistence
- Add worker heartbeat and throughput charts
- Add import/export for saved filters
- Add production deployment examples

## Why This Exists

BullMQ is excellent at running background work, but production teams need a narrow operational tool that can answer "what is happening right now?" and "who changed what?" without wiring a custom dashboard for every service. QueueScope keeps that surface self-hosted, typed, and close to the Redis queues it controls.

## License

MIT
