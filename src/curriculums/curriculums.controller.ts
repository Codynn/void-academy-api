import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Curriculum } from './curriculum.entity';
import { Public, RequirePermissions } from '../auth/decorators';
import { PERMISSIONS } from '../auth/permissions';
import { notFound, pick } from '../common/utils';

const FIELDS: (keyof Curriculum)[] = ['name', 'active'];

@Controller('curriculum')
export class CurriculumsController {
  constructor(@InjectRepository(Curriculum) private readonly curriculums: Repository<Curriculum>) {}

  @Public()
  @Get()
  async list(@Query('all') all?: string, @Query('forAdminPanel') forAdminPanel?: string) {
    const where = all || forAdminPanel ? {} : { active: true };
    const curriculums = await this.curriculums.find({ where, order: { name: 'ASC' } });
    return { success: true, message: 'Curriculums fetched', curriculums };
  }

  @Public()
  @Get(':id')
  async one(@Param('id', ParseUUIDPipe) id: string) {
    const curriculum = await this.curriculums.findOne({ where: { id } });
    if (!curriculum) throw notFound('curriculum', id);
    return { success: true, data: curriculum };
  }

  @Post()
  @RequirePermissions(PERMISSIONS.CREATE_CURRICULUM)
  async create(@Body() body: any) {
    const data = pick<Curriculum>(body, FIELDS);
    if (!String(data.name || '').trim()) throw new BadRequestException('name is required');
    data.name = String(data.name).trim();
    const curriculum = await this.curriculums.save(this.curriculums.create(data));
    return { success: true, message: 'Curriculum created', data: curriculum };
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.UPDATE_CURRICULUM)
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    const curriculum = await this.curriculums.findOne({ where: { id } });
    if (!curriculum) throw notFound('curriculum', id);
    const data = pick<Curriculum>(body, FIELDS);
    if (data.name !== undefined) {
      data.name = String(data.name).trim();
      if (!data.name) throw new BadRequestException('name cannot be empty');
    }
    const saved = await this.curriculums.save({ ...curriculum, ...data });
    return { success: true, message: 'Curriculum updated', data: saved };
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.DELETE_CURRICULUM)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    const curriculum = await this.curriculums.findOne({ where: { id } });
    if (!curriculum) throw notFound('curriculum', id);
    await this.curriculums.delete(id);
    return { success: true, message: 'Curriculum deleted', data: curriculum };
  }
}
