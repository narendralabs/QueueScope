import { Inject, Injectable, NotFoundException, OnModuleDestroy } from "@nestjs/common";
import { Job, JobsOptions, Queue } from "bullmq";
import IORedis from "ioredis";
import type { QueueState } from "@queuescope/schemas";
import { config } from "../config.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { bullmqIdKeyPattern, extractQueueNameFromIdKey } from "./bullmq-keys.js";

const states: QueueState[] = ["waiting", "active", "completed", "failed", "delayed", "paused"];

@Injectable()
export class BullmqService implements OnModuleDestroy {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private redis?: IORedis;
  private redisUrl?: string;
  private redisPrefix?: string;
  private readonly queues = new Map<string, Queue>();

  async onModuleDestroy() {
    await Promise.all([...this.queues.values()].map((queue) => queue.close()));
    await this.redis?.quit();
  }

  async queue(name: string) {
    const decodedName = decodeURIComponent(name);
    await this.ensureRedisClient();
    const existing = this.queues.get(decodedName);
    if (existing) return existing;

    const queue = new Queue(decodedName, {
      connection: new IORedis(this.redisUrl ?? config.redisUrl, { maxRetriesPerRequest: null }),
      prefix: this.redisPrefix ?? config.bullmqPrefix
    });
    this.queues.set(decodedName, queue);
    return queue;
  }

  async refreshConnection() {
    await Promise.all([...this.queues.values()].map((queue) => queue.close()));
    this.queues.clear();
    await this.redis?.quit();
    this.redis = undefined;
    this.redisUrl = undefined;
    this.redisPrefix = undefined;
  }

  async discoverQueueNames() {
    const redis = await this.ensureRedisClient();
    const names = new Set<string>();
    let cursor = "0";

    do {
      const prefix = this.redisPrefix ?? config.bullmqPrefix;
      const [nextCursor, keys] = await redis.scan(cursor, "MATCH", bullmqIdKeyPattern(prefix), "COUNT", 200);
      cursor = nextCursor;
      for (const key of keys) {
        const name = extractQueueNameFromIdKey(key, prefix);
        if (name) names.add(name);
      }
    } while (cursor !== "0");

    return [...names].sort((a, b) => a.localeCompare(b));
  }

  async listQueues() {
    const names = await this.discoverQueueNames();
    return Promise.all(
      names.map(async (name) => ({
        name,
        counts: await this.counts(name)
      }))
    );
  }

  async counts(name: string) {
    const queue = await this.queue(name);
    const counts = await queue.getJobCounts(...states);
    return {
      waiting: counts.waiting ?? 0,
      active: counts.active ?? 0,
      completed: counts.completed ?? 0,
      failed: counts.failed ?? 0,
      delayed: counts.delayed ?? 0,
      paused: counts.paused ?? 0
    };
  }

  async metrics(name: string) {
    const counts = await this.counts(name);
    await this.prisma.queueSnapshot.create({
      data: {
        queueName: decodeURIComponent(name),
        counts: counts as never
      }
    });
    return {
      queueName: decodeURIComponent(name),
      counts
    };
  }

  async health(name: string) {
    const queue = await this.queue(name);
    const counts = await this.counts(name);
    const waitingJobs = await queue.getJobs(["waiting"], 0, 0, true);
    const oldestWaiting = waitingJobs[0]?.timestamp ? Date.now() - waitingJobs[0].timestamp : null;
    const totalJobs = Object.values(counts).reduce((total, count) => total + count, 0);

    return {
      queueName: decodeURIComponent(name),
      totalJobs,
      failedRate: totalJobs > 0 ? counts.failed / totalJobs : 0,
      oldestWaitingMs: oldestWaiting,
      counts
    };
  }

  async snapshots(name: string) {
    return this.prisma.queueSnapshot.findMany({
      where: { queueName: decodeURIComponent(name) },
      orderBy: { createdAt: "desc" },
      take: 50
    });
  }

  async pause(name: string) {
    const queue = await this.queue(name);
    await queue.pause();
    return this.metrics(name);
  }

