import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JWTPayload } from 'jose';
import request from 'supertest';
import { TokenVerifier } from '../auth/token-verifier';
import { EmployeesModule } from './employees.module';
import { EmployeesRepository } from './employees.repository';
import { InMemoryEmployeesRepository } from './in-memory-employees.repository';
import { HealthController } from '../health/health.controller';

/** Test verifier: the bearer token is the JSON claim set. */
class FakeVerifier extends TokenVerifier {
  async verify(token: string): Promise<JWTPayload> {
    return JSON.parse(token);
  }
}

const auth = (role: string, extra: Record<string, unknown> = {}) => ({
  Authorization: `Bearer ${JSON.stringify({ sub: 'okta-x', tenant_id: 't1', roles: [role], ...extra })}`,
});

describe('Employees API (e2e)', () => {
  let app: INestApplication;
  let repo: InMemoryEmployeesRepository;

  beforeEach(async () => {
    repo = new InMemoryEmployeesRepository();
    repo.departments = [
      { id: 'eng', name: 'Engineering' },
      { id: 'fin', name: 'Finance' },
    ];
    repo.seed({ id: 'e1', fullName: 'Priya Nair', departmentId: 'eng', oktaUserId: 'okta-1', salary: 90000 });
    repo.seed({ id: 'e2', fullName: 'Tomasz W', departmentId: 'eng' });
    repo.seed({ id: 'e3', fullName: 'Rafael D', departmentId: 'fin' });

    const mod = await Test.createTestingModule({ imports: [EmployeesModule], controllers: [HealthController] })
      .overrideProvider(EmployeesRepository)
      .useValue(repo)
      .overrideProvider(TokenVerifier)
      .useClass(FakeVerifier)
      .compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterEach(() => app.close());

  const body = {
    fullName: 'New Person',
    workEmail: 'new@example.com',
    jobTitle: 'Analyst',
    employmentType: 'full_time',
    startDate: '2024-01-15',
    departmentId: 'eng',
  };

  it('keeps /health public', () => request(app.getHttpServer()).get('/health').expect(200));

  it('rejects a request without a token', () => request(app.getHttpServer()).get('/employees').expect(401));

  it('lets payroll and HR list every employee and open a record (AC 6, 8, 19, 20)', async () => {
    for (const role of ['payroll_admin', 'hr_admin']) {
      const res = await request(app.getHttpServer()).get('/employees').set(auth(role)).expect(200);
      expect(res.body).toHaveLength(3);
      await request(app.getHttpServer()).get('/employees/e1').set(auth(role)).expect(200).expect((r) => {
        expect(r.body).toMatchObject({ fullName: 'Priya Nair', salary: 90000 });
      });
    }
  });

  it('filters the list by department and search (AC 21, 22)', async () => {
    const dept = await request(app.getHttpServer()).get('/employees?department=fin').set(auth('hr_admin')).expect(200);
    expect(dept.body.map((e: { id: string }) => e.id)).toEqual(['e3']);
    const q = await request(app.getHttpServer()).get('/employees?q=tomasz').set(auth('hr_admin')).expect(200);
    expect(q.body.map((e: { id: string }) => e.id)).toEqual(['e2']);
  });

  it('creates for HR, and 400s without a department through the ValidationPipe (AC 1, 3)', async () => {
    await request(app.getHttpServer()).post('/employees').set(auth('hr_admin')).send(body).expect(201);
    const { departmentId: _omit, ...noDept } = body;
    await request(app.getHttpServer()).post('/employees').set(auth('hr_admin')).send(noDept).expect(400);
    expect(repo.count()).toBe(4);
  });

  it('returns 409 duplicate_employee carrying the existing id (AC 15)', async () => {
    await request(app.getHttpServer()).post('/employees').set(auth('hr_admin')).send({ ...body, workEmail: 'e1@example.com' })
      .expect(409)
      .expect((r) => expect(r.body).toMatchObject({ code: 'duplicate_employee', existingId: 'e1' }));
  });

  it('returns 409 record_left when editing a left record (AC 10)', async () => {
    repo.seed({ id: 'gone', status: 'left', departmentId: 'eng' });
    await request(app.getHttpServer()).patch('/employees/gone').set(auth('hr_admin')).send({ jobTitle: 'x' })
      .expect(409)
      .expect((r) => expect(r.body.code).toBe('record_left'));
  });

  it('keeps payroll read-only and away from history (AC 7, 14)', async () => {
    await request(app.getHttpServer()).post('/employees').set(auth('payroll_admin')).send(body).expect(403);
    await request(app.getHttpServer()).patch('/employees/e1').set(auth('payroll_admin')).send({ jobTitle: 'x' }).expect(403);
    await request(app.getHttpServer()).get('/employees/e1/history').set(auth('payroll_admin')).expect(403);
  });

  it('gives HR the change history (AC 13)', async () => {
    await request(app.getHttpServer()).patch('/employees/e1').set(auth('hr_admin')).send({ departmentId: 'fin' }).expect(200);
    const res = await request(app.getHttpServer()).get('/employees/e1/history').set(auth('hr_admin')).expect(200);
    expect(res.body[0]).toMatchObject({ field: 'department', previousValue: 'Engineering', newValue: 'Finance' });
  });

  it("shows an employee their own record without pay fields and refuses others' (AC 23, 24)", async () => {
    const res = await request(app.getHttpServer()).get('/employees/me').set(auth('employee', { sub: 'okta-1' })).expect(200);
    expect(res.body).toMatchObject({ jobTitle: 'Engineer', employmentType: 'full_time' });
    for (const key of ['salary', 'bankAccount', 'taxId']) expect(res.body).not.toHaveProperty(key);
    await request(app.getHttpServer()).get('/employees/e2').set(auth('employee', { sub: 'okta-1' })).expect(403);
    await request(app.getHttpServer()).get('/employees').set(auth('employee', { sub: 'okta-1' })).expect(403);
    await request(app.getHttpServer()).get('/employees/e1/history').set(auth('employee', { sub: 'okta-1' })).expect(403);
  });

  it('lists departments for HR and payroll only', async () => {
    await request(app.getHttpServer()).get('/departments').set(auth('payroll_admin')).expect(200).expect((r) => {
      expect(r.body).toHaveLength(2);
    });
    await request(app.getHttpServer()).get('/departments').set(auth('employee')).expect(403);
  });
});
