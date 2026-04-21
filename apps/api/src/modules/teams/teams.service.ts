import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Role } from '@/common/enums/prisma-runtime';

import { PrismaService } from '@/prisma/prisma.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { TeamQueryDto } from './dto/team-query.dto';
import { CurrentUserData } from '@/common/decorators/current-user.decorator';
import { createPaginationMeta } from '@/common/dto/pagination.dto';

const MAX_TEAM_MEMBERS = 12;

@Injectable()
export class TeamsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: TeamQueryDto, currentUser: CurrentUserData) {
    const { page = 1, limit = 10, search, companyId, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.TeamWhereInput = {};

    if (currentUser.role === Role.SUPER_ADMIN && companyId) {
      where.companyId = companyId;
    } else if (currentUser.role !== Role.SUPER_ADMIN) {
      where.companyId = currentUser.companyId || undefined;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderBy = sortBy
      ? { [sortBy]: sortOrder || 'desc' }
      : { createdAt: 'desc' as const };

    const [teams, total] = await Promise.all([
      this.prisma.team.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          manager: {
            select: { id: true, firstName: true, lastName: true, email: true, avatar: true },
          },
          company: {
            select: { id: true, name: true, code: true },
          },
          _count: {
            select: { members: true },
          },
        },
      }),
      this.prisma.team.count({ where }),
    ]);

    return {
      data: teams,
      meta: createPaginationMeta(total, page, limit),
    };
  }

  async findOne(id: string, currentUser: CurrentUserData) {
    const team = await this.prisma.team.findUnique({
      where: { id },
      include: {
        manager: {
          select: { id: true, firstName: true, lastName: true, email: true, avatar: true },
        },
        company: {
          select: { id: true, name: true, code: true },
        },
        members: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            avatar: true,
            role: true,
          },
        },
        _count: {
          select: { members: true },
        },
      },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    if (currentUser.role !== Role.SUPER_ADMIN && team.companyId !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    return team;
  }

  async create(createTeamDto: CreateTeamDto, currentUser: CurrentUserData) {
    let companyId = createTeamDto.companyId;

    if (currentUser.role !== Role.SUPER_ADMIN) {
      companyId = currentUser.companyId || '';
    }

    if (!companyId) {
      throw new BadRequestException('Company ID is required');
    }

    if (createTeamDto.managerId) {
      const existingTeam = await this.prisma.team.findUnique({
        where: { managerId: createTeamDto.managerId },
      });

      if (existingTeam) {
        throw new BadRequestException('Manager already manages another team');
      }
    }

    const team = await this.prisma.team.create({
      data: {
        ...createTeamDto,
        companyId,
      },
      include: {
        manager: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    return team;
  }

  async update(id: string, updateTeamDto: UpdateTeamDto, currentUser: CurrentUserData) {
    const team = await this.prisma.team.findUnique({ where: { id } });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    if (currentUser.role !== Role.SUPER_ADMIN && team.companyId !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    if (currentUser.role === Role.MANAGER && team.managerId !== currentUser.id) {
      throw new ForbiddenException('Can only update your own team');
    }

    if (updateTeamDto.managerId && updateTeamDto.managerId !== team.managerId) {
      const existingTeam = await this.prisma.team.findUnique({
        where: { managerId: updateTeamDto.managerId },
      });

      if (existingTeam) {
        throw new BadRequestException('Manager already manages another team');
      }
    }

    const updatedTeam = await this.prisma.team.update({
      where: { id },
      data: updateTeamDto,
      include: {
        manager: {
          select: { id: true, firstName: true, lastName: true, email: true },
        },
      },
    });

    return updatedTeam;
  }

  async remove(id: string, currentUser: CurrentUserData) {
    const team = await this.prisma.team.findUnique({ where: { id } });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    if (currentUser.role !== Role.SUPER_ADMIN && team.companyId !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    await this.prisma.user.updateMany({
      where: { teamId: id },
      data: { teamId: null },
    });

    await this.prisma.team.delete({ where: { id } });

    return { message: 'Team deleted successfully' };
  }

  async addMember(teamId: string, userId: string, currentUser: CurrentUserData) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      include: { _count: { select: { members: true } } },
    });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    if (currentUser.role !== Role.SUPER_ADMIN && team.companyId !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    if (currentUser.role === Role.MANAGER && team.managerId !== currentUser.id) {
      throw new ForbiddenException('Can only manage your own team');
    }

    if (team._count.members >= MAX_TEAM_MEMBERS) {
      throw new BadRequestException(`Team cannot have more than ${MAX_TEAM_MEMBERS} members`);
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.teamId) {
      throw new BadRequestException('User is already in a team');
    }

    if (user.companyId !== team.companyId) {
      throw new BadRequestException('User must be from the same company');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { teamId },
    });

    return { message: 'Member added successfully' };
  }

  async removeMember(teamId: string, userId: string, currentUser: CurrentUserData) {
    const team = await this.prisma.team.findUnique({ where: { id: teamId } });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    if (currentUser.role !== Role.SUPER_ADMIN && team.companyId !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    if (currentUser.role === Role.MANAGER && team.managerId !== currentUser.id) {
      throw new ForbiddenException('Can only manage your own team');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user || user.teamId !== teamId) {
      throw new BadRequestException('User is not a member of this team');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { teamId: null },
    });

    return { message: 'Member removed successfully' };
  }

  async getMembers(teamId: string, currentUser: CurrentUserData) {
    const team = await this.prisma.team.findUnique({ where: { id: teamId } });

    if (!team) {
      throw new NotFoundException('Team not found');
    }

    if (currentUser.role !== Role.SUPER_ADMIN && team.companyId !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    const members = await this.prisma.user.findMany({
      where: { teamId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        avatar: true,
        role: true,
        isActive: true,
      },
    });

    return members;
  }
}
