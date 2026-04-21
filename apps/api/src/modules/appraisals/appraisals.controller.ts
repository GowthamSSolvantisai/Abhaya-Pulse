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

import { AppraisalsService } from './appraisals.service';
import { CreateAppraisalDto } from './dto/create-appraisal.dto';
import { UpdateAppraisalDto } from './dto/update-appraisal.dto';
import { AppraisalQueryDto } from './dto/appraisal-query.dto';
import { ApproveAppraisalDto } from './dto/approve-appraisal.dto';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser, CurrentUserData } from '@/common/decorators/current-user.decorator';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';

@ApiTags('Appraisals')
@ApiBearerAuth()
@Controller('appraisals')
@UseGuards(RolesGuard)
export class AppraisalsController {
  constructor(private readonly appraisalsService: AppraisalsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Get all appraisals' })
  async findAll(@Query() query: AppraisalQueryDto, @CurrentUser() user: CurrentUserData) {
    return this.appraisalsService.findAll(query, user);
  }

  @Get('my-appraisals')
  @ApiOperation({ summary: 'Get appraisals for current user' })
  async getMyAppraisals(@Query() query: AppraisalQueryDto, @CurrentUser() user: CurrentUserData) {
    return this.appraisalsService.getMyAppraisals(query, user);
  }

  @Get('pending')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get pending appraisals for approval' })
  async getPendingAppraisals(@Query() query: AppraisalQueryDto, @CurrentUser() user: CurrentUserData) {
    return this.appraisalsService.getPendingAppraisals(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get appraisal by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.appraisalsService.findOne(id, user);
  }

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Create a new appraisal' })
  async create(@Body() createAppraisalDto: CreateAppraisalDto, @CurrentUser() user: CurrentUserData) {
    return this.appraisalsService.create(createAppraisalDto, user);
  }

  @Put(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Update appraisal' })
  async update(
    @Param('id') id: string,
    @Body() updateAppraisalDto: UpdateAppraisalDto,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.appraisalsService.update(id, updateAppraisalDto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Delete appraisal' })
  async remove(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.appraisalsService.remove(id, user);
  }

  @Put(':id/approve')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Approve or reject appraisal' })
  async approve(
    @Param('id') id: string,
    @Body() approveAppraisalDto: ApproveAppraisalDto,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.appraisalsService.approve(id, approveAppraisalDto, user);
  }
}
