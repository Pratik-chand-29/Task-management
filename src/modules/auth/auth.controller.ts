import { Body, Controller, Post } from "@nestjs/common";
import { AuthService } from "./auth.service.js";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { RegisterDto } from "./dto/auth.dto.js";

@ApiTags('Auth')
@Controller('auth')
export class AuthController{
    constructor(private readonly authService: AuthService){}


    @Post('register')
    @ApiOperation({summary: 'Register a new team member'})
    @ApiResponse({status: 201, description: 'User registered successfully'})
    @ApiResponse({status: 409, description: 'Email already registered'})
    register(@Body() dto: RegisterDto){
        return this.authService.register(dto);
    }
}