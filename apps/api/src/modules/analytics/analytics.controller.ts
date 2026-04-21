import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Role } from '@/common/enums/prisma-runtime';

import { AnalyticsService } from './analytics.service';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser, CurrentUserData } from '@/common/decorators/current-user.decorator';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';

@ApiTags('Analytics')
@ApiBearerAuth()
@Controller('analytics')
@UseGuards(RolesGuard)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get dashboard statistics' })
  async getDashboardStats(@CurrentUser() user: CurrentUserData) {
    return this.analyticsService.getDashboardStats(user);
  }

  @Get('companies')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get company-wise statistics' })
  async getCompanyStats(@CurrentUser() user: CurrentUserData) {
    return this.analyticsService.getCompanyStats(user);
  }

  @Get('tasks')
  @ApiOperation({ summary: 'Get task analytics' })
  async getTaskAnalytics(
    @CurrentUser() user: CurrentUserData,
    @Query('period') period?: string
  ) {
    return this.analyticsService.getTaskAnalytics(user, period);
  }

  @Get('performance')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Get performance analytics' })
  async getPerformanceAnalytics(@CurrentUser() user: CurrentUserData) {
    return this.analyticsService.getPerformanceAnalytics(user);
  }

  @Get('team')
  @Roles(Role.MANAGER)
  @ApiOperation({ summary: 'Get team analytics for manager' })
  async getTeamAnalytics(@CurrentUser() user: CurrentUserData) {
    return this.analyticsService.getTeamAnalytics(user);
  }

  @Get('activity')
  @ApiOperation({ summary: 'Get recent activity' })
  async getRecentActivity(
    @CurrentUser() user: CurrentUserData,
    @Query('limit') limit?: number
  ) {
    return this.analyticsService.getRecentActivity(user, limit);
  }
}
