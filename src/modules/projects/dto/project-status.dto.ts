import{ IsEnum} from 'class-validator';
import {ProjectStatus} from '../../../common/enums/index.js';

export class ChangeProjectStatusDto{

    @IsEnum(ProjectStatus)
    status:ProjectStatus;
}
