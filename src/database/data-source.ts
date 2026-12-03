import "reflect-metadata";
import "dotenv/config";
import { DataSource, DataSourceOptions } from "typeorm";
import { Admin } from "../admins/admin.entity";
import { Language } from "../languages/language.entity";
import { CourseCategory } from "../categories/category.entity";
import { Author } from "../authors/author.entity";
import { Course } from "../courses/course.entity";
import { Lesson } from "../courses/lesson.entity";
import { Chapter } from "../courses/chapter.entity";
import { Curriculum } from "../curriculums/curriculum.entity";
import { Subject } from "../subjects/subject.entity";
import { Level } from "../levels/level.entity";

export const entities = [
  Admin,
  Language,
  CourseCategory,
  Author,
  Course,
  Lesson,
  Chapter,
  Curriculum,
  Subject,
  Level,
];

export const dataSourceOptions = (): DataSourceOptions => ({
  type: "postgres",
  url: process.env.DATABASE_URL,
  ssl:
    process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : false,
  entities,
  migrations: [__dirname + "/migrations/*.{ts,js}"],
  migrationsTableName: "migrations",
  synchronize: false,
  // gen_random_uuid() is built into Postgres 13+, no extension needed on an empty DB
  uuidExtension: "pgcrypto",
  installExtensions: false,
});

// Used by the TypeORM CLI (pnpm migration:generate / migration:run).
export default new DataSource(dataSourceOptions());
