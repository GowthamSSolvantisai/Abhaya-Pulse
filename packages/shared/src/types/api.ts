export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface SearchParams extends PaginationParams {
  search?: string;
}

export interface DashboardStats {
  totalCompanies: number;
  totalEmployees: number;
  activeTasks: number;
  completedTasks: number;
  taskCompletionRate: number;
  pendingReviews: number;
  pendingAppraisals: number;
}

export interface CompanyStats {
  companyId: string;
  companyName: string;
  employeeCount: number;
  taskCount: number;
  completionRate: number;
  avgRating: number;
}

export interface TeamStats {
  teamId: string;
  teamName: string;
  memberCount: number;
  taskCount: number;
  completedTasks: number;
  avgProgress: number;
}

export interface UserStats {
  totalTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  delayedTasks: number;
  avgRating: number;
  reviewCount: number;
}

export interface ActivityItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown> | null;
  createdAt: Date;
  user?: {
    id: string;
    firstName: string;
    lastName: string;
    avatar: string | null;
  };
}
