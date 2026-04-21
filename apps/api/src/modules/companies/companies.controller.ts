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

import { CompaniesService } from './companies.service';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';
import { CompanyQueryDto } from './dto/company-query.dto';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser, CurrentUserData } from '@/common/decorators/current-user.decorator';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';

@ApiTags('Companies')
@ApiBearerAuth()
@Controller('companies')
@UseGuards(RolesGuard)
export class CompaniesController {
  constructor(private readonly companiesService: CompaniesService) {}

  @Get()
  @ApiOperation({ summary: 'Get all companies' })
  async findAll(@Query() query: CompanyQueryDto, @CurrentUser() user: CurrentUserData) {
    return this.companiesService.findAll(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get company by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.companiesService.findOne(id, user);
  }

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Create a new company' })
  async create(
    @Body() createCompanyDto: CreateCompanyDto,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.companiesService.create(createCompanyDto, user);
  }

  @Put(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Update company' })
  async update(
    @Param('id') id: string,
    @Body() updateCompanyDto: UpdateCompanyDto,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.companiesService.update(id, updateCompanyDto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Delete company' })
  async remove(@Param('id') id: string) {
    return this.companiesService.remove(id);
  }

  @Put(':id/toggle-status')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @ApiOperation({ summary: 'Toggle company status' })
  async toggleStatus(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.companiesService.toggleStatus(id, user);
  }

  @Get(':id/stats')
  @ApiOperation({ summary: 'Get company statistics' })
  async getStats(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.companiesService.getStats(id, user);
  }
}
