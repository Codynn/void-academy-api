import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';

export const IS_PUBLIC = 'isPublic';
/** Route needs no login. A valid token is still read when present (req.user). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const PERMISSIONS_KEY = 'permissions';
/** Admin needs ANY of these permissions (EVERYTHING always passes). */
export const RequirePermissions = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);

export type AuthAdmin = { id: string; email: string; name: string | null; permissions: string[] };

export const CurrentAdmin = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthAdmin | undefined => ctx.switchToHttp().getRequest().user,
);
