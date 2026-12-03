import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Subject } from './subject.entity';
import { Public, RequirePermissions } from '../auth/decorators';
import { PERMISSIONS } from '../auth/permissions';
import { notFound, pick } from '../common/utils';

const FIELDS: (keyof Subject)[] = ['name', 'icon', 'active'];

@Controller('subject')
export class SubjectsController {
  constructor(@InjectRepository(Subject) private readonly subjects: Repository<Subject>) {}

  @Public()
  @Get()
  async list(@Query('all') all?: string, @Query('forAdminPanel') forAdminPanel?: string) {
    const where = all || forAdminPanel ? {} : { active: true };
    const subjects = await this.subjects.find({ where, order: { name: 'ASC' } });
    return { success: true, message: 'Subjects fetched', subjects };
  }

  @Public()
  @Get(':id')
  async one(@Param('id', ParseUUIDPipe) id: string) {
    const subject = await this.subjects.findOne({ where: { id } });
    if (!subject) throw notFound('subject', id);
    return { success: true, data: subject };
  }

  @Post()
  @RequirePermissions(PERMISSIONS.CREATE_SUBJECT)
  async create(@Body() body: any) {
    const data = pick<Subject>(body, FIELDS);
    if (!String(data.name || '').trim()) throw new BadRequestException('name is required');
    data.name = String(data.name).trim();
    const subject = await this.subjects.save(this.subjects.create(data));
    return { success: true, message: 'Subject created', data: subject };
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.UPDATE_SUBJECT)
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    const subject = await this.subjects.findOne({ where: { id } });
    if (!subject) throw notFound('subject', id);
    const data = pick<Subject>(body, FIELDS);
    if (data.name !== undefined) {
      data.name = String(data.name).trim();
      if (!data.name) throw new BadRequestException('name cannot be empty');
    }
    const saved = await this.subjects.save({ ...subject, ...data });
    return { success: true, message: 'Subject updated', data: saved };
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.DELETE_SUBJECT)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    const subject = await this.subjects.findOne({ where: { id } });
    if (!subject) throw notFound('subject', id);
    await this.subjects.delete(id);
    return { success: true, message: 'Subject deleted', data: subject };
  }
}
