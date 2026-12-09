import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthedRequest, AuthUser, Role, ROLES } from './auth.types';
import { TokenVerifier } from './token-verifier';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly verifier: TokenVerifier) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const header = req.headers.authorization;
    const token = typeof header === 'string' && header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw new UnauthorizedException();

    let user: AuthUser;
    try {
      const claims = await this.verifier.verify(token);
      const roles = Array.isArray(claims.roles) ? claims.roles : [];
      if (typeof claims.sub !== 'string' || typeof claims.tenant_id !== 'string') {
        throw new Error('missing claims');
      }
      user = {
        sub: claims.sub,
        tenantId: claims.tenant_id,
        roles: roles.filter((r): r is Role => ROLES.includes(r as Role)),
      };
    } catch {
      throw new UnauthorizedException();
    }
    req.user = user;
    return true;
  }
}
