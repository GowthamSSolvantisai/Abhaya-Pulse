import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Prisma } from '@prisma/client';
import { Role } from '@/common/enums/prisma-runtime';

import { ActivityLogService } from '@/modules/activity-log/activity-log.service';
import { PrismaService } from '@/prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CurrentUserData } from '@/common/decorators/current-user.decorator';
import { createPaginationMeta } from '@/common/dto/pagination.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLog: ActivityLogService,
  ) {}

  async findAll(query: UserQueryDto, currentUser: CurrentUserData) {
    const { page = 1, limit = 10, search, role, companyId, isActive, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.UserWhereInput = {};

    if (currentUser.role === Role.SUPER_ADMIN || currentUser.role === Role.ADMIN) {
      if (companyId) {
        where.companyId = companyId;
      }
    } else if (currentUser.role === Role.MANAGER) {
      const team = await this.prisma.team.findUnique({
        where: { managerId: currentUser.id },
        select: { id: true },
      });

      if (team) {
        where.teamId = team.id;
      } else {
        where.id = currentUser.id;
      }
    } else if (currentUser.role === Role.ASSOCIATE) {
      if (!currentUser.companyId) {
        return {
          data: [],
          meta: createPaginationMeta(0, page, limit),
        };
      }
      where.companyId = currentUser.companyId;
    } else {
      where.id = currentUser.id;
    }

    if (search) {
      where.AND = [
        {
          OR: [
            { firstName: { contains: search, mode: 'insensitive' } },
            { lastName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        },
      ];
    }

    if (role && (currentUser.role === Role.SUPER_ADMIN || currentUser.role === Role.ADMIN)) {
      where.role = role;
    }

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    const orderBy = sortBy
      ? { [sortBy]: sortOrder || 'desc' }
      : { createdAt: 'desc' as const };

    const [users, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          avatar: true,
          phone: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          company: {
            select: { id: true, name: true, code: true },
          },
          teamMembership: {
            select: { id: true, name: true },
          },
          managedTeam: {
            select: { id: true, name: true },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: users,
      meta: createPaginationMeta(total, page, limit),
    };
  }

  async getTeamMembers(currentUser: CurrentUserData, companyId?: string) {
    if (currentUser.role === Role.ASSOCIATE) {
      return { data: [] };
    }

    let where: Prisma.UserWhereInput = {
      isActive: true,
    };

    if (currentUser.role === Role.SUPER_ADMIN) {
      where.role = { in: [Role.ASSOCIATE, Role.MANAGER] };
      if (companyId) {
        where.companyId = companyId;
      }
    } else if (currentUser.role === Role.ADMIN) {
      where.role = { in: [Role.ASSOCIATE, Role.MANAGER] };
      if (companyId) {
        where.companyId = companyId;
      } else if (currentUser.companyId) {
        where.companyId = currentUser.companyId;
      }
    } else if (currentUser.role === Role.MANAGER) {
      const team = await this.prisma.team.findUnique({
        where: { managerId: currentUser.id },
        select: { id: true },
      });

      const orConditions: Prisma.UserWhereInput[] = [{ id: currentUser.id }];
      
      if (team) {
        orConditions.push({ teamId: team.id, role: Role.ASSOCIATE });
      }

      where = {
        isActive: true,
        OR: orConditions,
      };
    }

    const users = await this.prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        avatar: true,
      },
      orderBy: { firstName: 'asc' },
    });

    return { data: users };
  }

  async findOne(id: string, currentUser: CurrentUserData) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        avatar: true,
        phone: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        updatedAt: true,
        companyId: true,
        company: {
          select: { id: true, name: true, code: true },
        },
        teamMembership: {
          select: { id: true, name: true },
        },
        managedTeam: {
          select: { id: true, name: true, _count: { select: { members: true } } },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (currentUser.role === Role.SUPER_ADMIN) {
      return user;
    }

    if (currentUser.role === Role.ADMIN) {
      if (user.company?.id !== currentUser.companyId) {
        throw new ForbiddenException('Access denied');
      }
      return user;
    }

    if (currentUser.role === Role.MANAGER) {
      if (user.id === currentUser.id) {
        return user;
      }
      
      const team = await this.prisma.team.findUnique({
        where: { managerId: currentUser.id },
        select: { id: true },
      });

      if (!team || user.teamMembership?.id !== team.id) {
        throw new ForbiddenException('Access denied');
      }
      return user;
    }

    if (user.id !== currentUser.id) {
      throw new ForbiddenException('Access denied');
    }

    return user;
  }

  async create(createUserDto: CreateUserDto, currentUser: CurrentUserData) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: createUserDto.email },
    });

    if (existingUser) {
      throw new BadRequestException('Email already exists');
    }

    const hashedPassword = await bcrypt.hash(createUserDto.password, 10);

    let companyId = createUserDto.companyId;
    let teamId: string | undefined;
    let role = createUserDto.role;

    // MANAGER callers can only create users within their own company
    if (currentUser.role === Role.MANAGER) {
      companyId = currentUser.companyId || undefined;
    }

    // ADMIN: use the companyId they chose in the form; fall back to their own
    if (currentUser.role === Role.ADMIN) {
      companyId = companyId || currentUser.companyId || undefined;
    }

    // MANAGER / ASSOCIATE must always have a company
    if ((role === Role.MANAGER || role === Role.ASSOCIATE) && !companyId) {
      throw new BadRequestException('Company is required for manager and associate users');
    }

    // SUPER_ADMIN / ADMIN users themselves have no company
    if (role === Role.SUPER_ADMIN || role === Role.ADMIN) {
      companyId = undefined;
      teamId = undefined;
    }

    if (currentUser.role === Role.MANAGER) {
      if (createUserDto.role && createUserDto.role !== Role.ASSOCIATE) {
        throw new ForbiddenException('Managers can only onboard associates');
      }
      role = Role.ASSOCIATE;

      const team = await this.prisma.team.findUnique({
        where: { managerId: currentUser.id },
        select: { id: true },
      });

      if (!team) {
        throw new BadRequestException('You must have a team to onboard employees');
      }

      teamId = team.id;
    } else if (
      (currentUser.role === Role.SUPER_ADMIN || currentUser.role === Role.ADMIN) &&
      role === Role.ASSOCIATE &&
      createUserDto.teamId
    ) {
      const team = await this.prisma.team.findFirst({
        where: {
          id: createUserDto.teamId,
          companyId: companyId || undefined,
        },
        select: { id: true },
      });

      if (!team) {
        throw new BadRequestException('Team not found for the selected company');
      }

      teamId = team.id;
    }

    const user = await this.prisma.user.create({
      data: {
        ...createUserDto,
        role,
        password: hashedPassword,
        companyId,
        teamId,
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        createdAt: true,
        companyId: true,
      },
    });

    void this.activityLog.record({
      userId: currentUser.id,
      companyId: user.companyId ?? undefined,
      action: `User ${user.firstName} ${user.lastName} added`,
      entityType: 'USER',
      entityId: user.id,
    });

    return user;
  }

  async update(id: string, updateUserDto: UpdateUserDto, currentUser: CurrentUserData) {
    const existingUser = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!existingUser) {
      throw new NotFoundException('User not found');
    }

    if (currentUser.role === Role.MANAGER) {
      throw new ForbiddenException('Managers cannot update users');
    }

    if (currentUser.role === Role.ADMIN && existingUser.companyId !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    const { teamId: incomingTeamId, ...restUpdate } = updateUserDto;
    const data: Prisma.UserUncheckedUpdateInput = {
      ...(restUpdate as Prisma.UserUncheckedUpdateInput),
    };

    const effectiveRole = (updateUserDto.role || existingUser.role) as Role;
    const effectiveCompanyId =
      updateUserDto.companyId !== undefined ? updateUserDto.companyId : existingUser.companyId;

    if ((effectiveRole === Role.MANAGER || effectiveRole === Role.ASSOCIATE) && !effectiveCompanyId) {
      throw new BadRequestException('Company is required for manager and associate users');
    }

    if (effectiveRole === Role.SUPER_ADMIN || effectiveRole === Role.ADMIN) {
      data.companyId = null;
      data.teamId = null;
    }

    if (incomingTeamId !== undefined) {
      if (effectiveRole !== Role.ASSOCIATE) {
        throw new BadRequestException('Only associates can be assigned to a team');
      }
      const normalized =
        incomingTeamId === '' || incomingTeamId === null ? null : incomingTeamId;
      if (normalized === null) {
        data.teamId = null;
      } else {
        const team = await this.prisma.team.findFirst({
          where: {
            id: normalized,
            companyId: existingUser.companyId || undefined,
          },
          select: { id: true },
        });
        if (!team) {
          throw new BadRequestException('Team not found for this user company');
        }
        data.teamId = normalized;
      }
    }

    const user = await this.prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        avatar: true,
        phone: true,
        role: true,
        isActive: true,
        updatedAt: true,
      },
    });

    return user;
  }

  async remove(id: string, currentUser: CurrentUserData) {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (currentUser.role === Role.MANAGER) {
      throw new ForbiddenException('Managers cannot delete users');
    }

    if (currentUser.role === Role.ADMIN && user.companyId !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    if (user.id === currentUser.id) {
      throw new BadRequestException('Cannot delete your own account');
    }

    await this.prisma.user.delete({ where: { id } });

    return { message: 'User deleted successfully' };
  }

  async changePassword(id: string, changePasswordDto: ChangePasswordDto, currentUser: CurrentUserData) {
    if (id !== currentUser.id && currentUser.role !== Role.SUPER_ADMIN) {
      throw new ForbiddenException('Can only change your own password');
    }

    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isCurrentPasswordValid = await bcrypt.compare(
      changePasswordDto.currentPassword,
      user.password
    );

    if (!isCurrentPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(changePasswordDto.newPassword, 10);

    await this.prisma.user.update({
      where: { id },
      data: { password: hashedPassword },
    });

    return { message: 'Password changed successfully' };
  }

  async toggleStatus(id: string, currentUser: CurrentUserData) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (currentUser.role === Role.MANAGER) {
      throw new ForbiddenException('Managers cannot change user status');
    }

    if (currentUser.role === Role.ADMIN && user.companyId !== currentUser.companyId) {
      throw new ForbiddenException('Access denied');
    }

    if (user.id === currentUser.id) {
      throw new BadRequestException('Cannot deactivate your own account');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: { isActive: !user.isActive },
      select: { id: true, isActive: true },
    });

    return updatedUser;
  }
}
