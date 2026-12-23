import { Body, Controller, Post,HttpCode,HttpStatus,UseGuards,Req } from "@nestjs/common";
import { AuthService } from "./auth.service.js";
import { ApiOperation, ApiResponse, ApiTags,ApiBearerAuth } from "@nestjs/swagger";
import { RegisterDto,LoginDto,RefreshTokenDto, ForgotPasswordDto, ResetPasswordDto } from "./dto/auth.dto.js";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard.js";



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

    @Post('login')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Login and receive access & refresh tokens' })
    @ApiResponse({ status: 200, description: 'Login successful' })
    @ApiResponse({ status: 401, description: 'Invalid credentials or disabled account' })
    login(@Body() dto: LoginDto) {
        return this.authService.login(dto);
    }

    @Post('refresh')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Refresh access token using a valid refresh token' })
    @ApiResponse({ status: 200, description: 'Tokens refreshed successfully' })
    @ApiResponse({ status: 401, description: 'Invalid or expired refresh token' })
    refreshTokens(@Body() dto: RefreshTokenDto) {
        return this.authService.refreshTokens(dto.refreshToken);
    }

    @Post('logout')
    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Logout user and invalidate refresh token' })
    @ApiResponse({ status: 200, description: 'Logged out successfully' })
    logout(@Req() req: any) {
        
        const userId = req.user.sub;
        return this.authService.logout(userId);
    }

    @Post('forgot-password')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({summary: 'Request a 6-digit password reset OTP'})
    @ApiResponse({status:200, description: 'Generic OTP sent confirmation'})
    forgotPassword(@Body() dto: ForgotPasswordDto){
        return this.authService.forgotPassword(dto);
    }

    @Post('reset-password')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({summary:'Reset password using email and 6-digit OTP'})
    @ApiResponse({status:200, description:'Password reset successful'})
    @ApiResponse({status:400, description:'Invalid,expired or locked OTP'})
    resetPassword(@Body() dto: ResetPasswordDto){
        return this.authService.resetPassword(dto);
    }
}