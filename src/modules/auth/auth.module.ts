import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Otp } from './entities/otp.entity.js';
import { User } from '../users/entities/user.entity.js';
import { AuthService } from './auth.service.js';
import { AuthController } from './auth.controller.js';
import { JwtStrategy } from './strategies/jwt.strategy.js'; 

@Module({
  imports: [
    TypeOrmModule.forFeature([Otp, User]),

    PassportModule.register({ defaultStrategy: 'jwt' }),

    JwtModule.register({}),
  ],
  controllers: [AuthController], 
  providers: [
    AuthService,
    JwtStrategy,
  ],
  exports: [AuthService, JwtStrategy, PassportModule],
})
export class AuthModule {}
