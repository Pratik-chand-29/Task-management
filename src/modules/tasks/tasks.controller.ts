import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AssignTaskDto } from './dto/assign-task.dto.js';
import { CreateTaskDto } from './dto/create-task.dto.js';
import { TaskQueryDto } from './dto/task-query.dto.js';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto.js';
import { UpdateTaskDto } from './dto/update-task.dto.js';
import type { Task } from './entities/task.entity.js';
import { PaginatedTasks, TasksService } from './task.service.js';

@ApiTags('Tasks')
@ApiBearerAuth()
@Controller()
export class TasksController {
    constructor(private readonly service: TasksService) { }

    @Post('projects/:projectId/tasks')
    create(@Param('projectId', ParseUUIDPipe) projectId: string, @Body() dto: CreateTaskDto, @Req() req: any): Promise<Task> {
        return this.service.create(projectId, dto, req.user.id);
    }

    @Get('projects/:projectId/tasks')
    findByProject(@Param('projectId', ParseUUIDPipe) projectId: string, @Query() query: TaskQueryDto, @Req() req: any): Promise<PaginatedTasks> {
        return this.service.findByProject(projectId, query, req.user.id);
    }

    @Get('tasks/my') 
    findMine(@Query() query: TaskQueryDto, @Req() req: any): Promise<PaginatedTasks> {
        return this.service.findMine(query, req.user.id);
    }

    @Get('tasks/:id')
    findOne(@Param('id', ParseUUIDPipe) id: string, @Req() req: any): Promise<Task> {
        return this.service.findOne(id, req.user.id);
    }

    @Patch('tasks/:id')
    update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTaskDto, @Req() req: any): Promise<Task> {
        return this.service.update(id, dto, req.user.id);
    }

    @Patch('tasks/:id/status')
    updateStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTaskStatusDto, @Req() req: any): Promise<Task> {
        return this.service.updateStatus(id, dto, req.user.id);
    }

    @Patch('tasks/:id/assignee')
    assign(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AssignTaskDto, @Req() req: any): Promise<Task> {
        return this.service.assign(id, dto, req.user.id);
    }

    @Delete('tasks/:id')
    async remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: any): Promise<{ message: string }> {
        await this.service.remove(id, req.user.id);
        return { message: 'Task deleted successfully' };
    }
}