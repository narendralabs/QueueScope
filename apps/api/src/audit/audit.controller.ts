import { Controller, Get, Inject, Query } from "@nestjs/common";
import { AuditService } from "./audit.service.js";

@Controller("audit")
export class AuditController {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  @Get()
  list(
    @Query("action") action?: string,
    @Query("queueName") queueName?: string,
    @Query("jobId") jobId?: string,
    @Query("userId") userId?: string
  ) {
    return this.audit.list({ action, queueName, jobId, userId });
  }
}
