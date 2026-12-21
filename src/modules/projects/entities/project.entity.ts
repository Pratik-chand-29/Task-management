import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
  type Relation,
} from 'typeorm';
import { ProjectStatus } from '../../../common/enums/index.js';
import type { User } from '../../users/entities/user.entity.js';
import type { ProjectMember } from '../../teams/entities/project-member.entity.js';
import type { Task } from '../../tasks/entities/task.entity.js';

@Entity('projects')
@Index(['projectManagerId'])
@Index(['status'])
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'date', nullable: true })
  startDate: Date | null;

  @Column({ type: 'date', nullable: true })
  endDate: Date | null;

  @Column({ type: 'enum', enum: ProjectStatus, default: ProjectStatus.PLANNING })
  status: ProjectStatus;

  @Column({ type: 'uuid', nullable: true })
  projectManagerId: string | null;

  @ManyToOne('User', 'managedProjects', { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'projectManagerId' })
  projectManager: Relation<User> | null;

  @OneToMany('ProjectMember', 'project')
  members: Relation<ProjectMember[]>;

  @OneToMany('Task', 'project')
  tasks: Relation<Task[]>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt: Date | null;
}
