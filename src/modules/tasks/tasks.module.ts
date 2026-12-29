import { Module } from '@nestjs/common';
import { Task } from './entities/task.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TaskAttachment } from './entities/task-attachment.entity.js';
import { TasksService } from './task.service.js';
import { StorageService } from './storage.service.js';
import { Project } from '../projects/entities/project.entity.js';
import { ProjectMember } from '../teams/entities/project-member.entity.js';
import { User } from '../users/entities/user.entity.js';
import { ActivityLog } from '../admin/entities/activity-log.entity.js';
import { Notification } from '../notifications/entities/notification.entity.js';
import { TasksController } from './tasks.controller.js';

@Module({

  imports: [TypeOrmModule.forFeature([Task, TaskAttachment, Project, ProjectMember, User, ActivityLog, Notification])],
  controllers: [TasksController],
  providers: [TasksService, StorageService],
})
export class TasksModule { }
