// decorators/current-membership.decorator.ts
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { RequestMembership } from '../types/workspace.types';

export const CurrentMembership = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestMembership => {
    const request = ctx.switchToHttp().getRequest<{
      membership: RequestMembership;
    }>();
    return request.membership;
  },
);