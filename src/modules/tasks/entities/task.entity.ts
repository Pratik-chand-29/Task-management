import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  type Relation,
} from 'typeorm';
import { TaskStatus, TaskPriority } from '../../../common/enums/index.js';
import type { Project } from '../../projects/entities/project.entity.js';
import type { User } from '../../users/entities/user.entity.js';
import type { Comment } from '../../comments/entities/comment.entity.js';
import type { TaskAttachment } from './task-attachment.entity.js';

@Entity('tasks')
export class Task {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'enum', enum: TaskStatus, default: TaskStatus.TODO })
  status: TaskStatus;

  @Column({ type: 'enum', enum: TaskPriority, default: TaskPriority.MEDIUM })
  priority: TaskPriority;

  @Column({ nullable: true })
  category: string;

  @Column('text', { array: true, default: [] })
  labels: string[];

  @Column({ type: 'timestamp', nullable: true })
  dueDate: Date;

  @Column()
  projectId: string;

  @ManyToOne('Project', 'tasks', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'projectId' })
  project: Relation<Project>;

  @Column({ nullable: true })
  assigneeId: string;

  @ManyToOne('User', 'assignedTasks', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigneeId' })
  assignee: Relation<User>;

  @Column({ nullable: true })
  createdById: string;

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'createdById' })
  createdBy: Relation<User>;

  @Column({ nullable: true })
  parentTaskId: string;

  @ManyToOne('Task', 'subtasks', { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'parentTaskId' })
  parentTask: Relation<Task>;

  @OneToMany('Task', 'parentTask')
  subtasks: Relation<Task[]>;

  @OneToMany('Comment', 'task')
  comments: Relation<Comment[]>;

  @OneToMany('TaskAttachment', 'task')
  attachments: Relation<TaskAttachment[]>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
