// import {
//   BadRequestException,
//   Injectable,
//   NotFoundException,
// } from '@nestjs/common';
// import { InjectRepository } from '@nestjs/typeorm';
// import { Repository } from 'typeorm';

// import { Project } from './entities/project.entity.js';
// import { User } from '../users/entities/user.entity.js';

// import { ProjectStatus, SystemRole } from '../../common/enums/index.js';

// import { CreateProjectDto } from './dto/create-project.dto.js';
// import { UpdateProjectDto } from './dto/update-project.dto.js';

// @Injectable()
// export class ProjectsService {
//   constructor(
//     @InjectRepository(Project)
//     private readonly projectRepository: Repository<Project>,

//     @InjectRepository(User)
//     private readonly userRepository: Repository<User>,
//   ) {}

//   // CREATE PROJECT
//   async create(dto: CreateProjectDto): Promise<Project> {
//     this.validateProjectDates(dto.startDate, dto.endDate);

//     if (dto.projectManagerId) {
//       await this.validateProjectManager(dto.projectManagerId);
//     }

//     const project = this.projectRepository.create({
//       ...dto,
//       projectManagerId: dto.projectManagerId ?? null,
//     });

//     return this.projectRepository.save(project);
//   }

//   // GET ALL PROJECTS
//   async findAll(): Promise<Project[]> {
//     return this.projectRepository.find({
//       relations: {
//         projectManager: true,
//       },
//       order: {
//         createdAt: 'DESC',
//       },
//     });
//   }

//   // GET ONE PROJECT
//   async findOne(id: string): Promise<Project> {
//     const project = await this.projectRepository.findOne({
//       where: { id },
//       relations: {
//         projectManager: true,
//       },
//     });

//     if (!project) {
//       throw new NotFoundException(`Project with ID ${id} not found`);
//     }

//     return project;
//   }

//   // UPDATE PROJECT
//   async update(id: string, dto: UpdateProjectDto): Promise<Project> {
//     const project = await this.findOne(id);

//     const startDate =
//       dto.startDate !== undefined ? dto.startDate : project.startDate;

//     const endDate =
//       dto.endDate !== undefined ? dto.endDate : project.endDate;

//     this.validateProjectDates(startDate, endDate);

//     if (
//       dto.projectManagerId !== undefined &&
//       dto.projectManagerId !== null
//     ) {
//       await this.validateProjectManager(dto.projectManagerId);
//     }

//     Object.assign(project, dto);

//     return this.projectRepository.save(project);
//   }

//   // SOFT DELETE PROJECT
//   async remove(id: string): Promise<void> {
//     await this.findOne(id);

//     await this.projectRepository.softDelete(id);
//   }

//   // VALIDATE PROJECT MANAGER
//   private async validateProjectManager(
//     managerId: string,
//   ): Promise<void> {
//     const manager = await this.userRepository.findOne({
//       where: { id: managerId },
//     });

//     if (!manager) {
//       throw new NotFoundException('Project manager not found');
//     }

//     if (!manager.isActive) {
//       throw new BadRequestException(
//         'Cannot assign an inactive user as project manager',
//       );
//     }

//     if (manager.role !== SystemRole.PROJECT_MANAGER) {
//       throw new BadRequestException(
//         'Assigned user must have the PROJECT_MANAGER role',
//       );
//     }
//   }

//   // VALIDATE PROJECT DATES
//     private validateProjectDates(
//     startDate?: string | Date | null,
//     endDate?: string | Date | null,
//   ): void {
//     if (startDate && endDate) {
//       const start = new Date(startDate);
//       const end = new Date(endDate);

//       if (start.getTime() > end.getTime()) {
//         throw new BadRequestException(
//           'Project start date cannot be after end date',
//         );
//       }
//     }
//   }


//   //update projct status
//   async updateStatus(id:string,status:ProjectStatus,):Promise<Project>
//   {
//     const project = await this.findOne(id);
//     project.status =status;
//     return this.projectRepository.save(project);
//   }
// }

import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';

