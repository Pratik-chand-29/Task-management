import { IsEnum } from 'class-validator';
import { TaskStatus } from '../../../common/enums/index.js';

export class UpdateTaskStatusDto {
    @IsEnum(TaskStatus)
    status!: TaskStatus;
}