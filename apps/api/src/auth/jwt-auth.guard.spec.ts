import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard';

const contextFor = (headers: Record<string, string>): ExecutionContext =>
  ({ switchToHttp: () => ({ getRequest: () => ({ headers }) }) }) as unknown as ExecutionContext;

describe('JwtAuthGuard', () => {
  it('rejects a request with no bearer token with 401', async () => {
    await expect(new JwtAuthGuard().canActivate(contextFor({}))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a malformed token with 401', async () => {
    process.env.OKTA_ISSUER = 'https://okta.invalid/oauth2/default';
    await expect(
      new JwtAuthGuard().canActivate(contextFor({ authorization: 'Bearer not-a-jwt' })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
