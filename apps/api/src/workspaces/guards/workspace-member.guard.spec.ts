import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { WorkspaceMemberGuard } from './workspace-member.guard';

describe('WorkspaceMemberGuard', () => {
  const prisma = {
    workspaceMember: {
      findUnique: jest.fn(),
    },
  };

  const guard = new WorkspaceMemberGuard(prisma as never);

  function context(request: Record<string, unknown>): ExecutionContext {
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    prisma.workspaceMember.findUnique.mockReset();
  });

  it('attaches membership when the user belongs to the workspace', async () => {
    const request = {
      params: { workspaceId: 'ws-1' },
      user: { userId: 'user-1' },
    } as Record<string, unknown>;
    const membership = {
      id: 'm-1',
      workspaceId: 'ws-1',
      userId: 'user-1',
      role: 'MEMBER',
    };
    prisma.workspaceMember.findUnique.mockResolvedValue(membership);

    await expect(guard.canActivate(context(request))).resolves.toBe(true);
    expect(request.membership).toBe(membership);
  });

  it('rejects non-members', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue(null);

    await expect(
      guard.canActivate(
        context({ params: { workspaceId: 'ws-1' }, user: { userId: 'user-2' } }),
      ),
    ).rejects.toMatchObject({
      constructor: ForbiddenException,
      response: { code: 'NOT_A_MEMBER' },
    });
  });
});