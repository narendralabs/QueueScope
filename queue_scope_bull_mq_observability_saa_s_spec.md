# QueueScope — BullMQ Observability + Control Panel

A self‑hosted developer tool that connects to existing Redis/BullMQ instances and provides deep visibility, control, and auditability for background jobs.

This document is a **build checklist** and **architecture spec** so AI-assisted development does not miss critical pieces.

Current implementation status: **v0.1.0-alpha**. The core dashboard, queue controls, job creation, saved filters, read-only mode, basic RBAC, audit filtering, and lightweight metric snapshots are implemented. Worker heartbeat, QueueEvents-based history, user management UI, and production deployment manifests remain roadmap items.

---

## Goals

- Plug into an existing Redis URL and instantly discover queues
- Inspect jobs, payloads, states, retries, delays
- Retry / promote / remove jobs safely
- View live metrics now, with worker health planned
- Provide audit logs for all actions
- Share Zod schemas between API and Web
- Clean modular monolith (NestJS) + React dashboard

---

## Monorepo Structure

```
apps/
  api/            # NestJS
  web/            # React + Vite
packages/
  schemas/        # Zod contracts shared FE/BE
docker-compose.yml
```

---

## Environment

### Required
- POSTGRES_URL=
- REDIS_URL=
- BULLMQ_PREFIX=bull
- JWT_SECRET=
- READ_ONLY_MODE=false

### Optional
- SNAPSHOT_JOBS=true  # store job history in DB

---

## Database Schema (Prisma)

### User
- id
- email
- passwordHash
- role
- createdAt

### RedisConnection
- id
- name
- url
- active
- createdAt

### AuditLog
- id
- userId
- action            # RETRY_JOB | REMOVE_JOB | PAUSE_QUEUE | etc
- queueName
- jobId
- payloadJson
- createdAt

### SavedFilter
- id
- userId
- name
- queueName
- filterJson

### QueueSnapshot
- id
- queueName
- counts
- createdAt

### JobSnapshot (optional)
- id
- queueName
- jobId
- state
- payloadJson
- attempts
- timestamp

---

## NestJS Modules

### AuthModule
- login
- JWT guard

### RedisModule
- create connection from RedisConnection
- expose BullMQ Queue/Worker/Events

### QueuesModule
- list queues
- pause/resume
- queue metrics

### JobsModule
- create job
- list jobs by state
- job detail
- retry
- promote delayed
- remove job

### MetricsModule (roadmap)
- counts per state
- worker heartbeat
- processed/failed rates

### AuditModule
- write audit logs
- list audit logs

---

## API Endpoints

### Auth
- POST /auth/login

### Connections
- GET /connections
- POST /connections
- POST /connections/:id/activate
- POST /connections/:id/test
- DELETE /connections/:id

### Queues
- GET /queues
- POST /queues/:name/pause
- POST /queues/:name/resume
- GET /queues/:name/metrics
- GET /queues/:name/health
- GET /queues/:name/snapshots

### Jobs
- GET /queues/:name/jobs?state=failed|waiting|active|delayed|completed|paused
- POST /queues/:name/jobs
- GET /queues/:name/jobs/:id
- POST /queues/:name/jobs/:id/retry
- POST /queues/:name/jobs/:id/promote
- DELETE /queues/:name/jobs/:id
- POST /queues/:name/jobs/bulk/retry
- POST /queues/:name/jobs/bulk/promote
- POST /queues/:name/jobs/bulk/remove

### Audit
- GET /audit?action=&queueName=&jobId=

### Saved Filters
- GET /filters
- POST /filters
- DELETE /filters/:id

---

## Zod Schemas (packages/schemas)

- RedisConnectionSchema
- CreateRedisConnectionSchema
- RedisConnectionHealthSchema
- LoginSchema
- CreateJobSchema
- RetryJobSchema
- BulkJobsSchema
- QueueMetricsSchema
- JobDetailSchema
- AuditLogSchema with userEmail for dashboard display
- SavedFilterSchema
- QueueHealthSchema
- QueueSnapshotSchema

These must be imported by both API and Web.

---

## React Pages

### Login

### Connections
- Add Redis URL
- Activate / test / delete Redis connection

### Queues List
- Queue cards
- Metrics summary

### Jobs Table
- Create job with JSON payload
- Filter by state
- Search by job id
- Saved filters
- Bulk selected-job actions

### Job Detail Drawer
- Pretty JSON payload
- Copy/download payload JSON
- Attempts history
- Retry / Promote / Remove buttons

### Metrics Dashboard
- Charts for states
- Queue health cards
- Worker heartbeat (roadmap)

### Audit Log
- Who did what
- Filters by action, queue, and job id

---

## State Management

### Zustand (client state)
- auth session
- selected queue
- filters
- UI state (drawers, modals)

### TanStack Query (server state)
- queues list polling
- jobs polling
- metrics polling
- job detail cache

---

## Background Processes

- Listen to BullMQ QueueEvents
- Optional: persist JobSnapshot on events
- Heartbeat monitor for workers

These background processes are roadmap items. The current alpha reads queue/job data on demand and through dashboard polling.

---

## Critical Features (do not skip)

- Retry job with edited payload
- Pause / resume queues
- Show attempts
- Pretty JSON viewer
- Audit log for every destructive action
- Custom BullMQ prefix support
- Active Redis connection switching
- Server-side read-only mode
- Basic RBAC roles
- Saved filters
- Bulk selected-job operations
- Docker compose for Postgres + Redis
- Seed script
- Example .env

---

## Nice to Have

- Dark UI
- Export job payload as JSON
- Role-based access
- Multi Redis connections

---

## README Must Include

- Architecture diagram
- Screenshots / GIFs
- How to run in 2 minutes
- Feature list
- Why this tool exists

---

## Definition of Done

You can point this app at any Redis/BullMQ instance and:

1. See all queues
2. Inspect jobs
3. Retry a failed job
4. Pause a queue
5. View metrics
6. See audit history

If all six work, the project is MVP-worthy. For a stable public release, also require CI, security notes, screenshots, tests, and clear roadmap labeling for missing production features.
