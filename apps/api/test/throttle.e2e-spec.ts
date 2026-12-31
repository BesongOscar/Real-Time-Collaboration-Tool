import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureApp } from '../src/setup-app';
import { resetDatabase } from './db';

describe('Throttling (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let auth: AuthService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    auth = app.get(AuthService);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 429 on the 6th login attempt within a minute', async () => {
    for (let i = 0; i < 5; i += 1) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@example.com', password: 'password123' })
        .expect(401);
    }

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' })
      .expect(429)
      .expect((res) => {
        expect(res.body.error.code).toBe('RATE_LIMITED');
      });
  });

  it('throttles invite-join attempts', async () => {
    const user = await auth.register({
      email: 'joiner@example.com',
      username: 'joiner',
      password: 'password123',
    } as never);

    for (let i = 0; i < 5; i += 1) {
      await request(app.getHttpServer())
        .post('/api/v1/workspaces/join/not-a-real-code')
        .set('Authorization', `Bearer ${user.accessToken}`)
        .expect(404);
    }

    await request(app.getHttpServer())
      .post('/api/v1/workspaces/join/not-a-real-code')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .expect(429)
      .expect((res) => {
        expect(res.body.error.code).toBe('RATE_LIMITED');
      });
  });
});