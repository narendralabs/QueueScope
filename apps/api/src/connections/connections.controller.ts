import { Body, Controller, Delete, Get, Inject, Param, Post, Req } from "@nestjs/common";
import { CreateRedisConnectionSchema } from "@queuescope/schemas";
import IORedis from "ioredis";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { PrismaService } from "../prisma/prisma.service.js";
import { BullmqService } from "../queues/bullmq.service.js";

@Controller("connections")
export class ConnectionsController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(BullmqService) private readonly bullmq: BullmqService
  ) {}

  @Get()
  list() {
    return this.prisma.redisConnection.findMany({ orderBy: { createdAt: "asc" } });
  }

  @Post()
  async create(
    @Body(new ZodValidationPipe(CreateRedisConnectionSchema)) body: { name: string; url: string },
    @Req() request: { user?: RequestUser }
  ) {
    assertAdmin(request.user);
    assertCanMutate(request.user);
    const existingCount = await this.prisma.redisConnection.count();
    const connection = await this.prisma.redisConnection.create({ data: { ...body, active: existingCount === 0 } });
    if (connection.active) await this.bullmq.refreshConnection();
    return connection;
  }

  @Post(":id/activate")
  async activate(@Param("id") id: string, @Req() request: { user?: RequestUser }) {
    assertAdmin(request.user);
    assertCanMutate(request.user);
    const connection = await this.prisma.$transaction(async (tx) => {
      await tx.redisConnection.updateMany({ data: { active: false } });
      return tx.redisConnection.update({ where: { id }, data: { active: true } });
    });
    await this.bullmq.refreshConnection();
    return connection;
  }

  @Post(":id/test")
  async test(@Param("id") id: string) {
    const connection = await this.prisma.redisConnection.findUniqueOrThrow({ where: { id } });
    const redis = new IORedis(connection.url, {
      connectTimeout: 3000,
      lazyConnect: true,
      maxRetriesPerRequest: 1
    });

    try {
      await redis.connect();
      await redis.ping();
      return { ok: true, message: "Redis connection succeeded." };
    } finally {
      redis.disconnect();
    }
  }

  @Delete(":id")
  async remove(@Param("id") id: string, @Req() request: { user?: RequestUser }) {
    assertAdmin(request.user);
    assertCanMutate(request.user);
    const connection = await this.prisma.redisConnection.delete({ where: { id } });
    if (connection.active) {
      const nextConnection = await this.prisma.redisConnection.findFirst({ orderBy: { createdAt: "asc" } });
      if (nextConnection) {
        await this.prisma.redisConnection.update({ where: { id: nextConnection.id }, data: { active: true } });
      }
      await this.bullmq.refreshConnection();
    }
    return { ok: true };
  }
}
import { assertAdmin, assertCanMutate, type RequestUser } from "../auth/access-control.js";
