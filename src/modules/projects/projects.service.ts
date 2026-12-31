import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Brackets,
  IsNull,
  Repository,
} from 'typeorm';

import { Project } from './entities/project.entity.js';
import { User } from '../users/entities/user.entity.js';
import { ProjectMember } from '../teams/entities/project-member.entity.js';
import { Task } from '../tasks/entities/task.entity.js';
import { ActivityLog } from '../admin/entities/activity-log.entity.js';
import { ProjectStatus, SystemRole, TaskStatus } from '../../common/enums/index.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';
import { ProjectQueryDto } from './dto/project-query.dto.js';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectRepository: Repository<Project>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(ProjectMember)
    private readonly memberRepository: Repository<ProjectMember>,
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
    @InjectRepository(ActivityLog)
    private readonly activityRepository: Repository<ActivityLog>,
  ) {}

  async create(
    dto: CreateProjectDto,
    currentUser?: { sub: string; role: SystemRole },
  ): Promise<Project> {
    this.validateProjectDates(dto.startDate, dto.endDate);

    let resolvedManagerId = dto.projectManagerId ?? null;
    if (!resolvedManagerId && currentUser?.role === SystemRole.PROJECT_MANAGER) {
      resolvedManagerId = currentUser.sub;
    }
    if (resolvedManagerId) await this.validateProjectManager(resolvedManagerId);

    const project = await this.projectRepository.save(
      this.projectRepository.create({ ...dto, projectManagerId: resolvedManagerId }),
    );
    await this.logProject(project.id, currentUser?.sub, 'PROJECT_CREATED', {
      name: project.name,
    });
    return project;
  }

  async findAll(userId: string, role: SystemRole, query: ProjectQueryDto) {
    const { page = 1, limit = 10, search, status, includeDeleted } = query;
    const qb = this.projectRepository
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.projectManager', 'pm')
      .leftJoin('project.members', 'member');

    if (role === SystemRole.ADMIN) {
      if (includeDeleted) qb.withDeleted();
    } else if (role === SystemRole.PROJECT_MANAGER) {
      qb.andWhere(new Brackets((subQb) => {
        subQb.where('project.projectManagerId = :userId', { userId })
          .orWhere('member.userId = :userId', { userId });
      }));
    } else {
      qb.andWhere('member.userId = :userId', { userId });
    }

    if (status) qb.andWhere('project.status = :status', { status });
    if (search) {
      qb.andWhere('LOWER(project.name) LIKE :search', {
        search: `%${search.toLowerCase().trim()}%`,
      });
    }

    qb.orderBy('project.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();
    return {
      items,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string): Promise<Project> {
    const project = await this.projectRepository.findOne({
      where: { id },
      relations: { projectManager: true },
    });
    if (!project) throw new NotFoundException(`Project with ID ${id} not found`);
    return project;
  }

  // Full project workspace: project, manager, members, top-level tasks and metrics.
  async getOverview(id: string) {
    const project = await this.projectRepository.findOne({
      where: { id },
      relations: { projectManager: true },
    });
    if (!project) throw new NotFoundException(`Project with ID ${id} not found`);

    const [members, tasks] = await Promise.all([
      this.memberRepository.find({
        where: { projectId: id },
        relations: { user: true },
        order: { joinedAt: 'ASC' },
      }),
      this.taskRepository.find({
        where: { projectId: id, parentTaskId: IsNull() },
        relations: { assignee: true },
        order: { createdAt: 'DESC' },
      }),
    ]);

    const now = new Date();
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((task) => task.status === TaskStatus.COMPLETED).length;
    const overdueTasks = tasks.filter(
      (task) => task.dueDate && task.dueDate < now && task.status !== TaskStatus.COMPLETED,
    ).length;
    const statusBreakdown = {
      todo: tasks.filter((task) => task.status === TaskStatus.TODO).length,
      inProgress: tasks.filter((task) => task.status === TaskStatus.IN_PROGRESS).length,
      completed: completedTasks,
    };

    return {
      ...project,
      members: members.map(({ id: membershipId, userId, projectRole, joinedAt, user }) => ({
        membershipId,
        userId,
        projectRole,
        joinedAt,
        user: user ? {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          avatarUrl: user.avatarUrl,
          role: user.role,
          isActive: user.isActive,
        } : null,
      })),
      tasks,
      progress: {
        totalTasks,
        completedTasks,
        percentage: totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100),
        statusBreakdown,
        overdueTasks,
      },
    };
  }

  async getActivity(id: string, page = 1, limit = 20) {
    await this.findOne(id);
    const [items, total] = await this.activityRepository.findAndCount({
      where: { projectId: id },
      relations: { actor: true, task: true },
      select: {
        id: true,
        actorId: true,
        projectId: true,
        taskId: true,
        action: true,
        details: true,
        createdAt: true,
        actor: { id: true, fullName: true, email: true, avatarUrl: true },
        task: { id: true, title: true },
      },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async update(id: string, dto: UpdateProjectDto, actorId?: string): Promise<Project> {
    const project = await this.findOne(id);
    const startDate = dto.startDate !== undefined ? dto.startDate : project.startDate;
    const endDate = dto.endDate !== undefined ? dto.endDate : project.endDate;
    this.validateProjectDates(startDate, endDate);

    if (dto.projectManagerId !== undefined && dto.projectManagerId !== null) {
      await this.validateProjectManager(dto.projectManagerId);
    }

    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const key of Object.keys(dto) as (keyof UpdateProjectDto)[]) {
      const nextValue = dto[key];
      if (nextValue !== undefined && project[key as keyof Project] !== nextValue) {
        changes[String(key)] = {
          from: project[key as keyof Project],
          to: nextValue,
        };
      }
    }

    Object.assign(project, dto);
    const saved = await this.projectRepository.save(project);
    if (Object.keys(changes).length) {
      await this.logProject(id, actorId, 'PROJECT_UPDATED', changes);
    }
    return saved;
  }

  async remove(id: string, actorId?: string): Promise<void> {
    const project = await this.findOne(id);
    await this.logProject(id, actorId, 'PROJECT_DELETED', { name: project.name });
    await this.projectRepository.softDelete(id);
  }

  async updateStatus(id: string, status: ProjectStatus, actorId?: string): Promise<Project> {
    const project = await this.findOne(id);
    const previousStatus = project.status;
    project.status = status;
    const saved = await this.projectRepository.save(project);
    if (previousStatus !== status) {
      await this.logProject(id, actorId, 'PROJECT_STATUS_CHANGED', {
        from: previousStatus,
        to: status,
      });
    }
    return saved;
  }

private async logProject(
  projectId: string,
  actorId: string | undefined,
  action: string,
  details?: Record<string, unknown>,
): Promise<void> {
  const activity = new ActivityLog();

  activity.projectId = projectId;
  activity.actorId = actorId ?? null;
  activity.action = action;
  activity.details = details ?? null;

  await this.activityRepository.save(activity);
}
  private async validateProjectManager(managerId: string): Promise<void> {
    const manager = await this.userRepository.findOne({ where: { id: managerId } });
    if (!manager) throw new NotFoundException('Project manager not found');
    if (!manager.isActive) {
      throw new BadRequestException('Cannot assign an inactive user as project manager');
    }
    if (manager.role !== SystemRole.PROJECT_MANAGER) {
      throw new BadRequestException('Assigned user must have the PROJECT_MANAGER role');
    }
  }

  private validateProjectDates(
    startDate?: string | Date | null,
    endDate?: string | Date | null,
  ): void {
    if (startDate && endDate && new Date(startDate).getTime() > new Date(endDate).getTime()) {
      throw new BadRequestException('Project start date cannot be after end date');
    }
  }
}
