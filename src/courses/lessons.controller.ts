import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { Course } from './course.entity';
import { Lesson } from './lesson.entity';
import { Chapter } from './chapter.entity';
import { Public, RequirePermissions } from '../auth/decorators';
import { PERMISSIONS } from '../auth/permissions';
import { isUuid } from '../common/utils';
import { normalizeContent } from './course.helpers';
import { normalizePageItem } from './course-json';

const toIndex = (v: any) => (typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : undefined);

// Lessons, chapters and chapter pages. Routes keep the original paths:
// /course/:id/lesson[/...]  where :id is the course id or slug.
@Controller('course')
export class LessonsController {
  constructor(
    @InjectRepository(Course) private readonly courses: Repository<Course>,
    @InjectRepository(Lesson) private readonly lessons: Repository<Lesson>,
    @InjectRepository(Chapter) private readonly chapters: Repository<Chapter>,
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  private async course(idOrSlug: string) {
    const course =
      (await this.courses.findOne({ where: { slug: idOrSlug } })) ||
      (isUuid(idOrSlug) ? await this.courses.findOne({ where: { id: idOrSlug } }) : null);
    if (!course) throw new NotFoundException(`No course found with courseIdOrSlug: ${idOrSlug}`);
    return course;
  }

  private async lesson(courseIdOrSlug: string, lessonId: string) {
    const course = await this.course(courseIdOrSlug);
    const lesson = await this.lessons.findOne({ where: { id: lessonId, courseId: course.id } });
    if (!lesson) throw new NotFoundException(`No lesson with that id ${lessonId}`);
    return lesson;
  }

  private async chapter(courseIdOrSlug: string, lessonId: string, chapterId: string) {
    const lesson = await this.lesson(courseIdOrSlug, lessonId);
    const chapter = await this.chapters.findOne({ where: { id: chapterId, lessonId: lesson.id } });
    if (!chapter) throw new NotFoundException(`No chapter with that id ${chapterId}`);
    return chapter;
  }

  private async nextIndex(repo: Repository<any>, where: Record<string, string>) {
    const row = await repo
      .createQueryBuilder('x')
      .select('MAX(x.index)', 'max')
      .where(Object.keys(where).map((k) => `x.${k} = :${k}`).join(' AND '), where)
      .getRawOne();
    return row?.max === null || row?.max === undefined ? 0 : Number(row.max) + 1;
  }

  /* ---------------------------------------------------------- ordering */

  @Put(':id/chapter/updateChapterIndexes')
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_UPDATE)
  async chapterIndexes(@Param('id') id: string, @Body() body: any) {
    const course = await this.course(id);
    const items: { id: string; index: number }[] = Array.isArray(body?.chapters) ? body.chapters : [];
    if (items.some((i) => !isUuid(i?.id) || typeof i.index !== 'number')) {
      throw new BadRequestException('chapters must be [{ id, index }]');
    }
    const lessonIds = (await this.lessons.find({ where: { courseId: course.id }, select: { id: true } })).map((l) => l.id);
    const data = await this.db.transaction(async (m) => {
      for (const i of items) {
        await m.update(Chapter, { id: i.id, lessonId: In(lessonIds.length ? lessonIds : [randomUUID()]) }, { index: i.index });
      }
      return m.find(Chapter, { where: { id: In(items.map((i) => i.id)) }, order: { index: 'ASC' } });
    });
    return { success: true, message: 'Indexes updated successfully', data };
  }

