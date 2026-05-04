# Contributing

Thanks for helping improve QueueScope.

## Development Setup

```bash
corepack enable
pnpm install
cp .env.example .env
pnpm --filter @queuescope/api prisma:generate
pnpm --filter @queuescope/api prisma:push
pnpm --filter @queuescope/api seed
pnpm dev
```

Open `http://localhost:5173` and sign in with the seeded credentials from the README.

## Checks Before Opening a Pull Request

```bash
pnpm check
```

This runs TypeScript checks, builds the workspace, and verifies release hygiene.

## Code Guidelines

- Keep API and web contracts in `packages/schemas`.
- Prefer small, focused changes over broad rewrites.
- Add audit logging for destructive queue actions.
- Do not commit `.env`, local databases, `node_modules`, or generated build output.
- Update the README when changing setup, ports, features, or security behavior.

## Pull Request Checklist

- The change is documented where users will need it.
- `pnpm check` passes locally.
- New queue-mutating behavior records an audit log.
- New environment variables are added to `.env.example`.
