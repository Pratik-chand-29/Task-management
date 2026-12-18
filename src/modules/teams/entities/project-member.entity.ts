import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
  type Relation,
} from 'typeorm';
import type { Project } from '../../projects/entities/project.entity.js';
import type { User } from '../../users/entities/user.entity.js';

@Entity('project_members')
@Unique(['projectId', 'userId'])
export class ProjectMember {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  projectId: string;

  @ManyToOne('Project', 'members', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'projectId' })
  project: Relation<Project>;

  @Column()
  userId: string;

  @ManyToOne('User', 'projectMemberships', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: Relation<User>;

  @Column({ default: 'Team Member' })
  projectRole: string;

  @CreateDateColumn()
  joinedAt: Date;
}
