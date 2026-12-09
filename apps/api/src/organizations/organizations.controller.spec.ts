import { CanActivate, ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { Caller } from './organization.types';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsRepository } from './organizations.repository';
import { OrganizationsService } from './organizations.service';

const ada = { fullName: 'Ada Lovelace', email: 'ada@x.org', phone: '555-0100' };
const rows = [
  { id: 'A', name: 'Org A', fundraisingConsultantId: 'fc1', fundraisingConsultant: ada },
  { id: 'B', name: 'Org B', fundraisingConsultantId: 'fc2', fundraisingConsultant: ada },
];

describe('OrganizationsController (http)', () => {
  let app: INestApplication;
  const caller: Caller = { userId: 'u3', role: 'org_staff', organizationId: 'A' };

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      controllers: [OrganizationsController],
      providers: [
        OrganizationsService,
        {
          provide: OrganizationsRepository,
          useValue: {
            findAll: async () => rows,
            findById: async (id: string) => rows.find((r) => r.id === id) ?? null,
          },
        },
      ],
    }).compile();
    app = mod.createNestApplication();
    const setUser: CanActivate = {
      canActivate: (ctx: ExecutionContext) => {
        ctx.switchToHttp().getRequest().user = caller;
        return true;
      },
    };
    app.useGlobalGuards(setUser);
    await app.init();
  });

  afterAll(() => app.close());

  it("returns 200 with the consultant for the caller's own organization", async () => {
    const res = await request(app.getHttpServer()).get('/organizations/A').expect(200);
    expect(res.body.fundraisingConsultant).toEqual(ada);
  });

  it('returns 404 for another organization', () =>
    request(app.getHttpServer()).get('/organizations/B').expect(404));

  it('lists only viewable organizations', async () => {
    const res = await request(app.getHttpServer()).get('/organizations').expect(200);
    expect(res.body.map((o: { id: string }) => o.id)).toEqual(['A']);
  });
});
