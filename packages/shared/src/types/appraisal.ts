import { User } from './user';

export enum AppraisalStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  REVISION_REQUESTED = 'REVISION_REQUESTED',
}

export interface Appraisal {
  id: string;
  currentSalary: number;
  recommendedSalary: number;
  hikePercentage: number;
  effectiveDate: Date;
  justification: string | null;
  status: AppraisalStatus;
  approverComments: string | null;
  approvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  subjectId: string;
  creatorId: string;
  approverId: string | null;
  subject?: Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'avatar' | 'role'>;
  creator?: Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'avatar'>;
  approver?: Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'avatar'>;
}

export interface CreateAppraisalRequest {
  subjectId: string;
  currentSalary: number;
  recommendedSalary: number;
  effectiveDate: string;
  justification?: string;
}

export interface UpdateAppraisalRequest {
  currentSalary?: number;
  recommendedSalary?: number;
  effectiveDate?: string;
  justification?: string;
}

export interface ApproveAppraisalRequest {
  status: AppraisalStatus.APPROVED | AppraisalStatus.REJECTED | AppraisalStatus.REVISION_REQUESTED;
  comments?: string;
}

export interface AppraisalFilters {
  subjectId?: string;
  creatorId?: string;
  status?: AppraisalStatus;
  effectiveDateFrom?: string;
  effectiveDateTo?: string;
}
