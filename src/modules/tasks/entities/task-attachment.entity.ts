import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  type Relation,
} from 'typeorm';
import type { Task } from './task.entity.js';
import type { User } from '../../users/entities/user.entity.js';

@Entity('task_attachments')
export class TaskAttachment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  fileName: string;

  @Column()
  storagePath: string;
  // fileUrl: string;

  @Column({ nullable: true })
  fileType: string;

  @Column({ type: 'int', nullable: true })
  fileSize: number;

  @Column()
  taskId: string;

  @ManyToOne('Task', 'attachments', { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'taskId' })
  task: Relation<Task>;

  @Column({ nullable: true })
  uploadedById: string;

  @ManyToOne('User', { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'uploadedById' })
  uploadedBy: Relation<User>;

  @CreateDateColumn()
  createdAt: Date;
}
