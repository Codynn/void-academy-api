import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
} from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { Brackets, DataSource, Repository } from "typeorm";
import type { Response } from "express";
import { Course } from "./course.entity";
import { Lesson } from "./lesson.entity";
import { Chapter } from "./chapter.entity";
import { CourseCategory } from "../categories/category.entity";
import { Author } from "../authors/author.entity";
import {
  AuthAdmin,
  CurrentAdmin,
  Public,
  RequirePermissions,
} from "../auth/decorators";
import { hasPermission, PERMISSIONS } from "../auth/permissions";
import { isUuid, notFound, slugify, toInt, uniqueSlug } from "../common/utils";
import {
  assertAuthorExists,
  courseFieldsFromBody,
  courseJson,
  normalizeContent,
  resolveCategories,
} from "./course.helpers";
import {
  normalizePageItem,
  SAMPLE_COURSE_JSON,
  stripComments,
  validateCoursePayload,
} from "./course-json";

const SORTABLE = new Set([
  "createdAt",
  "updatedAt",
  "courseName",
  "price",
  "approved",
  "isFeatured",
  "foundationCourse",
]);

@Controller()
export class CoursesController {
  constructor(
    @InjectRepository(Course) private readonly courses: Repository<Course>,
    @InjectRepository(Lesson) private readonly lessons: Repository<Lesson>,
    @InjectRepository(CourseCategory)
    private readonly categories: Repository<CourseCategory>,
    @InjectRepository(Author) private readonly authors: Repository<Author>,
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  private slugTaken = (slug: string, exceptId?: string) =>
    this.courses
      .createQueryBuilder("c")
      .where("c.slug = :slug", { slug })
      .andWhere(exceptId ? "c.id <> :exceptId" : "1=1", { exceptId })
      .getExists();

  private async findCourse(idOrSlug: string) {
    const relations = { categories: true, createdBy: true, subject: true, curriculum: true, level: true };
    return (
      (await this.courses.findOne({ where: { slug: idOrSlug }, relations })) ||
      (isUuid(idOrSlug)
        ? await this.courses.findOne({ where: { id: idOrSlug }, relations })
        : null)
    );
  }

  /* ----------------------------------------------------------- lists */

  /**
   * Paginated list used by the admin panel (and usable publicly).
   * Public callers only see approved courses. Admins get unapproved ones with
   * ?all=true, limited to their own courses unless they have COURSE_VIEW_ALL_AS_ADMIN.
   */
  @Public()
  @Get("newCourses")
  async latest(@Query() q: any, @CurrentAdmin() admin?: AuthAdmin) {
    const page = toInt(q.page, 1);
    const limit = Math.min(toInt(q.limit, 10), 100);
    const sortBy = SORTABLE.has(q.sortBy) ? q.sortBy : "createdAt";
    const sortOrder =
      String(q.sortOrder).toLowerCase() === "asc" ? "ASC" : "DESC";

    const qb = this.courses
      .createQueryBuilder("course")
      .leftJoinAndSelect("course.categories", "category")
      .leftJoinAndSelect("course.createdBy", "createdBy");

    if (!(admin && q.all)) qb.andWhere("course.approved = true");
    if (
      admin &&
      !hasPermission(admin.permissions, [PERMISSIONS.COURSE_VIEW_ALL_AS_ADMIN])
    ) {
      qb.andWhere("course.createdById = :me", { me: admin.id });
    }
    if (q.subject)
      qb.andWhere("course.subjectId = :subjectId", { subjectId: String(q.subject) });
    if (q.curriculum)
      qb.andWhere("course.curriculumId = :curriculumId", { curriculumId: String(q.curriculum) });
    if (q.level)
      qb.andWhere("course.levelId = :levelId", { levelId: String(q.level) });
    if (q.q)
      qb.andWhere("course.courseName ILIKE :q", { q: `%${String(q.q)}%` });
    if (q.difficulty) {
      const list = String(q.difficulty)
        .split(",")
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean);
      if (list.length)
        qb.andWhere("LOWER(course.difficulty) IN (:...list)", { list });
    }
    if (q.category) {
      const names = String(q.category)
        .split(",")
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);
      if (names.length) {
        qb.andWhere(
          new Brackets((w) =>
            w.where(
              `course.id IN (SELECT l."courseId" FROM course_category_links l JOIN course_categories cc ON cc.id = l."categoryId" WHERE LOWER(cc.name) IN (:...names))`,
              { names },
            ),
          ),
        );
      }
    }

