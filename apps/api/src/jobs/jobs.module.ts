import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { QueuesModule } from "../queues/queues.module.js";
import { JobsController } from "./jobs.controller.js";

@Module({
  imports: [AuditModule, QueuesModule],
  controllers: [JobsController],
  providers: []
})
export class JobsModule {}
