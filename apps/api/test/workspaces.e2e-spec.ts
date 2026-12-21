import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureApp } from '../src/setup-app';
import { resetDatabase } from './db';

describe('Workspaces (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let auth: AuthService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    auth = app.get(AuthService);
    await resetDatabase(prisma);
  });

  afterEach(async () => {
    await app.close();
  });
  async function registerAndLogin(suffix: string) {
    const result = await auth.register({
      email: `${suffix}@example.com`,
      username: suffix,
      password: 'password123',
    } as never);
    return {
      user: result.user,
      token: result.accessToken,
      auth: `Bearer ${result.accessToken}`,
    };
  }

  it('creates a workspace and makes the creator OWNER', async () => {
    const owner = await registerAndLogin('owner1');

    const res = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', owner.auth)
      .send({ name: 'Acme', description: 'Team workspace' })
      .expect(201);

    expect(res.body.data).toMatchObject({
      name: 'Acme',
      role: 'OWNER',
      memberCount: 1,
    });
    expect(res.body.data.inviteCode).toEqual(expect.any(String));
  });

  it('lets a second user join via invite link as MEMBER', async () => {
    const owner = await registerAndLogin('owner2');
    const member = await registerAndLogin('member2');

    const created = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', owner.auth)
      .send({ name: 'Acme' })
      .expect(201);

    const inviteCode = created.body.data.inviteCode as string;

    const joined = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/join/${inviteCode}`)
      .set('Authorization', member.auth)
      .expect(200);

    expect(joined.body.data.joined).toBe(true);
    expect(joined.body.data.workspace.role).toBe('MEMBER');

    const joinedAgain = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/join/${inviteCode}`)
      .set('Authorization', member.auth)
      .expect(200);

    expect(joinedAgain.body.data.joined).toBe(false);
  });

  it('regenerating invite invalidates the old code', async () => {
    const owner = await registerAndLogin('owner3');
    const member = await registerAndLogin('member3');

    const created = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', owner.auth)
      .send({ name: 'Acme' })
      .expect(201);

    const workspaceId = created.body.data.id as string;
    const oldCode = created.body.data.inviteCode as string;

    const regenerated = await request(app.getHttpServer())
      .post(`/api/v1/workspaces/${workspaceId}/invite/regenerate`)
      .set('Authorization', owner.auth)
      .expect(201);

    const newCode = regenerated.body.data.inviteCode as string;
    expect(newCode).not.toBe(oldCode);

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/join/${oldCode}`)
      .set('Authorization', member.auth)
      .expect(404)
      .expect((res) => {
        expect(res.body.error.code).toBe('INVITE_INVALID');
      });

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/join/${newCode}`)
      .set('Authorization', member.auth)
      .expect(200);
  });

  it('enforces membership and role checks', async () => {
    const owner = await registerAndLogin('owner4');
    const member = await registerAndLogin('member4');
    const outsider = await registerAndLogin('outsider4');

    const created = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', owner.auth)
      .send({ name: 'Acme' })
      .expect(201);

    const workspaceId = created.body.data.id as string;
    const inviteCode = created.body.data.inviteCode as string;

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/join/${inviteCode}`)
      .set('Authorization', member.auth)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', outsider.auth)
      .expect(403)
      .expect((res) => {
        expect(res.body.error.code).toBe('NOT_A_MEMBER');
      });

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', member.auth)
      .send({ name: 'Nope' })
      .expect(403)
      .expect((res) => {
        expect(res.body.error.code).toBe('ROLE_REQUIRED');
      });
  });

  it('role changes take effect on the next request without re-login', async () => {
    const owner = await registerAndLogin('owner5');
    const member = await registerAndLogin('member5');

    const created = await request(app.getHttpServer())
      .post('/api/v1/workspaces')
      .set('Authorization', owner.auth)
      .send({ name: 'Acme' })
      .expect(201);

    const workspaceId = created.body.data.id as string;
    const inviteCode = created.body.data.inviteCode as string;

    await request(app.getHttpServer())
      .post(`/api/v1/workspaces/join/${inviteCode}`)
      .set('Authorization', member.auth)
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', member.auth)
      .send({ name: 'Should fail' })
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}/members/${member.user.id}`)
      .set('Authorization', owner.auth)
      .send({ role: 'ADMIN' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .set('Authorization', member.auth)
      .send({ name: 'Renamed by admin' })
      .expect(200)
      .expect((res) => {
        expect(res.body.data.name).toBe('Renamed by admin');
      });
  });
});