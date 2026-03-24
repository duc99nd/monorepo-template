import type { Request } from 'express';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name?: string;
  type?: string;
  role?:
    | {
        id: string;
        name: string;
        permissions: unknown;
      }
    | string; // Support both object (dynamic) and string (User/Old)
  permissions?: unknown;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
