export enum CompanyStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  SUSPENDED = 'SUSPENDED',
}

export interface Company {
  id: string;
  name: string;
  code: string;
  description: string | null;
  logo: string | null;
  status: CompanyStatus;
  address: string | null;
  website: string | null;
  createdAt: Date;
  updatedAt: Date;
  _count?: {
    users: number;
    teams: number;
    tasks: number;
  };
}

export interface CreateCompanyRequest {
  name: string;
  code: string;
  description?: string;
  logo?: string;
  address?: string;
  website?: string;
}

export interface UpdateCompanyRequest {
  name?: string;
  description?: string;
  logo?: string;
  status?: CompanyStatus;
  address?: string;
  website?: string;
}
