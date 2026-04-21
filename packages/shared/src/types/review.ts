import { User } from './user';

export enum ReviewPeriod {
  MONTHLY = 'MONTHLY',
  QUARTERLY = 'QUARTERLY',
  HALF_YEARLY = 'HALF_YEARLY',
  ANNUAL = 'ANNUAL',
}

export enum ReviewStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  ACKNOWLEDGED = 'ACKNOWLEDGED',
}

export interface PerformanceReview {
  id: string;
  period: ReviewPeriod;
  periodStart: Date;
  periodEnd: Date;
  rating: number;
  strengths: string | null;
  improvements: string | null;
  goals: string | null;
  comments: string | null;
  status: ReviewStatus;
  acknowledgedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  subjectId: string;
  authorId: string;
  subject?: Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'avatar'>;
  author?: Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'avatar'>;
}

export interface CreateReviewRequest {
  subjectId: string;
  period: ReviewPeriod;
  periodStart: string;
  periodEnd: string;
  rating: number;
  strengths?: string;
  improvements?: string;
  goals?: string;
  comments?: string;
}

export interface UpdateReviewRequest {
  rating?: number;
  strengths?: string;
  improvements?: string;
  goals?: string;
  comments?: string;
  status?: ReviewStatus;
}

export interface ReviewFilters {
  subjectId?: string;
  authorId?: string;
  period?: ReviewPeriod;
  status?: ReviewStatus;
  periodStart?: string;
  periodEnd?: string;
}
