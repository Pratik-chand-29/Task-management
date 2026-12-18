import { Module } from '@nestjs/common';
import { Task } from './entities/task.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TaskAttachment } from './entities/task-attachment.entity.js';

@Module({
    imports: [TypeOrmModule.forFeature([Task,TaskAttachment])],
  exports: [TypeOrmModule],
})
export class TasksModule {}
