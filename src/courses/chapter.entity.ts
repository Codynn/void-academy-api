import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Lesson } from './lesson.entity';

// One page of a chapter. `text` is the EditorJS document ({ time, blocks, version }).
export type ChapterPage = {
  _id: string;
  index: number;
  title?: string;
  contentType?: string;
  text?: any;
  [key: string]: any;
};

@Entity('chapters')
@Index(['lessonId', 'index'])
export class Chapter {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  lessonId: string;

  @ManyToOne(() => Lesson, (l) => l.chapters, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'lessonId' })
  lesson: Lesson;

  @Column({ type: 'varchar', length: 500 })
  chapterTitle: string;

  @Column({ type: 'integer', default: 0 })
  index: number;

  @Column({ type: 'boolean', default: true })
  isLocked: boolean;

  @Column({ type: 'boolean', default: false })
  isFree: boolean;

  // Pages with their EditorJS documents, stored as JSON.
  @Column({ type: 'jsonb', default: () => "'[]'" })
  content: ChapterPage[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
