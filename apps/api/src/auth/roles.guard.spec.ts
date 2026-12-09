import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Principal } from './principal';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';

class Sample {
  @Roles('hr_admin')
  hrOnly() {}
  open() {}
}

function contextFor(handler: () => void, principal?: Principal): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => Sample,
    switchToHttp: () => ({ getRequest: () => ({ principal }) }),
  } as unknown as ExecutionContext;
}

const principal = (role: Principal['role']): Principal => ({ userId: 'u', tenantId: 't', role });

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());
  const sample = new Sample();

  it('lets an hr_admin through an hr_admin route', () => {
    expect(guard.canActivate(contextFor(sample.hrOnly, principal('hr_admin')))).toBe(true);
  });

  it('rejects a payroll_admin on an hr_admin route with 403 (AC5)', () => {
    expect(() => guard.canActivate(contextFor(sample.hrOnly, principal('payroll_admin')))).toThrow(
      ForbiddenException,
    );
  });

  it('allows a route with no role restriction', () => {
    expect(guard.canActivate(contextFor(sample.open, principal('payroll_admin')))).toBe(true);
  });
});
