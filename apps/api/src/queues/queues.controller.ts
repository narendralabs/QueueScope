import { Controller, Get, Inject, Param, Post, Req } from "@nestjs/common";
import { AuditService } from "../audit/audit.service.js";
import { assertCanMutate, type RequestUser } from "../auth/access-control.js";
import { BullmqService } from "./bullmq.service.js";

@Controller("queues")
export class QueuesController {
  constructor(
    @Inject(BullmqService)
    private readonly bullmq: BullmqService,
    @Inject(AuditService)
    private readonly audit: AuditService
  ) {}

  @Get()
  list() {
    return this.bullmq.listQueues();
  }

  @Get(":name/metrics")
  metrics(@Param("name") name: string) {
    return this.bullmq.metrics(name);
  }

  @Get(":name/health")
  health(@Param("name") name: string) {
    return this.bullmq.health(name);
  }

  @Get(":name/snapshots")
  snapshots(@Param("name") name: string) {
    return this.bullmq.snapshots(name);
  }

  @Post(":name/pause")
  async pause(@Param("name") name: string, @Req() request: { user?: RequestUser }) {
    assertCanMutate(request.user);
    const result = await this.bullmq.pause(name);
    await this.audit.write({ action: "PAUSE_QUEUE", queueName: decodeURIComponent(name), userId: request.user?.sub });
    return result;
  }

  @Post(":name/resume")
  async resume(@Param("name") name: string, @Req() request: { user?: RequestUser }) {
    assertCanMutate(request.user);
    const result = await this.bullmq.resume(name);
    await this.audit.write({ action: "RESUME_QUEUE", queueName: decodeURIComponent(name), userId: request.user?.sub });
    return result;
  }
}
