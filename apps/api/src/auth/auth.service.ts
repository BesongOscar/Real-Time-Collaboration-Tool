import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import type { User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import type { JwtPayload, PublicUser } from './types/authenticated-user';

export interface IssuedSession {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResult extends IssuedSession {
  user: PublicUser;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private dummyHash?: Promise<string>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
      select: { email: true, username: true },
    });

    if (existing) {
      if (existing.email === dto.email) {
        throw this.error(
          'EMAIL_TAKEN',
          'Email is already registered',
          HttpStatus.CONFLICT,
        );
      }
      throw this.error(
        'USERNAME_TAKEN',
        'Username is already taken',
        HttpStatus.CONFLICT,
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, this.bcryptRounds);

    let user: User;
    try {
      user = await this.prisma.user.create({
        data: {
          email: dto.email,
          username: dto.username,
          passwordHash,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const target = Array.isArray(error.meta?.target)
          ? error.meta.target.join(',')
          : String(error.meta?.target ?? '');
        const code = target.includes('username')
          ? 'USERNAME_TAKEN'
          : 'EMAIL_TAKEN';
        throw this.error(
          code,
          'Email or username is already registered',
          HttpStatus.CONFLICT,
        );
      }
      throw error;
    }

    return this.createSession(user);
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      await bcrypt.compare(dto.password, await this.getDummyHash());
      throw this.invalidCredentials();
    }

    const matches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!matches) throw this.invalidCredentials();

    return this.createSession(user);
  }

  async refresh(rawToken: string | undefined): Promise<AuthResult> {
    if (!rawToken) {
      throw this.error(
        'REFRESH_MISSING',
        'Refresh token is missing',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.hashToken(rawToken) },
      include: { user: true },
    });

    if (!stored) {
      throw this.error(
        'REFRESH_INVALID',
        'Refresh token is invalid',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (stored.revokedAt) {
      await this.revokeAllForUser(stored.userId);
      this.logger.warn(
        `Refresh token reuse detected for user ${stored.userId}`,
      );
      throw this.error(
        'REFRESH_REUSE',
        'Refresh token has already been used',
        HttpStatus.UNAUTHORIZED,
      );
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      await this.prisma.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw this.error(
        'REFRESH_INVALID',
        'Refresh token has expired',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const nextRawToken = this.generateRefreshToken();
    const nextId = randomUUID();
    const familyId = stored.familyId ?? randomUUID();

    const rotated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.refreshToken.updateMany({
        where: {
          id: stored.id,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: {
          revokedAt: new Date(),
          replacedBy: nextId,
        },
      });

      if (claimed.count === 0) return false;

      await tx.refreshToken.create({
        data: {
          id: nextId,
          tokenHash: this.hashToken(nextRawToken),
          familyId,
          expiresAt: this.refreshExpiry(),
          userId: stored.userId,
        },
      });

      return true;
    });

    if (!rotated) {
      await this.revokeAllForUser(stored.userId);
      this.logger.warn(
        `Concurrent refresh reuse detected for user ${stored.userId}`,
      );
      throw this.error(
        'REFRESH_REUSE',
        'Refresh token has already been used',
        HttpStatus.UNAUTHORIZED,
      );
    }

    return {
      accessToken: await this.signAccessToken(stored.user),
      refreshToken: nextRawToken,
      user: this.toPublicUser(stored.user),
    };
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;

    await this.prisma.refreshToken.updateMany({
      where: {
        tokenHash: this.hashToken(rawToken),
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
  }

  private async createSession(user: User): Promise<AuthResult> {
    const refreshToken = this.generateRefreshToken();

    await this.prisma.refreshToken.create({
      data: {
        tokenHash: this.hashToken(refreshToken),
        familyId: randomUUID(),
        expiresAt: this.refreshExpiry(),
        userId: user.id,
      },
    });

    return {
      accessToken: await this.signAccessToken(user),
      refreshToken,
      user: this.toPublicUser(user),
    };
  }

  private signAccessToken(
    user: Pick<User, 'id' | 'email' | 'username'>,
  ): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      username: user.username,
    };
    return this.jwt.signAsync(payload);
  }

  private toPublicUser(
    user: Pick<User, 'id' | 'email' | 'username' | 'avatarUrl'>,
  ): PublicUser {
    return {
      id: user.id,
      email: user.email,
      username: user.username,
      avatarUrl: user.avatarUrl,
    };
  }

  private async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= bcrypt.hash(
      'invalid-password-placeholder',
      this.bcryptRounds,
    );
    return this.dummyHash;
  }

  private get bcryptRounds(): number {
    return this.config.get<number>('BCRYPT_ROUNDS', 12);
  }

  private refreshExpiry(): Date {
    const days = this.config.get<number>('REFRESH_TOKEN_TTL_DAYS', 14);
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }

  private generateRefreshToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private invalidCredentials(): HttpException {
    return this.error(
      'INVALID_CREDENTIALS',
      'Invalid email or password',
      HttpStatus.UNAUTHORIZED,
    );
  }

  private error(
    code: string,
    message: string,
    status: HttpStatus,
  ): HttpException {
    return new HttpException({ code, message }, status);
  }
}