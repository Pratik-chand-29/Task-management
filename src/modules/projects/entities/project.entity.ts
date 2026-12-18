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
import { ProjectStatus } from '../../../common/enums/index.js';
import type { User } from '../../users/entities/user.entity.js';
import type { ProjectMember } from '../../teams/entities/project-member.entity.js';
import type { Task } from '../../tasks/entities/task.entity.js';

@Entity('projects')
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'date', nullable: true })
  startDate: Date;

  @Column({ type: 'date', nullable: true })
  endDate: Date;

  @Column({ type: 'enum', enum: ProjectStatus, default: ProjectStatus.PLANNING })
  status: ProjectStatus;

  @Column({ nullable: true })
  projectManagerId: string;

  @ManyToOne('User', 'managedProjects', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'projectManagerId' })
  projectManager: Relation<User>;

  @OneToMany('ProjectMember', 'project')
  members: Relation<ProjectMember[]>;

  @OneToMany('Task', 'project')
  tasks: Relation<Task[]>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
