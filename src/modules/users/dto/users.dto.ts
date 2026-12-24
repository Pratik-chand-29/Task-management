import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { SystemRole } from '../../../common/enums/index.js';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Rohan Sharma' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  fullName?: string;
}

export class ChangePasswordDto {
  @ApiProperty({ example: 'OldPass@123' })
  @IsString()
  @IsNotEmpty()
  currentPassword: string;

  @ApiProperty({ example: 'NewStrongPass@456' })
  @IsString()
  @MinLength(6, { message: 'New password must be at least 6 characters' })
  newPassword: string;
}

export class UpdateUserRoleDto {
  @ApiProperty({ enum: SystemRole, example: SystemRole.PROJECT_MANAGER })
  @IsEnum(SystemRole)
  role: SystemRole;
}

export class UpdateUserStatusDto {
  @ApiProperty({ example: false })
  @IsBoolean()
  isActive: boolean;
}
