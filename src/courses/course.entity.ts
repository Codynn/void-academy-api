import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Admin } from '../admins/admin.entity';
import { Author } from '../authors/author.entity';
import { CourseCategory } from '../categories/category.entity';
import { Lesson } from './lesson.entity';
import { Subject } from '../subjects/subject.entity';
import { Curriculum } from '../curriculums/curriculum.entity';
import { Level } from '../levels/level.entity';

export type CourseFaq = { question: string; answer: string };

@Entity('courses')
export class Course {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 500 })
  courseName: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  slug: string;

  @Column({ type: 'varchar', length: 500 })
  tagLine: string;

  @Column({ type: 'text', nullable: true })
  courseDescription: string | null;

  @Column({ type: 'text', nullable: true })
  requirement: string | null;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  skillsGained: string[];

  @Column({ type: 'uuid', nullable: true })
  subjectId: string | null;

  @ManyToOne(() => Subject, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'subjectId' })
  subject: Subject | null;

  @Column({ type: 'uuid', nullable: true })
  curriculumId: string | null;

  @ManyToOne(() => Curriculum, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'curriculumId' })
  curriculum: Curriculum | null;

  @Column({ type: 'uuid', nullable: true })
  levelId: string | null;

  @ManyToOne(() => Level, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'levelId' })
  level: Level | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  difficulty: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  duration: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  thumbnail: string | null;

  @Column({ type: 'integer', default: 0 })
  price: number;

  @Column({ type: 'varchar', length: 50, default: 'codecoins' })
  priceType: string;

  @Column({ type: 'integer', nullable: true })
  discountPrice: number | null;

  @Column({ type: 'boolean', default: false })
  hadDiscount: boolean;

  @Column({ type: 'integer', default: 0 })
  rewardCoins: number;

  @Column({ type: 'integer', default: 60 })
  chapterPassMark: number;

  @Column({ type: 'boolean', default: false })
  isFeatured: boolean;

  @Column({ type: 'boolean', default: true })
  isCertified: boolean;

  @Column({ type: 'boolean', default: false })
  foundationCourse: boolean;

  @Column({ type: 'boolean', default: false })
  rewardedPremium: boolean;

  @Column({ type: 'boolean', default: false })
  approved: boolean;

  @Column({ type: 'varchar', length: 500, nullable: true })
  seoTitle: string | null;

  @Column({ type: 'text', nullable: true })
  seoDescription: string | null;

  @Column({ type: 'text', array: true, default: () => "'{}'" })
  metaKeywords: string[];

  @Column({ type: 'jsonb', default: () => "'[]'" })
  courseFaqs: CourseFaq[];

  // Public course author (profile shown on the course page).
  @Column({ type: 'uuid', nullable: true })
  authorId: string | null;

  @ManyToOne(() => Author, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'authorId' })
  authorProfile: Author | null;

  // Admin who created the course (limits the list for admins without COURSE_VIEW_ALL_AS_ADMIN).
  @Column({ type: 'uuid', nullable: true })
  createdById: string | null;

  @ManyToOne(() => Admin, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'createdById' })
  createdBy: Admin | null;

  @ManyToMany(() => CourseCategory, { onDelete: 'CASCADE' })
  @JoinTable({
    name: 'course_category_links',
    joinColumn: { name: 'courseId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'categoryId', referencedColumnName: 'id' },
  })
  categories: CourseCategory[];

  @OneToMany(() => Lesson, (l) => l.course)
  lessons: Lesson[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
