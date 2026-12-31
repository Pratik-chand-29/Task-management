import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Project } from './entities/project.entity.js';
import { User } from '../users/entities/user.entity.js';
import { ProjectsService } from './projects.service.js';
import { ProjectsController } from './projects.controller.js';
import { ActivityLog } from '../admin/entities/activity-log.entity.js';
import { Task } from '../tasks/entities/task.entity.js';
import { ProjectMember } from '../teams/entities/project-member.entity.js';

@Module({
      imports: [TypeOrmModule.forFeature([Project, User,ProjectMember, Task, ActivityLog])],
      controllers: [ProjectsController],
      providers: [ProjectsService],
      exports: [ProjectsService],
})

export class ProjectsModule {}