import { Project } from './entities/project.entity.js';
import { User } from '../users/entities/user.entity.js';

import { ProjectStatus, SystemRole } from '../../common/enums/index.js';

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
  ) {}

  // CREATE PROJECT
  async create(
    dto: CreateProjectDto,
    currentUser?: { sub: string; role: SystemRole },
  ): Promise<Project> {
    this.validateProjectDates(dto.startDate, dto.endDate);

    // If a PM creates a project and omits projectManagerId, default to themselves
    let resolvedManagerId = dto.projectManagerId ?? null;
    if (!resolvedManagerId && currentUser?.role === SystemRole.PROJECT_MANAGER) {
      resolvedManagerId = currentUser.sub;
    }

    if (resolvedManagerId) {
      await this.validateProjectManager(resolvedManagerId);
    }

    const project = this.projectRepository.create({
      ...dto,
      projectManagerId: resolvedManagerId,
    });

    return this.projectRepository.save(project);
  }

  // GET ALL PROJECTS (SCOPED BY ROLE)
  async findAll(userId: string, role: SystemRole, query: ProjectQueryDto) {
    const { page = 1, limit = 10, search, status, includeDeleted } = query;

    const qb = this.projectRepository
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.projectManager', 'pm')
      .leftJoin('project.members', 'member');

    // Role-based visibility
    if (role === SystemRole.ADMIN) {
      if (includeDeleted) {
        qb.withDeleted();
      }
    } else if (role === SystemRole.PROJECT_MANAGER) {
      qb.andWhere(
        new Brackets((subQb) => {
          subQb
            .where('project.projectManagerId = :userId', { userId })
            .orWhere('member.userId = :userId', { userId });
        }),
      );
    } else {
      // TEAM_MEMBER: only projects they are assigned to
      qb.andWhere('member.userId = :userId', { userId });
    }

    // Optional filters
    if (status) {
      qb.andWhere('project.status = :status', { status });
    }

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
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // GET ONE PROJECT
  async findOne(id: string): Promise<Project> {
    const project = await this.projectRepository.findOne({
      where: { id },
      relations: {
        projectManager: true,
      },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${id} not found`);
    }

    return project;
  }

  // UPDATE PROJECT
  async update(id: string, dto: UpdateProjectDto): Promise<Project> {
    const project = await this.findOne(id);

    const startDate =
      dto.startDate !== undefined ? dto.startDate : project.startDate;

    const endDate =
      dto.endDate !== undefined ? dto.endDate : project.endDate;

    this.validateProjectDates(startDate, endDate);

    if (
      dto.projectManagerId !== undefined &&
      dto.projectManagerId !== null
    ) {
      await this.validateProjectManager(dto.projectManagerId);
    }

    Object.assign(project, dto);

    return this.projectRepository.save(project);
  }

  // SOFT DELETE PROJECT
  async remove(id: string): Promise<void> {
    await this.findOne(id);

    await this.projectRepository.softDelete(id);
  }

  // VALIDATE PROJECT MANAGER
  private async validateProjectManager(managerId: string): Promise<void> {
    const manager = await this.userRepository.findOne({
      where: { id: managerId },
    });

    if (!manager) {
      throw new NotFoundException('Project manager not found');
    }

    if (!manager.isActive) {
      throw new BadRequestException(
        'Cannot assign an inactive user as project manager',
      );
    }

    if (manager.role !== SystemRole.PROJECT_MANAGER) {
      throw new BadRequestException(
        'Assigned user must have the PROJECT_MANAGER role',
      );
    }
  }

  // VALIDATE PROJECT DATES
  private validateProjectDates(
    startDate?: string | Date | null,
    endDate?: string | Date | null,
  ): void {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);

      if (start.getTime() > end.getTime()) {
        throw new BadRequestException(
          'Project start date cannot be after end date',
        );
      }
    }
  }

  // UPDATE PROJECT STATUS
  async updateStatus(id: string, status: ProjectStatus): Promise<Project> {
    const project = await this.findOne(id);
    project.status = status;
    return this.projectRepository.save(project);
  }
}
