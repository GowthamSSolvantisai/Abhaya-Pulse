import { User } from './user';

export interface Team {
  id: string;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
  companyId: string;
  managerId: string | null;
  manager?: Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'avatar'>;
  members?: Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'avatar' | 'role'>[];
  _count?: {
    members: number;
  };
}

export interface CreateTeamRequest {
  name: string;
  description?: string;
  companyId: string;
  managerId?: string;
}

export interface UpdateTeamRequest {
  name?: string;
  description?: string;
  managerId?: string;
}

export interface AddTeamMemberRequest {
  userId: string;
}

export interface RemoveTeamMemberRequest {
  userId: string;
}

export const MAX_TEAM_MEMBERS = 12;
