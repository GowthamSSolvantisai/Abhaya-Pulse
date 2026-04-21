import { User } from './user';

export enum TaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  DELAYED = 'DELAYED',
}

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  progress: number;
  dueDate: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  companyId: string;
  assigneeId: string | null;
  creatorId: string;
  assignee?: Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'avatar'>;
  creator?: Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'avatar'>;
  updates?: TaskUpdate[];
  attachments?: TaskAttachment[];
  _count?: {
    updates: number;
    attachments: number;
  };
}

export interface TaskUpdate {
  id: string;
  content: string;
  progress: number | null;
  createdAt: Date;
  taskId: string;
  authorId: string;
  author?: Pick<User, 'id' | 'firstName' | 'lastName' | 'avatar'>;
}

export interface TaskAttachment {
  id: string;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  createdAt: Date;
  taskId: string;
}

export interface CreateTaskRequest {
  title: string;
  description?: string;
  priority?: TaskPriority;
  dueDate?: string;
  assigneeId?: string;
  companyId: string;
}

export interface UpdateTaskRequest {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  progress?: number;
  dueDate?: string;
  assigneeId?: string;
}

export interface CreateTaskUpdateRequest {
  content: string;
  progress?: number;
}

export interface TaskFilters {
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string;
  companyId?: string;
  search?: string;
  dueBefore?: string;
  dueAfter?: string;
}
