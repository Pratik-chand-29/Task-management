import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
  Query,
} from '@nestjs/common';

import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { SystemRole } from '../../common/enums/index.js';

import { TeamsService } from './teams.service.js';
import { AddProjectMemberDto } from './dto/add-project-member.dto.js';
import { UpdateProjectMemberRoleDto } from './dto/update-project-member.dto.js';

@ApiTags('teams')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('projects/:projectId/members')
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Post()
  @ApiOperation({
    summary: 'Add a member to a project',
    description: 'Only ADMIN or the particular project manager can add members.',
  })
  addMember(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: AddProjectMemberDto,
    @CurrentUser() user: { sub: string; role: SystemRole },
  ) {
    return this.teamsService.addMember(projectId, dto, user);
  }


  @Get()
    @ApiOperation({
    summary: 'Find members of a project',
    description: 'Only ADMIN or the particular project manager can view members.',
  })
findMembers(
  @Param('projectId', ParseUUIDPipe) projectId: string,
  @CurrentUser() user: { sub: string; role: SystemRole },
) {
  return this.teamsService.findMembers(projectId, user);
}


@Delete(':userId')
  @ApiOperation({
    summary: 'Remove a member from a project',
    description: 'Only ADMIN or the particular project manager can remove members.',
  })
removeMember(
  @Param('projectId', ParseUUIDPipe) projectId: string,
  @Param('userId', ParseUUIDPipe) userId: string,
  @CurrentUser() user: { sub: string; role: SystemRole },
) {
  return this.teamsService.removeMember(projectId, userId, user);
}

@Patch(':userId')
  @ApiOperation({
    summary: 'Update a member role in a project',
    description: 'Only ADMIN or the particular project manager can update member  roles.',
  })
updateMemberRole(
  @Param('projectId', ParseUUIDPipe) projectId: string,
  @Param('userId', ParseUUIDPipe) userId: string,
  @Body() dto: UpdateProjectMemberRoleDto,
  @CurrentUser() user: { sub: string; role: SystemRole },
) {
  return this.teamsService.updateMemberRole(
    projectId,
    userId,
    dto,
    user,
  );
}


@Get('search')
 @ApiOperation({
    summary: 'Search members in a project',
    description: 'Only ADMIN or the particular project members can search members.',
  })
searchMembers(
  @Param('projectId', ParseUUIDPipe) projectId: string,
  @Query('q') query: string,
  @CurrentUser() user: { sub: string; role: SystemRole },
) {
  return this.teamsService.searchMembers(
    projectId,
    query,
    user,
  );
}

@Get('workload')
getMemberWorkload(
  @Param('projectId', ParseUUIDPipe) projectId: string,
  @CurrentUser() user: { sub: string; role: SystemRole },
) {
  return this.teamsService.getMemberWorkload(projectId, user);
}

}