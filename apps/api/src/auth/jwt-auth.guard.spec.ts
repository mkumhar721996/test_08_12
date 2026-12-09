import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';

const contextFor = (headers: Record<string, string>): ExecutionContext =>
  ({ switchToHttp: () => ({ getRequest: () => ({ headers }) }) }) as unknown as ExecutionContext;

describe('JwtAuthGuard', () => {
  it('rejects a request with no bearer token with 401', async () => {
    await expect(new JwtAuthGuard().canActivate(contextFor({}))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects with 401 when OKTA_AUDIENCE is not configured', async () => {
    process.env.OKTA_ISSUER = 'https://okta.invalid/oauth2/default';
    delete process.env.OKTA_AUDIENCE;
    await expect(
      new JwtAuthGuard().canActivate(contextFor({ authorization: 'Bearer a.b.c' })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a malformed token with 401', async () => {
    process.env.OKTA_AUDIENCE = 'api://test-audience';
    process.env.OKTA_ISSUER = 'https://okta.invalid/oauth2/default';
    await expect(
      new JwtAuthGuard().canActivate(contextFor({ authorization: 'Bearer not-a-jwt' })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
