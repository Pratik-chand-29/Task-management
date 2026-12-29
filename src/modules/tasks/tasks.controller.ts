import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CreateTaskDto } from './dto/create-task.dto.js';
import { UpdateTaskDto } from './dto/update-task.dto.js';
import type { Task } from './entities/task.entity.js';
import { PaginatedTasks, TasksService } from './task.service.js';
import { TaskQueryDto } from './dto/task-query.dto.js';
import { AssignTaskDto } from './dto/assign-task.dto.js';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto.js';
import { UploadedFile, UseInterceptors, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { attachmentFileFilter, MAX_FILE_SIZE } from './attachment.constants.js';
import type { AttachmentResponse } from './task.service.js';
import 'multer';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';

@ApiTags('Tasks')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class TasksController {
    constructor(private readonly service: TasksService) { }

    @Post('projects/:projectId/tasks')
    create(@Param('projectId', ParseUUIDPipe) projectId: string, @Body() dto: CreateTaskDto, @CurrentUser('id') userId: string): Promise<Task> {
        return this.service.create(projectId, dto, userId);
    }

    @Get('projects/:projectId/tasks')
    findByProject(@Param('projectId', ParseUUIDPipe) projectId: string, @Query() query: TaskQueryDto, @CurrentUser('id') userId: string): Promise<PaginatedTasks> {
        return this.service.findByProject(projectId, query, userId);
    }

    @Get('tasks/my')
    findMine(@Query() query: TaskQueryDto, @CurrentUser('id') userId: string): Promise<PaginatedTasks> {
        return this.service.findMine(query, userId);
    }

    @Get('tasks/:id')
    findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') userId: string): Promise<Task> {
        return this.service.findOne(id, userId);
    }

    @Patch('tasks/:id')
    update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTaskDto, @CurrentUser('id') userId: string): Promise<Task> {
        return this.service.update(id, dto, userId);
    }

    @Patch('tasks/:id/status')
    updateStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTaskStatusDto, @CurrentUser('id') userId: string): Promise<Task> {
        return this.service.updateStatus(id, dto, userId);
    }

    @Patch('tasks/:id/assignee')
    assign(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AssignTaskDto, @CurrentUser('id') userId: string): Promise<Task> {
        return this.service.assign(id, dto, userId);
    }

    @Delete('tasks/:id')
    async remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') userId: string): Promise<{ message: string }> {
        await this.service.remove(id, userId);
        return { message: 'Task deleted successfully' };
    }

    @Post('tasks/:id/subtasks')
    createSubtask(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateTaskDto, @CurrentUser('id') userId: string): Promise<Task> {
        return this.service.createSubtask(id, dto, userId);
    }

    @Get('tasks/:id/subtasks')
    findSubtasks(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') userId: string): Promise<Task[]> {
        return this.service.findSubtasks(id, userId);
    }


    @Post('tasks/:id/attachments')
    @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_SIZE }, fileFilter: attachmentFileFilter }))
    @ApiConsumes('multipart/form-data')
    @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
    uploadAttachment(@Param('id', ParseUUIDPipe) id: string, @UploadedFile() file: Express.Multer.File, @CurrentUser('id') userId: string): Promise<AttachmentResponse> {
        if (!file) throw new BadRequestException('Send a file in the "file" form field');
        return this.service.addAttachment(id, file, userId);
    }

    @Get('tasks/:id/attachments')
    findAttachments(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('id') userId: string): Promise<AttachmentResponse[]> {
        return this.service.findAttachments(id, userId);
    }

    @Delete('tasks/:id/attachments/:attachmentId')
    async removeAttachment(@Param('id', ParseUUIDPipe) id: string, @Param('attachmentId', ParseUUIDPipe) attachmentId: string, @CurrentUser('id') userId: string): Promise<{ message: string }> {
        await this.service.removeAttachment(id, attachmentId, userId);
        return { message: 'Attachment removed successfully' };
    }
}
