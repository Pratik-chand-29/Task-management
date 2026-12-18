import { Module } from '@nestjs/common';
import { Task } from '../tasks/entities/task.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProjectMember } from './entities/project-member.entity.js';

@Module({
    imports: [TypeOrmModule.forFeature([ProjectMember])],
  exports: [TypeOrmModule],
})
export class TeamsModule {}
