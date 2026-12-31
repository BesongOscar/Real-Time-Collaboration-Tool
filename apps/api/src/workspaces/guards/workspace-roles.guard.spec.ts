import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { WorkspaceRole } from '@prisma/client';
import { WorkspaceRolesGuard } from './workspace-roles.guard';

describe('WorkspaceRolesGuard', () => {
  function makeGuard(required: WorkspaceRole[] | undefined) {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(required),
    } as unknown as Reflector;
    return new WorkspaceRolesGuard(reflector);
  }

  function context(membership?: { role: WorkspaceRole }): ExecutionContext {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ membership }) }),
    } as unknown as ExecutionContext;
  }

  it('allows when no roles are required', () => {
    expect(makeGuard(undefined).canActivate(context())).toBe(true);
  });

  it('allows a matching role', () => {
    expect(
      makeGuard([WorkspaceRole.OWNER, WorkspaceRole.ADMIN]).canActivate(
        context({ role: WorkspaceRole.ADMIN }),
      ),
    ).toBe(true);
  });

  it('rejects a non-matching role', () => {
    expect(() =>
      makeGuard([WorkspaceRole.OWNER]).canActivate(
        context({ role: WorkspaceRole.MEMBER }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects when membership is missing', () => {
    expect(() => makeGuard([WorkspaceRole.OWNER]).canActivate(context())).toThrow(
      ForbiddenException,
    );
  });
});