    const total = await qb.getCount();
    const totalPages = Math.ceil(total / limit);
    const current = page > totalPages ? 1 : page;
    const rows = await qb
      .orderBy(`course.${sortBy}`, sortOrder)
      .addOrderBy("course.id", "ASC")
      .skip((current - 1) * limit)
      .take(limit)
      .getMany();

    const counts = await this.lessonCounts(rows.map((r) => r.id));
    const latestCourses = rows.map((c) => ({
      ...courseJson(c, { populateCategories: true }),
      lessonCount: counts[c.id] || 0,
    }));
    return {
      success: true,
      message: total
        ? "Latest courses fetched successfully"
        : "No courses found",
      data: {
        page: current,
        limit,
        totalPages,
        totalCourses: total,
        latestCourses,
      },
    };
  }

  /** Public list of approved courses. */
  @Public()
  @Get("course")
  async list(@Query() q: any) {
    const page = toInt(q.page, 1);
    const limit = Math.min(toInt(q.limit, 10), 100);
    const [rows, totalCourses] = await this.courses.findAndCount({
      where: { approved: true },
      relations: { categories: true },
      order: { createdAt: "DESC" },
      skip: (page - 1) * limit,
      take: limit,
    });
    const counts = await this.lessonCounts(rows.map((r) => r.id));
    return {
      success: true,
      message: "Courses fetched successfully",
      allCourse: rows.map((c) => ({
        ...courseJson(c, { populateCategories: true }),
        lessonCount: counts[c.id] || 0,
      })),
      page,
      limit,
      totalCourses,
      totalPages: Math.ceil(totalCourses / limit),
    };
  }

  private async lessonCounts(ids: string[]) {
    if (!ids.length) return {} as Record<string, number>;
    const rows = await this.lessons
      .createQueryBuilder("l")
      .select("l.courseId", "courseId")
      .addSelect("COUNT(*)", "count")
      .where("l.courseId IN (:...ids)", { ids })
      .groupBy("l.courseId")
      .getRawMany();
    return Object.fromEntries(rows.map((r) => [r.courseId, Number(r.count)]));
  }

  /* ------------------------------------------------------ JSON import */

  @Get("course/sampleJson")
  @RequirePermissions(PERMISSIONS.COURSE_CREATE)
  sampleJson(@Res() res: Response) {
    res.setHeader("Content-Type", "application/json");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="course-template.json"',
    );
    res.status(200).send(JSON.stringify(SAMPLE_COURSE_JSON, null, 2));
  }

  @Post("course/createFromJson")
  @HttpCode(201)
  @RequirePermissions(PERMISSIONS.COURSE_CREATE)
  async createFromJson(@Body() body: any, @CurrentAdmin() admin: AuthAdmin) {
    const raw = stripComments(body);
    const errors = validateCoursePayload(raw);
    if (errors.length) {
      throw new BadRequestException({
        message: "JSON validation failed",
        errors,
      });
    }
    const { course: courseInput, lessons: lessonsInput = [] } = raw;
    const fields = courseFieldsFromBody(courseInput);
    const categories = await resolveCategories(
      this.categories,
      courseInput.courseCategory,
    );
    await assertAuthorExists(this.authors, fields.authorId);

    return this.db.transaction(async (m) => {
      const slug = await uniqueSlug(fields.courseName!, (s) =>
        this.slugTaken(s),
      );
      const course = await m.save(
        m.create(Course, {
          ...fields,
          slug,
          categories,
          createdById: admin.id,
        }),
      );
      const created: { lessonId: string; chapters: string[] }[] = [];
      let lessonIndex = 0;
      for (const l of lessonsInput) {
        const lesson = await m.save(
          m.create(Lesson, {
            courseId: course.id,
            lessonTitle: l.lessonTitle,
            index: typeof l.index === "number" ? l.index : lessonIndex++,
          }),
        );
        const chapterIds: string[] = [];
        let chapterIndex = 0;
        for (const c of Array.isArray(l.chapters) ? l.chapters : []) {
          const pages = (Array.isArray(c.content) ? c.content : []).map(
            (p: any, i: number) => normalizePageItem(p, i),
          );
          const chapter = await m.save(
            m.create(Chapter, {
              lessonId: lesson.id,
              chapterTitle: c.chapterTitle,
              index: typeof c.index === "number" ? c.index : chapterIndex++,
              isFree: !!c.isFree,
              isLocked: c.isLocked !== undefined ? !!c.isLocked : true,
              content: normalizeContent(pages),
            }),
          );
          chapterIds.push(chapter.id);
        }
        created.push({ lessonId: lesson.id, chapters: chapterIds });
      }
      return {
        success: true,
        message: "Course created successfully from JSON",
        data: {
          courseId: course.id,
          slug: course.slug,
          lessonCount: created.length,
          lessons: created,
        },
      };
    });
  }

  /* ------------------------------------------------------------- CRUD */

  @Post("course")
  @HttpCode(201)
  @RequirePermissions(PERMISSIONS.COURSE_CREATE)
  async create(@Body() body: any, @CurrentAdmin() admin: AuthAdmin) {
    const fields = courseFieldsFromBody(body || {});
    if (!fields.courseName?.trim())
      throw new BadRequestException("Course name is required");
    if (!fields.tagLine?.trim())
      throw new BadRequestException("Tag line is required");
    const categories = await resolveCategories(
      this.categories,
      body?.courseCategory ?? [],
    );
    if (!categories.length)
      throw new BadRequestException("At least one category is required");
    await assertAuthorExists(this.authors, fields.authorId);

    const slug = await uniqueSlug(fields.courseName, (s) => this.slugTaken(s));
    const saved = await this.courses.save(
      this.courses.create({
        ...fields,
        slug,
        categories,
        createdById: admin.id,
      }),
    );
    return {
      savedCourse: courseJson(saved),
      message: "Course added successfully!",
    };
  }

  @Public()
  @Get("course/:id")
  async one(@Param("id") id: string) {
    const course = await this.findCourse(id);
    if (!course) throw notFound("course", id);
    return { foundCourse: courseJson(course) };
  }

  @Put("course/:id")
  @RequirePermissions(PERMISSIONS.COURSE_UPDATE)
  async update(@Param("id", ParseUUIDPipe) id: string, @Body() body: any) {
    const course = await this.courses.findOne({
      where: { id },
      relations: { categories: true },
    });
    if (!course) throw notFound("course", id);

    const fields = courseFieldsFromBody(body || {});
    if (fields.courseName !== undefined && !fields.courseName?.trim())
      throw new BadRequestException("Course name cannot be empty");
    if (fields.tagLine !== undefined && !fields.tagLine?.trim())
      throw new BadRequestException("Tag line cannot be empty");
    await assertAuthorExists(this.authors, fields.authorId);
    Object.assign(course, fields);

    if (body?.courseCategory !== undefined) {
      const categories = await resolveCategories(
        this.categories,
        body.courseCategory,
      );
      if (!categories.length)
        throw new BadRequestException("At least one category is required");
      course.categories = categories;
    }
    if (body?.slug !== undefined && body.slug !== course.slug) {
      const slug = slugify(body.slug);
      if (!slug) throw new BadRequestException("Invalid slug");
      if (await this.slugTaken(slug, id))
        throw new ConflictException("Slug already in use");
      course.slug = slug;
    }
    const saved = await this.courses.save(course);
    return {
      success: true,
      message: "Course updated successfully!",
      updatedCourse: courseJson(saved),
    };
  }

  @Delete("course/:id")
  @RequirePermissions(PERMISSIONS.COURSE_DELETE)
  async remove(@Param("id", ParseUUIDPipe) id: string) {
    const course = await this.courses.findOne({ where: { id } });
    if (!course) throw notFound("course", id);
    // lessons and chapters are removed by ON DELETE CASCADE
    await this.courses.delete(id);
    return {
      success: true,
      message: "Course deleted successfully!",
      data: { deletedCourse: courseJson(course) },
    };
  }
}