  async resume(name: string) {
    const queue = await this.queue(name);
    await queue.resume();
    return this.metrics(name);
  }

  async listJobs(name: string, state: QueueState, start = 0, end = 49) {
    const queue = await this.queue(name);
    const jobs = await queue.getJobs([state], start, end, false);
    return Promise.all(jobs.map((job) => this.toSummary(job, state)));
  }

  async getJob(name: string, id: string) {
    const queue = await this.queue(name);
    const job = await queue.getJob(id);
    if (!job) throw new NotFoundException(`Job ${id} was not found`);

    const state = (await job.getState()) as QueueState;
    return {
      ...(await this.toSummary(job, state)),
      data: job.data,
      returnvalue: job.returnvalue ?? null,
      stacktrace: job.stacktrace ?? [],
      opts: job.opts
    };
  }

  async createJob(name: string, jobName: string, data: unknown = {}, opts?: JobsOptions) {
    const queue = await this.queue(name);
    return queue.add(jobName, data, opts);
  }

  async retryJob(name: string, id: string, data?: unknown) {
    const queue = await this.queue(name);
    const job = await queue.getJob(id);
    if (!job) throw new NotFoundException(`Job ${id} was not found`);

    if (data !== undefined) {
      await job.remove();
      return queue.add(job.name, data, job.opts);
    }

    await job.retry();
    return job;
  }

  async promoteJob(name: string, id: string) {
    const queue = await this.queue(name);
    const job = await queue.getJob(id);
    if (!job) throw new NotFoundException(`Job ${id} was not found`);
    await job.promote();
    return job;
  }

  async removeJob(name: string, id: string) {
    const queue = await this.queue(name);
    const job = await queue.getJob(id);
    if (!job) throw new NotFoundException(`Job ${id} was not found`);
    await job.remove();
    return { ok: true };
  }

  async retryJobs(name: string, ids: string[]) {
    const results = await Promise.allSettled(ids.map((id) => this.retryJob(name, id)));
    return this.toBulkResult(ids, results);
  }

  async promoteJobs(name: string, ids: string[]) {
    const results = await Promise.allSettled(ids.map((id) => this.promoteJob(name, id)));
    return this.toBulkResult(ids, results);
  }

  async removeJobs(name: string, ids: string[]) {
    const results = await Promise.allSettled(ids.map((id) => this.removeJob(name, id)));
    return this.toBulkResult(ids, results);
  }

  private async toSummary(job: Job, fallbackState: QueueState) {
    return {
      id: String(job.id),
      name: job.name,
      state: ((await job.getState()) as QueueState) ?? fallbackState,
      attemptsMade: job.attemptsMade,
      timestamp: job.timestamp,
      processedOn: job.processedOn ?? null,
      finishedOn: job.finishedOn ?? null,
      failedReason: job.failedReason ?? null
    };
  }

  private toBulkResult(ids: string[], results: PromiseSettledResult<unknown>[]) {
    return {
      ok: results.filter((result) => result.status === "fulfilled").length,
      failed: results
        .map((result, index) => ({ result, id: ids[index] }))
        .filter((item) => item.result.status === "rejected")
        .map((item) => ({
          id: item.id,
          message: item.result.status === "rejected" ? String(item.result.reason?.message ?? item.result.reason) : ""
        }))
    };
  }

  private async ensureRedisClient() {
    const connection =
      (await this.prisma.redisConnection.findFirst({ where: { active: true }, orderBy: { createdAt: "asc" } })) ??
      (await this.prisma.redisConnection.findFirst({ orderBy: { createdAt: "asc" } }));
    const url = connection?.url ?? config.redisUrl;
    const prefix = config.bullmqPrefix;

    if (this.redis && this.redisUrl === url && this.redisPrefix === prefix) return this.redis;

    await this.refreshConnection();
    this.redisUrl = url;
    this.redisPrefix = prefix;
    this.redis = new IORedis(url, { maxRetriesPerRequest: null });
    return this.redis;
  }
}
