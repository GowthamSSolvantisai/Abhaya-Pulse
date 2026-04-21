import { Role } from '@/common/enums/prisma-runtime';

/** Roles that count as company employees (admins / super-admins are excluded). */
export const COMPANY_EMPLOYEE_ROLES: Role[] = [Role.MANAGER, Role.ASSOCIATE];
