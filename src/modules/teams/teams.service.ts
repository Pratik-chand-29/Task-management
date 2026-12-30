import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { ProjectMember } from './entities/project-member.entity.js';
import { Project } from '../projects/entities/project.entity.js';
import { User } from '../users/entities/user.entity.js';
import { ActivityLog } from '../admin/entities/activity-log.entity.js';
import { SystemRole } from '../../common/enums/index.js';
import { AddProjectMemberDto } from './dto/add-project-member.dto.js';

@Injectable()
export class TeamsService {
  constructor(
    @InjectRepository(ProjectMember)
    private readonly memberRepository: Repository<ProjectMember>,

    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(ActivityLog)
    private readonly activityRepository: Repository<ActivityLog>,
  ) {}

  async addMember(
    projectId: string,
    dto: AddProjectMemberDto,
    currentUser: { sub: string; role: SystemRole },
  ) {
    // 1. Verify project exists
    const project = await this.projectRepository.findOne({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundException('Project not found');
    }

    // 2. Authorization
    const isAdmin = currentUser.role === SystemRole.ADMIN;

    const isProjectManager =
      currentUser.role === SystemRole.PROJECT_MANAGER &&
      project.projectManagerId === currentUser.sub;

    if (!isAdmin && !isProjectManager) {
      throw new ForbiddenException(
        'Only an admin or this project manager can add members',
      );
    }

    // 3. Verify target user
    const user = await this.userRepository.findOne({
      where: { id: dto.userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.isActive) {
      throw new BadRequestException(
        'Cannot add an inactive user to the project',
      );
    }

    // 4. Prevent duplicate membership
    const existingMember = await this.memberRepository.findOne({
      where: {
        projectId,
        userId: dto.userId,
      },
    });

    if (existingMember) {
      throw new ConflictException(
        'User is already a member of this project',
      );
    }

    // 5. Create membership
    const member = this.memberRepository.create({
      projectId,
      userId: dto.userId,
      projectRole: dto.projectRole ?? 'Team Member',
    });

    const savedMember = await this.memberRepository.save(member);

    // 6. Record activity
    await this.activityRepository.save({
      projectId,
      actorId: currentUser.sub,
      action: 'PROJECT_MEMBER_ADDED',
      details: {
        memberId: user.id,
        memberName: user.fullName,
        projectRole: savedMember.projectRole,
      },
    });

    // 7. Return membership with user details
    return this.memberRepository.findOne({
      where: { id: savedMember.id },
      relations: { user: true },
    });
  }
}