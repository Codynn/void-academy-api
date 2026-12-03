import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Put,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { Admin } from './admin.entity';
import { AuthAdmin, CurrentAdmin, Public, RequirePermissions } from '../auth/decorators';
import { ALL_PERMISSIONS, PERMISSIONS } from '../auth/permissions';
import { isUuid } from '../common/utils';

const cleanPermissions = (input: unknown) => {
  if (input === undefined) return undefined;
  if (!Array.isArray(input)) throw new BadRequestException('permissions must be an array');
  const unknown = input.filter((p) => !ALL_PERMISSIONS.includes(p));
  if (unknown.length) throw new BadRequestException(`Unknown permissions: ${unknown.join(', ')}`);
  return [...new Set(input as string[])];
};

@Controller('admin')
export class AdminsController {
  constructor(
    @InjectRepository(Admin) private readonly admins: Repository<Admin>,
    private readonly jwt: JwtService,
  ) {}

  /** A non-super admin can only hand out permissions they hold themselves. */
  private assertCanGrant(actor: AuthAdmin, permissions?: string[]) {
    if (!permissions || actor.permissions.includes(PERMISSIONS.EVERYTHING)) return;
    const missing = permissions.filter((p) => !actor.permissions.includes(p));
    if (missing.length) throw new ForbiddenException(`You cannot grant: ${missing.join(', ')}`);
  }

  @Public()
  @Post('login')
  @HttpCode(201)
  async login(@Body() body: { email?: string; password?: string }) {
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    if (!email || !password) throw new ForbiddenException('Invalid user credentials!');
    const admin = await this.admins
      .createQueryBuilder('a')
      .addSelect('a.passwordHash')
      .where('LOWER(a.email) = :email', { email })
      .getOne();
    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const token = await this.jwt.signAsync({ id: admin.id, role: 'admin' });
    return { message: 'Logged In Successfully!', token };
  }

  @Get('getCurrentAdmin')
  current(@CurrentAdmin() admin: AuthAdmin) {
    return { success: true, message: 'Current admin data fetched!', data: admin };
  }

  @Get('permissions')
  permissions() {
    return { success: true, message: 'Permissions enum fetched successfully!', data: ALL_PERMISSIONS };
  }

  @Get('getAdmins')
  @RequirePermissions(PERMISSIONS.EMPLOYEE_READ)
  async list() {
    const data = await this.admins.find({ order: { createdAt: 'ASC' } });
    return { success: true, message: 'Admin accounts fetched.', data };
  }

  @Post('createNewAdmin')
  @RequirePermissions(PERMISSIONS.EMPLOYEE_CREATE)
  async create(@CurrentAdmin() actor: AuthAdmin, @Body() body: any) {
    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');
    if (!email) throw new BadRequestException('email is required');
    if (password.length < 6) throw new BadRequestException('password must be at least 6 characters');
    const permissions = cleanPermissions(body?.permissions) || [];
    this.assertCanGrant(actor, permissions);
    if (await this.admins.exists({ where: { email } })) throw new ConflictException('Admin already exists!');

    const saved = await this.admins.save(
      this.admins.create({
        email,
        name: body?.name ?? null,
        permissions,
        passwordHash: await bcrypt.hash(password, 10),
      }),
    );
    const { passwordHash: _p, ...data } = saved;
    return { success: true, message: 'Admin created successfully!', data };
  }

  @Put('updateAdminDetails')
  @RequirePermissions(PERMISSIONS.EMPLOYEE_UPDATE)
  async update(@CurrentAdmin() actor: AuthAdmin, @Body() body: any) {
    const id = body?._id || body?.id;
    const admin = isUuid(id)
      ? await this.admins.findOne({ where: { id } })
      : body?.email
        ? await this.admins.findOne({ where: { email: String(body.email).toLowerCase() } })
        : null;
    if (!admin) throw new NotFoundException('Admin not found!');

    const permissions = cleanPermissions(body?.permissions);
    this.assertCanGrant(actor, permissions);
    if (permissions) {
      const losingEverything =
        admin.permissions.includes(PERMISSIONS.EVERYTHING) && !permissions.includes(PERMISSIONS.EVERYTHING);
      if (losingEverything && (await this.countSuperAdmins()) <= 1) {
        throw new BadRequestException('At least one admin must keep the EVERYTHING permission');
      }
      admin.permissions = permissions;
    }
    if (body?.email) admin.email = String(body.email).trim().toLowerCase();
    if (body?.name !== undefined) admin.name = body.name;
    const password = body?.password || body?.passwordHash;
    if (password) {
      if (String(password).length < 6) throw new BadRequestException('password must be at least 6 characters');
      await this.admins.update(admin.id, { passwordHash: await bcrypt.hash(String(password), 10) });
    }
    const saved = await this.admins.save(admin);
    return { success: true, message: 'Admin updated successfully!', data: saved };
  }

  @Delete('deleteAdmin/:id')
  @RequirePermissions(PERMISSIONS.EMPLOYEE_DELETE)
  async remove(@CurrentAdmin() actor: AuthAdmin, @Param('id') id: string) {
    if (!isUuid(id)) throw new NotFoundException('Admin not found!');
    if (id === actor.id) throw new BadRequestException('You cannot delete your own account');
    const admin = await this.admins.findOne({ where: { id } });
    if (!admin) throw new NotFoundException('Admin not found!');
    if (admin.permissions.includes(PERMISSIONS.EVERYTHING) && (await this.countSuperAdmins()) <= 1) {
      throw new BadRequestException('Cannot delete the last admin with EVERYTHING');
    }
    await this.admins.delete(id);
    return { success: true, message: 'Admin deleted successfully!', data: admin };
  }

  private countSuperAdmins() {
    return this.admins
      .createQueryBuilder('a')
      .where(':p = ANY(a.permissions)', { p: PERMISSIONS.EVERYTHING })
      .getCount();
  }
}
