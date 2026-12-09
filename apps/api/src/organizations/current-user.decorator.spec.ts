import { UnauthorizedException } from '@nestjs/common';
import { requireCaller } from './current-user.decorator';

describe('requireCaller', () => {
  it('returns the caller set on the request', () => {
    const user = { role: 'admin' };
    expect(requireCaller({ user } as never)).toBe(user);
  });

  it('throws UnauthorizedException when no caller is set', () => {
    expect(() => requireCaller({} as never)).toThrow(UnauthorizedException);
  });
});