  @Put(':id/lesson/updateLessonIndexes')
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_UPDATE)
  async lessonIndexes(@Param('id') id: string, @Body() body: any) {
    const course = await this.course(id);
    const items: { id: string; index: number }[] = Array.isArray(body?.lessons) ? body.lessons : [];
    if (items.some((i) => !isUuid(i?.id) || typeof i.index !== 'number')) {
      throw new BadRequestException('lessons must be [{ id, index }]');
    }
    const data = await this.db.transaction(async (m) => {
      for (const i of items) await m.update(Lesson, { id: i.id, courseId: course.id }, { index: i.index });
      return m.find(Lesson, { where: { courseId: course.id }, order: { index: 'ASC' } });
    });
    return { success: true, message: 'Indexes updated successfully', data };
  }

  /* ------------------------------------------------------- JSON import */

  @Post(':id/lesson/importJson')
  @HttpCode(201)
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_CREATE)
  async importLessons(@Param('id') id: string, @Body() payload: any) {
    const course = await this.course(id);
    const input = Array.isArray(payload) ? payload : Array.isArray(payload?.lessons) ? payload.lessons : [payload];
    let lessonIndex = await this.nextIndex(this.lessons, { courseId: course.id });

    const data = await this.db.transaction(async (m) => {
      const created: { lessonId: string; chapters: string[] }[] = [];
      for (const l of input) {
        if (!l || typeof l !== 'object') continue;
        const lesson = await m.save(
          m.create(Lesson, {
            courseId: course.id,
            lessonTitle: l.lessonTitle || l.title || 'Untitled Lesson',
            index: toIndex(l.index) ?? lessonIndex++,
          }),
        );
        const chaptersInput = l.chapters || l.chapter || [];
        const list = Array.isArray(chaptersInput) ? chaptersInput : [chaptersInput];
        const ids: string[] = [];
        let chapterIndex = 0;
        for (const c of list) {
          if (!c || typeof c !== 'object') continue;
          ids.push((await m.save(this.chapterFromJson(m, c, lesson.id, chapterIndex++))).id);
        }
        created.push({ lessonId: lesson.id, chapters: ids });
      }
      return created;
    });
    return { success: true, message: 'Lessons imported successfully', data };
  }

  @Post(':id/lesson/:lessonId/chapter/importJson')
  @HttpCode(201)
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_CREATE)
  async importChapters(
    @Param('id') id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() payload: any,
  ) {
    const lesson = await this.lesson(id, lessonId);
    const input = Array.isArray(payload) ? payload : Array.isArray(payload?.chapters) ? payload.chapters : [payload];
    let chapterIndex = await this.nextIndex(this.chapters, { lessonId: lesson.id });
    const data = await this.db.transaction(async (m) => {
      const ids: string[] = [];
      for (const c of input) {
        if (!c || typeof c !== 'object') continue;
        ids.push((await m.save(this.chapterFromJson(m, c, lesson.id, chapterIndex++))).id);
      }
      return ids;
    });
    return { success: true, message: 'Chapters imported successfully', data };
  }

  private chapterFromJson(m: any, c: any, lessonId: string, fallbackIndex: number) {
    const pagesInput = c.content || c.pages || c.contents;
    const pages = !pagesInput ? [] : (Array.isArray(pagesInput) ? pagesInput : [pagesInput]).map((p: any, i: number) => normalizePageItem(p, i));
    return m.create(Chapter, {
      lessonId,
      chapterTitle: c.chapterTitle || c.title || 'Untitled Chapter',
      index: toIndex(c.index) ?? fallbackIndex,
      isFree: !!c.isFree,
      isLocked: c.isLocked !== undefined ? !!c.isLocked : true,
      content: normalizeContent(pages),
    });
  }

  /* ------------------------------------------------------------ lessons */

  @Public()
  @Get(':id/lesson')
  async listLessons(@Param('id') id: string) {
    const course = await this.course(id);
    const lessons = await this.lessons.find({ where: { courseId: course.id }, order: { index: 'ASC', createdAt: 'ASC' } });
    if (!lessons.length) return { message: 'no lessons found' };
    const chapters = await this.chapters.find({
      where: { lessonId: In(lessons.map((l) => l.id)) },
      select: { id: true, lessonId: true, chapterTitle: true, index: true, isFree: true },
      order: { index: 'ASC', createdAt: 'ASC' },
    });
    return lessons.map((l) => ({
      ...l,
      chapters: chapters
        .filter((c) => c.lessonId === l.id)
        .map((c) => ({ chapterTitle: c.chapterTitle, chapterId: c.id, index: c.index, isFree: c.isFree })),
    }));
  }

  @Public()
  @Get(':id/lesson/:lessonId')
  async oneLesson(@Param('id') id: string, @Param('lessonId', ParseUUIDPipe) lessonId: string) {
    const lesson = await this.lesson(id, lessonId);
    const chapters = await this.chapters.find({ where: { lessonId: lesson.id }, order: { index: 'ASC' } });
    const lessonAllChapters = chapters.map((c) => ({
      ...c,
      content: (c.content || []).map((p) => ({
        index: p.index,
        title: p.title || 'This is title',
        contentType: p.contentType || 'Quiz',
        pageId: p._id,
      })),
    }));
    return { lesson: { data: lesson, lessonAllChapters } };
  }

  @Post(':id/lesson')
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_CREATE)
  async addLesson(@Param('id') id: string, @Body() body: any) {
    const course = await this.course(id);
    const lessonTitle = String(body?.lessonTitle || '').trim();
    if (!lessonTitle) throw new BadRequestException('lessonTitle is required');
    const lesson = await this.lessons.save(
      this.lessons.create({
        courseId: course.id,
        lessonTitle,
        index: toIndex(body?.index) ?? (await this.nextIndex(this.lessons, { courseId: course.id })),
        isLocked: body?.isLocked !== undefined ? !!body.isLocked : true,
      }),
    );
    return { success: true, message: 'lesson added!', data: lesson };
  }

  @Put(':id/lesson/:lessonId')
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_UPDATE)
  async updateLesson(@Param('id') id: string, @Param('lessonId', ParseUUIDPipe) lessonId: string, @Body() body: any) {
    const lesson = await this.lesson(id, lessonId);
    if (body?.lessonTitle !== undefined) {
      const t = String(body.lessonTitle).trim();
      if (!t) throw new BadRequestException('lessonTitle cannot be empty');
      lesson.lessonTitle = t;
    }
    if (toIndex(body?.index) !== undefined) lesson.index = toIndex(body.index)!;
    if (body?.isLocked !== undefined) lesson.isLocked = !!body.isLocked;
    const updatedLesson = await this.lessons.save(lesson);
    return { success: true, message: 'Lesson data changed', updatedLesson };
  }

  @Delete(':id/lesson/:lessonId')
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_DELETE)
  async deleteLesson(@Param('id') id: string, @Param('lessonId', ParseUUIDPipe) lessonId: string) {
    const lesson = await this.lesson(id, lessonId);
    await this.lessons.delete(lesson.id); // chapters cascade
    return { success: true, message: 'lesson deleted!' };
  }

  @Delete(':id/lesson/:lessonId/deleteAllChapter')
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_DELETE)
  async deleteAllChapters(@Param('id') id: string, @Param('lessonId', ParseUUIDPipe) lessonId: string) {
    const lesson = await this.lesson(id, lessonId);
    await this.chapters.delete({ lessonId: lesson.id });
    return { success: true, message: 'deleted all lesson chapters' };
  }

  /* ----------------------------------------------------------- chapters */

  @Post(':id/lesson/:lessonId/chapter')
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_CREATE)
  async addChapter(@Param('id') id: string, @Param('lessonId', ParseUUIDPipe) lessonId: string, @Body() body: any) {
    const lesson = await this.lesson(id, lessonId);
    const chapterTitle = String(body?.chapterTitle || '').trim();
    if (!chapterTitle) throw new BadRequestException('chapterTitle is required');
    const chapter = await this.chapters.save(
      this.chapters.create({
        lessonId: lesson.id,
        chapterTitle,
        index: toIndex(body?.index) ?? (await this.nextIndex(this.chapters, { lessonId: lesson.id })),
        isFree: !!body?.isFree,
        isLocked: body?.isLocked !== undefined ? !!body.isLocked : true,
        content: normalizeContent(body?.content ?? []),
      }),
    );
    return { success: true, message: 'chapter added!', data: chapter };
  }

  @Public()
  @Get(':id/lesson/:lessonId/chapter')
  async listChapters(@Param('id') id: string, @Param('lessonId', ParseUUIDPipe) lessonId: string) {
    const lesson = await this.lesson(id, lessonId);
    const chapters = await this.chapters.find({ where: { lessonId: lesson.id }, order: { index: 'ASC', createdAt: 'ASC' } });
    if (!chapters.length) throw new NotFoundException(`No chapters found for lesson with id ${lessonId}`);
    return chapters;
  }

  @Public()
  @Get(':id/lesson/:lessonId/chapter/:chapterId')
  async oneChapter(
    @Param('id') id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('chapterId', ParseUUIDPipe) chapterId: string,
  ) {
    return this.chapter(id, lessonId, chapterId);
  }

  /** Partial update: title, isFree, move to another lesson, or add/update ONE page. */
  @Patch(':id/lesson/:lessonId/chapter/:chapterId')
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_UPDATE)
  async updateChapter(
    @Param('id') id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('chapterId', ParseUUIDPipe) chapterId: string,
    @Body() body: any,
  ) {
    const chapter = await this.chapter(id, lessonId, chapterId);
    if (body?.chapterTitle) chapter.chapterTitle = String(body.chapterTitle).trim();
    if (body?.isFree !== undefined) chapter.isFree = !!body.isFree;
    if (body?.lessonId && body.lessonId !== chapter.lessonId) {
      const target = await this.lesson(id, String(body.lessonId)); // must be in the same course
      chapter.lessonId = target.id;
      chapter.index = await this.nextIndex(this.chapters, { lessonId: target.id });
    }
    const page = body?.content;
    if (page && typeof page === 'object' && !Array.isArray(page)) {
      const pages = [...(chapter.content || [])];
      const { pageId, text, index } = page;
      if (pageId) {
        const existing = pages.find((p) => p._id === pageId);
        if (!existing) throw new BadRequestException(`No page with that id ${pageId}`);
        if (index !== undefined && pages.some((p) => p.index === index && p._id !== pageId)) {
          throw new BadRequestException(`A page with index ${index} already exists`);
        }
        if (text !== undefined) existing.text = text;
        if (index !== undefined) existing.index = index;
      } else {
        if (pages.some((p) => p.index === index)) throw new BadRequestException(`A page with index ${index} already exists`);
        pages.push({ _id: randomUUID(), index: toIndex(index) ?? pages.length, text });
      }
      chapter.content = pages.sort((a, b) => a.index - b.index);
    }
    const data = await this.chapters.save(chapter);
    return { success: true, message: 'chapter updated!', data };
  }

  /** Replace the whole page list (what the chapter editor saves). */
  @Put(':id/lesson/:lessonId/chapter/:chapterId')
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_UPDATE)
  async replaceContent(
    @Param('id') id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('chapterId', ParseUUIDPipe) chapterId: string,
    @Body() body: any,
  ) {
    if (!body?.content) throw new BadRequestException('Content array is missing in the request body.');
    const chapter = await this.chapter(id, lessonId, chapterId);
    chapter.content = normalizeContent(body.content);
    if (body.isFree !== undefined) chapter.isFree = !!body.isFree;
    if (typeof body.chapterTitle === 'string' && body.chapterTitle.trim()) chapter.chapterTitle = body.chapterTitle.trim();
    const saved = await this.chapters.save(chapter);
    return { status: true, success: true, updateChapterContent: saved };
  }

  @Delete(':id/lesson/:lessonId/chapter/:chapterId')
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_DELETE)
  async deleteChapter(
    @Param('id') id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('chapterId', ParseUUIDPipe) chapterId: string,
  ) {
    const chapter = await this.chapter(id, lessonId, chapterId);
    await this.chapters.delete(chapter.id);
    return { success: true, message: 'chapter remove successfully' };
  }

  @Delete(':id/lesson/:lessonId/chapter/:chapterId/page/:pageId')
  @RequirePermissions(PERMISSIONS.COURSE_CONTENT_DELETE)
  async deletePage(
    @Param('id') id: string,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Param('chapterId', ParseUUIDPipe) chapterId: string,
    @Param('pageId') pageId: string,
  ) {
    const chapter = await this.chapter(id, lessonId, chapterId);
    const before = chapter.content || [];
    if (!before.some((p) => p._id === pageId)) throw new BadRequestException(`No page with that id ${pageId}`);
    chapter.content = normalizeContent(before.filter((p) => p._id !== pageId));
    const data = await this.chapters.save(chapter);
    return { success: true, message: 'page deleted!', data };
  }
}
