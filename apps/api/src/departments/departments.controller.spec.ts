import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Principal } from '../auth/principal';
import { DepartmentsController } from './departments.controller';
import { DEPARTMENTS_REPOSITORY } from './departments.repository';
import { DepartmentsService } from './departments.service';

const names = ['Engineering', 'Facilities', 'Finance', 'Legal', 'Operations', 'People', 'Sales'];
const repo = {
  list: async () => names.map((name, i) => ({ id: `d${i}`, name, employeeCount: 0 })),
  create: jest.fn(),
  rename: jest.fn(),
  remove: jest.fn(),
};

// The real guard is replaced: the bearer token is the role name, or absent for 401.
const fakeAuth = {
  canActivate: (ctx: { switchToHttp: () => { getRequest: () => any } }) => {
    const req = ctx.switchToHttp().getRequest();
    const role = req.headers.authorization?.replace('Bearer ', '');
    if (!role) return false;
    req.principal = { userId: 'u', tenantId: 't', role } as Principal;
    return true;
  },
};

describe('DepartmentsController', () => {
  let app: INestApplication;
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [DepartmentsController],
      providers: [DepartmentsService, { provide: DEPARTMENTS_REPOSITORY, useValue: repo }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(fakeAuth)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });
  afterAll(() => app.close());

  it('lists every department for a payroll admin, without manage rights (AC14)', async () => {
    const res = await request(app.getHttpServer()).get('/departments').set('Authorization', 'Bearer payroll_admin');
    expect(res.status).toBe(200);
    expect(res.body.departments).toHaveLength(7);
    expect(res.body.canManage).toBe(false);
  });

  it('lets an hr admin manage', async () => {
    const res = await request(app.getHttpServer()).get('/departments').set('Authorization', 'Bearer hr_admin');
    expect(res.body.canManage).toBe(true);
  });

  it.each([
    ['post', '/departments'],
    ['patch', '/departments/d1'],
    ['delete', '/departments/d1'],
  ] as const)('forbids a payroll admin on %s (AC5)', async (method, url) => {
    const res = await request(app.getHttpServer())[method](url).set('Authorization', 'Bearer payroll_admin').send({ name: 'X' });
    expect(res.status).toBe(403);
  });

  it('does not serve a request the auth guard denies (the real guard answers 401, see jwt-auth.guard.spec)', async () => {
    const res = await request(app.getHttpServer()).get('/departments');
    expect(res.status).toBe(403);
  });
});
