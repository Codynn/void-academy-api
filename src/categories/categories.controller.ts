import { BadRequestException, Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CourseCategory } from './category.entity';
import { Public, RequirePermissions } from '../auth/decorators';
import { PERMISSIONS } from '../auth/permissions';
import { notFound } from '../common/utils';

@Controller('coursesCategory')
export class CategoriesController {
  constructor(@InjectRepository(CourseCategory) private readonly categories: Repository<CourseCategory>) {}

  @Public()
  @Get()
  async list() {
    const data = await this.categories.find({ order: { name: 'ASC' } });
    return { success: true, message: 'Categories fetched Successfully!', data };
  }

  @Public()
  @Get(':id')
  async one(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.categories.findOne({ where: { id } });
    if (!data) throw notFound('category', id);
    return { success: true, message: 'Category fetched Successfully!', data };
  }

  @Post()
  @RequirePermissions(PERMISSIONS.COURSE_CATEGORY_CREATE)
  async create(@Body() body: any) {
    const name = String(body?.name || '').trim();
    if (!name) throw new BadRequestException('name is required');
    const data = await this.categories.save(this.categories.create({ name }));
    return { success: true, message: 'Category created Successfully!', data };
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.COURSE_CATEGORY_UPDATE)
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    const category = await this.categories.findOne({ where: { id } });
    if (!category) throw notFound('category', id);
    const name = String(body?.name || '').trim();
    if (!name) throw new BadRequestException('name is required');
    category.name = name;
    const data = await this.categories.save(category);
    return { success: true, message: 'Category updated Successfully!', data };
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.COURSE_CATEGORY_DELETE)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    const category = await this.categories.findOne({ where: { id } });
    if (!category) throw notFound('category', id);
    await this.categories.delete(id);
    return { success: true, message: 'Category deleted Successfully!', data: category };
  }
}
