// import {
// Body,
// Controller,
// Delete,
// Get,
// Param,
// ParseUUIDPipe,
// Patch,
// Post,
// } from '@nestjs/common';
// import { ProjectsService } from './projects.service.js';
// import { CreateProjectDto } from './dto/create-project.dto.js';
// import { UpdateProjectDto } from './dto/update-project.dto.js';
// import { ChangeProjectStatusDto } from './dto/project-status.dto.js';

// @Controller('projects')
// export class ProjectsController {
// constructor(
// private readonly projectsService: ProjectsService,
// ) {}
// // POST /api/v1/projects
// @Post()
// create(@Body() dto: CreateProjectDto) {
// return this.projectsService.create(dto);
// }
// // GET /api/v1/projects
// @Get()
// findAll() {
// return this.projectsService.findAll();
// }
// // GET /api/v1/projects/:id
// @Get(':id')
// findOne(@Param('id', ParseUUIDPipe) id: string) {
// return this.projectsService.findOne(id);
// }
// // PATCH /api/v1/projects/:id
// @Patch(':id')
// update(
// @Param('id', ParseUUIDPipe) id: string,
// @Body() dto: UpdateProjectDto,
// ) {
// return this.projectsService.update(id, dto);
// }
// // DELETE /api/v1/projects/:id
// @Delete(':id')
// async remove(@Param('id', ParseUUIDPipe) id: string) {
// await this.projectsService.remove(id);
// return {
// message: 'Project deleted successfully',
// };
// }


// //Patch/api/v1/projects/:id/status
// @Patch(':id/status')
// updateStatus(
//     @Param('id',ParseUUIDPipe) id:string,@Body()dto:ChangeProjectStatusDto
// ){
//     return this.projectsService.updateStatus(id,dto.status);
// }
// }

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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

  // POST /api/v1/projects
  @Post()
  @Roles(SystemRole.ADMIN, SystemRole.PROJECT_MANAGER)
  @ApiOperation({ summary: 'Create a new project' })
  create(
    @CurrentUser() user: { sub: string; role: SystemRole },
    @Body() dto: CreateProjectDto,
  ) {
    return this.projectsService.create(dto, user);
  }

  // GET /api/v1/projects
  @Get()
  @ApiOperation({ summary: 'Get projects scoped by current user role' })
  findAll(
    @CurrentUser() user: { sub: string; role: SystemRole },
    @Query() query: ProjectQueryDto,
  ) {
    return this.projectsService.findAll(user.sub, user.role, query);
  }

  // GET /api/v1/projects/:id
  @Get(':id')
  @ApiOperation({ summary: 'Get a single project by ID' })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.projectsService.findOne(id);
  }

  // PATCH /api/v1/projects/:id
  @Patch(':id')
  @Roles(SystemRole.ADMIN, SystemRole.PROJECT_MANAGER)
  @ApiOperation({ summary: 'Update project details' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(id, dto);
  }

  // DELETE /api/v1/projects/:id
  @Delete(':id')
  @Roles(SystemRole.ADMIN, SystemRole.PROJECT_MANAGER)
  @ApiOperation({ summary: 'Soft delete a project' })
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.projectsService.remove(id);
    return {
      message: 'Project deleted successfully',
    };
  }

  // PATCH /api/v1/projects/:id/status
  @Patch(':id/status')
  @Roles(SystemRole.ADMIN, SystemRole.PROJECT_MANAGER)
  @ApiOperation({ summary: 'Change project status' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeProjectStatusDto,
  ) {
    return this.projectsService.updateStatus(id, dto.status);
  }
}
