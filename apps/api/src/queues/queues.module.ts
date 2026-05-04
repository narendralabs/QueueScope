import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { BullmqService } from "./bullmq.service.js";
import { QueuesController } from "./queues.controller.js";

@Module({
  imports: [AuditModule],
  controllers: [QueuesController],
  providers: [BullmqService, PrismaService],
  exports: [BullmqService]
})
export class QueuesModule {}
