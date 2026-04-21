import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppraisalStatus, NotificationType, Role } from '@/common/enums/prisma-runtime';

import { ActivityLogService } from '@/modules/activity-log/activity-log.service';
import { PrismaService } from '@/prisma/prisma.service';
import { NotificationsService } from '@/modules/notifications/notifications.service';
import { CreateAppraisalDto } from './dto/create-appraisal.dto';
import { UpdateAppraisalDto } from './dto/update-appraisal.dto';
import { AppraisalQueryDto } from './dto/appraisal-query.dto';
import { ApproveAppraisalDto } from './dto/approve-appraisal.dto';
import { CurrentUserData } from '@/common/decorators/current-user.decorator';
import { createPaginationMeta } from '@/common/dto/pagination.dto';

@Injectable()
export class AppraisalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly activityLog: ActivityLogService,
  ) {}

  private async getManagerTeamMemberIds(managerId: string): Promise<string[]> {
    const team = await this.prisma.team.findUnique({
      where: { managerId },
      include: { members: { select: { id: true } } },
    });

    if (!team) return [];
    return team.members.map((m) => m.id);
  }

  async findAll(query: AppraisalQueryDto, currentUser: CurrentUserData) {
    const { page = 1, limit = 10, status, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.AppraisalWhereInput = {};

    if (currentUser.role === Role.SUPER_ADMIN) {
    } else if (currentUser.role === Role.ADMIN) {
      where.subject = { companyId: currentUser.companyId };
    } else if (currentUser.role === Role.MANAGER) {
      const teamMemberIds = await this.getManagerTeamMemberIds(currentUser.id);
      where.OR = [
        { creatorId: currentUser.id },
        { subjectId: { in: teamMemberIds } },
      ];
    } else {
      where.subjectId = currentUser.id;
    }

    if (status) {
      where.status = status;
    }

    const orderBy = sortBy
      ? { [sortBy]: sortOrder || 'desc' }
      : { createdAt: 'desc' as const };

    const [appraisals, total] = await Promise.all([
      this.prisma.appraisal.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          subject: {
            select: { id: true, firstName: true, lastName: true, email: true, avatar: true, role: true },
          },
          creator: {
            select: { id: true, firstName: true, lastName: true },
          },
          approver: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      }),
      this.prisma.appraisal.count({ where }),
    ]);

    return {
      data: appraisals,
      meta: createPaginationMeta(total, page, limit),
    };
  }

  async getMyAppraisals(query: AppraisalQueryDto, currentUser: CurrentUserData) {
    const { page = 1, limit = 10, status, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.AppraisalWhereInput = {
      subjectId: currentUser.id,
    };

    if (status) {
      where.status = status;
    }

    const orderBy = sortBy
      ? { [sortBy]: sortOrder || 'desc' }
      : { createdAt: 'desc' as const };

    const [appraisals, total] = await Promise.all([
      this.prisma.appraisal.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          subject: {
            select: { id: true, firstName: true, lastName: true, email: true, avatar: true, role: true },
          },
          creator: {
            select: { id: true, firstName: true, lastName: true },
          },
          approver: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      }),
      this.prisma.appraisal.count({ where }),
    ]);

    return {
      data: appraisals,
      meta: createPaginationMeta(total, page, limit),
    };
  }

  async getPendingAppraisals(query: AppraisalQueryDto, currentUser: CurrentUserData) {
    const { page = 1, limit = 10, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    if (currentUser.role !== Role.SUPER_ADMIN && currentUser.role !== Role.ADMIN) {
      throw new ForbiddenException('Only admins can view pending appraisals');
    }

    const where: Prisma.AppraisalWhereInput = {
      status: AppraisalStatus.PENDING,
    };

    if (currentUser.role === Role.ADMIN) {
      where.subject = { companyId: currentUser.companyId };
    }

    const orderBy = sortBy
      ? { [sortBy]: sortOrder || 'desc' }
      : { createdAt: 'desc' as const };

    const [appraisals, total] = await Promise.all([
      this.prisma.appraisal.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          subject: {
            select: { id: true, firstName: true, lastName: true, email: true, avatar: true, role: true },
          },
          creator: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      }),
      this.prisma.appraisal.count({ where }),
    ]);

    return {
      data: appraisals,
      meta: createPaginationMeta(total, page, limit),
    };
  }

  async findOne(id: string, currentUser: CurrentUserData) {
    const appraisal = await this.prisma.appraisal.findUnique({
      where: { id },
      include: {
        subject: {
          select: { id: true, firstName: true, lastName: true, email: true, avatar: true, role: true, companyId: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
        approver: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    if (!appraisal) {
      throw new NotFoundException('Appraisal not found');
    }

    if (currentUser.role === Role.SUPER_ADMIN) {
      return appraisal;
    }

    if (currentUser.role === Role.ADMIN) {
      if (appraisal.subject.companyId !== currentUser.companyId) {
        throw new ForbiddenException('Access denied');
      }
      return appraisal;
    }

    if (currentUser.role === Role.MANAGER) {
      if (appraisal.creatorId === currentUser.id || appraisal.subjectId === currentUser.id) {
        return appraisal;
      }

      const teamMemberIds = await this.getManagerTeamMemberIds(currentUser.id);
      if (!teamMemberIds.includes(appraisal.subjectId)) {
        throw new ForbiddenException('Access denied');
      }
      return appraisal;
    }

    if (appraisal.subjectId !== currentUser.id) {
      throw new ForbiddenException('Access denied');
    }

    return appraisal;
  }

  async create(createAppraisalDto: CreateAppraisalDto, currentUser: CurrentUserData) {
    if (currentUser.role !== Role.MANAGER) {
      throw new ForbiddenException('Only managers can create appraisals');
    }

    const subject = await this.prisma.user.findUnique({
      where: { id: createAppraisalDto.subjectId },
    });

    if (!subject) {
      throw new NotFoundException('Subject user not found');
    }

    const teamMemberIds = await this.getManagerTeamMemberIds(currentUser.id);
    if (!teamMemberIds.includes(createAppraisalDto.subjectId)) {
      throw new ForbiddenException('Can only create appraisals for your team members');
    }

    const hikePercentage =
      ((createAppraisalDto.recommendedSalary - createAppraisalDto.currentSalary) /
        createAppraisalDto.currentSalary) *
      100;

    const appraisal = await this.prisma.appraisal.create({
      data: {
        currentSalary: createAppraisalDto.currentSalary,
        recommendedSalary: createAppraisalDto.recommendedSalary,
        hikePercentage: Math.round(hikePercentage * 100) / 100,
        effectiveDate: new Date(createAppraisalDto.effectiveDate),
        justification: createAppraisalDto.justification,
        subjectId: createAppraisalDto.subjectId,
        creatorId: currentUser.id,
      },
      include: {
        subject: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    void this.activityLog.record({
      userId: currentUser.id,
      companyId: subject.companyId ?? undefined,
      action: `Appraisal started for ${subject.firstName} ${subject.lastName}`,
      entityType: 'APPRAISAL',
      entityId: appraisal.id,
    });

    return appraisal;
  }

  async update(id: string, updateAppraisalDto: UpdateAppraisalDto, currentUser: CurrentUserData) {
    const appraisal = await this.prisma.appraisal.findUnique({
      where: { id },
      include: { subject: { select: { companyId: true } } },
    });

    if (!appraisal) {
      throw new NotFoundException('Appraisal not found');
    }

    if (appraisal.status !== AppraisalStatus.PENDING && appraisal.status !== AppraisalStatus.REVISION_REQUESTED) {
      throw new BadRequestException('Can only edit pending or revision-requested appraisals');
    }

    if (currentUser.role === Role.MANAGER && appraisal.creatorId !== currentUser.id) {
      throw new ForbiddenException('Can only edit your own appraisals');
    }

    const updateData: Prisma.AppraisalUpdateInput = {};
    
    if (updateAppraisalDto.currentSalary !== undefined) {
      updateData.currentSalary = updateAppraisalDto.currentSalary;
    }
    if (updateAppraisalDto.recommendedSalary !== undefined) {
      updateData.recommendedSalary = updateAppraisalDto.recommendedSalary;
    }
    if (updateAppraisalDto.justification !== undefined) {
      updateData.justification = updateAppraisalDto.justification;
    }

    if (updateAppraisalDto.effectiveDate) {
      updateData.effectiveDate = new Date(updateAppraisalDto.effectiveDate);
    }

    if (updateAppraisalDto.currentSalary && updateAppraisalDto.recommendedSalary) {
      const hikePercentage =
        ((updateAppraisalDto.recommendedSalary - updateAppraisalDto.currentSalary) /
          updateAppraisalDto.currentSalary) *
        100;
      updateData.hikePercentage = Math.round(hikePercentage * 100) / 100;
    }

    if (appraisal.status === AppraisalStatus.REVISION_REQUESTED) {
      updateData.status = AppraisalStatus.PENDING;
    }

    const updatedAppraisal = await this.prisma.appraisal.update({
      where: { id },
      data: updateData,
      include: {
        subject: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    return updatedAppraisal;
  }

  async remove(id: string, currentUser: CurrentUserData) {
    const appraisal = await this.prisma.appraisal.findUnique({
      where: { id },
      include: { subject: { select: { companyId: true } } },
    });

    if (!appraisal) {
      throw new NotFoundException('Appraisal not found');
    }

    if (currentUser.role === Role.ADMIN) {
      if (appraisal.subject.companyId !== currentUser.companyId) {
        throw new ForbiddenException('Access denied');
      }
    }

    if (currentUser.role === Role.MANAGER && appraisal.creatorId !== currentUser.id) {
      throw new ForbiddenException('Can only delete your own appraisals');
    }

    await this.prisma.appraisal.delete({ where: { id } });

    return { message: 'Appraisal deleted successfully' };
  }

  async approve(id: string, approveAppraisalDto: ApproveAppraisalDto, currentUser: CurrentUserData) {
    if (currentUser.role !== Role.SUPER_ADMIN && currentUser.role !== Role.ADMIN) {
      throw new ForbiddenException('Only admins can approve appraisals');
    }

    const appraisal = await this.prisma.appraisal.findUnique({
      where: { id },
      include: { subject: { select: { companyId: true } } },
    });

    if (!appraisal) {
      throw new NotFoundException('Appraisal not found');
    }

    if (appraisal.status !== AppraisalStatus.PENDING) {
      throw new BadRequestException('Appraisal is not pending');
    }

    if (currentUser.role === Role.ADMIN && appraisal.subject.companyId !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    const updatedAppraisal = await this.prisma.appraisal.update({
      where: { id },
      data: {
        status: approveAppraisalDto.status,
        approverComments: approveAppraisalDto.comments,
        approverId: currentUser.id,
        approvedAt: approveAppraisalDto.status === AppraisalStatus.APPROVED ? new Date() : null,
      },
      include: {
        subject: {
          select: { id: true, firstName: true, lastName: true },
        },
        approver: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    const subjectUserId = updatedAppraisal.subject?.id ?? appraisal.subjectId;
    if (subjectUserId) {
      const approved = approveAppraisalDto.status === AppraisalStatus.APPROVED;
      const title = approved ? 'Appraisal approved' : 'Appraisal update';
      const body = approved
        ? 'Your appraisal has been approved.'
        : `Your appraisal status is now ${approveAppraisalDto.status}.`;
      void this.notificationsService
        .create(
          subjectUserId,
          NotificationType.APPRAISAL_STATUS,
          title,
          body,
          '/dashboard/appraisals',
        )
        .catch(() => undefined);
    }

    const subjectName = updatedAppraisal.subject
      ? `${updatedAppraisal.subject.firstName} ${updatedAppraisal.subject.lastName}`
      : 'employee';
    const statusLabel =
      approveAppraisalDto.status === AppraisalStatus.APPROVED
        ? 'approved'
        : approveAppraisalDto.status === AppraisalStatus.REJECTED
          ? 'rejected'
          : approveAppraisalDto.status === AppraisalStatus.REVISION_REQUESTED
            ? 'sent back for revision'
            : approveAppraisalDto.status.toLowerCase();

    void this.activityLog.record({
      userId: currentUser.id,
      companyId: appraisal.subject.companyId ?? undefined,
      action: `Appraisal for ${subjectName} ${statusLabel}`,
      entityType: 'APPRAISAL',
      entityId: updatedAppraisal.id,
    });

    return updatedAppraisal;
  }
}
