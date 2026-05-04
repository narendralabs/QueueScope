import { Inject, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";

type AuditInput = {
  action: string;
  queueName?: string;
  jobId?: string;
  payloadJson?: unknown;
  userId?: string;
};

export type AuditFilters = {
  action?: string;
  queueName?: string;
  jobId?: string;
  userId?: string;
};

@Injectable()
export class AuditService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  write(input: AuditInput) {
    return this.prisma.auditLog.create({
      data: {
        action: input.action,
        queueName: input.queueName,
        jobId: input.jobId,
        userId: input.userId,
        payloadJson: input.payloadJson === undefined ? undefined : (input.payloadJson as never)
      }
    });
  }

  async list(filters: AuditFilters = {}) {
    const entries = await this.prisma.auditLog.findMany({
      where: {
        action: filters.action || undefined,
        queueName: filters.queueName || undefined,
        jobId: filters.jobId || undefined,
        userId: filters.userId || undefined
      },
      include: {
        user: {
          select: {
            email: true
          }
        }
      },
      orderBy: { createdAt: "desc" },
      take: 200
    });

    return entries.map(({ user, ...entry }) => ({
      ...entry,
      userEmail: user?.email ?? null
    }));
  }
}
