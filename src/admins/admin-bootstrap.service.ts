import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { Admin } from './admin.entity';
import { PERMISSIONS } from '../auth/permissions';

// On an empty database, creates the first super admin from ADMIN_EMAIL / ADMIN_PASSWORD.
@Injectable()
export class AdminBootstrapService implements OnApplicationBootstrap {
  private readonly logger = new Logger('AdminBootstrap');

  constructor(
    @InjectRepository(Admin) private readonly admins: Repository<Admin>,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap() {
    if ((await this.admins.count()) > 0) return;
    const email = this.config.get<string>('ADMIN_EMAIL')?.trim().toLowerCase();
    const password = this.config.get<string>('ADMIN_PASSWORD');
    if (!email || !password) {
      this.logger.warn('No admins exist. Set ADMIN_EMAIL and ADMIN_PASSWORD and restart to create the first admin.');
      return;
    }
    await this.admins.save(
      this.admins.create({
        email,
        name: 'Super Admin',
        permissions: [PERMISSIONS.EVERYTHING],
        passwordHash: await bcrypt.hash(password, 10),
      }),
    );
    this.logger.log(`Created first super admin: ${email}`);
  }
}
