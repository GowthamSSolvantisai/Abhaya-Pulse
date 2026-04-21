import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { NotificationType } from '@/common/enums/prisma-runtime';

import { PrismaService } from '@/prisma/prisma.service';
import { CurrentUserData } from '@/common/decorators/current-user.decorator';
import { PaginationDto, createPaginationMeta } from '@/common/dto/pagination.dto';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: PaginationDto, currentUser: CurrentUserData) {
    const { page = 1, limit = 20 } = query;
    const skip = (page - 1) * limit;

    const [notifications, total] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId: currentUser.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({
        where: { userId: currentUser.id },
      }),
    ]);

    return {
      data: notifications,
      meta: createPaginationMeta(total, page, limit),
    };
  }

  async getUnreadCount(currentUser: CurrentUserData) {
    const count = await this.prisma.notification.count({
      where: {
        userId: currentUser.id,
        isRead: false,
      },
    });

    return { count };
  }

  async markAsRead(id: string, currentUser: CurrentUserData) {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (notification.userId !== currentUser.id) {
      throw new ForbiddenException('Access denied');
    }

    const updated = await this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });

    return updated;
  }

  async markAllAsRead(currentUser: CurrentUserData) {
    await this.prisma.notification.updateMany({
      where: {
        userId: currentUser.id,
        isRead: false,
      },
      data: { isRead: true },
    });

    return { message: 'All notifications marked as read' };
  }

  async remove(id: string, currentUser: CurrentUserData) {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (notification.userId !== currentUser.id) {
      throw new ForbiddenException('Access denied');
    }

    await this.prisma.notification.delete({ where: { id } });

    return { message: 'Notification deleted' };
  }

  async create(
    userId: string,
    type: NotificationType,
    title: string,
    message: string,
    link?: string
  ) {
    const notification = await this.prisma.notification.create({
      data: {
        userId,
        type,
        title,
        message,
        link,
      },
    });

    return notification;
  }
}
