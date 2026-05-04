import { Body, Controller, Delete, Get, Inject, Param, Post, Query, Req } from "@nestjs/common";
import { BulkJobsSchema, CreateJobSchema, QueueStateSchema, RetryJobSchema, type QueueState } from "@queuescope/schemas";
import type { JobsOptions } from "bullmq";
import { AuditService } from "../audit/audit.service.js";
import { assertCanMutate, type RequestUser } from "../auth/access-control.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { BullmqService } from "../queues/bullmq.service.js";

@Controller("queues/:name/jobs")
export class JobsController {
  constructor(
    @Inject(BullmqService)
    private readonly bullmq: BullmqService,
    @Inject(AuditService)
    private readonly audit: AuditService
  ) {}

  @Get()
  list(@Param("name") name: string, @Query("state") state = "failed", @Query("start") start = "0", @Query("end") end = "49") {
    const parsedState = QueueStateSchema.catch("failed").parse(state);
    return this.bullmq.listJobs(name, parsedState, Number(start), Number(end));
  }

  @Get(":id")
  detail(@Param("name") name: string, @Param("id") id: string) {
    return this.bullmq.getJob(name, id);
  }

  @Post()
  async create(
    @Param("name") name: string,
    @Body(new ZodValidationPipe(CreateJobSchema)) body: { name: string; data?: unknown; opts?: Record<string, unknown> },
    @Req() request: { user?: RequestUser }
  ) {
    assertCanMutate(request.user);
    const result = await this.bullmq.createJob(name, body.name, body.data ?? {}, body.opts as JobsOptions | undefined);
    await this.audit.write({
      action: "CREATE_JOB",
      queueName: decodeURIComponent(name),
      jobId: String(result.id),
      payloadJson: { name: body.name, data: body.data ?? {}, opts: body.opts },
      userId: request.user?.sub
    });
    return { id: String(result.id) };
  }

  @Post("bulk/retry")
  async bulkRetry(
    @Param("name") name: string,
    @Body(new ZodValidationPipe(BulkJobsSchema)) body: { ids: string[] },
    @Req() request: { user?: RequestUser }
  ) {
    assertCanMutate(request.user);
    const result = await this.bullmq.retryJobs(name, body.ids);
    await this.audit.write({
      action: "BULK_RETRY_JOBS",
      queueName: decodeURIComponent(name),
      payloadJson: { ids: body.ids },
      userId: request.user?.sub
    });
    return result;
  }

  @Post("bulk/promote")
  async bulkPromote(
    @Param("name") name: string,
    @Body(new ZodValidationPipe(BulkJobsSchema)) body: { ids: string[] },
    @Req() request: { user?: RequestUser }
  ) {
    assertCanMutate(request.user);
    const result = await this.bullmq.promoteJobs(name, body.ids);
    await this.audit.write({
      action: "BULK_PROMOTE_JOBS",
      queueName: decodeURIComponent(name),
      payloadJson: { ids: body.ids },
      userId: request.user?.sub
    });
    return result;
  }

  @Post("bulk/remove")
  async bulkRemove(
    @Param("name") name: string,
    @Body(new ZodValidationPipe(BulkJobsSchema)) body: { ids: string[] },
    @Req() request: { user?: RequestUser }
  ) {
    assertCanMutate(request.user);
    const result = await this.bullmq.removeJobs(name, body.ids);
    await this.audit.write({
      action: "BULK_REMOVE_JOBS",
      queueName: decodeURIComponent(name),
      payloadJson: { ids: body.ids },
      userId: request.user?.sub
    });
    return result;
  }

  @Post(":id/retry")
  async retry(
    @Param("name") name: string,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(RetryJobSchema)) body: { data?: unknown },
    @Req() request: { user?: RequestUser }
  ) {
    assertCanMutate(request.user);
    const result = await this.bullmq.retryJob(name, id, body.data);
    await this.audit.write({
      action: body.data === undefined ? "RETRY_JOB" : "RETRY_JOB_WITH_EDITED_PAYLOAD",
      queueName: decodeURIComponent(name),
      jobId: id,
      payloadJson: body.data,
      userId: request.user?.sub
    });
    return { id: String(result.id) };
  }

  @Post(":id/promote")
  async promote(@Param("name") name: string, @Param("id") id: string, @Req() request: { user?: RequestUser }) {
    assertCanMutate(request.user);
    const result = await this.bullmq.promoteJob(name, id);
    await this.audit.write({
      action: "PROMOTE_JOB",
      queueName: decodeURIComponent(name),
      jobId: id,
      userId: request.user?.sub
    });
    return { id: String(result.id) };
  }

  @Delete(":id")
  async remove(@Param("name") name: string, @Param("id") id: string, @Req() request: { user?: RequestUser }) {
    assertCanMutate(request.user);
    const result = await this.bullmq.removeJob(name, id);
    await this.audit.write({
      action: "REMOVE_JOB",
      queueName: decodeURIComponent(name),
      jobId: id,
      userId: request.user?.sub
    });
    return result;
  }
}
