import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ProjectMember } from './entities/project-member.entity.js';
import { Project } from '../projects/entities/project.entity.js';
import { User } from '../users/entities/user.entity.js';
import { ActivityLog } from '../admin/entities/activity-log.entity.js';

import { TeamsService } from './teams.service.js';
import { TeamsController } from './teams.controller.js';
import { Task } from '../tasks/entities/task.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ProjectMember,
      Project,
      User,
      ActivityLog,
      Task,
    ]),
  ],
  controllers: [TeamsController],
  providers: [TeamsService],
  exports: [TeamsService],
})
export class TeamsModule {}