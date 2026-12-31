import {
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateProjectMemberRoleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  projectRole: string;
}