import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  DefaultValuePipe,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { Roles } from '../../common/decorators/roles.decorator.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { SystemRole } from '../../common/enums/index.js';
import { ProjectsService } from './projects.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';
import { ChangeProjectStatusDto } from './dto/project-status.dto.js';
import { ProjectQueryDto } from './dto/project-query.dto.js';

@ApiTags('projects')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  @Roles(SystemRole.ADMIN, SystemRole.PROJECT_MANAGER)
  @ApiOperation({ summary: 'Create a new project' })
  create(
    @CurrentUser() user: { sub: string; role: SystemRole },
    @Body() dto: CreateProjectDto,
  ) {
    return this.projectsService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'Get projects scoped by current user role' })
  findAll(
    @CurrentUser() user: { sub: string; role: SystemRole },
    @Query() query: ProjectQueryDto,
  ) {
    return this.projectsService.findAll(user.sub, user.role, query);
  }

 
  @Get(':id/overview')
  @ApiOperation({ summary: 'Get project workspace, members, tasks and progress metrics' })
  getOverview(@Param('id', ParseUUIDPipe) id: string) {
    return this.projectsService.getOverview(id);
  }

  @Get(':id/activity')
  @ApiOperation({ summary: 'Get paginated project activity history' })
  getActivity(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.projectsService.getActivity(id, page, limit);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single project by ID' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.projectsService.findOne(id);
  }

  @Patch(':id')
  @Roles(SystemRole.ADMIN, SystemRole.PROJECT_MANAGER)
  @ApiOperation({ summary: 'Update project details' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { sub: string },
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(id, dto, user.sub);
  }

  @Delete(':id')
  @Roles(SystemRole.ADMIN, SystemRole.PROJECT_MANAGER)
  @ApiOperation({ summary: 'Soft delete a project' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { sub: string },
  ) {
    await this.projectsService.remove(id, user.sub);
    return { message: 'Project deleted successfully' };
  }

  @Patch(':id/status')
  @Roles(SystemRole.ADMIN, SystemRole.PROJECT_MANAGER)
  @ApiOperation({ summary: 'Change project status' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { sub: string },
    @Body() dto: ChangeProjectStatusDto,
  ) {
    return this.projectsService.updateStatus(id, dto.status, user.sub);
  }
}
