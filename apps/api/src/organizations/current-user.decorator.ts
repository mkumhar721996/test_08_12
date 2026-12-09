import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Caller } from './organization.types';

/** Returns the authenticated caller, or rejects with 401 when none was set on the request. */
export function requireCaller(request: { user?: Caller }): Caller {
  if (!request.user) {
    throw new UnauthorizedException();
  }
  return request.user;
}

/** The caller set on the request by the Okta JWT validation (ADR-0010). */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): Caller =>
  requireCaller(ctx.switchToHttp().getRequest<{ user?: Caller }>()),
);
