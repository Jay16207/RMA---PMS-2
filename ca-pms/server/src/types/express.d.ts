import { UserRole } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  userCode: string;
  fullName: string;
  initials: string;
  email: string | null;
  role: UserRole;
  isActive: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export {};
