import { IsUUID, ValidateIf } from 'class-validator';

export class AssignTaskDto {
    @ValidateIf((_object, value) => value !== null)
    @IsUUID()
    assigneeId!: string | null;  //null for unasign
}