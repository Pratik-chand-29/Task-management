import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';
import { AdminModule } from '../admin/admin.module.js';

@Module({
    imports: [TypeOrmModule.forFeature([User]),AdminModule],
    controllers:[UsersController],
    providers:[UsersService],
  exports: [TypeOrmModule,UsersService],
})
export class UsersModule {

}
