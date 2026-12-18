import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  type Relation,
} from 'typeorm';
import type { User } from '../../users/entities/user.entity.js';
import type { Project } from '../../projects/entities/project.entity.js';
import type { Task } from '../../tasks/entities/task.entity.js';

@Entity('activity_logs')
export class ActivityLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  actorId: string;

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'actorId' })
  actor: Relation<User>;

  @Column({ nullable: true })
  projectId: string;

  @ManyToOne('Project', { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'projectId' })
  project: Relation<Project>;

  @Column({ nullable: true })
  taskId: string;

  @ManyToOne('Task', { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'taskId' })
  task: Relation<Task>;

  @Column()
  action: string;

  @Column({ type: 'jsonb', nullable: true })
  details: Record<string, any>;

  @CreateDateColumn()
  createdAt: Date;
}
