import { Role } from './auth';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  avatar: string | null;
  phone: string | null;
  role: Role;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  companyId: string | null;
  teamId: string | null;
  company?: {
    id: string;
    name: string;
    code: string;
  };
  team?: {
    id: string;
    name: string;
  };
}

export interface CreateUserRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  role: Role;
  companyId?: string;
  teamId?: string;
}

export interface UpdateUserRequest {
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatar?: string;
  role?: Role;
  isActive?: boolean;
  companyId?: string;
  teamId?: string;
}

export interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatar?: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface InviteUserRequest {
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  companyId?: string;
  teamId?: string;
}
