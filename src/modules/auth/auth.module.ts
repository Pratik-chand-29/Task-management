import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Otp } from './entities/otp.entity.js';

@Module({
    imports: [TypeOrmModule.forFeature([Otp])],
  exports: [TypeOrmModule],
})
export class AuthModule {}
