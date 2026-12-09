import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JWTVerifyGetKey, createRemoteJWKSet, jwtVerify } from 'jose';
import { Principal, ROLES, Role } from './principal';

/** Validates the Okta-issued bearer JWT (ADR-0005, ADR-0010) and sets `request.principal`. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  private jwks?: JWTVerifyGetKey;

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const header: string | undefined = request.headers?.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;
    if (!token) throw new UnauthorizedException();
    request.principal = await this.verify(token);
    return true;
  }

  private async verify(token: string): Promise<Principal> {
    const issuer = process.env.OKTA_ISSUER;
    const audience = process.env.OKTA_AUDIENCE;
    if (!issuer || !audience) throw new UnauthorizedException();
    this.jwks ??= createRemoteJWKSet(new URL(`${issuer.replace(/\/$/, '')}/v1/keys`));
    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer,
        audience,
        algorithms: ['RS256'],
      });
      const { sub, tenant_id: tenantId, role } = payload as Record<string, unknown>;
      if (typeof sub !== 'string' || typeof tenantId !== 'string' || !ROLES.includes(role as Role)) {
        throw new UnauthorizedException();
      }
      return { userId: sub, tenantId, role: role as Role };
    } catch {
      throw new UnauthorizedException();
    }
  }
}
