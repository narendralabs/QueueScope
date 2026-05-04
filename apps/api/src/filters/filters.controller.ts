import { Body, Controller, Delete, Get, Inject, Param, Post, Req } from "@nestjs/common";
import { CreateSavedFilterSchema } from "@queuescope/schemas";
import { type RequestUser } from "../auth/access-control.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { PrismaService } from "../prisma/prisma.service.js";

@Controller("filters")
export class FiltersController {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  @Get()
  list(@Req() request: { user?: RequestUser }) {
    return this.prisma.savedFilter.findMany({
      where: { userId: request.user?.sub },
      orderBy: { createdAt: "desc" }
    });
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(CreateSavedFilterSchema))
    body: { name: string; queueName: string; filterJson: unknown },
    @Req() request: { user?: RequestUser }
  ) {
    return this.prisma.savedFilter.create({
      data: {
        name: body.name,
        queueName: body.queueName,
        filterJson: body.filterJson as never,
        userId: request.user?.sub ?? ""
      }
    });
  }

  @Delete(":id")
  async remove(@Param("id") id: string, @Req() request: { user?: RequestUser }) {
    await this.prisma.savedFilter.deleteMany({ where: { id, userId: request.user?.sub } });
    return { ok: true };
  }
}
