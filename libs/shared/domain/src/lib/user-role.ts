import { z } from 'zod';

export const UserRoleSchema = z.enum(['CASHIER', 'OWNER', 'ADMIN']);
export type UserRole = z.infer<typeof UserRoleSchema>;
