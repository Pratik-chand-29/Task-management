import { Transform } from 'class-transformer';

import {

IsDateString,

IsNotEmpty,

IsOptional,

IsString,

IsUUID,

MaxLength,

} from 'class-validator';

export class CreateProjectDto {

@Transform(({ value }) =>

typeof value === 'string' ? value.trim() : value,

)

@IsString()

@IsNotEmpty()

@MaxLength(150)

name: string;

@IsOptional()

@IsString()

description?: string | null;

@IsOptional()

@IsDateString({ strict: true })

startDate?: string | null;

@IsOptional()

@IsDateString({ strict: true })

endDate?: string | null;

@IsOptional()

@IsUUID()

projectManagerId?: string | null;

}