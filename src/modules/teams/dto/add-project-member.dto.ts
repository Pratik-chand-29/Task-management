import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class AddProjectMemberDto {
  @IsUUID()
  userId: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  projectRole?: string;
}