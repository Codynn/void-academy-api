import { BadRequestException, Body, NotFoundException, Controller, Delete, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { Author } from './author.entity';
import { Course } from '../courses/course.entity';
import { Public, RequirePermissions } from '../auth/decorators';
import { PERMISSIONS } from '../auth/permissions';
import { isUuid, pick, toInt, uniqueSlug } from '../common/utils';

const FIELDS: (keyof Author)[] = ['name', 'email', 'image', 'workRole', 'bio', 'linkedinUrl', 'githubUrl', 'websiteUrl'];

@Controller('author')
export class AuthorsController {
  constructor(
    @InjectRepository(Author) private readonly authors: Repository<Author>,
    @InjectRepository(Course) private readonly courses: Repository<Course>,
  ) {}

  private countCourses(authorId: string) {
    return this.courses.count({ where: { authorId } });
  }

  private async find(idOrSlug: string) {
    return (
      (await this.authors.findOne({ where: { slug: idOrSlug } })) ||
      (isUuid(idOrSlug) ? await this.authors.findOne({ where: { id: idOrSlug } }) : null)
    );
  }

  @Public()
  @Get()
  async list(@Query() q: any) {
    const page = toInt(q.page, 1);
    const limit = Math.min(toInt(q.limit, 10), 100);
    const search = String(q.search || q.q || '').trim();
    const where = search ? { name: ILike(`%${search}%`) } : {};
    const [rows, totalAuthors] = await this.authors.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    const data = await Promise.all(rows.map(async (a) => ({ ...a, totalCourses: await this.countCourses(a.id) })));
    return {
      success: true,
      message: 'Authors fetched successfully!',
      data,
      totalAuthors,
      totalPages: Math.ceil(totalAuthors / limit),
      currentPage: page,
    };
  }

  @Public()
  @Get(':idOrSlug')
  async one(@Param('idOrSlug') idOrSlug: string) {
    const author = await this.find(idOrSlug);
    if (!author) throw new NotFoundException('Author not found');
    return { success: true, message: 'Author fetched', data: { ...author, totalCourses: await this.countCourses(author.id) } };
  }

  @Post()
  @RequirePermissions(PERMISSIONS.AUTHOR_CREATE)
  async create(@Body() body: any) {
    const data = pick<Author>(body, FIELDS);
    if (!String(data.name || '').trim()) throw new BadRequestException('name is required');
    data.slug = await uniqueSlug(String(data.name), (s) => this.authors.exists({ where: { slug: s } }));
    const author = await this.authors.save(this.authors.create(data));
    return { success: true, message: 'Author created successfully!', data: author };
  }

  @Put(':id')
  @RequirePermissions(PERMISSIONS.AUTHOR_UPDATE)
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    const author = await this.authors.findOne({ where: { id } });
    if (!author) throw new NotFoundException('Author not found');
    const data = pick<Author>(body, FIELDS);
    if (data.name !== undefined && !String(data.name).trim()) throw new BadRequestException('name cannot be empty');
    const saved = await this.authors.save({ ...author, ...data });
    return { success: true, message: 'Author updated successfully!', data: saved };
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.AUTHOR_DELETE)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    const author = await this.authors.findOne({ where: { id } });
    if (!author) throw new NotFoundException('Author not found');
    await this.authors.delete(id); // courses keep existing, authorId is set to null
    return { success: true, message: 'Author deleted successfully!', data: author };
  }
}
