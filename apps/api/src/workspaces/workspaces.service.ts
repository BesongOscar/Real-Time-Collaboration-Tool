import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, WorkspaceRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { generateInviteCode } from './invite-code';
import type { CreateWorkspaceDto } from './dto/create-workspace.dto';
import type { UpdateWorkspaceDto } from './dto/update-workspace.dto';
import type {
  RequestMembership,
  WorkspaceMemberView,
  WorkspaceSummary,
} from './types/workspace.types';

const workspaceSummaryInclude = {
  _count: { select: { members: true } },
} as const;

type WorkspaceWithCount = Prisma.WorkspaceGetPayload<{
  include: typeof workspaceSummaryInclude;
}>;

@Injectable()
export class WorkspacesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateWorkspaceDto): Promise<WorkspaceSummary> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const inviteCode = generateInviteCode();
      try {
        const workspace = await this.prisma.$transaction(async (tx) => {
          const created = await tx.workspace.create({
            data: {
              name: dto.name,
              description: dto.description ?? null,
              inviteCode,
            },
          });

          await tx.workspaceMember.create({
            data: {
              id: randomUUID(),
              workspaceId: created.id,
              userId,
              role: WorkspaceRole.OWNER,
            },
          });

          return tx.workspace.findUniqueOrThrow({
            where: { id: created.id },
            include: workspaceSummaryInclude,
          });
        });

        return this.toSummary(workspace, WorkspaceRole.OWNER);
      } catch (error) {
        if (this.isInviteCodeCollision(error) && attempt < 2) continue;
        throw error;
      }
    }

    throw new Error('Failed to generate a unique invite code');
  }

  async listForUser(userId: string): Promise<WorkspaceSummary[]> {
    const memberships = await this.prisma.workspaceMember.findMany({
      where: { userId },
      include: {
        workspace: { include: workspaceSummaryInclude },
      },
      orderBy: { joinedAt: 'desc' },
    });

    return memberships.map((membership) =>
      this.toSummary(membership.workspace, membership.role),
    );
  }

  async getForMember(
    workspaceId: string,
    membership: RequestMembership,
  ): Promise<WorkspaceSummary> {
    const workspace = await this.prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: workspaceSummaryInclude,
    });

    if (!workspace) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Workspace not found',
      });
    }

    return this.toSummary(workspace, membership.role);
  }

  async update(
    workspaceId: string,
    membership: RequestMembership,
    dto: UpdateWorkspaceDto,
  ): Promise<WorkspaceSummary> {
    const data: Prisma.WorkspaceUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description ?? null;

    const workspace = await this.prisma.workspace.update({
      where: { id: workspaceId },
      data,
      include: workspaceSummaryInclude,
    });

    return this.toSummary(workspace, membership.role);
  }

  async remove(workspaceId: string): Promise<void> {
    await this.prisma.workspace.delete({ where: { id: workspaceId } });
  }

  async regenerateInvite(
    workspaceId: string,
    membership: RequestMembership,
  ): Promise<WorkspaceSummary> {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const workspace = await this.prisma.workspace.update({
          where: { id: workspaceId },
          data: { inviteCode: generateInviteCode() },
          include: workspaceSummaryInclude,
        });
        return this.toSummary(workspace, membership.role);
      } catch (error) {
        if (this.isInviteCodeCollision(error) && attempt < 2) continue;
        throw error;
      }
    }

    throw new Error('Failed to generate a unique invite code');
  }

  async join(
    userId: string,
    inviteCode: string,
  ): Promise<{ workspace: WorkspaceSummary; joined: boolean }> {
    const workspace = await this.prisma.workspace.findUnique({
      where: { inviteCode },
      include: workspaceSummaryInclude,
    });

    if (!workspace) {
      throw new NotFoundException({
        code: 'INVITE_INVALID',
        message: 'Invite link is invalid or has been regenerated',
      });
    }

    const existing = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: workspace.id, userId } },
    });

    if (existing) {
      return {
        workspace: this.toSummary(workspace, existing.role),
        joined: false,
      };
    }

    try {
      const membership = await this.prisma.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId,
          role: WorkspaceRole.MEMBER,
        },
      });

      const refreshed = await this.prisma.workspace.findUnique({
        where: { id: workspace.id },
        include: workspaceSummaryInclude,
      });

      return {
        workspace: this.toSummary(refreshed ?? workspace, membership.role),
        joined: true,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const raced = await this.prisma.workspaceMember.findUnique({
          where: { workspaceId_userId: { workspaceId: workspace.id, userId } },
        });
        if (raced) {
          return { workspace: this.toSummary(workspace, raced.role), joined: false };
        }
      }
      throw error;
    }
  }

  async listMembers(workspaceId: string): Promise<WorkspaceMemberView[]> {
    const members = await this.prisma.workspaceMember.findMany({
      where: { workspaceId },
      include: {
        user: {
          select: { id: true, email: true, username: true, avatarUrl: true },
        },
      },
      orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
    });

    return members.map((member) => ({
      id: member.id,
      userId: member.userId,
      email: member.user.email,
      username: member.user.username,
      avatarUrl: member.user.avatarUrl,
      role: member.role,
      joinedAt: member.joinedAt,
    }));
  }

  async updateMemberRole(
    workspaceId: string,
    actor: RequestMembership,
    targetUserId: string,
    role: WorkspaceRole,
  ): Promise<WorkspaceMemberView> {
    const target = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
      include: {
        user: {
          select: { id: true, email: true, username: true, avatarUrl: true },
        },
      },
    });

    if (!target) {
      throw new NotFoundException({
        code: 'MEMBER_NOT_FOUND',
        message: 'Member not found in this workspace',
      });
    }

    if (target.role === WorkspaceRole.OWNER) {
      throw new BadRequestException({
        code: 'CANNOT_MODIFY_OWNER',
        message: 'The workspace owner role cannot be changed',
      });
    }

    if (target.userId === actor.userId) {
      throw new BadRequestException({
        code: 'CANNOT_CHANGE_OWN_ROLE',
        message: 'You cannot change your own role',
      });
    }

    const updated = await this.prisma.workspaceMember.update({
      where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
      data: { role },
      include: {
        user: {
          select: { id: true, email: true, username: true, avatarUrl: true },
        },
      },
    });

    return {
      id: updated.id,
      userId: updated.userId,
      email: updated.user.email,
      username: updated.user.username,
      avatarUrl: updated.user.avatarUrl,
      role: updated.role,
      joinedAt: updated.joinedAt,
    };
  }

  async removeMember(
    workspaceId: string,
    actor: RequestMembership,
    targetUserId: string,
  ): Promise<void> {
    const target = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
    });

    if (!target) {
      throw new NotFoundException({
        code: 'MEMBER_NOT_FOUND',
        message: 'Member not found in this workspace',
      });
    }

    if (target.role === WorkspaceRole.OWNER) {
      throw new BadRequestException({
        code: 'CANNOT_REMOVE_OWNER',
        message: 'The workspace owner cannot be removed',
      });
    }

    if (target.userId === actor.userId) {
      throw new BadRequestException({
        code: 'CANNOT_REMOVE_SELF',
        message: 'You cannot remove yourself from the workspace',
      });
    }

    if (
      actor.role === WorkspaceRole.ADMIN &&
      target.role === WorkspaceRole.ADMIN
    ) {
      throw new ForbiddenException({
        code: 'ROLE_REQUIRED',
        message: 'Admins cannot remove other admins',
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.task.updateMany({
        where: { workspaceId, assigneeId: targetUserId },
        data: { assigneeId: null },
      });

      await tx.workspaceMember.delete({
        where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
      });
    });
  }

  private toSummary(
    workspace: WorkspaceWithCount,
    role: WorkspaceRole,
  ): WorkspaceSummary {
    return {
      id: workspace.id,
      name: workspace.name,
      description: workspace.description,
      inviteCode: workspace.inviteCode,
      role,
      memberCount: workspace._count.members,
      createdAt: workspace.createdAt,
      updatedAt: workspace.updatedAt,
    };
  }

  private isInviteCodeCollision(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002' &&
      this.targetIncludes(error.meta?.target, 'inviteCode')
    );
  }

  private targetIncludes(target: unknown, field: string): boolean {
    if (typeof target === 'string') return target.includes(field);
    if (Array.isArray(target)) return target.includes(field);
    return false;
  }
}