import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Role } from '@/common/enums/prisma-runtime';

import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser, CurrentUserData } from '@/common/decorators/current-user.decorator';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Get all users (filtered by role access)' })
  async findAll(@Query() query: UserQueryDto, @CurrentUser() user: CurrentUserData) {
    return this.usersService.findAll(query, user);
  }

  @Get('team-members')
  @Roles(Role.MANAGER, Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get team members for task assignment' })
  async getTeamMembers(
    @Query('companyId') companyId: string | undefined,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.usersService.getTeamMembers(user, companyId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.usersService.findOne(id, user);
  }

  @Post()
  @Roles(Role.MANAGER, Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a new user' })
  async create(@Body() createUserDto: CreateUserDto, @CurrentUser() user: CurrentUserData) {
    return this.usersService.create(createUserDto, user);
  }

  @Put(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update user' })
  async update(
    @Param('id') id: string,
    @Body() updateUserDto: UpdateUserDto,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.usersService.update(id, updateUserDto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Delete user' })
  async remove(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.usersService.remove(id, user);
  }

  @Put(':id/change-password')
  @ApiOperation({ summary: 'Change user password' })
  async changePassword(
    @Param('id') id: string,
    @Body() changePasswordDto: ChangePasswordDto,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.usersService.changePassword(id, changePasswordDto, user);
  }

  @Put(':id/toggle-status')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Toggle user active status' })
  async toggleStatus(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.usersService.toggleStatus(id, user);
  }
}
