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
  UseInterceptors,
  UploadedFile,
  Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Role } from '@/common/enums/prisma-runtime';

import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TaskQueryDto } from './dto/task-query.dto';
import { CreateTaskUpdateDto } from './dto/create-task-update.dto';
import { Roles } from '@/common/decorators/roles.decorator';
import { CurrentUser, CurrentUserData } from '@/common/decorators/current-user.decorator';
import { RolesGuard } from '@/modules/auth/guards/roles.guard';
import { SkipResponseTransform } from '@/common/decorators/skip-transform.decorator';

const attachmentMulterOptions = {
  storage: memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
};

@ApiTags('Tasks')
@ApiBearerAuth()
@Controller('tasks')
@UseGuards(RolesGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  @ApiOperation({ summary: 'Get all tasks' })
  async findAll(@Query() query: TaskQueryDto, @CurrentUser() user: CurrentUserData) {
    return this.tasksService.findAll(query, user);
  }

  @Get('my-tasks')
  @ApiOperation({ summary: 'Get tasks assigned to current user' })
  async getMyTasks(@Query() query: TaskQueryDto, @CurrentUser() user: CurrentUserData) {
    return this.tasksService.getMyTasks(query, user);
  }

  @SkipResponseTransform()
  @Get(':id/attachments/:attachmentId/download')
  @ApiOperation({ summary: 'Download task attachment file' })
  async downloadAttachment(
    @Param('id') taskId: string,
    @Param('attachmentId') attachmentId: string,
    @CurrentUser() user: CurrentUserData,
    @Res({ passthrough: false }) res: Response,
  ): Promise<void> {
    await this.tasksService.downloadAttachment(taskId, attachmentId, user, res);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get task by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.tasksService.findOne(id, user);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new task' })
  async create(@Body() createTaskDto: CreateTaskDto, @CurrentUser() user: CurrentUserData) {
    return this.tasksService.create(createTaskDto, user);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update task' })
  async update(
    @Param('id') id: string,
    @Body() updateTaskDto: UpdateTaskDto,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.tasksService.update(id, updateTaskDto, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.SUPER_ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Delete task' })
  async remove(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.tasksService.remove(id, user);
  }

  @Post(':id/updates')
  @ApiOperation({ summary: 'Add task update/comment' })
  async addUpdate(
    @Param('id') id: string,
    @Body() createTaskUpdateDto: CreateTaskUpdateDto,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.tasksService.addUpdate(id, createTaskUpdateDto, user);
  }

  @Post(':id/comments')
  @ApiOperation({ summary: 'Add task comment (stored in task_updates; same as updates)' })
  async addComment(
    @Param('id') id: string,
    @Body() createTaskUpdateDto: CreateTaskUpdateDto,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.tasksService.addUpdate(id, createTaskUpdateDto, user);
  }

  @Delete(':id/comments/:commentId')
  @ApiOperation({ summary: 'Delete task comment' })
  async removeComment(
    @Param('id') taskId: string,
    @Param('commentId') commentId: string,
    @CurrentUser() user: CurrentUserData
  ) {
    return this.tasksService.removeComment(taskId, commentId, user);
  }

  @Get(':id/updates')
  @ApiOperation({ summary: 'Get task updates' })
  async getUpdates(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.tasksService.getUpdates(id, user);
  }

  @Get(':id/comments')
  @ApiOperation({ summary: 'List task comments (same rows as updates)' })
  async getComments(@Param('id') id: string, @CurrentUser() user: CurrentUserData) {
    return this.tasksService.getUpdates(id, user);
  }

  @Put(':id/status')
  @ApiOperation({ summary: 'Update task status' })
  async updateStatus(
    @Param('id') id: string,
    @Body() body: { status: string },
    @CurrentUser() user: CurrentUserData
  ) {
    return this.tasksService.updateStatus(id, body.status, user);
  }

  @Put(':id/progress')
  @ApiOperation({ summary: 'Update task progress' })
  async updateProgress(
    @Param('id') id: string,
    @Body() body: { progress: number },
    @CurrentUser() user: CurrentUserData
  ) {
    return this.tasksService.updateProgress(id, body.progress, user);
  }

  @Post(':id/attachments')
  @UseInterceptors(FileInterceptor('file', attachmentMulterOptions))
  @ApiOperation({ summary: 'Upload task attachment' })
  async addAttachment(
    @Param('id') taskId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.tasksService.addAttachment(taskId, file, user);
  }

  @Delete(':id/attachments/:attachmentId')
  @ApiOperation({ summary: 'Delete task attachment' })
  async removeAttachment(
    @Param('id') taskId: string,
    @Param('attachmentId') attachmentId: string,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.tasksService.removeAttachment(taskId, attachmentId, user);
  }
}
