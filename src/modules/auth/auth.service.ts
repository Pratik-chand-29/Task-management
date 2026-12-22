import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import type { StringValue } from 'ms';
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity.js";
import { InjectRepository } from "@nestjs/typeorm";
import { Otp } from "./entities/otp.entity.js";
import { ConfigService } from "@nestjs/config";
import { JwtService } from '@nestjs/jwt';
import { ForgotPasswordDto, LoginDto, RegisterDto, ResetPasswordDto } from "./dto/auth.dto.js";
import * as bcrypt from 'bcrypt';
import { randomInt } from "crypto";
import { SystemRole } from "../../common/enums/index.js";

@Injectable()
export class AuthService{
    constructor(
        @InjectRepository(User) private userRepo: Repository<User>,
        @InjectRepository(Otp) private otpRepo: Repository<Otp>,
        private config:ConfigService,
        private jwtService:JwtService,
    ){}

    async register(dto:RegisterDto){
        const existing = await this.userRepo.findOne({ where: {email:dto.email.toLowerCase().trim()}});

        if(existing){
            throw new ConflictException("Email is already registered");
        }

        const passwordHash = await bcrypt.hash(dto.password,10);

        const user = this.userRepo.create({
            fullName:dto.fullName,
            email:dto.email,
            passwordHash
        });

        await this.userRepo.save(user);

        return {message:'user registered successfully', userId: user.id}
    }

    async login(dto: LoginDto){
        const user = await this.userRepo.createQueryBuilder('user').addSelect('user.passwordHash').where('user.email = :email', {email: dto.email.toLowerCase().trim()}).getOne();

        if(!user || !(await bcrypt.compare(dto.password, user.passwordHash))){
            throw new UnauthorizedException('Invalid credentials');
        }

        if(!user.isActive){
            throw new UnauthorizedException('Your account has been disabled by Admin');
        }

        const tokens = await this.generateTokens(user.id, user.email, user.role);
        await this.updateRefreshTokenHash(user.id, tokens.refreshToken);

        return {
            ...tokens,
            user: {
            id: user.id,
            fullName: user.fullName,
            email: user.email,
            role: user.role,
        },
        };
    }

    async refreshTokens(refreshToken:string){
        try{
            const payload = await this.jwtService.verifyAsync(refreshToken,{
            secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        });

        const user = await this.userRepo.createQueryBuilder('user').addSelect('user.refreshTokenHash').where('user.id = :id',{id: payload.sub}).getOne();

        if (!user || !user.refreshTokenHash || !user.isActive) {
            throw new UnauthorizedException('Access denied');
        }

        const TokenMatches = await bcrypt.compare(refreshToken,user.refreshTokenHash);
        if(!TokenMatches){
            throw new UnauthorizedException('Invalid refresh token');
        }

        const tokens = await this.generateTokens(user.id, user.email, user.role);
        await this.updateRefreshTokenHash(user.id, tokens.refreshToken);

        return tokens;
        }

        catch{
            throw new UnauthorizedException('Invalid or expired refresh token');
        }
    }

    async logout(id:string){
        await this.userRepo.update(id,{refreshTokenHash: null as any});
        return {
            message: "logged out successfully"
        }
    }

    async forgotPassword(dto: ForgotPasswordDto){
        const email = dto.email.toLowerCase().trim();
        const user = await this.userRepo.findOne({where: {email}});

        if(!user){
            return {message: 'If that email exists, then an OTP has been sent'}
        }

        await this.otpRepo.update(
            {email,isUsed:false},
            {isUsed:true}
        );

        const plainCode = randomInt(100000, 1000000).toString();
        const codeHash = await bcrypt.hash(plainCode, 10);
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

        const otp = this.otpRepo.create({
            email,
            codeHash,
            expiresAt,
        });

        await this.otpRepo.save(otp);

        if (process.env.NODE_ENV !== 'production') {
            console.log(`[DEV OTP] Password reset OTP for ${email}: ${plainCode}`);
        }

        return { message: 'If that email exists, an OTP has been sent' };
    }

async resetPassword(dto: ResetPasswordDto) {
    const email = dto.email.toLowerCase().trim();
    const MAX_ATTEMPTS = 5;

    const otpRecord = await this.otpRepo.findOne({
        where: { email, isUsed: false },
        order: { createdAt: 'DESC' },
    });

    if (!otpRecord || otpRecord.expiresAt < new Date()) {
        throw new BadRequestException('Invalid or expired OTP');
    }

    const isMatch = await bcrypt.compare(dto.otp, otpRecord.codeHash);

    if (!isMatch) {
        const updatedAttempts = otpRecord.attempts + 1;
        const isLocked = updatedAttempts >= MAX_ATTEMPTS;

        await this.otpRepo.update(otpRecord.id, {
        attempts: updatedAttempts,
        ...(isLocked && { isUsed: true }),
        });

        if (isLocked) {
        throw new BadRequestException(
            'Too many failed attempts. Please request a new OTP.',
        );
        }

        throw new BadRequestException('Invalid or expired OTP');
    }


    await this.otpRepo.update(otpRecord.id, { isUsed: true });


    const hashedPassword = await bcrypt.hash(dto.newPassword, 10);
    await this.userRepo.update({ email }, { passwordHash: hashedPassword, refreshTokenHash:null as any });

    return { message: 'Password reset successful' };
}

private async generateTokens(userId: string, email: string, role: SystemRole) {
    const payload = { sub: userId, email, role };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: this.config.get<StringValue>('JWT_ACCESS_EXPIRES_IN', '15m'),
      }),
      this.jwtService.signAsync(payload, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get<StringValue>('JWT_REFRESH_EXPIRES_IN', '7d'),
      }),
    ]);

    return { accessToken, refreshToken };
  }

  private async updateRefreshTokenHash(userId: string, refreshToken: string) {
    const hash = await bcrypt.hash(refreshToken, 10);
    await this.userRepo.update(userId, { refreshTokenHash: hash });
  }



    

    
}