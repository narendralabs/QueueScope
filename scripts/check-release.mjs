import { existsSync, readFileSync } from "node:fs";

const requiredFiles = [
  "README.md",
  "LICENSE",
  ".env.example",
  "docker-compose.yml",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  ".github/workflows/ci.yml",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "apps/api/prisma/schema.prisma",
  "apps/api/prisma/seed.ts",
  "apps/web/src/App.tsx",
  "packages/schemas/src/index.ts"
];

const requiredReadmeText = [
  "Run In 2 Minutes",
  "Default seeded login",
  "Security Notes",
  "Current Status",
  "Roadmap"
];

const requiredEnvKeys = [
  "POSTGRES_URL=",
  "REDIS_URL=",
  "BULLMQ_PREFIX=",
  "JWT_SECRET=",
  "READ_ONLY_MODE=",
  "API_PORT=",
  "WEB_PORT=",
  "SEED_USER_EMAIL=",
  "SEED_USER_PASSWORD="
];

const failures = [];

for (const file of requiredFiles) {
  if (!existsSync(file)) failures.push(`Missing required file: ${file}`);
}

if (existsSync("README.md")) {
  const readme = readFileSync("README.md", "utf8");
  for (const text of requiredReadmeText) {
    if (!readme.includes(text)) failures.push(`README.md must include: ${text}`);
  }
}

if (existsSync(".env.example")) {
  const envExample = readFileSync(".env.example", "utf8");
  for (const key of requiredEnvKeys) {
    if (!envExample.includes(key)) failures.push(`.env.example must include: ${key}`);
  }
}

if (existsSync("docker-compose.yml")) {
  const compose = readFileSync("docker-compose.yml", "utf8");
  if (!compose.includes("pnpm install --frozen-lockfile")) {
    failures.push("docker-compose.yml must install dependencies for fresh clones");
  }
}

if (failures.length > 0) {
  console.error("Release check failed:");
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("Release check passed.");
