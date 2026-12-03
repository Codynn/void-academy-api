import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCurriculumSubjectLevel1796282298350 implements MigrationInterface {
  name = 'AddCurriculumSubjectLevel1796282298350'

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "curriculums" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "name" character varying(255) NOT NULL, "active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_curriculums_name" UNIQUE ("name"), CONSTRAINT "PK_curriculums" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE "subjects" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "name" character varying(255) NOT NULL, "icon" character varying(1000), "active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_subjects_name" UNIQUE ("name"), CONSTRAINT "PK_subjects" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE "levels" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "name" character varying(255) NOT NULL, "active" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_levels_name" UNIQUE ("name"), CONSTRAINT "PK_levels" PRIMARY KEY ("id"))`);
    await queryRunner.query(`ALTER TABLE "courses" ADD "subjectId" uuid`);
    await queryRunner.query(`ALTER TABLE "courses" ADD "curriculumId" uuid`);
    await queryRunner.query(`ALTER TABLE "courses" ADD "levelId" uuid`);
    await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "language"`);
    await queryRunner.query(`ALTER TABLE "courses" ADD CONSTRAINT "FK_courses_subjectId" FOREIGN KEY ("subjectId") REFERENCES "subjects"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "courses" ADD CONSTRAINT "FK_courses_curriculumId" FOREIGN KEY ("curriculumId") REFERENCES "curriculums"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
    await queryRunner.query(`ALTER TABLE "courses" ADD CONSTRAINT "FK_courses_levelId" FOREIGN KEY ("levelId") REFERENCES "levels"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "courses" DROP CONSTRAINT "FK_courses_levelId"`);
    await queryRunner.query(`ALTER TABLE "courses" DROP CONSTRAINT "FK_courses_curriculumId"`);
    await queryRunner.query(`ALTER TABLE "courses" DROP CONSTRAINT "FK_courses_subjectId"`);
    await queryRunner.query(`ALTER TABLE "courses" ADD "language" character varying(100)`);
    await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "levelId"`);
    await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "curriculumId"`);
    await queryRunner.query(`ALTER TABLE "courses" DROP COLUMN "subjectId"`);
    await queryRunner.query(`DROP TABLE "levels"`);
    await queryRunner.query(`DROP TABLE "subjects"`);
    await queryRunner.query(`DROP TABLE "curriculums"`);
  }
}
