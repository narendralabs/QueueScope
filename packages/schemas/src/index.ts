import { z } from "zod";

export const RedisConnectionSchema = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string(),
  active: z.boolean(),
  createdAt: z.string()
});

export const CreateRedisConnectionSchema = z.object({
  name: z.string().min(1, "Connection name is required"),
  url: z.string().min(1, "Redis URL is required")
});

export const RedisConnectionHealthSchema = z.object({
  ok: z.boolean(),
  message: z.string()
});

export const UserRoleSchema = z.enum(["admin", "operator", "viewer"]);

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export const AuthSessionSchema = z.object({
  accessToken: z.string(),
  user: z.object({
    id: z.string(),
    email: z.string(),
    role: UserRoleSchema
  })
});

export const AppConfigSchema = z.object({
  readOnlyMode: z.boolean()
});

export const QueueStateSchema = z.enum([
  "waiting",
  "active",
  "completed",
  "failed",
  "delayed",
  "paused"
]);

export const QueueSummarySchema = z.object({
  name: z.string(),
  counts: z.object({
    waiting: z.number(),
    active: z.number(),
    completed: z.number(),
    failed: z.number(),
    delayed: z.number(),
    paused: z.number()
  })
});

export const JobSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  state: QueueStateSchema,
  attemptsMade: z.number(),
  timestamp: z.number(),
  processedOn: z.number().nullable(),
  finishedOn: z.number().nullable(),
  failedReason: z.string().nullable()
});

export const JobDetailSchema = JobSummarySchema.extend({
  data: z.unknown(),
  returnvalue: z.unknown().nullable(),
  stacktrace: z.array(z.string()),
  opts: z.record(z.string(), z.unknown())
});

export const CreateJobSchema = z.object({
  name: z.string().min(1, "Job name is required"),
  data: z.unknown().optional(),
  opts: z.record(z.string(), z.unknown()).optional()
});

export const RetryJobSchema = z.object({
  data: z.unknown().optional()
});

export const BulkJobsSchema = z.object({
  ids: z.array(z.string()).min(1)
});

export const QueueMetricsSchema = z.object({
  queueName: z.string(),
  counts: z.object({
    waiting: z.number(),
    active: z.number(),
    completed: z.number(),
    failed: z.number(),
    delayed: z.number(),
    paused: z.number()
  })
});

export const AuditLogSchema = z.object({
  id: z.string(),
  userId: z.string().nullable().optional(),
  userEmail: z.string().nullable().optional(),
  action: z.string(),
  queueName: z.string().nullable(),
  jobId: z.string().nullable(),
  payloadJson: z.unknown().nullable(),
  createdAt: z.string()
});

export const SavedFilterSchema = z.object({
  id: z.string(),
  name: z.string(),
  queueName: z.string(),
  filterJson: z.unknown(),
  createdAt: z.string()
});

export const CreateSavedFilterSchema = z.object({
  name: z.string().min(1),
  queueName: z.string().min(1),
  filterJson: z.unknown()
});

export const QueueHealthSchema = z.object({
  queueName: z.string(),
  totalJobs: z.number(),
  failedRate: z.number(),
  oldestWaitingMs: z.number().nullable(),
  counts: QueueMetricsSchema.shape.counts
});

export const QueueSnapshotSchema = z.object({
  id: z.string(),
  queueName: z.string(),
  counts: z.unknown(),
  createdAt: z.string()
});

export type RedisConnection = z.infer<typeof RedisConnectionSchema>;
export type CreateRedisConnection = z.infer<typeof CreateRedisConnectionSchema>;
export type RedisConnectionHealth = z.infer<typeof RedisConnectionHealthSchema>;
export type UserRole = z.infer<typeof UserRoleSchema>;
export type Login = z.infer<typeof LoginSchema>;
export type AuthSession = z.infer<typeof AuthSessionSchema>;
export type AppConfig = z.infer<typeof AppConfigSchema>;
export type QueueState = z.infer<typeof QueueStateSchema>;
export type QueueSummary = z.infer<typeof QueueSummarySchema>;
export type JobSummary = z.infer<typeof JobSummarySchema>;
export type JobDetail = z.infer<typeof JobDetailSchema>;
export type CreateJob = z.infer<typeof CreateJobSchema>;
export type RetryJob = z.infer<typeof RetryJobSchema>;
export type BulkJobs = z.infer<typeof BulkJobsSchema>;
export type QueueMetrics = z.infer<typeof QueueMetricsSchema>;
export type AuditLog = z.infer<typeof AuditLogSchema>;
export type SavedFilter = z.infer<typeof SavedFilterSchema>;
export type CreateSavedFilter = z.infer<typeof CreateSavedFilterSchema>;
export type QueueHealth = z.infer<typeof QueueHealthSchema>;
export type QueueSnapshot = z.infer<typeof QueueSnapshotSchema>;
