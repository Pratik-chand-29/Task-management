import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';

import { ProjectMember } from './entities/project-member.entity.js';
import { Project } from '../projects/entities/project.entity.js';
import { User } from '../users/entities/user.entity.js';
import { ActivityLog } from '../admin/entities/activity-log.entity.js';
import { SystemRole } from '../../common/enums/index.js';
import { AddProjectMemberDto } from './dto/add-project-member.dto.js';
import { UpdateProjectMemberRoleDto } from './dto/update-project-member.dto.js';
import { Task } from '../tasks/entities/task.entity.js';
import { TaskStatus } from '../../common/enums/index.js';


@Injectable()
export class TeamsService 
{
  constructor(
    @InjectRepository(ProjectMember)
    private readonly memberRepository: Repository<ProjectMember>,

    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(ActivityLog)
    private readonly activityRepository: Repository<ActivityLog>,
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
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
    const email = dto.email.trim().toLowerCase();

    // 3. Verify target user
    const user = await this.userRepository.findOne({
      where: { email},
    });
    //console.log(user);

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
        userId: user.id,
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
      userId: user.id,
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

  
  async findMembers(
  projectId: string,
  currentUser: { sub: string; role: SystemRole },
) {
  const project = await this.projectRepository.findOne({
    where: { id: projectId },
  });

  if (!project) {
    throw new NotFoundException('Project not found');
  }

  // Admin can view every project.
  const isAdmin = currentUser.role === SystemRole.ADMIN;

  // Project manager can view projects they manage.
  const isProjectManager =
    currentUser.role === SystemRole.PROJECT_MANAGER &&
    project.projectManagerId === currentUser.sub;

  // Team members can view projects they belong to.
  const isProjectMember =
    currentUser.role === SystemRole.TEAM_MEMBER &&
    (await this.memberRepository.exists({
      where: {
        projectId,
        userId: currentUser.sub,
      },
    }));

  if (!isAdmin && !isProjectManager && !isProjectMember) {
    throw new ForbiddenException(
      'You do not have access to this project',
    );
  }

  const members = await this.memberRepository
    .createQueryBuilder('member')
    .innerJoinAndSelect('member.user', 'user')
    .where('member.projectId = :projectId', { projectId })
    .andWhere('user.isActive = :isActive', { isActive: true })
    .orderBy('member.joinedAt', 'ASC')
    .getMany();

  return {
    projectId,
    total: members.length,
    members: members.map((member) => ({
      userId: member.userId,
      fullName: member.user.fullName,
      email: member.user.email,
      avatarUrl: member.user.avatarUrl,
      projectRole: member.projectRole,
      joinedAt: member.joinedAt,
    })),
  };
}

async removeMember(
  projectId: string,
  userId: string,
  currentUser: { sub: string; role: SystemRole },
) {
  // 1. Find project
  const project = await this.projectRepository.findOne({
    where: { id: projectId },
  });

  if (!project) {
    throw new NotFoundException('Project not found');
  }

  // 2. Check authorization
  const isAdmin = currentUser.role === SystemRole.ADMIN;

  const isProjectManager =
    currentUser.role === SystemRole.PROJECT_MANAGER &&
    project.projectManagerId === currentUser.sub;

  if (!isAdmin && !isProjectManager) {
    throw new ForbiddenException(
      'Only an admin or the project manager can remove members',
    );
  }

  // 3. Prevent removing the project manager
  if (project.projectManagerId === userId) {
    throw new BadRequestException(
      'The project manager cannot be removed from the project',
    );
  }

  // 4. Find membership
  const member = await this.memberRepository.findOne({
    where: {
      projectId,
      userId,
    },
   relations: {user: true,},
  });

  if (!member) {
    throw new NotFoundException(
      'This user is not a member of the project',
    );
  }

  // 5. Remove membership
  await this.memberRepository.remove(member);

  // 6. Record activity
  const activity = new ActivityLog();
  activity.projectId = projectId;
  activity.actorId = currentUser.sub;
  activity.action = 'PROJECT_MEMBER_REMOVED';
  activity.details = {
    removedUserId: userId,
    removedUserEmail: member.user.email,
    removedUserName: member.user.fullName,
  };

  await this.activityRepository.save(activity);

  return {
    message: 'Project member removed successfully',
    projectId,
    userId,
  };
}

async updateMemberRole(
  projectId: string,
  userId: string,
  dto: UpdateProjectMemberRoleDto,
  currentUser: { sub: string; role: SystemRole },
) {
  // 1. Find project
  const project = await this.projectRepository.findOne({
    where: { id: projectId },
  });

  if (!project) {
    throw new NotFoundException('Project not found');
  }

  // 2. Check authorization
  const isAdmin = currentUser.role === SystemRole.ADMIN;

  const isProjectManager =
    currentUser.role === SystemRole.PROJECT_MANAGER &&
    project.projectManagerId === currentUser.sub;

  if (!isAdmin && !isProjectManager) {
    throw new ForbiddenException(
      'Only an admin or the project manager can update member roles',
    );
  }

  // 3. Find project membership
  const member = await this.memberRepository.findOne({
    where: {
      projectId,
      userId,
    },
    relations: {user: true,},
  });

  if (!member) {
    throw new NotFoundException(
      'This user is not a member of the project',
    );
  }

  // 4. Prevent unnecessary updates
  const newRole = dto.projectRole.trim();

  if (member.projectRole === newRole) {
    return {
      message: 'Member already has this project role',
      projectId,
      userId,
      projectRole: member.projectRole,
    };
  }

  const oldRole = member.projectRole;

  // 5. Update role
  member.projectRole = newRole;
  await this.memberRepository.save(member);

  // 6. Record activity
  const activity = new ActivityLog();
  activity.projectId = projectId;
  activity.actorId = currentUser.sub;
  activity.action = 'PROJECT_MEMBER_ROLE_UPDATED';
  activity.details = {
    userId,
    userEmail: member.user.email,
    userName: member.user.fullName,
    oldRole,
    newRole,
  };

  await this.activityRepository.save(activity);

  return {
    message: 'Project member role updated successfully',
    projectId,
    userId,
    oldRole,
    newRole,
  };
}


async searchMembers(
  projectId: string,
  query: string,
  currentUser: { sub: string; role: SystemRole },
) {
  const project = await this.projectRepository.findOne({
    where: { id: projectId },
  });

  if (!project) {
    throw new NotFoundException('Project not found');
  }

  // Check project access
  const isAdmin = currentUser.role === SystemRole.ADMIN;

  const isProjectManager =
    currentUser.role === SystemRole.PROJECT_MANAGER &&
    project.projectManagerId === currentUser.sub;

  const isProjectMember =
    currentUser.role === SystemRole.TEAM_MEMBER &&
    (await this.memberRepository.exists({
      where: {
        projectId,
        userId: currentUser.sub,
      },
    }));

  if (!isAdmin && !isProjectManager && !isProjectMember) {
    throw new ForbiddenException(
      'You do not have access to this project',
    );
  }

  const search = query?.trim().toLowerCase();

  if (!search || search.length < 2) {
    throw new BadRequestException(
      'Search query must contain at least 2 characters',
    );
  }

  const users = await this.userRepository
    .createQueryBuilder('user')
    .leftJoin(
      'user.projectMemberships',
      'membership',
      'membership.projectId = :projectId',
      { projectId },
    )
    .where('user.isActive = :isActive', { isActive: true })
    .andWhere('membership.id IS NULL')
    .andWhere(
      '(LOWER(user.fullName) LIKE :search OR LOWER(user.email) LIKE :search)',
      { search: `%${search}%` },
    )
    .select([
      'user.id',
      'user.fullName',
      'user.email',
      'user.avatarUrl',
    ])
    .orderBy('user.fullName', 'ASC')
    .take(10)
    .getMany();

  return {
    projectId,
    total: users.length,
    users,
  };
}

async getMemberWorkload(
  projectId: string,
  currentUser: { sub: string; role: SystemRole },
) {
  // 1. Verify project exists
  const project = await this.projectRepository.findOne({
    where: { id: projectId },
  });

  if (!project) {
    throw new NotFoundException('Project not found');
  }

  // 2. Verify access
  const isAdmin = currentUser.role === SystemRole.ADMIN;

  const isProjectManager =
    currentUser.role === SystemRole.PROJECT_MANAGER &&
    project.projectManagerId === currentUser.sub;

  const isProjectMember =
    currentUser.role === SystemRole.TEAM_MEMBER &&
    (await this.memberRepository.exists({
      where: {
        projectId,
        userId: currentUser.sub,
      },
    }));

  if (!isAdmin && !isProjectManager && !isProjectMember) {
    throw new ForbiddenException(
      'You do not have access to this project',
    );
  }

  // 3. Fetch active project members
  const members = await this.memberRepository.find({
    where: { projectId },
    relations: {'user': true},
    order: { joinedAt: 'ASC' },
  });

  const activeMembers = members.filter(
    (member) => member.user.isActive,
  );

  // 4. Fetch task counts grouped by assignee
  const workload = await this.taskRepository
    .createQueryBuilder('task')
    .select('task.assigneeId', 'assigneeId')
    .addSelect('COUNT(task.id)', 'totalTasks')
    .addSelect(
      `COUNT(CASE WHEN task.status = :completed THEN 1 END)`,
      'completedTasks',
    )
    .addSelect(
      `COUNT(CASE WHEN task.status = :todo THEN 1 END)`,
      'pendingTasks',
    )
    .addSelect(
      `COUNT(CASE WHEN task.status = :inProgress THEN 1 END)`,
      'inProgressTasks',
    )
    .addSelect(
      `COUNT(
        CASE
          WHEN task.dueDate < :now
          AND task.status != :completed
          THEN 1
        END
      )`,
      'overdueTasks',
    )
    .where('task.projectId = :projectId', { projectId })
    .andWhere('task.assigneeId IS NOT NULL')
    .setParameters({
      completed: TaskStatus.COMPLETED,
      todo: TaskStatus.TODO,
      inProgress: TaskStatus.IN_PROGRESS,
      now: new Date(),
    })
    .groupBy('task.assigneeId')
    .getRawMany();

  // 5. Convert grouped results into a lookup map
  const workloadMap = new Map(
    workload.map((item) => [
      item.assigneeId,
      {
        totalTasks: Number(item.totalTasks),
        completedTasks: Number(item.completedTasks),
        pendingTasks: Number(item.pendingTasks),
        inProgressTasks: Number(item.inProgressTasks),
        overdueTasks: Number(item.overdueTasks),
      },
    ]),
  );

  // 6. Build response for every active member
  const memberWorkload = activeMembers.map((member) => {
    const stats = workloadMap.get(member.userId) ?? {
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      inProgressTasks: 0,
      overdueTasks: 0,
    };

    return {
      userId: member.userId,
      fullName: member.user.fullName,
      email: member.user.email,
      avatarUrl: member.user.avatarUrl,
      projectRole: member.projectRole,
      ...stats,
    };
  });

  // 7. Return project workload
  return {
    projectId,
    totalMembers: memberWorkload.length,
    totalAssignedTasks: memberWorkload.reduce(
      (sum, member) => sum + member.totalTasks,
      0,
    ),
    unassignedTasks: await this.taskRepository.count({
      where: {
        projectId,
        assigneeId: IsNull(),
      },
    }),
    members: memberWorkload,
  };
}

}