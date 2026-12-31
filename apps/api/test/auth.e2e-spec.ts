import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureApp } from '../src/setup-app';
import { resetDatabase } from './db';

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  it('registers, refreshes with rotation, detects reuse, and logs out', async () => {
    const agent = request.agent(app.getHttpServer());

    const register = await agent
      .post('/api/v1/auth/register')
      .send({ email: 'alice@example.com', username: 'alice', password: 'password123' })
      .expect(201);

    expect(register.body.data.accessToken).toEqual(expect.any(String));
    const firstCookie = register.get('Set-Cookie')?.find((c) => c.startsWith('refresh_token='));
    expect(firstCookie).toBeDefined();

    const refreshed = await agent.post('/api/v1/auth/refresh').expect(200);
    expect(refreshed.body.data.accessToken).toEqual(expect.any(String));
    const rotatedCookie = refreshed.get('Set-Cookie')?.find((c) => c.startsWith('refresh_token='));
    expect(rotatedCookie).toBeDefined();
    expect(rotatedCookie).not.toBe(firstCookie);

    // Replay old cookie => reuse detection
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstCookie as string)
      .expect(401)
      .expect((res) => {
        expect(res.body.error.code).toBe('REFRESH_REUSE');
      });

    await agent.post('/api/v1/auth/logout').expect(204);
  });
});