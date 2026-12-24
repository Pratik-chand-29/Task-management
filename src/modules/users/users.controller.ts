import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard.js";
import { RolesGuard } from "../../common/guards/roles.guard.js";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger";
import { UsersService } from "./users.service.js";
import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { ChangePasswordDto, UpdateProfileDto, UpdateUserRoleDto, UpdateUserStatusDto } from "./dto/users.dto.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import { SystemRole } from "../../common/enums/index.js";

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard,RolesGuard)
@Controller('users')
export class UsersController{
    constructor(private readonly usersService: UsersService){}

    @Get('me')
    @ApiOperation({summary:'Get logged in user profile'})
    @ApiResponse({status:200, description:'Returns current user profile'})
    getProfile(@CurrentUser('sub') userId:string){
        return this.usersService.getProfile(userId);
    }

    @Patch('me')
    @ApiOperation({summary:'Update logged in user profile'})
    @ApiResponse({status:200, description:'Profile updated successfully'})
    updateProfile(@CurrentUser('sub') userId:string, @Body() dto: UpdateProfileDto){
        return this.usersService.updateProfile(userId,dto);
    }

    @Patch('me/change-password')
    @ApiOperation({summary:'Change logged in user password'})
    @ApiResponse({status:200, description:'password changed sucessfully'})
    @ApiResponse({status:401, description:'current password is incorrect'})
    changePassword(@CurrentUser('sub') userId: string, @Body() dto:ChangePasswordDto){
        return this.usersService.changePassword(userId,dto);

    }

    @Get()
    @Roles(SystemRole.ADMIN, SystemRole.PROJECT_MANAGER)
    @ApiOperation({summary:'List of all users'})
    @ApiQuery({name:'search',required:false,description:'Filter by name or email'})
    @ApiQuery({name:'role',required:false, enum:SystemRole})
    findAllUsers(@Query('search') search?:string, @Query('role') role?:SystemRole){
        return this.usersService.findAllUsers(search,role);
    }

    @Get(':id')
    @Roles(SystemRole.ADMIN,SystemRole.PROJECT_MANAGER)
    @ApiOperation({summary:'Find a user by ID'})
    findOne(@Param('id',ParseUUIDPipe) id:string){
        return this.usersService.findUserById(id);
    }

    @Patch(':id/role')
    @Roles(SystemRole.ADMIN)
    @ApiOperation({summary:'Update an user role(ADMIN ONLY)'})
    updateRole(@Param(':id',ParseUUIDPipe) id:string, @CurrentUser('sub')adminId: string, @Body() dto:UpdateUserRoleDto){
        return this.usersService.updateUserRole(id,adminId,dto);
    }

    @Patch(':id/status')
    @Roles(SystemRole.ADMIN)
    @ApiOperation({summary:'Activate or Deactivate an user account(ADMIN ONLY)'})
    updateStatus(@Param(':id',ParseUUIDPipe)id:string, @CurrentUser('sub')adminId:string, @Body()dto:UpdateUserStatusDto){
        return this.usersService.updateUserStatus(id,adminId,dto);
    }
    
}