import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { clearRefreshCookie, setRefreshCookie } from './auth-cookie';
import type { RefreshCookieConfig } from './auth-cookie';
import { REFRESH_COOKIE_NAME } from './auth.constants';
import { AuthService } from './auth.service';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { Throttle } from '@nestjs/throttler';
import { AUTH_THROTTLE } from '../common/throttling.constants';


@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Throttle(AUTH_THROTTLE.register)
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.register(dto);
    setRefreshCookie(res, result.refreshToken, this.cookieConfig());

    return {
      user: result.user,
      accessToken: result.accessToken,
    };
  }

  @Public()
  @Throttle(AUTH_THROTTLE.login)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.login(dto);
    setRefreshCookie(res, result.refreshToken, this.cookieConfig());

    return {
      user: result.user,
      accessToken: result.accessToken,
    };
  }

  @Public()
  @Throttle(AUTH_THROTTLE.refresh)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.refresh(this.readCookie(req));
    setRefreshCookie(res, result.refreshToken, this.cookieConfig());

    return {
      accessToken: result.accessToken,
      user: result.user,
    };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.auth.logout(this.readCookie(req));
    clearRefreshCookie(res, this.cookieConfig());
  }

  private readCookie(req: Request): string | undefined {
    const cookies = req.cookies as
      | Record<string, string | undefined>
      | undefined;
    return cookies?.[REFRESH_COOKIE_NAME];
  }

  private cookieConfig(): RefreshCookieConfig {
    const isProduction =
      this.config.get<string>('NODE_ENV') === 'production';

    return {
      secure: isProduction,
      domain: isProduction
        ? this.config.get<string>('COOKIE_DOMAIN')
        : undefined,
      maxAgeMs:
        this.config.get<number>('REFRESH_TOKEN_TTL_DAYS', 14) *
        24 *
        60 *
        60 *
        1000,
    };
  }
}