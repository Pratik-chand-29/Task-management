import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
    ArrayContains, Between, FindOptionsWhere, ILike, IsNull, LessThan, LessThanOrEqual,
    MoreThanOrEqual, Not, Repository,
} from 'typeorm';
import { NotificationType, SystemRole, TaskStatus } from '../../common/enums/index.js';
import { ActivityLog } from '../admin/entities/activity-log.entity.js';
import { Notification } from '../notifications/entities/notification.entity.js';
import { Project } from '../projects/entities/project.entity.js';
import { ProjectMember } from '../teams/entities/project-member.entity.js';
import { User } from '../users/entities/user.entity.js';
import { AssignTaskDto } from './dto/assign-task.dto.js';
import { CreateTaskDto } from './dto/create-task.dto.js';
import { TaskQueryDto } from './dto/task-query.dto.js';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto.js';
import { UpdateTaskDto } from './dto/update-task.dto.js';
import { Task } from './entities/task.entity.js';

export interface PaginatedTasks {
    data: Task[];
    total: number;
    page: number;
    limit: number;
}
@Injectable()
export class TasksService {
    constructor(
        @InjectRepository(Task) private tasks: Repository<Task>,
        @InjectRepository(Project) private projects: Repository<Project>,
        @InjectRepository(ProjectMember) private members: Repository<ProjectMember>,
        @InjectRepository(User) private users: Repository<User>,
        @InjectRepository(ActivityLog) private logs: Repository<ActivityLog>,
        @InjectRepository(Notification) private notifications: Repository<Notification>,
    ) { }

    async create(projectId: string, dto: CreateTaskDto, userId: string) {
        const project = await this.checkAccess(projectId, userId, true);
        if (dto.assigneeId) await this.checkAssignee(project, dto.assigneeId);

        const task = await this.tasks.save(
            this.tasks.create({
                ...dto,
                dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
                projectId,
                createdById: userId,
            }),
        );
        await this.addLog(task, userId, 'TASK_CREATED');
        if (dto.assigneeId) await this.notify(task, dto.assigneeId, userId);
        return task;
    }

    async findByProject(projectId: string, query: TaskQueryDto, userId: string) {
        await this.checkAccess(projectId, userId);
        return this.list(query, { projectId });
    }

    findMine(query: TaskQueryDto, userId: string) {
        // the project filter hides tasks of soft-deleted projects
        return this.list(query, { assigneeId: userId, project: { id: Not(IsNull()) } });
    }

    async findOne(id: string, userId: string) {
        const task = await this.findTask(id);
        await this.checkAccess(task.projectId, userId);
        return task;
    }

    async update(id: string, dto: UpdateTaskDto, userId: string) {
        const task = await this.findTask(id);
        await this.checkAccess(task.projectId, userId, true);

        Object.assign(task, dto);
        await this.tasks.save(task);
        await this.addLog(task, userId, 'TASK_UPDATED');
        return this.findTask(id);
    }

    async updateStatus(id: string, { status }: UpdateTaskStatusDto, userId: string) {
        const task = await this.findTask(id);
        // the assignee can change status, otherwise only a manager
        await this.checkAccess(task.projectId, userId, task.assigneeId !== userId);

        await this.tasks.update(id, { status });
        await this.addLog(task, userId, 'TASK_STATUS_CHANGED');
        return this.findTask(id);
    }

    async assign(id: string, { assigneeId }: AssignTaskDto, userId: string) {
        const task = await this.findTask(id);
        const project = await this.checkAccess(task.projectId, userId, true);
        if (assigneeId) await this.checkAssignee(project, assigneeId);

        await this.tasks.update(id, { assigneeId: assigneeId as string });
        await this.addLog(task, userId, assigneeId ? 'TASK_ASSIGNED' : 'TASK_UNASSIGNED');
        if (assigneeId) await this.notify(task, assigneeId, userId);
        return this.findTask(id);
    }

    async remove(id: string, userId: string) {
        const task = await this.findTask(id);
        await this.checkAccess(task.projectId, userId, true);

        await this.tasks.delete(id);
        await this.logs.save({ actorId: userId, projectId: task.projectId, action: 'TASK_DELETED' });
    }

    // ---------- helpers ----------

    private async findTask(id: string) {
        const task = await this.tasks.findOne({
            where: { id },
            relations: { subtasks: true, attachments: true },
        });
        if (!task) throw new NotFoundException('Task not found');
        return task;
    }

    // Returns the project. managerOnly = only admin or this project's manager.
    private async checkAccess(projectId: string, userId: string, managerOnly = false) {
        // findOneBy skips soft-deleted projects, so their tasks give 404 too   
        const project = await this.projects.findOneBy({ id: projectId });
        if (!project) throw new NotFoundException('Project not found');

        const isManager =
            project.projectManagerId === userId ||
            (await this.users.existsBy({ id: userId, role: SystemRole.ADMIN }));

        if (!isManager) {
            const isMember = await this.members.existsBy({ projectId, userId });
            if (managerOnly || !isMember) throw new ForbiddenException('You are not allowed to do this');
        }
        return project;
    }

    private async checkAssignee(project: Project, userId: string) {
        const isActive = await this.users.existsBy({ id: userId, isActive: true });
        const inProject = project.projectManagerId === userId || (await this.members.existsBy({ projectId: project.id, userId }));

        if (!isActive || !inProject) {
            throw new BadRequestException('Assignee must be an active member of this project');
        }
    }

    private async list(q: TaskQueryDto, where: FindOptionsWhere<Task>) {
        if (q.status) where.status = q.status;
        if (q.priority) where.priority = q.priority;
        if (q.category) where.category = q.category;
        if (q.assigneeId && !where.assigneeId) where.assigneeId = q.assigneeId;
        if (q.label) where.labels = ArrayContains([q.label]);
        if (q.search) where.title = ILike(`%${q.search}%`);

        if (q.dueFrom && q.dueTo) where.dueDate = Between(new Date(q.dueFrom), new Date(q.dueTo));
        else if (q.dueFrom) where.dueDate = MoreThanOrEqual(new Date(q.dueFrom));
        else if (q.dueTo) where.dueDate = LessThanOrEqual(new Date(q.dueTo));

        if (q.overdue) {
            where.dueDate = LessThan(new Date());
            if (!q.status) where.status = Not(TaskStatus.COMPLETED);
        }

        const [data, total] = await this.tasks.findAndCount({
            where,
            order: { [q.sortBy]: q.order },
            skip: (q.page - 1) * q.limit,
            take: q.limit,
        });
        return { data, total, page: q.page, limit: q.limit };
    }

    private async addLog(task: Task, userId: string, action: string) {
        await this.logs.save({ actorId: userId, projectId: task.projectId, taskId: task.id, action });
    }

    private async notify(task: Task, recipientId: string, actorId: string) {
        if (recipientId === actorId) return; // no notification for assigning yourself
        await this.notifications.save({
            recipientId,
            type: NotificationType.TASK_ASSIGNED,
            title: 'New task assigned',
            message: `You have been assigned the task "${task.title}"`,
            referenceId: task.id,
        });
    }
}