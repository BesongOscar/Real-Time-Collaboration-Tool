import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { WorkspaceRole } from '@prisma/client';
import { WorkspacesService } from './workspaces.service';

type PrismaMock = {
  workspace: {
    create: jest.Mock;
    findUnique: jest.Mock;
    findUniqueOrThrow: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
  workspaceMember: {
    create: jest.Mock;
    findMany: jest.Mock;
    findUnique: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
  };
  task: { updateMany: jest.Mock };
  $transaction: jest.Mock;
};

describe('WorkspacesService', () => {
  let service: WorkspacesService;
  let prisma: PrismaMock;

  const workspace = {
    id: 'ws-1',
    name: 'Acme',
    description: null,
    inviteCode: 'invite-1',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    _count: { members: 1 },
  };

  beforeEach(() => {
    prisma = {
      workspace: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn().mockResolvedValue(workspace),
        update: jest.fn(),
        delete: jest.fn(),
      },
      workspaceMember: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      task: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      $transaction: jest.fn((cb: (tx: PrismaMock) => unknown) => cb(prisma)),
    };
    service = new WorkspacesService(prisma as never);
  });

  it('creates a workspace and OWNER membership in one transaction', async () => {
    prisma.workspace.create.mockResolvedValue({ ...workspace, _count: undefined });

    const result = await service.create('user-1', { name: 'Acme' });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.workspace.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ name: 'Acme', inviteCode: expect.any(String) }),
      }),
    );
    expect(prisma.workspaceMember.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: 'ws-1',
        userId: 'user-1',
        role: WorkspaceRole.OWNER,
      }),
    });
    expect(result.role).toBe(WorkspaceRole.OWNER);
    expect(result.memberCount).toBe(1);
  });

  it('joins as MEMBER when not already a member', async () => {
    prisma.workspace.findUnique
      .mockResolvedValueOnce(workspace)
      .mockResolvedValueOnce({ ...workspace, _count: { members: 2 } });
    prisma.workspaceMember.findUnique.mockResolvedValue(null);
    prisma.workspaceMember.create.mockResolvedValue({ role: WorkspaceRole.MEMBER });

    const result = await service.join('user-2', 'invite-1');

    expect(result.joined).toBe(true);
    expect(result.workspace.role).toBe(WorkspaceRole.MEMBER);
  });

  it('is idempotent when already a member', async () => {
    prisma.workspace.findUnique.mockResolvedValue(workspace);
    prisma.workspaceMember.findUnique.mockResolvedValue({ role: WorkspaceRole.MEMBER });

    const result = await service.join('user-2', 'invite-1');

    expect(result.joined).toBe(false);
    expect(prisma.workspaceMember.create).not.toHaveBeenCalled();
  });

  it('rejects an invalid invite code', async () => {
    prisma.workspace.findUnique.mockResolvedValue(null);

    await expect(service.join('user-2', 'bad')).rejects.toMatchObject({
      constructor: NotFoundException,
      response: { code: 'INVITE_INVALID' },
    });
  });

  it('prevents changing the owner role', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({
      userId: 'owner-1',
      role: WorkspaceRole.OWNER,
      user: { id: 'owner-1', email: 'o@x.com', username: 'owner', avatarUrl: null },
    });

    await expect(
      service.updateMemberRole(
        'ws-1',
        { id: 'm-owner', workspaceId: 'ws-1', userId: 'owner-1', role: WorkspaceRole.OWNER, joinedAt: new Date() },
        'owner-1',
        WorkspaceRole.ADMIN,
      ),
    ).rejects.toMatchObject({
      constructor: BadRequestException,
      response: { code: 'CANNOT_MODIFY_OWNER' },
    });
  });

  it('unassigns tasks before removing a member', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({
      userId: 'user-2',
      role: WorkspaceRole.MEMBER,
    });

    await service.removeMember(
      'ws-1',
      { id: 'm-owner', workspaceId: 'ws-1', userId: 'owner-1', role: WorkspaceRole.OWNER, joinedAt: new Date() },
      'user-2',
    );

    expect(prisma.task.updateMany).toHaveBeenCalledWith({
      where: { workspaceId: 'ws-1', assigneeId: 'user-2' },
      data: { assigneeId: null },
    });
    expect(prisma.workspaceMember.delete).toHaveBeenCalledWith({
      where: { workspaceId_userId: { workspaceId: 'ws-1', userId: 'user-2' } },
    });
  });

  it('prevents admins from removing other admins', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({
      userId: 'admin-2',
      role: WorkspaceRole.ADMIN,
    });

    await expect(
      service.removeMember(
        'ws-1',
        { id: 'm-admin', workspaceId: 'ws-1', userId: 'admin-1', role: WorkspaceRole.ADMIN, joinedAt: new Date() },
        'admin-2',
      ),
    ).rejects.toMatchObject({
      constructor: ForbiddenException,
      response: { code: 'ROLE_REQUIRED' },
    });
  });
});