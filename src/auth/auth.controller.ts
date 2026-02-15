import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAccessGuard } from './guards/jwt-access.guard';
import { JwtRefreshGuard } from './guards/jwt-refresh.guard';
import { Roles } from './roles.decorator';
import { RolesGuard } from './guards/roles.guard';
import { UserRole } from '../users/user-role.enum';
import { RequestPasswordResetDto } from './dto/request-password-reset.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { RefreshPayload, JwtPayload } from './jwt-payload';
import { RefreshDto } from './dto/refresh.dto';
import type { Request } from 'express';

type RequestWithUser = Request & { user: JwtPayload | RefreshPayload };

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto.email, dto.password, dto.role);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }

  @UseGuards(JwtRefreshGuard)
  @Post('refresh')
  refresh(@Body() _dto: RefreshDto, @Req() req: RequestWithUser) {
    const payload = req.user as RefreshPayload;
    return this.authService.refresh(payload);
  }

  @UseGuards(JwtRefreshGuard)
  @Post('logout')
  logout(@Req() req: RequestWithUser) {
    const payload = req.user as RefreshPayload;
    return this.authService.logout(payload);
  }

  @Post('request-password-reset')
  requestReset(@Body() dto: RequestPasswordResetDto) {
    return this.authService.requestPasswordReset(dto.email);
  }

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.newPassword);
  }

  @UseGuards(JwtAccessGuard)
  @Get('me')
  me(@Req() req: RequestWithUser) {
    return req.user as JwtPayload;
  }

  @UseGuards(JwtAccessGuard, RolesGuard)
  @Roles(UserRole.Admin)
  @Get('admin')
  adminOnly() {
    return { message: 'Admin access granted' };
  }
}
