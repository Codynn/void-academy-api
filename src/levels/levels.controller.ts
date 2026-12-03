import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Level } from './level.entity';
import { Public, RequirePermissions } from '../auth/decorators';
import { PERMISSIONS } from '../auth/permissions';
import { notFound, pick } from '../common/utils';

const FIELDS: (keyof Level)[] = ['name', 'active'];

@Controller('level')
export class LevelsController {
  constructor(@InjectRepository(Level) private readonly levels: Repository<Level>) {}

  @Public()
  @Get()
  async list(@Query('all') all?: string, @Query('forAdminPanel') forAdminPanel?: string) {
    const where = all || forAdminPanel ? {} : { active: true };
    const levels = await this.levels.find({ where, order: { name: 'ASC' } });
    return { success: true, message: 'Levels fetched', levels };
  }

  @Public()
  @Get(':id')
  async one(@Param('id', ParseUUIDPipe) id: string) {
    const level = await this.levels.findOne({ where: { id } });
    if (!level) throw notFound('level', id);
    return { success: true, data: level };
  }

  @Post()
  @RequirePermissions(PERMISSIONS.CREATE_LEVEL)
  async create(@Body() body: any) {
    const data = pick<Level>(body, FIELDS);
    if (!String(data.name || '').trim()) throw new BadRequestException('name is required');
    data.name = String(data.name).trim();
    const level = await this.levels.save(this.levels.create(data));
    return { success: true, message: 'Level created', data: level };
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.UPDATE_LEVEL)
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    const level = await this.levels.findOne({ where: { id } });
    if (!level) throw notFound('level', id);
    const data = pick<Level>(body, FIELDS);
    if (data.name !== undefined) {
      data.name = String(data.name).trim();
      if (!data.name) throw new BadRequestException('name cannot be empty');
    }
    const saved = await this.levels.save({ ...level, ...data });
    return { success: true, message: 'Level updated', data: saved };
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.DELETE_LEVEL)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    const level = await this.levels.findOne({ where: { id } });
    if (!level) throw notFound('level', id);
    await this.levels.delete(id);
    return { success: true, message: 'Level deleted', data: level };
  }
}
