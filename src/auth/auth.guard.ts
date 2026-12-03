import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Admin } from '../admins/admin.entity';
import { hasPermission } from './permissions';
import { IS_PUBLIC, PERMISSIONS_KEY } from './decorators';

// Global guard: verifies the admin JWT, loads the admin fresh from the DB
// (so permission changes apply immediately) and checks @RequirePermissions.
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @InjectRepository(Admin) private readonly admins: Repository<Admin>,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets);
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, targets) || [];
    const req = ctx.switchToHttp().getRequest();

    const header: string = req.headers?.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';

    if (token) {
      try {
        const payload = await this.jwt.verifyAsync<{ id: string }>(token);
        const admin = await this.admins.findOne({ where: { id: payload.id } });
        if (admin) req.user = { id: admin.id, email: admin.email, name: admin.name, permissions: admin.permissions };
      } catch {
        // invalid/expired token: treated as not logged in
      }
    }

    if (isPublic) return true;
    if (!req.user) throw new UnauthorizedException('Please log in');
    if (!hasPermission(req.user.permissions, required)) {
      throw new ForbiddenException('You do not have permission to do this');
    }
    return true;
  }
}
