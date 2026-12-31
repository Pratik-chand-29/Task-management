import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { LessThan, Not, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { InjectRepository } from '@nestjs/typeorm';
import { Project } from '../projects/entities/project.entity.js';
import { Task } from '../tasks/entities/task.entity.js';
import { ActivityLog } from './entities/activity-log.entity.js';
import { ProjectStatus, SystemRole, TaskPriority, TaskStatus } from '../../common/enums/index.js';
import { AdminActivityQueryDto } from './dto/admin.dto.js';

@Injectable()
export class AdminService {
    constructor(
        @InjectRepository(User)
        private readonly userRepo: Repository<User>,

        @InjectRepository(Project)
        private readonly projectRepo: Repository<Project>,

        @InjectRepository(Task)
        private readonly taskRepo: Repository<Task>,

        @InjectRepository(ActivityLog)
        private readonly activityLogRepo: Repository<ActivityLog>
    ){}

    async logActivity(params:{
        actorId?: string;
        projectId?: string;
        taskId?: string;
        action?: string;
        details?: Record<string,any>;

    }){
        const entry = this.activityLogRepo.create(params);
        return this.activityLogRepo.save(entry);
    }

    async assignProjectManager(adminId:string, projectId:string, projectManagerId:string){
        const [project, candidatepm] = await Promise.all([
            this.projectRepo.findOne({where: {id:projectId}}),
            this.userRepo.findOne({where:{id:projectManagerId}})
        ]);

        if(!project){
            throw new NotFoundException('Project not found');
        }

        if(!candidatepm){
            throw new NotFoundException('Target user not found');
        }

        if(!candidatepm.isActive){
            throw new BadRequestException('Cannot assign an inactive user as project manager');
        }

        if(candidatepm.role !== SystemRole.PROJECT_MANAGER){
            throw new BadRequestException('Selected user must have PROJECT_MANAGER_ROLE');
        }

        const previousPmId = project.projectManagerId;
        project.projectManagerId = candidatepm.id;
        project.projectManager = candidatepm;

        await this.projectRepo.save(project);

        await this.logActivity({
            actorId: adminId,
            projectId: project.id,
            action: 'PROJECT_MANAGER_ASSIGNED',
            details: {
                projectName: project.name,
                previousPmId,
                newPmId: candidatepm.id,
                newPmName: candidatepm.fullName,
            },
        });

        return {
            message: 'Project manager assigned successfully',
            project,
        };

    }

    async getSystemActivityLogs(query:AdminActivityQueryDto){
        const {page=1,limit=20,actorId,projectId,action,search} = query;

        const qb = this.activityLogRepo.createQueryBuilder('log').leftJoinAndSelect('log.actor','actor').leftJoinAndSelect('log.project','project').leftJoinAndSelect('log.task','task');

        if(actorId){
            qb.andWhere('log.actorId:actorId',{actorId});
        }

        if(projectId){
            qb.andWhere('log.projectId:projectId',{projectId});
        }

        if(action){
            qb.andWhere('log.action:action',{action});
        }

        if (search) {
            qb.andWhere('LOWER(log.action) LIKE :search', {
            search: `%${search.toLowerCase().trim()}%`,
            });
        }

        qb.orderBy('log.createdAt', 'DESC')
        .skip((page - 1) * limit)
        .take(limit);

        const [items,count]=  await qb.getManyAndCount();

        return {
            items,
            meta:{count,page,limit,totalPages:Math.ceil(count/limit)},
        };
    }

    async getSystemStatistics() {
    const now = new Date();

    const [
      totalUsers,
      activeUsers,
      usersByRoleRaw,
      totalProjects,
      projectsByStatusRaw,
      totalTasks,
      overdueTasks,
      tasksByStatusRaw,
      tasksByPriorityRaw,
      recentActivities,
    ] = await Promise.all([
      this.userRepo.count(),
      this.userRepo.count({ where: { isActive: true } }),
      this.userRepo
        .createQueryBuilder('user')
        .select('user.role', 'role')
        .addSelect('COUNT(user.id)', 'count')
        .groupBy('user.role')
        .getRawMany(),
      this.projectRepo.count(),
      this.projectRepo
        .createQueryBuilder('project')
        .select('project.status', 'status')
        .addSelect('COUNT(project.id)', 'count')
        .groupBy('project.status')
        .getRawMany(),
      this.taskRepo.count(),
      this.taskRepo.count({
        where: {
          dueDate: LessThan(now),
          status: Not(TaskStatus.COMPLETED),
        },
      }),
      this.taskRepo
        .createQueryBuilder('task')
        .select('task.status', 'status')
        .addSelect('COUNT(task.id)', 'count')
        .groupBy('task.status')
        .getRawMany(),
      this.taskRepo
        .createQueryBuilder('task')
        .select('task.priority', 'priority')
        .addSelect('COUNT(task.id)', 'count')
        .groupBy('task.priority')
        .getRawMany(),
      this.activityLogRepo.find({
        relations: {
            actor: true,
            project: true,
            task: true,
        },
        order: { createdAt: 'DESC' },
        take: 10,
            }),
            ]);

    const usersByRole = {} as Record<SystemRole, number>;
    for (const role of Object.values(SystemRole)) {
        usersByRole[role] = 0;
    }
    for (const row of usersByRoleRaw) {
      usersByRole[row.role as SystemRole] = Number(row.count);
    }



    const projectsByStatus = {} as Record<ProjectStatus, number>;
    for(const status of Object.values(ProjectStatus)){
        projectsByStatus[status] = 0;
    }
    for (const row of projectsByStatusRaw) {
      projectsByStatus[row.status as ProjectStatus] = Number(row.count);
    }

    const tasksByStatus = {} as Record<TaskStatus, number>;
    for(const status of Object.values(TaskStatus)){
        tasksByStatus[status] = 0;
    }
    for (const row of tasksByStatusRaw) {
      tasksByStatus[row.status as TaskStatus] = Number(row.count);
    }

    const tasksByPriority = {} as Record<TaskPriority, number>;
    for(const priority of Object.values(TaskPriority)){
        tasksByPriority[priority]=0;
    }
    for (const row of tasksByPriorityRaw) {
      tasksByPriority[row.priority as TaskPriority] = Number(row.count);
    }

    return {
      users: {
        total: totalUsers,
        active: activeUsers,
        inactive: totalUsers - activeUsers,
        byRole: usersByRole,
      },
      projects: {
        total: totalProjects,
        byStatus: projectsByStatus,
      },
      tasks: {
        total: totalTasks,
        overdue: overdueTasks,
        byStatus: tasksByStatus,
        byPriority: tasksByPriority,
      },
      recentActivities,
    };
  }



}
