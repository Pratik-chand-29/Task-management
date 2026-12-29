import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { TaskPriority } from '../../../common/enums/index.js';

const trim = ({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value;

const IfSent = () => ValidateIf((_object, value) => value !== undefined);

export class UpdateTaskDto {
    @IfSent()
    @Transform(trim)
    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    title?: string;

    @IsOptional()
    @IsString()
    @MaxLength(5000)
    description?: string | null;

    @IfSent()
    @IsEnum(TaskPriority)
    priority?: TaskPriority;

    @IsOptional()
    @Transform(trim)
    @IsString()
    @MaxLength(100)
    category?: string | null;

    @IfSent()
    @IsArray()
    @ArrayMaxSize(20)
    @ArrayUnique()
    @IsString({ each: true })
    @IsNotEmpty({ each: true })
    @MaxLength(50, { each: true })
    labels?: string[];

    @IsOptional()
    @IsDateString()
    dueDate?: string | null;
}