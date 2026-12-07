import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  Req,
  Res,
  Headers,
} from '@nestjs/common';
import { Response } from 'express';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/token.dto';
import { Public } from '../../common/decorators/public.decorator';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('login')
  @Public()
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: LoginDto,
    @Headers('host') host: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(body.email, body.password, host);

    // Set refresh token as HttpOnly cookie (for web/PWA)
    res.cookie('refresh_token', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 jours
      path: '/api/v1/auth',
    });

    // Retourner aussi le refresh token dans le body (pour Android/Capacitor)
    // Le frontend web ignorera cette valeur et utilisera le cookie
    return result;
  }

  @Post('register')
  @Public()
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() body: RegisterDto, @Headers('host') host: string) {
    return this.authService.register(body, host);
  }

  @Post('refresh')
  @Public()
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: any, @Body() body: RefreshTokenDto, @Res({ passthrough: true }) res: Response) {
    // Lire le refresh token depuis le cookie (web) ou le body (Android)
    const token = req.cookies?.refresh_token || body?.refreshToken;
    if (!token) {
      throw new (require('@nestjs/common').UnauthorizedException)('Refresh token manquant');
    }

    const result = await this.authService.refreshToken(token);

    // Mettre à jour le cookie
    res.cookie('refresh_token', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/v1/auth',
    });

    // Retourner aussi le refresh token (pour Android)
    return { accessToken: result.accessToken, refreshToken: result.refreshToken };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  async logout(@Req() req: any, @Body() body: RefreshTokenDto, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.refresh_token || body?.refreshToken;
    if (token) {
      await this.authService.logout(token);
    }
    res.clearCookie('refresh_token', { path: '/api/v1/auth' });
    return { success: true };
  }
}
