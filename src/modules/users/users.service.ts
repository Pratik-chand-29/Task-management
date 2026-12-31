import { Repository } from "typeorm";
import { User } from "./entities/user.entity.js";
import { InjectRepository } from "@nestjs/typeorm";
import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit, UnauthorizedException } from "@nestjs/common";
import { ChangePasswordDto, UpdateProfileDto, UpdateUserRoleDto, UpdateUserStatusDto } from "./dto/users.dto.js";
import * as bcrypt from 'bcrypt';
import { SystemRole } from "../../common/enums/index.js";
import { AdminService } from "../admin/admin.service.js";

@Injectable()
export class UsersService implements OnModuleInit{

    private readonly logger = new Logger(UsersService.name);

    constructor(
        @InjectRepository(User)
        private readonly userRepo: Repository<User>,

        private readonly adminService: AdminService
    ){}

    async onModuleInit() {
        await this.seedAdminUser();
    }

    private async seedAdminUser(){
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;
        const fullName = process.env.ADMIN_FULL_NAME;

        if(!email || !password){
            this.logger.warn('ADMIN_EMAIL or ADMIN_PASSWORD not set in .env. Skipping admin seeding.')
            return;
        }

        const existingAdmin = await this.userRepo.findOne({where:{email:email}});

        if(existingAdmin){
            return;
        }

        const passwordHash = await bcrypt.hash(password,10);

        const admin = this.userRepo.create({
            email,
            fullName,
            passwordHash,
            role: SystemRole.ADMIN,
            isActive: true,
        });

        await this.userRepo.save(admin);
        
        this.logger.log(`Initial admin user seeded.Email:${email}`);
    }


    async findUserById(userId:string){
        const user = await this.userRepo.findOne({where:{id:userId}})
        
        if(!user){
            throw new NotFoundException('user not found');
        }
        return user;
    }

    async getProfile(userId: string){
        const user = await this.findUserById(userId);
        return user;
    }

    async updateProfile(userId: string, dto:UpdateProfileDto){
        const user =  await this.findUserById(userId);

        if(dto.fullName){
            user.fullName = dto.fullName.trim();
        }

        const updated = await this.userRepo.save(user);

        return {
            message:'updated profile successfully',
            user: updated,
        }
    }

    async changePassword(userId:string, dto:ChangePasswordDto){
        if(dto.currentPassword === dto.newPassword){
            throw new BadRequestException('New password cant be same as previous password');
        }

        const user = await this.userRepo.createQueryBuilder('user').addSelect('user.passwordHash').where('user.id = :id',{id:userId}).getOne();

        if(!user){
            throw new NotFoundException('user not found');
        }

        const isCurrentValid = await bcrypt.compare(dto.currentPassword,user.passwordHash);

        if(!isCurrentValid){
            throw new UnauthorizedException('Current password is incorrect');
        }

        const newHash = await bcrypt.hash(dto.newPassword,10);
        await this.userRepo.update(userId,{
            passwordHash:newHash,
            refreshTokenHash: null as any,
        });

        return {
            message:'password changes successfully ! Please log in again'
        }
    }

    async findAllUsers(search?:string,role?:SystemRole){
        const qb = this.userRepo.createQueryBuilder('user').orderBy('user.createdAt','DESC');

        if(search){
            qb.andWhere(('LOWER(user.fullName) LIKE :search OR LOWER(user.email) LIKE :search'), {search: `%${search.toLowerCase().trim()}%` });
        }
        if (role) {
            qb.andWhere('user.role = :role', { role });
        }

        return qb.getMany();
    }

    async updateUserRole(targetUserId: string, adminId: string, dto: UpdateUserRoleDto){
        if(targetUserId == adminId){
            return {
                message:'Admins cannot change their own role'
            }
        }
        const user = await this.findUserById(targetUserId);
        const initialRole = user.role;
        user.role = dto.role;

        const updated = await this.userRepo.save(user);

        await this.adminService.logActivity({
            actorId: adminId,
            action: 'USER_ROLE_UPDATED',
            details: {
                targetUserId: user.id,
                targetUserEmail: user.email,
                previousRole: initialRole,
                newRole: dto.role,
            },
        })

        return {
            message:`Role updated successfully to ${dto.role}`,
            user:updated,
        }

    }

    async updateUserStatus(targetUserID:string, adminId: string, dto:UpdateUserStatusDto){
        if(targetUserID === adminId){
            return {
                message:'Admins cannot deactivate their own account'
            }
        }

        const user = await this.findUserById(targetUserID);
        user.isActive = dto.isActive;
        if(!dto.isActive){
            user.refreshTokenHash = null as any;
        }

        const updated = await this.userRepo.save(user);

        await this.adminService.logActivity({
            actorId: adminId,
            action: dto.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
            details: {
                targetUserId: user.id,
                targetUserEmail: user.email,
            },
    });

        return {
            message:`user account has been ${dto.isActive? 'Activated': 'Deactivated'}`,
            user:updated,
        }
    }
}