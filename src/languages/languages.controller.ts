import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Language } from './language.entity';
import { Public, RequirePermissions } from '../auth/decorators';
import { PERMISSIONS } from '../auth/permissions';
import { notFound, pick } from '../common/utils';

const FIELDS: (keyof Language)[] = ['languageType', 'icon', 'active'];

@Controller('language')
export class LanguagesController {
  constructor(@InjectRepository(Language) private readonly languages: Repository<Language>) {}

  // Public list. Inactive languages are included with ?all=true (the admin always sends forAdminPanel).
  @Public()
  @Get()
  async list(@Query('all') all?: string, @Query('forAdminPanel') forAdminPanel?: string) {
    const where = all || forAdminPanel ? {} : { active: true };
    const languages = await this.languages.find({ where, order: { languageType: 'ASC' } });
    return { success: true, message: 'Languages fetched', languages };
  }

  @Public()
  @Get(':id')
  async one(@Param('id', ParseUUIDPipe) id: string) {
    const language = await this.languages.findOne({ where: { id } });
    if (!language) throw notFound('language', id);
    return { success: true, data: language };
  }

  @Post()
  @RequirePermissions(PERMISSIONS.CREATE_LANGUAGE)
  async create(@Body() body: any) {
    const data = pick<Language>(body, FIELDS);
    if (!String(data.languageType || '').trim()) throw new BadRequestException('languageType is required');
    data.languageType = String(data.languageType).trim();
    const language = await this.languages.save(this.languages.create(data));
    return { success: true, message: 'Language created', data: language };
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.UPDATE_LANGUAGE)
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    const language = await this.languages.findOne({ where: { id } });
    if (!language) throw notFound('language', id);
    const data = pick<Language>(body, FIELDS);
    if (data.languageType !== undefined) {
      data.languageType = String(data.languageType).trim();
      if (!data.languageType) throw new BadRequestException('languageType cannot be empty');
    }
    const saved = await this.languages.save({ ...language, ...data });
    return { success: true, message: 'Language updated', data: saved };
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.DELETE_LANGUAGE)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    const language = await this.languages.findOne({ where: { id } });
    if (!language) throw notFound('language', id);
    await this.languages.delete(id);
    return { success: true, message: 'Language deleted', data: language };
  }
}
