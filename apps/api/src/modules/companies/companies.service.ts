import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Role, CompanyStatus } from '@/common/enums/prisma-runtime';

import { ActivityLogService } from '@/modules/activity-log/activity-log.service';
import { PrismaService } from '@/prisma/prisma.service';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { CompanyQueryDto } from './dto/company-query.dto';
import { CurrentUserData } from '@/common/decorators/current-user.decorator';
import { createPaginationMeta } from '@/common/dto/pagination.dto';
import { COMPANY_EMPLOYEE_ROLES } from '@/common/constants/company-employees';

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLog: ActivityLogService,
  ) {}

  async findAll(query: CompanyQueryDto, currentUser: CurrentUserData) {
    const { page = 1, limit = 10, search, status, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.CompanyWhereInput = {};

    if (currentUser.role !== Role.SUPER_ADMIN && currentUser.role !== Role.ADMIN && currentUser.companyId) {
      where.id = currentUser.companyId;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { code: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (status) {
      where.status = status;
    }

    const orderBy = sortBy
      ? { [sortBy]: sortOrder || 'desc' }
      : { createdAt: 'desc' as const };

    const [companies, total] = await Promise.all([
      this.prisma.company.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          _count: {
            select: {
              users: { where: { role: { in: COMPANY_EMPLOYEE_ROLES } } },
              teams: true,
              tasks: true,
            },
          },
        },
      }),
      this.prisma.company.count({ where }),
    ]);

    return {
      data: companies,
      meta: createPaginationMeta(total, page, limit),
    };
  }

  async findOne(id: string, currentUser: CurrentUserData) {
    const company = await this.prisma.company.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: { where: { role: { in: COMPANY_EMPLOYEE_ROLES } } },
            teams: true,
            tasks: true,
          },
        },
      },
    });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    if (currentUser.role !== Role.SUPER_ADMIN && currentUser.role !== Role.ADMIN && company.id !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    return company;
  }

  async create(createCompanyDto: CreateCompanyDto, currentUser: CurrentUserData) {
    const existingCompany = await this.prisma.company.findUnique({
      where: { code: createCompanyDto.code },
    });

    if (existingCompany) {
      throw new BadRequestException('Company code already exists');
    }

    const company = await this.prisma.company.create({
      data: createCompanyDto,
    });

    void this.activityLog.record({
      userId: currentUser.id,
      companyId: company.id,
      action: `Company "${company.name}" added`,
      entityType: 'COMPANY',
      entityId: company.id,
    });

    return company;
  }

  async update(id: string, updateCompanyDto: UpdateCompanyDto, currentUser: CurrentUserData) {
    const company = await this.prisma.company.findUnique({ where: { id } });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    if (currentUser.role !== Role.SUPER_ADMIN && currentUser.role !== Role.ADMIN && company.id !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    const updatedCompany = await this.prisma.company.update({
      where: { id },
      data: updateCompanyDto,
    });

    return updatedCompany;
  }

  async remove(id: string) {
    const company = await this.prisma.company.findUnique({ where: { id } });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    // Delete all employees (MANAGER / ASSOCIATE) that belong to this company
    // before deleting the company so no orphaned records remain.
    // SUPER_ADMIN / ADMIN have no companyId so they are unaffected.
    await this.prisma.$transaction([
      this.prisma.user.deleteMany({
        where: {
          companyId: id,
          role: { in: [Role.MANAGER, Role.ASSOCIATE] },
        },
      }),
      this.prisma.company.delete({ where: { id } }),
    ]);

    return { message: 'Company and its employees deleted successfully' };
  }

  async toggleStatus(id: string, currentUser: CurrentUserData) {
    const company = await this.prisma.company.findUnique({ where: { id } });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    if (currentUser.role !== Role.SUPER_ADMIN && currentUser.role !== Role.ADMIN && company.id !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    const newStatus =
      company.status === CompanyStatus.ACTIVE
        ? CompanyStatus.INACTIVE
        : CompanyStatus.ACTIVE;

    const updatedCompany = await this.prisma.company.update({
      where: { id },
      data: { status: newStatus },
      select: { id: true, status: true },
    });

    return updatedCompany;
  }

  async getStats(id: string, currentUser: CurrentUserData) {
    const company = await this.prisma.company.findUnique({ where: { id } });

    if (!company) {
      throw new NotFoundException('Company not found');
    }

    if (currentUser.role !== Role.SUPER_ADMIN && currentUser.role !== Role.ADMIN && company.id !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    const [userCount, teamCount, taskStats, reviewStats] = await Promise.all([
      this.prisma.user.count({
        where: { companyId: id, role: { in: COMPANY_EMPLOYEE_ROLES } },
      }),
      this.prisma.team.count({ where: { companyId: id } }),
      this.prisma.task.groupBy({
        by: ['status'],
        where: { companyId: id },
        _count: { status: true },
      }),
      this.prisma.performanceReview.aggregate({
        where: { subject: { companyId: id } },
        _avg: { rating: true },
        _count: true,
      }),
    ]);

    const tasksByStatus = taskStats.reduce(
      (acc, item) => {
        acc[item.status] = item._count.status;
        return acc;
      },
      {} as Record<string, number>
    );

    const totalTasks = Object.values(tasksByStatus).reduce((a, b) => a + b, 0);
    const completedTasks = tasksByStatus['COMPLETED'] || 0;

    return {
      employees: userCount,
      teams: teamCount,
      tasks: {
        total: totalTasks,
        byStatus: tasksByStatus,
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      },
      reviews: {
        count: reviewStats._count,
        averageRating: reviewStats._avg.rating ? Number(reviewStats._avg.rating.toFixed(1)) : 0,
      },
    };
  }
}
