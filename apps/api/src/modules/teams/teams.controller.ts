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

import { TeamsService } from './teams.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { TeamQueryDto } from './dto/team-query.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser, CurrentUserData } from '@/common/decorators/current-user.decorator';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';

@ApiTags('Teams')
@ApiBearerAuth()
@Controller('teams')
@UseGuards(RolesGuard)
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all teams' })
  async findAll(@Query() query: TeamQueryDto, @CurrentUser() user: CurrentUserData) {
    return this.teamsService.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get team by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.teamsService.findOne(id, user);
  }

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a new team' })
  async create(@Body() createTeamDto: CreateTeamDto, @CurrentUser() user: CurrentUserData) {
    return this.teamsService.create(createTeamDto, user);
  }

  @Put(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Update team' })
  async update(
    @Param('id') id: string,
    @Body() updateTeamDto: UpdateTeamDto,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.teamsService.update(id, updateTeamDto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Delete team' })
  async remove(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.teamsService.remove(id, user);
  }

  @Post(':id/members')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Add member to team' })
  async addMember(
    @Param('id') id: string,
    @Body() addMemberDto: AddMemberDto,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.teamsService.addMember(id, addMemberDto.userId, user);
  }

  @Delete(':id/members/:userId')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Remove member from team' })
  async removeMember(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.teamsService.removeMember(id, userId, user);
  }

  @Get(':id/members')
  @ApiOperation({ summary: 'Get team members' })
  async getMembers(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.teamsService.getMembers(id, user);
  }
}
