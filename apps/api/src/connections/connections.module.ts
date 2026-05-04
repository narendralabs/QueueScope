import { Module } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { QueuesModule } from "../queues/queues.module.js";
import { ConnectionsController } from "./connections.controller.js";

@Module({
  imports: [QueuesModule],
  controllers: [ConnectionsController],
  providers: [PrismaService]
})
export class ConnectionsModule {}
