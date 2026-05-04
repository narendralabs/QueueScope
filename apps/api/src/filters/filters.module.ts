import { Module } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import { FiltersController } from "./filters.controller.js";

@Module({
  controllers: [FiltersController],
  providers: [PrismaService]
})
export class FiltersModule {}
