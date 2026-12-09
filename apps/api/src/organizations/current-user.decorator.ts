import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Caller } from './organization.types';

/** The caller set on the request by the Okta JWT validation (ADR-0010). */
export const CurrentUser = createParamDecorator((_data: unknown, ctx: ExecutionContext): Caller => {
  return ctx.switchToHttp().getRequest<{ user: Caller }>().user;
});
