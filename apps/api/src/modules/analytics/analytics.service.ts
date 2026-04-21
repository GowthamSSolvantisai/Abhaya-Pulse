import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  Role,
  TaskStatus,
  AppraisalStatus,
  ReviewStatus,
} from '@/common/enums/prisma-runtime';

import { PrismaService } from '@/prisma/prisma.service';
import { CurrentUserData } from '@/common/decorators/current-user.decorator';
import { COMPANY_EMPLOYEE_ROLES } from '@/common/constants/company-employees';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardStats(currentUser: CurrentUserData) {
    const companyFilter: Prisma.TaskWhereInput =
      currentUser.role === Role.SUPER_ADMIN
        ? {}
        : { companyId: currentUser.companyId || undefined };

    const userCompanyFilter: Prisma.UserWhereInput =
      currentUser.role === Role.SUPER_ADMIN
        ? {}
        : { company: { id: currentUser.companyId || undefined } };

    const employeeCountWhere: Prisma.UserWhereInput = {
      ...userCompanyFilter,
      role: { in: COMPANY_EMPLOYEE_ROLES },
    };

    const reviewCompanyFilter: Prisma.PerformanceReviewWhereInput =
      currentUser.role === Role.SUPER_ADMIN
        ? {}
        : { subject: { companyId: currentUser.companyId || undefined } };

    const appraisalCompanyFilter: Prisma.AppraisalWhereInput =
      currentUser.role === Role.SUPER_ADMIN
        ? {}
        : { subject: { companyId: currentUser.companyId || undefined } };

    // Match companies list visibility: super-admin & admin see all rows; others only their company.
    const totalCompaniesPromise =
      currentUser.role === Role.SUPER_ADMIN || currentUser.role === Role.ADMIN
        ? this.prisma.company.count()
        : currentUser.companyId
          ? this.prisma.company.count({ where: { id: currentUser.companyId } })
          : Promise.resolve(0);

    const [
      totalCompanies,
      totalEmployees,
      taskStats,
      pendingReviews,
      pendingAppraisals,
    ] = await Promise.all([
      totalCompaniesPromise,
      this.prisma.user.count({ where: employeeCountWhere }),
      this.prisma.task.groupBy({
        by: ['status'],
        where: companyFilter,
        _count: { _all: true },
      }),
      this.prisma.performanceReview.count({
        where: {
          ...reviewCompanyFilter,
          status: ReviewStatus.SUBMITTED,
        },
      }),
      this.prisma.appraisal.count({
        where: {
          ...appraisalCompanyFilter,
          status: AppraisalStatus.PENDING,
        },
      }),
    ]);

    const tasksByStatus = taskStats.reduce(
      (acc, item) => {
        acc[item.status] = item._count._all;
        return acc;
      },
      {} as Record<string, number>
    );

    const totalTasks = Object.values(tasksByStatus).reduce((a, b) => a + b, 0);
    const activeTasks =
      (tasksByStatus[TaskStatus.PENDING] || 0) +
      (tasksByStatus[TaskStatus.IN_PROGRESS] || 0);
    const completedTasks = tasksByStatus[TaskStatus.COMPLETED] || 0;

    return {
      totalCompanies,
      totalEmployees,
      activeTasks,
      completedTasks,
      taskCompletionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      pendingReviews,
      pendingAppraisals,
      tasksByStatus,
    };
  }

  async getCompanyStats(currentUser: CurrentUserData) {
    const companies = await this.prisma.company.findMany({
      where:
        currentUser.role === Role.SUPER_ADMIN
          ? {}
          : { id: currentUser.companyId || undefined },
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

    const companyStats = await Promise.all(
      companies.map(async (company) => {
        const [taskStats, reviewStats] = await Promise.all([
          this.prisma.task.groupBy({
            by: ['status'],
            where: { companyId: company.id },
            _count: { _all: true },
          }),
          this.prisma.performanceReview.aggregate({
            where: { subject: { companyId: company.id } },
            _avg: { rating: true },
          }),
        ]);

        const tasksByStatus = taskStats.reduce(
          (acc, item) => {
            acc[item.status] = item._count._all;
            return acc;
          },
          {} as Record<string, number>
        );

        const totalTasks = Object.values(tasksByStatus).reduce((a, b) => a + b, 0);
        const completedTasks = tasksByStatus[TaskStatus.COMPLETED] || 0;

        return {
          companyId: company.id,
          companyName: company.name,
          companyCode: company.code,
          status: company.status,
          employeeCount: company._count.users,
          teamCount: company._count.teams,
          taskCount: totalTasks,
          completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
          avgRating: reviewStats._avg.rating ? Number(reviewStats._avg.rating.toFixed(1)) : 0,
        };
      })
    );

    return companyStats;
  }

  async getTaskAnalytics(currentUser: CurrentUserData, period?: string) {
    const companyFilter: Prisma.TaskWhereInput =
      currentUser.role === Role.SUPER_ADMIN
        ? {}
        : { companyId: currentUser.companyId || undefined };

    let dateFilter: Prisma.TaskWhereInput = {};
    if (period) {
      const now = new Date();
      let startDate: Date;

      switch (period) {
        case 'week':
          startDate = new Date(now.setDate(now.getDate() - 7));
          break;
        case 'month':
          startDate = new Date(now.setMonth(now.getMonth() - 1));
          break;
        case 'quarter':
          startDate = new Date(now.setMonth(now.getMonth() - 3));
          break;
        case 'year':
          startDate = new Date(now.setFullYear(now.getFullYear() - 1));
          break;
        default:
          startDate = new Date(0);
      }

      dateFilter = { createdAt: { gte: startDate } };
    }

    const combinedFilter: Prisma.TaskWhereInput = {
      ...companyFilter,
      ...dateFilter,
    };

    const [statusStats, priorityStats, recentTasks] = await Promise.all([
      this.prisma.task.groupBy({
        by: ['status'],
        where: combinedFilter,
        _count: { _all: true },
      }),
      this.prisma.task.groupBy({
        by: ['priority'],
        where: combinedFilter,
        _count: { _all: true },
      }),
      this.prisma.task.findMany({
        where: combinedFilter,
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          title: true,
          status: true,
          priority: true,
          progress: true,
          dueDate: true,
          createdAt: true,
          assignee: {
            select: { id: true, firstName: true, lastName: true, avatar: true },
          },
        },
      }),
    ]);

    return {
      byStatus: statusStats.map((s) => ({
        status: s.status,
        count: s._count._all,
      })),
      byPriority: priorityStats.map((p) => ({
        priority: p.priority,
        count: p._count._all,
      })),
      recentTasks,
    };
  }

  async getPerformanceAnalytics(currentUser: CurrentUserData) {
    const userCompanyFilter: Prisma.PerformanceReviewWhereInput =
      currentUser.role === Role.SUPER_ADMIN
        ? {}
        : { subject: { companyId: currentUser.companyId || undefined } };

    const [ratingDistribution, periodStats] = await Promise.all([
      this.prisma.performanceReview.groupBy({
        by: ['rating'],
        where: userCompanyFilter,
        _count: { _all: true },
      }),
      this.prisma.performanceReview.groupBy({
        by: ['period'],
        where: userCompanyFilter,
        _count: { _all: true },
        _avg: { rating: true },
      }),
    ]);

    return {
      ratingDistribution: ratingDistribution.map((r) => ({
        rating: r.rating,
        count: r._count._all,
      })),
      byPeriod: periodStats.map((p) => ({
        period: p.period,
        count: p._count._all,
        avgRating: p._avg.rating ? Number(p._avg.rating.toFixed(1)) : 0,
      })),
    };
  }

  async getTeamAnalytics(currentUser: CurrentUserData) {
    const team = await this.prisma.team.findUnique({
      where: { managerId: currentUser.id },
      include: {
        members: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            avatar: true,
          },
        },
      },
    });

    if (!team) {
      return { team: null, stats: null };
    }

    const memberIds = team.members.map((m) => m.id);

    const [taskStats, memberTaskStats] = await Promise.all([
      this.prisma.task.groupBy({
        by: ['status'],
        where: { assigneeId: { in: memberIds } },
        _count: { _all: true },
      }),
      Promise.all(
        memberIds.map(async (memberId) => {
          const stats = await this.prisma.task.groupBy({
            by: ['status'],
            where: { assigneeId: memberId },
            _count: { _all: true },
          });

          const member = team.members.find((m) => m.id === memberId);
          const tasksByStatus = stats.reduce(
            (acc, item) => {
              acc[item.status] = item._count._all;
              return acc;
            },
            {} as Record<string, number>
          );

          const total = Object.values(tasksByStatus).reduce((a, b) => a + b, 0);
          const completed = tasksByStatus[TaskStatus.COMPLETED] || 0;

          return {
            memberId,
            memberName: member ? `${member.firstName} ${member.lastName}` : 'Unknown',
            avatar: member?.avatar,
            totalTasks: total,
            completedTasks: completed,
            completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
          };
        })
      ),
    ]);

    const tasksByStatus = taskStats.reduce(
      (acc, item) => {
        acc[item.status] = item._count._all;
        return acc;
      },
      {} as Record<string, number>
    );

    const totalTasks = Object.values(tasksByStatus).reduce((a, b) => a + b, 0);
    const completedTasks = tasksByStatus[TaskStatus.COMPLETED] || 0;

    return {
      team: {
        id: team.id,
        name: team.name,
        memberCount: team.members.length,
      },
      stats: {
        totalTasks,
        completedTasks,
        completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
        tasksByStatus,
      },
      memberStats: memberTaskStats,
    };
  }

  async getRecentActivity(currentUser: CurrentUserData, limit = 20) {
    if (currentUser.role !== Role.SUPER_ADMIN && !currentUser.companyId) {
      return [];
    }

    const take = Math.min(Math.max(Number(limit) || 20, 1), 100);

    const companyFilter: Prisma.ActivityLogWhereInput =
      currentUser.role === Role.SUPER_ADMIN
        ? {}
        : { companyId: currentUser.companyId };

    const activities = await this.prisma.activityLog.findMany({
      where: companyFilter,
      orderBy: { createdAt: 'desc' },
      take,
      include: {
        user: {
          select: { id: true, firstName: true, lastName: true, avatar: true },
        },
      },
    });

    return activities;
  }
}
