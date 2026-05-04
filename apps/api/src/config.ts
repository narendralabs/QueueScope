export const config = {
  apiPort: Number(process.env.API_PORT ?? 4000),
  postgresUrl: process.env.POSTGRES_URL ?? "postgresql://postgres:postgres@localhost:5432/queuescope",
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
  bullmqPrefix: process.env.BULLMQ_PREFIX ?? "bull",
  jwtSecret: process.env.JWT_SECRET ?? "change-me",
  readOnlyMode: process.env.READ_ONLY_MODE === "true",
  snapshotJobs: process.env.SNAPSHOT_JOBS === "true"
};
