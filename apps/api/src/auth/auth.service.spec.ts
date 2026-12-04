import { HttpException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import type { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

type PrismaMock = {
  user: {
    findFirst: jest.Mock;
    findUnique: jest.Mock;
    create: jest.Mock;
  };
  refreshToken: {
    create: jest.Mock;
    findUnique: jest.Mock;
    updateMany: jest.Mock;
  };
  $transaction: jest.Mock;
};

describe('AuthService', () => {
  let service: AuthService;
  let prisma: PrismaMock;
  let jwt: { signAsync: jest.Mock };
  let passwordHash: string;

  const user = {
    id: 'user-1',
    email: 'alice@example.com',
    username: 'alice',
    avatarUrl: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    passwordHash: '',
  };

  const activeToken = () => ({
    id: 'token-1',
    tokenHash: 'hash',
    familyId: 'family-1',
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
    replacedBy: null,
    createdAt: new Date(),
    userId: user.id,
    user,
  });

  beforeAll(async () => {
    passwordHash = await bcrypt.hash('password123', 4);
    user.passwordHash = passwordHash;
  });

  beforeEach(() => {
    prisma = {
      user: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn(),
        create: jest.fn(
          ({ data }: { data: Record<string, unknown> }) =>
            Promise.resolve({ ...user, ...data }),
        ),
      },
      refreshToken: {
        create: jest.fn().mockResolvedValue({}),
        findUnique: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn(
        (callback: (tx: PrismaMock) => unknown) => callback(prisma),
      ),
    };

    jwt = { signAsync: jest.fn().mockResolvedValue('access-token') };

    const config = {
      get: jest.fn((key: string, fallback?: unknown) => {
        const values: Record<string, unknown> = {
          BCRYPT_ROUNDS: 4,
          REFRESH_TOKEN_TTL_DAYS: 14,
          NODE_ENV: 'test',
        };
        return values[key] ?? fallback;
      }),
    };

    service = new AuthService(
      prisma as unknown as PrismaService,
      jwt as unknown as JwtService,
      config as unknown as ConfigService,
    );
  });

  async function expectCode(
    promise: Promise<unknown>,
    code: string,
  ): Promise<void> {
    try {
      await promise;
      throw new Error(`Expected rejection with ${code}`);
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getResponse()).toMatchObject({ code });
    }
  }

  it('registers with a hashed password and stores only the token hash', async () => {
    const result = await service.register({
      email: user.email,
      username: user.username,
      password: 'password123',
    });

    const created = prisma.user.create.mock.calls[0][0] as {
      data: { passwordHash: string };
    };
    expect(created.data.passwordHash).not.toBe('password123');
    await expect(
      bcrypt.compare('password123', created.data.passwordHash),
    ).resolves.toBe(true);

    const stored = prisma.refreshToken.create.mock.calls[0][0] as {
      data: { tokenHash: string; familyId: string };
    };
    expect(stored.data.tokenHash).toHaveLength(64);
    expect(stored.data.tokenHash).not.toBe(result.refreshToken);
    expect(stored.data.familyId).toEqual(expect.any(String));
    expect(result.user).toEqual({
      id: user.id,
      email: user.email,
      username: user.username,
      avatarUrl: null,
    });
    expect(result.accessToken).toBe('access-token');
  });

  it('rejects a duplicate email', async () => {
    prisma.user.findFirst.mockResolvedValue({
      email: user.email,
      username: 'someone-else',
    });

    await expectCode(
      service.register({
        email: user.email,
        username: user.username,
        password: 'password123',
      }),
      'EMAIL_TAKEN',
    );
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('rejects a duplicate username', async () => {
    prisma.user.findFirst.mockResolvedValue({
      email: 'other@example.com',
      username: user.username,
    });

    await expectCode(
      service.register({
        email: user.email,
        username: user.username,
        password: 'password123',
      }),
      'USERNAME_TAKEN',
    );
  });

  it('logs in and signs the expected payload', async () => {
    prisma.user.findUnique.mockResolvedValue(user);

    const result = await service.login({
      email: user.email,
      password: 'password123',
    });

    expect(result.accessToken).toBe('access-token');
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: user.id,
      email: user.email,
      username: user.username,
    });
    expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
  });

  it('returns INVALID_CREDENTIALS for a wrong password or unknown email', async () => {
    prisma.user.findUnique.mockResolvedValue(user);
    await expectCode(
      service.login({ email: user.email, password: 'wrong-password' }),
      'INVALID_CREDENTIALS',
    );

    prisma.user.findUnique.mockResolvedValue(null);
    await expectCode(
      service.login({
        email: 'nobody@example.com',
        password: 'password123',
      }),
      'INVALID_CREDENTIALS',
    );
  });

  it('rejects a missing refresh token without a database lookup', async () => {
    await expectCode(service.refresh(undefined), 'REFRESH_MISSING');
    expect(prisma.refreshToken.findUnique).not.toHaveBeenCalled();
  });

  it('rejects an unknown refresh token', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue(null);
    await expectCode(service.refresh('unknown-token'), 'REFRESH_INVALID');
  });

  it('revokes an expired refresh token', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      ...activeToken(),
      expiresAt: new Date(Date.now() - 1_000),
    });

    await expectCode(service.refresh('expired-token'), 'REFRESH_INVALID');
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { id: 'token-1', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('rotates a valid token and keeps the family id', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue(activeToken());

    const result = await service.refresh('old-token');

    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'token-1',
        revokedAt: null,
        expiresAt: { gt: expect.any(Date) },
      },
      data: {
        revokedAt: expect.any(Date),
        replacedBy: expect.any(String),
      },
    });
    expect(prisma.refreshToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        familyId: 'family-1',
        userId: user.id,
        tokenHash: expect.any(String),
      }),
    });
    expect(result.refreshToken).not.toBe('old-token');
    expect(result.user.username).toBe(user.username);
  });

  it('revokes every active token when a revoked token is replayed', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      ...activeToken(),
      revokedAt: new Date(),
      replacedBy: 'token-2',
    });
    prisma.refreshToken.updateMany.mockResolvedValue({ count: 3 });

    await expectCode(service.refresh('replayed-token'), 'REFRESH_REUSE');
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('treats a lost rotation race as reuse', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue(activeToken());
    prisma.refreshToken.updateMany.mockResolvedValueOnce({ count: 0 });

    await expectCode(service.refresh('racy-token'), 'REFRESH_REUSE');
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('revokes the presented token on logout and tolerates a missing token', async () => {
    await service.logout('token-to-revoke');
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { tokenHash: expect.any(String), revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });

    prisma.refreshToken.updateMany.mockClear();
    await service.logout(undefined);
    expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
  });
});