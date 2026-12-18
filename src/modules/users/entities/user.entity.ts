import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  type Relation,
} from 'typeorm';
import { SystemRole } from '../../../common/enums/index.js';
import type { Project } from '../../projects/entities/project.entity.js';
import type { ProjectMember } from '../../teams/entities/project-member.entity.js';
import type { Task } from '../../tasks/entities/task.entity.js';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  fullName: string;

  @Column({ unique: true })
  email: string;

  @Column({ select: false })
  passwordHash: string;

  @Column({ type: 'enum', enum: SystemRole, default: SystemRole.TEAM_MEMBER })
  role: SystemRole;

  @Column({ default: true })
  isActive: boolean;

  @Column({ nullable: true })
  avatarUrl: string;

  @Column({ nullable: true, select: false })
  refreshTokenHash: string;

  @OneToMany('Project', 'projectManager')
  managedProjects: Relation<Project[]>;

  @OneToMany('ProjectMember', 'user')
  projectMemberships: Relation<ProjectMember[]>;

  @OneToMany('Task', 'assignee')
  assignedTasks: Relation<Task[]>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
