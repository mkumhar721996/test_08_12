import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthedRequest, Role } from './auth.types';
import { ROLES_KEY } from './roles.decorator';

/** Deny by default: a route without @Roles is closed to everyone. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const allowed = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const user = context.switchToHttp().getRequest<AuthedRequest>().user;
    if (!allowed || !user || !user.roles.some((r) => allowed.includes(r))) {
      throw new ForbiddenException();
    }
    return true;
  }
}
