import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { In, Repository } from 'typeorm';
import { Course } from './course.entity';
import { ChapterPage } from './chapter.entity';
import { CourseCategory } from '../categories/category.entity';
import { Author } from '../authors/author.entity';
import { isUuid } from '../common/utils';

/** Course JSON in the shape the admin panel expects. */
export const courseJson = (c: Course, opts: { populateCategories?: boolean } = {}) => {
  const { categories, createdBy, authorProfile, lessons, subject, curriculum, level, ...rest } = c as any;
  return {
    ...rest,
    courseCategory: opts.populateCategories ? categories || [] : (categories || []).map((x: CourseCategory) => x.id),
    author: createdBy ? { id: createdBy.id, email: createdBy.email } : c.createdById,
    subject: subject || null,
    curriculum: curriculum || null,
    level: level || null,
  };
};

const toNumber = (v: any, fallback: number | null) => {
  if (v === '' || v === null || v === undefined) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new BadRequestException(`Invalid number: ${v}`);
  return Math.round(n);
};

const toBool = (v: any) => v === true || v === 'true' || v === 1 || v === '1';

const toStringArray = (v: any, field: string) => {
  if (v === undefined) return undefined;
  if (!Array.isArray(v)) throw new BadRequestException(`${field} must be an array`);
  return v.map((x) => String(x).trim()).filter(Boolean);
};

const TEXT_FIELDS = [
  'courseName', 'tagLine', 'courseDescription', 'requirement', 'difficulty',
  'duration', 'thumbnail', 'priceType', 'seoTitle', 'seoDescription',
] as const;
const BOOL_FIELDS = ['hadDiscount', 'isFeatured', 'isCertified', 'foundationCourse', 'rewardedPremium', 'approved'] as const;

/** Whitelisted, type-coerced course fields from a request body. */
export const courseFieldsFromBody = (body: any): Partial<Course> => {
  const out: any = {};
  for (const f of TEXT_FIELDS) {
    if (body[f] === undefined) continue;
    out[f] = body[f] === null ? null : String(body[f]);
  }
  for (const f of BOOL_FIELDS) if (body[f] !== undefined) out[f] = toBool(body[f]);
  if (body.price !== undefined) out.price = toNumber(body.price, 0);
  if (body.rewardCoins !== undefined) out.rewardCoins = toNumber(body.rewardCoins, 0);
  if (body.chapterPassMark !== undefined) out.chapterPassMark = toNumber(body.chapterPassMark, 60);
  if (body.discountPrice !== undefined) out.discountPrice = toNumber(body.discountPrice, null);
  const skills = toStringArray(body.skillsGained, 'skillsGained');
  if (skills) out.skillsGained = skills;
  const keywords = toStringArray(body.metaKeywords, 'metaKeywords');
  if (keywords) out.metaKeywords = keywords;
  if (body.courseFaqs !== undefined) {
    if (!Array.isArray(body.courseFaqs)) throw new BadRequestException('courseFaqs must be an array');
    out.courseFaqs = body.courseFaqs
      .filter((f: any) => f && typeof f === 'object')
      .map((f: any) => ({ question: String(f.question ?? ''), answer: String(f.answer ?? '') }));
  }
  if (body.authorId !== undefined) out.authorId = body.authorId || null;
  if (body.subjectId !== undefined) out.subjectId = body.subjectId || null;
  if (body.curriculumId !== undefined) out.curriculumId = body.curriculumId || null;
  if (body.levelId !== undefined) out.levelId = body.levelId || null;
  return out;
};

/** Resolve category ids (or exact names) to entities; throws on unknown ones. */
export const resolveCategories = async (repo: Repository<CourseCategory>, input: any): Promise<CourseCategory[]> => {
  if (!Array.isArray(input)) throw new BadRequestException('courseCategory must be an array');
  const values: string[] = [...new Set<string>(input.map((v: any) => String(typeof v === 'object' && v ? v.id || v._id : v)))];
  const ids = values.filter(isUuid);
  const names: string[] = values.filter((v) => !isUuid(v));
  const found = [
    ...(ids.length ? await repo.find({ where: { id: In(ids) } }) : []),
    ...(names.length
      ? await repo.createQueryBuilder('c').where('LOWER(c.name) IN (:...names)', { names: names.map((n) => n.toLowerCase()) }).getMany()
      : []),
  ];
  const missing = values.filter(
    (v) => !found.some((c) => c.id === v || c.name.toLowerCase() === v.toLowerCase()),
  );
  if (missing.length) throw new BadRequestException(`Unknown course categories: ${missing.join(', ')}`);
  return found;
};

export const assertAuthorExists = async (repo: Repository<Author>, authorId: string | null | undefined) => {
  if (!authorId) return;
  if (!isUuid(authorId) || !(await repo.exists({ where: { id: authorId } }))) {
    throw new BadRequestException('Selected author does not exist');
  }
};

/** Make sure every page has a stable string _id and its index matches its position. */
export const normalizeContent = (content: any): ChapterPage[] => {
  if (content === undefined || content === null) return [];
  if (!Array.isArray(content)) throw new BadRequestException('content must be an array of pages');
  return content.map((page: any, i: number) => {
    if (!page || typeof page !== 'object' || Array.isArray(page)) {
      throw new BadRequestException(`content[${i}] must be an object`);
    }
    const { pageId, ...rest } = page;
    const id = typeof page._id === 'string' && page._id ? page._id : typeof pageId === 'string' && pageId ? pageId : randomUUID();
    return { ...rest, _id: id, index: i };
  });
};
