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

import { ReviewsService } from './reviews.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewQueryDto } from './dto/review-query.dto';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser, CurrentUserData } from '@/common/decorators/current-user.decorator';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';

@ApiTags('Reviews')
@ApiBearerAuth()
@Controller('reviews')
@UseGuards(RolesGuard)
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Get all reviews' })
  async findAll(@Query() query: ReviewQueryDto, @CurrentUser() user: CurrentUserData) {
    return this.reviewsService.findAll(query, user);
  }

  @Get('my-reviews')
  @ApiOperation({ summary: 'Get reviews for current user' })
  async getMyReviews(@Query() query: ReviewQueryDto, @CurrentUser() user: CurrentUserData) {
    return this.reviewsService.getMyReviews(query, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get review by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.reviewsService.findOne(id, user);
  }

  @Post()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Create a new review' })
  async create(@Body() createReviewDto: CreateReviewDto, @CurrentUser() user: CurrentUserData) {
    return this.reviewsService.create(createReviewDto, user);
  }

  @Put(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Update review' })
  async update(
    @Param('id') id: string,
    @Body() updateReviewDto: UpdateReviewDto,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.reviewsService.update(id, updateReviewDto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Delete review' })
  async remove(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.reviewsService.remove(id, user);
  }

  @Put(':id/acknowledge')
  @ApiOperation({ summary: 'Acknowledge review' })
  async acknowledge(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.reviewsService.acknowledge(id, user);
  }
}
