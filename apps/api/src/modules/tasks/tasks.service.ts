import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { createReadStream } from 'fs';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { join } from 'path';
import { NotificationType, Role, TaskStatus } from '@/common/enums/prisma-runtime';

import { PrismaService } from '@/prisma/prisma.service';
import { ActivityLogService } from '@/modules/activity-log/activity-log.service';
import { NotificationsService } from '@/modules/notifications/notifications.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TaskQueryDto } from './dto/task-query.dto';
import { CreateTaskUpdateDto } from './dto/create-task-update.dto';
import { CurrentUserData } from '@/common/decorators/current-user.decorator';
import { createPaginationMeta } from '@/common/dto/pagination.dto';

import { taskAttachmentDiskPath } from './task-attachments.storage';

const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

function sanitizeOriginalFileName(name: string): string {
  const base = name.replace(/[/\\?%*:|"<>]/g, '_').trim() || 'file';
  return base.slice(0, 220);
}

function truncateText(s: string, max = 120): string {
  const t = s.trim();
  return t.length <= max ? t : `${t.slice(0, max)}…`;
}

@Injectable()
export class TasksService {
  private readonly uploadRoot: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly activityLog: ActivityLogService,
  ) {
    this.uploadRoot = join(process.cwd(), 'uploads', 'task-attachments');
  }

  private diskPathForAttachment(attachmentId: string): string {
    return taskAttachmentDiskPath(this.uploadRoot, attachmentId);
  }

  private async ensureUploadRoot(): Promise<void> {
    await mkdir(this.uploadRoot, { recursive: true });
  }

  private async getManagerTeamMemberIds(managerId: string): Promise<string[]> {
    const team = await this.prisma.team.findUnique({
      where: { managerId },
      include: { members: { select: { id: true } } },
    });

    if (!team) return [];
    return team.members.map((m) => m.id);
  }

  async findAll(query: TaskQueryDto, currentUser: CurrentUserData) {
    const {
      page = 1,
      limit = 10,
      search,
      status,
      priority,
      assigneeId,
      companyId,
      sortBy,
      sortOrder,
    } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.TaskWhereInput = {};

    if (currentUser.role === Role.SUPER_ADMIN || currentUser.role === Role.ADMIN) {
      if (companyId) {
        where.companyId = companyId;
      } else if (currentUser.companyId) {
        where.companyId = currentUser.companyId;
      }
    } else if (currentUser.role === Role.MANAGER) {
      const teamMemberIds = await this.getManagerTeamMemberIds(currentUser.id);
      where.OR = [
        { creatorId: currentUser.id },
        { assigneeId: { in: [...teamMemberIds, currentUser.id] } },
      ];
    } else if (currentUser.role === Role.ASSOCIATE) {
      if (!currentUser.companyId) {
        return {
          data: [],
          meta: createPaginationMeta(0, page, limit),
        };
      }
      where.companyId = currentUser.companyId;
    } else {
      where.assigneeId = currentUser.id;
    }

    if (search) {
      const searchFilter = {
        OR: [
          { title: { contains: search, mode: 'insensitive' as const } },
          { description: { contains: search, mode: 'insensitive' as const } },
        ],
      };
      where.AND = where.AND ? [...(Array.isArray(where.AND) ? where.AND : [where.AND]), searchFilter] : [searchFilter];
    }

    if (status) {
      where.status = status;
    }

    if (priority) {
      where.priority = priority;
    }

    if (assigneeId) {
      where.assigneeId = assigneeId;
    }

    const orderBy = sortBy
      ? { [sortBy]: sortOrder || 'desc' }
      : { createdAt: 'desc' as const };

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          assignee: {
            select: { id: true, firstName: true, lastName: true, avatar: true },
          },
          creator: {
            select: { id: true, firstName: true, lastName: true },
          },
          editedBy: {
            select: { id: true, firstName: true, lastName: true },
          },
          company: {
            select: { id: true, name: true, code: true },
          },
          _count: {
            select: { updates: true, attachments: true },
          },
        },
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      data: tasks,
      meta: createPaginationMeta(total, page, limit),
    };
  }

  async getMyTasks(query: TaskQueryDto, currentUser: CurrentUserData) {
    const { page = 1, limit = 10, status, priority, sortBy, sortOrder } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.TaskWhereInput = {
      assigneeId: currentUser.id,
    };

    if (status) {
      where.status = status;
    }

    if (priority) {
      where.priority = priority;
    }

    const orderBy = sortBy
      ? { [sortBy]: sortOrder || 'desc' }
      : { dueDate: 'asc' as const };

    const [tasks, total] = await Promise.all([
      this.prisma.task.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          creator: {
            select: { id: true, firstName: true, lastName: true },
          },
          _count: {
            select: { updates: true, attachments: true },
          },
        },
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      data: tasks,
      meta: createPaginationMeta(total, page, limit),
    };
  }

  async findOne(id: string, currentUser: CurrentUserData) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: {
        assignee: {
          select: { id: true, firstName: true, lastName: true, email: true, avatar: true },
        },
        creator: {
          select: { id: true, firstName: true, lastName: true, email: true, avatar: true },
        },
        updates: {
          orderBy: { createdAt: 'desc' },
          include: {
            author: {
              select: { id: true, firstName: true, lastName: true, avatar: true },
            },
          },
        },
        attachments: true,
        company: {
          select: { id: true, name: true },
        },
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.checkTaskAccess(task, currentUser);

    return task;
  }

  async create(createTaskDto: CreateTaskDto, currentUser: CurrentUserData) {
    let companyId = createTaskDto.companyId;

    if (currentUser.role === Role.SUPER_ADMIN || currentUser.role === Role.ADMIN) {
      if (!companyId && !currentUser.companyId) {
        throw new BadRequestException('Company ID is required');
      }
      companyId = companyId || currentUser.companyId || '';
    } else {
      companyId = currentUser.companyId || '';
    }

    if (!companyId) {
      throw new BadRequestException('Company ID is required');
    }

    const rawAssignee = createTaskDto.assigneeId?.trim();
    let assigneeId: string | undefined =
      rawAssignee && rawAssignee !== '_none' ? rawAssignee : undefined;

    if (currentUser.role === Role.ASSOCIATE) {
      assigneeId = currentUser.id;
    } else if (currentUser.role === Role.MANAGER && assigneeId) {
      const teamMemberIds = await this.getManagerTeamMemberIds(currentUser.id);
      if (!teamMemberIds.includes(assigneeId) && assigneeId !== currentUser.id) {
        throw new ForbiddenException('Can only assign tasks to your team members');
      }
    }

    if (assigneeId) {
      const assigneeUser = await this.prisma.user.findUnique({
        where: { id: assigneeId },
        select: { id: true },
      });
      if (!assigneeUser) {
        throw new BadRequestException('Assignee not found');
      }
    }

    const task = await this.prisma.task.create({
      data: {
        title: createTaskDto.title,
        description: createTaskDto.description,
        priority: createTaskDto.priority,
        dueDate: createTaskDto.dueDate ? new Date(createTaskDto.dueDate) : null,
        assigneeId: assigneeId ?? null,
        companyId,
        creatorId: currentUser.id,
      },
      include: {
        assignee: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
        company: {
          select: { id: true, name: true },
        },
      },
    });

    if (task.assigneeId && task.assigneeId !== currentUser.id) {
      void this.notificationsService
        .create(
          task.assigneeId,
          NotificationType.TASK_ASSIGNED,
          'New task assigned',
          task.title,
          `/dashboard/tasks/${task.id}`,
        )
        .catch(() => undefined);
    }
    if (task.assignee?.phone) {
      void this.sendWhatsAppNotification({
        event_type: 'TASK_ASSIGNED',
        employee_phone: task.assignee.phone,
        employee_name: `${task.assignee.firstName} ${task.assignee.lastName}`,
        title: 'New task assigned',
        message: `You have been assigned: ${task.title}`,
        link: `${process.env.APP_WEB_URL || 'http://localhost:3000'}/dashboard/tasks/${task.id}`,
        company_name: task.company?.name || companyId,
      });
    }

    void this.activityLog.record({
      userId: currentUser.id,
      companyId,
      action: task.assigneeId
        ? `Task "${task.title}" created`
        : `Task "${task.title}" created (unassigned)`,
      entityType: 'TASK',
      entityId: task.id,
    });

    return task;
  }

  async update(id: string, updateTaskDto: UpdateTaskDto, currentUser: CurrentUserData) {
    const task = await this.prisma.task.findUnique({ where: { id } });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const prevAssigneeId = task.assigneeId;
    const prevStatus = task.status;

    await this.checkTaskAccess(task, currentUser);

    const canEditAllFields =
      currentUser.role === Role.SUPER_ADMIN ||
      currentUser.role === Role.ADMIN ||
      task.creatorId === currentUser.id;

    if (!canEditAllFields && currentUser.role === Role.ASSOCIATE) {
      const allowedFields = ['progress', 'status'];
      const updateKeys = Object.keys(updateTaskDto);
      const hasDisallowedFields = updateKeys.some((key) => !allowedFields.includes(key));

      if (hasDisallowedFields) {
        throw new ForbiddenException('Associates can only update progress and status');
      }
    }

    if (updateTaskDto.assigneeId && currentUser.role === Role.MANAGER) {
      const teamMemberIds = await this.getManagerTeamMemberIds(currentUser.id);
      if (!teamMemberIds.includes(updateTaskDto.assigneeId) && updateTaskDto.assigneeId !== currentUser.id) {
        throw new ForbiddenException('Can only assign tasks to your team members');
      }
    }

    const updateData: Prisma.TaskUpdateInput = {
      editedBy: { connect: { id: currentUser.id } },
    };

    if (updateTaskDto.title) updateData.title = updateTaskDto.title;
    if (updateTaskDto.description !== undefined) updateData.description = updateTaskDto.description;
    if (updateTaskDto.status !== undefined && updateTaskDto.status !== null) {
      updateData.status = updateTaskDto.status;
    }
    if (updateTaskDto.priority) updateData.priority = updateTaskDto.priority;
    if (updateTaskDto.progress !== undefined) updateData.progress = updateTaskDto.progress;
    if (updateTaskDto.dueDate) updateData.dueDate = new Date(updateTaskDto.dueDate);
    if (updateTaskDto.assigneeId !== undefined) {
      updateData.assignee = updateTaskDto.assigneeId
        ? { connect: { id: updateTaskDto.assigneeId } }
        : { disconnect: true };
    }

    if (updateTaskDto.status === TaskStatus.IN_PROGRESS && !task.startedAt) {
      updateData.startedAt = new Date();
    }

    if (updateTaskDto.status === TaskStatus.COMPLETED) {
      updateData.completedAt = new Date();
      updateData.progress = 100;
    }

    const updatedTask = await this.prisma.task.update({
      where: { id },
      data: updateData,
      include: {
        assignee: {
          select: { id: true, firstName: true, lastName: true, phone: true },
        },
        editedBy: {
          select: { id: true, firstName: true, lastName: true },
        },
        company: {
          select: { id: true, name: true },
        },
      },
    });

    if (
      updateTaskDto.assigneeId !== undefined &&
      updatedTask.assigneeId &&
      updatedTask.assigneeId !== prevAssigneeId &&
      updatedTask.assigneeId !== currentUser.id
    ) {
      void this.notificationsService
        .create(
          updatedTask.assigneeId,
          NotificationType.TASK_ASSIGNED,
          'Task assigned to you',
          updatedTask.title,
          `/dashboard/tasks/${updatedTask.id}`,
        )
        .catch(() => undefined);
    }

    if (
      updateTaskDto.assigneeId !== undefined &&
      updatedTask.assigneeId !== prevAssigneeId
    ) {
      void this.activityLog.record({
        userId: currentUser.id,
        companyId: task.companyId,
        action: `Task "${updatedTask.title}" assignee updated`,
        entityType: 'TASK',
        entityId: updatedTask.id,
      });
    }

    if (
      updateTaskDto.assigneeId !== undefined &&
      updatedTask.assigneeId &&
      updatedTask.assigneeId !== prevAssigneeId &&
      updatedTask.assignee?.phone
    ) {
      void this.sendWhatsAppNotification({
        event_type: 'TASK_ASSIGNED',
        employee_phone: updatedTask.assignee.phone,
        employee_name: `${updatedTask.assignee.firstName} ${updatedTask.assignee.lastName}`,
        title: 'Task assigned to you',
        message: `You have been assigned: ${updatedTask.title}`,
        link: `${process.env.APP_WEB_URL || 'http://localhost:3000'}/dashboard/tasks/${updatedTask.id}`,
        company_name: updatedTask.company?.name || task.companyId,
      });
    }

    if (
      updateTaskDto.status !== undefined &&
      updateTaskDto.status !== null &&
      updatedTask.status !== prevStatus
    ) {
      const otherId =
        currentUser.id === task.creatorId ? updatedTask.assigneeId : task.creatorId;

      if (otherId && otherId !== currentUser.id) {
        const completed = updatedTask.status === TaskStatus.COMPLETED;
        void this.notificationsService
          .create(
            otherId,
            completed ? NotificationType.TASK_COMPLETED : NotificationType.TASK_UPDATED,
            completed ? 'Task completed' : 'Task status updated',
            `${updatedTask.title}: ${updatedTask.status}`,
            `/dashboard/tasks/${updatedTask.id}`,
          )
          .catch(() => undefined);
      }

      void this.activityLog.record({
        userId: currentUser.id,
        companyId: task.companyId,
        action: `Task "${updatedTask.title}" → ${updatedTask.status}`,
        entityType: 'TASK',
        entityId: updatedTask.id,
      });
    }

    return updatedTask;
  }

  async remove(id: string, currentUser: CurrentUserData) {
    const task = await this.prisma.task.findUnique({ where: { id } });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.checkTaskAccess(task, currentUser);

    if (currentUser.role === Role.MANAGER && task.creatorId !== currentUser.id) {
      throw new ForbiddenException('Can only delete tasks you created');
    }

    if (currentUser.role === Role.ASSOCIATE && task.creatorId !== currentUser.id) {
      throw new ForbiddenException('Can only delete tasks you created');
    }

    void this.activityLog.record({
      userId: currentUser.id,
      companyId: task.companyId,
      action: `Task "${task.title}" deleted`,
      entityType: 'TASK',
      entityId: task.id,
    });

    await this.prisma.task.delete({ where: { id } });

    return { message: 'Task deleted successfully' };
  }

  async addUpdate(id: string, createTaskUpdateDto: CreateTaskUpdateDto, currentUser: CurrentUserData) {
    const task = await this.prisma.task.findUnique({ where: { id } });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.checkTaskAccess(task, currentUser);

    const taskUpdate = await this.prisma.taskUpdate.create({
      data: {
        content: createTaskUpdateDto.content,
        progress: createTaskUpdateDto.progress,
        taskId: id,
        authorId: currentUser.id,
      },
      include: {
        author: {
          select: { id: true, firstName: true, lastName: true, avatar: true },
        },
      },
    });

    if (createTaskUpdateDto.progress !== undefined) {
      await this.prisma.task.update({
        where: { id },
        data: { progress: createTaskUpdateDto.progress },
      });
    }

    const recipients = new Set<string>();
    if (task.creatorId && task.creatorId !== currentUser.id) {
      recipients.add(task.creatorId);
    }
    if (task.assigneeId && task.assigneeId !== currentUser.id) {
      recipients.add(task.assigneeId);
    }
    const preview = truncateText(createTaskUpdateDto.content || 'Update posted', 160);
    for (const uid of recipients) {
      void this.notificationsService
        .create(
          uid,
          NotificationType.TASK_UPDATED,
          'Task activity',
          `${task.title}: ${preview}`,
          `/dashboard/tasks/${task.id}`,
        )
        .catch(() => undefined);
    }

    return taskUpdate;
  }

  async getUpdates(id: string, currentUser: CurrentUserData) {
    const task = await this.prisma.task.findUnique({ where: { id } });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.checkTaskAccess(task, currentUser);

    const updates = await this.prisma.taskUpdate.findMany({
      where: { taskId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        author: {
          select: { id: true, firstName: true, lastName: true, avatar: true },
        },
      },
    });

    return updates;
  }

  /** Deletes a TaskUpdate row (shown as “Comments” on the task detail UI). */
  async removeComment(taskId: string, commentId: string, currentUser: CurrentUserData) {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.checkTaskAccess(task, currentUser);

    const comment = await this.prisma.taskUpdate.findFirst({
      where: { id: commentId, taskId },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    const allowed =
      currentUser.role === Role.SUPER_ADMIN ||
      currentUser.role === Role.ADMIN ||
      comment.authorId === currentUser.id ||
      task.creatorId === currentUser.id;

    if (!allowed) {
      throw new ForbiddenException('You cannot delete this comment');
    }

    await this.prisma.taskUpdate.delete({
      where: { id: comment.id },
    });

    return { message: 'Comment deleted' };
  }

  async updateStatus(id: string, status: string, currentUser: CurrentUserData) {
    const task = await this.prisma.task.findUnique({ where: { id } });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.checkTaskAccess(task, currentUser);

    const updateData: Prisma.TaskUpdateInput = {
      status: status as TaskStatus,
    };

    if (status === TaskStatus.IN_PROGRESS && !task.startedAt) {
      updateData.startedAt = new Date();
    }

    if (status === TaskStatus.COMPLETED) {
      updateData.completedAt = new Date();
      updateData.progress = 100;
    }

    const updatedTask = await this.prisma.task.update({
      where: { id },
      data: updateData,
    });

    return updatedTask;
  }

  async updateProgress(id: string, progress: number, currentUser: CurrentUserData) {
    const task = await this.prisma.task.findUnique({ where: { id } });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.checkTaskAccess(task, currentUser);

    if (progress < 0 || progress > 100) {
      throw new BadRequestException('Progress must be between 0 and 100');
    }

    const updateData: Prisma.TaskUpdateInput = { progress };

    if (progress === 100) {
      updateData.status = TaskStatus.COMPLETED;
      updateData.completedAt = new Date();
    } else if (progress > 0 && task.status === TaskStatus.PENDING) {
      updateData.status = TaskStatus.IN_PROGRESS;
      if (!task.startedAt) {
        updateData.startedAt = new Date();
      }
    }

    const updatedTask = await this.prisma.task.update({
      where: { id },
      data: updateData,
    });

    return updatedTask;
  }

  async addAttachment(
    taskId: string,
    file: Express.Multer.File | undefined,
    currentUser: CurrentUserData,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('File is required');
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      throw new BadRequestException(`File too large (max ${MAX_ATTACHMENT_BYTES / (1024 * 1024)} MB)`);
    }

    const task = await this.prisma.task.findUnique({ where: { id: taskId } });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.checkTaskAccess(task, currentUser);

    const safeName = sanitizeOriginalFileName(file.originalname || 'file');
    const mimeType = file.mimetype || 'application/octet-stream';

    const attachment = await this.prisma.taskAttachment.create({
      data: {
        taskId,
        fileName: safeName,
        fileUrl: '__pending__',
        fileSize: file.size,
        mimeType,
      },
    });

    await this.ensureUploadRoot();
    const diskPath = this.diskPathForAttachment(attachment.id);
    await writeFile(diskPath, file.buffer);

    const fileUrl = `/tasks/${taskId}/attachments/${attachment.id}/download`;
    const saved = await this.prisma.taskAttachment.update({
      where: { id: attachment.id },
      data: { fileUrl },
    });

    return saved;
  }

  async removeAttachment(taskId: string, attachmentId: string, currentUser: CurrentUserData) {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.assertCanModifyAttachments(task, currentUser);

    const attachment = await this.prisma.taskAttachment.findFirst({
      where: { id: attachmentId, taskId },
    });

    if (!attachment) {
      throw new NotFoundException('Attachment not found');
    }

    const diskPath = this.diskPathForAttachment(attachment.id);
    await unlink(diskPath).catch(() => undefined);

    await this.prisma.taskAttachment.delete({
      where: { id: attachment.id },
    });

    return { message: 'Attachment removed' };
  }

  async downloadAttachment(
    taskId: string,
    attachmentId: string,
    currentUser: CurrentUserData,
    res: Response,
  ): Promise<void> {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    await this.checkTaskAccess(task, currentUser);

    const attachment = await this.prisma.taskAttachment.findFirst({
      where: { id: attachmentId, taskId },
    });

    if (!attachment) {
      throw new NotFoundException('Attachment not found');
    }

    const diskPath = this.diskPathForAttachment(attachment.id);
    res.setHeader('Content-Type', attachment.mimeType || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`,
    );

    const stream = createReadStream(diskPath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.status(404).json({ message: 'File missing on server' });
      }
    });
    stream.pipe(res);
  }

  private async assertCanModifyAttachments(
    task: { companyId: string; assigneeId: string | null; creatorId: string },
    currentUser: CurrentUserData,
  ) {
    await this.checkTaskAccess(task, currentUser);

    if (currentUser.role === Role.SUPER_ADMIN || currentUser.role === Role.ADMIN) {
      return;
    }

    if (task.creatorId === currentUser.id) {
      return;
    }

    if (currentUser.role === Role.MANAGER) {
      return;
    }

    throw new ForbiddenException('You cannot delete attachments on this task');
  }

  private async sendWhatsAppNotification(payload: {
  event_type: string;
  employee_phone: string;
  employee_name?: string;
  title: string;
  message: string;
  link?: string;
  company_name?: string;
  }) {
  const url = process.env.FASTAPI_NOTIFY_URL;
  const apiKey = process.env.FASTAPI_INTERNAL_API_KEY;

  if (!url) {
    console.warn('FASTAPI_NOTIFY_URL is not set');
    return;
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey || '',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error('FastAPI notification failed:', response.status, text);
    } else {
      const data = await response.json();
      console.log('FastAPI notification sent:', data);
    }
  } catch (error) {
    console.error('Error calling FastAPI notification service:', error);
    }
  }

  private async checkTaskAccess(task: { companyId: string; assigneeId: string | null; creatorId: string }, currentUser: CurrentUserData) {
    if (currentUser.role === Role.SUPER_ADMIN) return;

    if (currentUser.role === Role.ADMIN) {
      if (currentUser.companyId && task.companyId !== currentUser.companyId) {
        throw new ForbiddenException('Access denied');
      }
      return;
    }

    if (currentUser.role === Role.MANAGER) {
      if (task.creatorId === currentUser.id || task.assigneeId === currentUser.id) {
        return;
      }

      const teamMemberIds = await this.getManagerTeamMemberIds(currentUser.id);
      if (task.assigneeId && teamMemberIds.includes(task.assigneeId)) {
        return;
      }

      throw new ForbiddenException('Access denied');
    }

    if (currentUser.role === Role.ASSOCIATE) {
      if (!currentUser.companyId || task.companyId !== currentUser.companyId) {
        throw new ForbiddenException('Access denied');
      }
      return;
    }

    if (task.assigneeId !== currentUser.id) {
      throw new ForbiddenException('Access denied');
    }
  }
}
