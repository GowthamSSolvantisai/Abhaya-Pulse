import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/prisma/prisma.service';

export type RecordActivityInput = {
  userId: string | null | undefined;
  companyId: string | null | undefined;
  action: string;
  entityType: string;
  entityId: string;
  details?: Prisma.InputJsonValue;
};

@Injectable()
export class ActivityLogService {
  constructor(private readonly prisma: PrismaService) {}

  /** Persists audit-style activity for dashboard feeds; never throws to callers. */
  async record(input: RecordActivityInput): Promise<void> {
    try {
      await this.prisma.activityLog.create({
        data: {
          action: input.action,
          entityType: input.entityType,
          entityId: input.entityId,
          ...(input.details !== undefined ? { details: input.details } : {}),
          ...(input.userId ? { userId: input.userId } : {}),
          ...(input.companyId ? { companyId: input.companyId } : {}),
        },
      });
    } catch {
      /* avoid breaking primary domain flows */
    }
  }
}
