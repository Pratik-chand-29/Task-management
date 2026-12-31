import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { SystemRole } from '../../common/enums/index.js';
import { AdminService } from './admin.service.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { AdminActivityQueryDto, AssignProjectManagerDto } from './dto/admin.dto.js';

@ApiTags('admin')
@ApiBearerAuth()
@Controller('admin')
@UseGuards(JwtAuthGuard,RolesGuard)
@Roles(SystemRole.ADMIN)
export class AdminController {
    constructor(private readonly adminService:  AdminService){}

    @Get('stats')
    @ApiOperation({summary: 'Get application level statistics(ADMIN ONLY)'})
    getSystemStats(){
        return this.adminService.getSystemStatistics();
    }

    @Patch('projects/:id/assign-pm')
    @ApiOperation({summary:'Assign or reassign a project manager(ADMIN ONLY)'})
    assignProjectManager(@CurrentUser('sub') adminId:string, @Param('id',ParseUUIDPipe) projectId:string,@Body() dto: AssignProjectManagerDto){
        return this.adminService.assignProjectManager(adminId,projectId,dto.projectManagerId);
    }

    @Get('activity-logs')
    @ApiOperation({summary:'View activity logs(ADMIN ONLY)'})
    viewLogs(@Query() query:AdminActivityQueryDto){
        return this.adminService.getSystemActivityLogs(query);
    }
}
