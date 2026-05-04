import { Module } from "@nestjs/common";
import { AppConfigController } from "./app-config.controller.js";
import { AuditModule } from "./audit/audit.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { ConnectionsModule } from "./connections/connections.module.js";
import { FiltersModule } from "./filters/filters.module.js";
import { JobsModule } from "./jobs/jobs.module.js";
import { QueuesModule } from "./queues/queues.module.js";

@Module({
  imports: [AuthModule, ConnectionsModule, QueuesModule, JobsModule, AuditModule, FiltersModule],
  controllers: [AppConfigController]
})
export class AppModule {}
