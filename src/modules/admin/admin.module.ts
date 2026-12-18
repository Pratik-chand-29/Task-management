import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivityLog } from './entities/activity-log.entity.js';

@Module({
    imports: [TypeOrmModule.forFeature([ActivityLog])],
  exports: [TypeOrmModule],
})
export class AdminModule {}
