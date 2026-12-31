import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivityLog } from './entities/activity-log.entity.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { User } from '../users/entities/user.entity.js';
import { Project } from '../projects/entities/project.entity.js';
import { Task } from '../tasks/entities/task.entity.js';


@Module({
    imports: [TypeOrmModule.forFeature([ActivityLog,User,Project,Task])],
  exports: [TypeOrmModule,AdminService],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
