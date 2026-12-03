import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1796282298349 implements MigrationInterface {
    name = 'InitialSchema1796282298349'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "admins" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "email" character varying(255) NOT NULL, "name" character varying(255), "passwordHash" character varying(255) NOT NULL, "permissions" text array NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_051db7d37d478a69a7432df1479" UNIQUE ("email"), CONSTRAINT "PK_e3b38270c97a854c48d2e80874e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "languages" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "languageType" character varying(100) NOT NULL, "icon" character varying(1000), "active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_d32922c41d07580231542fabc71" UNIQUE ("languageType"), CONSTRAINT "PK_b517f827ca496b29f4d549c631d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "course_categories" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "name" character varying(255) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_a6e77836e9bc7ae21a3394b1f00" UNIQUE ("name"), CONSTRAINT "PK_626794960514393da07e942f8d0" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "authors" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "name" character varying(255) NOT NULL, "slug" character varying(255) NOT NULL, "email" character varying(255), "image" character varying(1000), "workRole" character varying(255), "bio" text, "linkedinUrl" character varying(1000), "githubUrl" character varying(1000), "websiteUrl" character varying(1000), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_f068a15d416578e89d41189ca25" UNIQUE ("slug"), CONSTRAINT "PK_d2ed02fabd9b52847ccb85e6b88" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "chapters" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "lessonId" uuid NOT NULL, "chapterTitle" character varying(500) NOT NULL, "index" integer NOT NULL DEFAULT '0', "isLocked" boolean NOT NULL DEFAULT true, "isFree" boolean NOT NULL DEFAULT false, "content" jsonb NOT NULL DEFAULT '[]', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a2bbdbb4bdc786fe0cb0fcfc4a0" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_fe126c76ed64c6e2bf0e6f689d" ON "chapters" ("lessonId", "index") `);
        await queryRunner.query(`CREATE TABLE "lessons" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "courseId" uuid NOT NULL, "lessonTitle" character varying(500) NOT NULL, "index" integer NOT NULL DEFAULT '0', "isLocked" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_9b9a8d455cac672d262d7275730" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_c87c03bd72b3b7649612a5f37c" ON "lessons" ("courseId", "index") `);
        await queryRunner.query(`CREATE TABLE "courses" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "courseName" character varying(500) NOT NULL, "slug" character varying(255) NOT NULL, "tagLine" character varying(500) NOT NULL, "courseDescription" text, "requirement" text, "skillsGained" text array NOT NULL DEFAULT '{}', "language" character varying(100), "difficulty" character varying(50), "duration" character varying(100), "thumbnail" character varying(1000), "price" integer NOT NULL DEFAULT '0', "priceType" character varying(50) NOT NULL DEFAULT 'codecoins', "discountPrice" integer, "hadDiscount" boolean NOT NULL DEFAULT false, "rewardCoins" integer NOT NULL DEFAULT '0', "chapterPassMark" integer NOT NULL DEFAULT '60', "isFeatured" boolean NOT NULL DEFAULT false, "isCertified" boolean NOT NULL DEFAULT true, "foundationCourse" boolean NOT NULL DEFAULT false, "rewardedPremium" boolean NOT NULL DEFAULT false, "approved" boolean NOT NULL DEFAULT false, "seoTitle" character varying(500), "seoDescription" text, "metaKeywords" text array NOT NULL DEFAULT '{}', "courseFaqs" jsonb NOT NULL DEFAULT '[]', "authorId" uuid, "createdById" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_a3bb2d01cfa0f95bc5e034e1b7a" UNIQUE ("slug"), CONSTRAINT "PK_3f70a487cc718ad8eda4e6d58c9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "course_category_links" ("courseId" uuid NOT NULL, "categoryId" uuid NOT NULL, CONSTRAINT "PK_59081fbf895a08a6a25f77c9aa4" PRIMARY KEY ("courseId", "categoryId"))`);
        await queryRunner.query(`CREATE INDEX "IDX_5fb47981051cfbcec54e2f3d3e" ON "course_category_links" ("courseId") `);
        await queryRunner.query(`CREATE INDEX "IDX_22b2752b0bfea07522ac6e1a4c" ON "course_category_links" ("categoryId") `);
        await queryRunner.query(`ALTER TABLE "chapters" ADD CONSTRAINT "FK_9959cd76fc9930dab63b81988c4" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "lessons" ADD CONSTRAINT "FK_1a9ff2409a84c76560ae8a92590" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "courses" ADD CONSTRAINT "FK_fffcbc92f4e8fa650d08be6903d" FOREIGN KEY ("authorId") REFERENCES "authors"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "courses" ADD CONSTRAINT "FK_3fff66ead8c0964a1805eb194b3" FOREIGN KEY ("createdById") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "course_category_links" ADD CONSTRAINT "FK_5fb47981051cfbcec54e2f3d3ed" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
        await queryRunner.query(`ALTER TABLE "course_category_links" ADD CONSTRAINT "FK_22b2752b0bfea07522ac6e1a4c3" FOREIGN KEY ("categoryId") REFERENCES "course_categories"("id") ON DELETE CASCADE ON UPDATE CASCADE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "course_category_links" DROP CONSTRAINT "FK_22b2752b0bfea07522ac6e1a4c3"`);
        await queryRunner.query(`ALTER TABLE "course_category_links" DROP CONSTRAINT "FK_5fb47981051cfbcec54e2f3d3ed"`);
        await queryRunner.query(`ALTER TABLE "courses" DROP CONSTRAINT "FK_3fff66ead8c0964a1805eb194b3"`);
        await queryRunner.query(`ALTER TABLE "courses" DROP CONSTRAINT "FK_fffcbc92f4e8fa650d08be6903d"`);
        await queryRunner.query(`ALTER TABLE "lessons" DROP CONSTRAINT "FK_1a9ff2409a84c76560ae8a92590"`);
        await queryRunner.query(`ALTER TABLE "chapters" DROP CONSTRAINT "FK_9959cd76fc9930dab63b81988c4"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_22b2752b0bfea07522ac6e1a4c"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_5fb47981051cfbcec54e2f3d3e"`);
        await queryRunner.query(`DROP TABLE "course_category_links"`);
        await queryRunner.query(`DROP TABLE "courses"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_c87c03bd72b3b7649612a5f37c"`);
        await queryRunner.query(`DROP TABLE "lessons"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_fe126c76ed64c6e2bf0e6f689d"`);
        await queryRunner.query(`DROP TABLE "chapters"`);
        await queryRunner.query(`DROP TABLE "authors"`);
        await queryRunner.query(`DROP TABLE "course_categories"`);
        await queryRunner.query(`DROP TABLE "languages"`);
        await queryRunner.query(`DROP TABLE "admins"`);
    }

}
