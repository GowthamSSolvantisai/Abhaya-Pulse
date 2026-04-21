import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Role, ReviewStatus } from '@/common/enums/prisma-runtime';

import { PrismaService } from '@/prisma/prisma.service';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';
import { ReviewQueryDto } from './dto/review-query.dto';
import { CurrentUserData } from '@/common/decorators/current-user.decorator';
import { createPaginationMeta } from '@/common/dto/pagination.dto';

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getManagerTeamMemberIds(managerId: string): Promise<string[]> {
    const team = await this.prisma.team.findUnique({
      where: { managerId },
      include: { members: { select: { id: true } } },
    });

    if (!team) return [];
    return team.members.map((m) => m.id);
  }

  async findAll(query: ReviewQueryDto, currentUser: CurrentUserData) {
    const { page = 1, limit = 10, subjectId, period, status, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.PerformanceReviewWhereInput = {};

    if (currentUser.role === Role.SUPER_ADMIN) {
    } else if (currentUser.role === Role.ADMIN) {
      where.subject = { companyId: currentUser.companyId };
    } else if (currentUser.role === Role.MANAGER) {
      const teamMemberIds = await this.getManagerTeamMemberIds(currentUser.id);
      where.OR = [
        { authorId: currentUser.id },
        { subjectId: { in: teamMemberIds } },
      ];
    } else {
      where.subjectId = currentUser.id;
    }

    if (subjectId) {
      where.subjectId = subjectId;
    }

    if (period) {
      where.period = period;
    }

    if (status) {
      where.status = status;
    }

    const orderBy = sortBy
      ? { [sortBy]: sortOrder || 'desc' }
      : { createdAt: 'desc' as const };

    const [reviews, total] = await Promise.all([
      this.prisma.performanceReview.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          subject: {
            select: { id: true, firstName: true, lastName: true, email: true, avatar: true },
          },
          author: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      }),
      this.prisma.performanceReview.count({ where }),
    ]);

    return {
      data: reviews,
      meta: createPaginationMeta(total, page, limit),
    };
  }

  async getMyReviews(query: ReviewQueryDto, currentUser: CurrentUserData) {
    const { page = 1, limit = 10, period, status, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.PerformanceReviewWhereInput = {
      subjectId: currentUser.id,
    };

    if (period) {
      where.period = period;
    }

    if (status) {
      where.status = status;
    }

    const orderBy = sortBy
      ? { [sortBy]: sortOrder || 'desc' }
      : { createdAt: 'desc' as const };

    const [reviews, total] = await Promise.all([
      this.prisma.performanceReview.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          author: {
            select: { id: true, firstName: true, lastName: true },
          },
        },
      }),
      this.prisma.performanceReview.count({ where }),
    ]);

    return {
      data: reviews,
      meta: createPaginationMeta(total, page, limit),
    };
  }

  async findOne(id: string, currentUser: CurrentUserData) {
    const review = await this.prisma.performanceReview.findUnique({
      where: { id },
      include: {
        subject: {
          select: { id: true, firstName: true, lastName: true, email: true, avatar: true, companyId: true, teamId: true },
        },
        author: {
          select: { id: true, firstName: true, lastName: true, email: true, avatar: true },
        },
      },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (currentUser.role === Role.SUPER_ADMIN) {
      return review;
    }

    if (currentUser.role === Role.ADMIN) {
      if (review.subject.companyId !== currentUser.companyId) {
        throw new ForbiddenException('Access denied');
      }
      return review;
    }

    if (currentUser.role === Role.MANAGER) {
      if (review.authorId === currentUser.id || review.subjectId === currentUser.id) {
        return review;
      }
      
      const teamMemberIds = await this.getManagerTeamMemberIds(currentUser.id);
      if (!teamMemberIds.includes(review.subjectId)) {
        throw new ForbiddenException('Access denied');
      }
      return review;
    }

    if (review.subjectId !== currentUser.id) {
      throw new ForbiddenException('Access denied');
    }

    return review;
  }

  async create(createReviewDto: CreateReviewDto, currentUser: CurrentUserData) {
    const subject = await this.prisma.user.findUnique({
      where: { id: createReviewDto.subjectId },
    });

    if (!subject) {
      throw new NotFoundException('Subject user not found');
    }

    if (currentUser.role === Role.ADMIN) {
      if (subject.companyId !== currentUser.companyId) {
        throw new ForbiddenException('Cannot review users from other companies');
      }
    }

    if (currentUser.role === Role.MANAGER) {
      const teamMemberIds = await this.getManagerTeamMemberIds(currentUser.id);
      if (!teamMemberIds.includes(createReviewDto.subjectId)) {
        throw new ForbiddenException('Can only review your team members');
      }
    }

    const review = await this.prisma.performanceReview.create({
      data: {
        ...createReviewDto,
        periodStart: new Date(createReviewDto.periodStart),
        periodEnd: new Date(createReviewDto.periodEnd),
        authorId: currentUser.id,
      },
      include: {
        subject: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    return review;
  }

  async update(id: string, updateReviewDto: UpdateReviewDto, currentUser: CurrentUserData) {
    const review = await this.prisma.performanceReview.findUnique({
      where: { id },
      include: { subject: { select: { companyId: true } } },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (currentUser.role === Role.ADMIN) {
      if (review.subject.companyId !== currentUser.companyId) {
        throw new ForbiddenException('Access denied');
      }
    }

    if (currentUser.role === Role.MANAGER && review.authorId !== currentUser.id) {
      throw new ForbiddenException('Can only edit your own reviews');
    }

    const updatedReview = await this.prisma.performanceReview.update({
      where: { id },
      data: updateReviewDto,
      include: {
        subject: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    return updatedReview;
  }

  async remove(id: string, currentUser: CurrentUserData) {
    const review = await this.prisma.performanceReview.findUnique({
      where: { id },
      include: { subject: { select: { companyId: true } } },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (currentUser.role === Role.ADMIN) {
      if (review.subject.companyId !== currentUser.companyId) {
        throw new ForbiddenException('Access denied');
      }
    }

    if (currentUser.role === Role.MANAGER && review.authorId !== currentUser.id) {
      throw new ForbiddenException('Can only delete your own reviews');
    }

    await this.prisma.performanceReview.delete({ where: { id } });

    return { message: 'Review deleted successfully' };
  }

  async acknowledge(id: string, currentUser: CurrentUserData) {
    const review = await this.prisma.performanceReview.findUnique({
      where: { id },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.subjectId !== currentUser.id) {
      throw new ForbiddenException('Can only acknowledge your own reviews');
    }

    const updatedReview = await this.prisma.performanceReview.update({
      where: { id },
      data: {
        status: ReviewStatus.ACKNOWLEDGED,
        acknowledgedAt: new Date(),
      },
    });

    return updatedReview;
  }
}
