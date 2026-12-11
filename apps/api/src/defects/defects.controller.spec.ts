import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { CreateDefectInput, Defect, DefectComponent } from './defect.types';
import { DefectsController } from './defects.controller';
import { DefectsRepository } from './defects.repository';
import { DefectsService } from './defects.service';

const COMPONENT_ID = '11111111-1111-4111-8111-111111111111';

class InMemoryDefectsRepository extends DefectsRepository {
  private defects: Defect[] = [];
  private components: DefectComponent[] = [{ id: COMPONENT_ID, project: 'Web App', name: 'Payslips' }];

  all(): Defect[] {
    return this.defects;
  }

  async create(input: CreateDefectInput): Promise<Defect> {
    const defect: Defect = {
      ...input,
      id: `00000000-0000-4000-8000-${String(this.defects.length + 1).padStart(12, '0')}`,
      number: this.defects.length + 1,
      component: 'Web App / Payslips',
      createdAt: new Date().toISOString(),
    };
    this.defects.push(defect);
    return defect;
  }

  async findById(id: string): Promise<Defect | null> {
    return this.defects.find((d) => d.id === id) ?? null;
  }

  async listComponents(): Promise<DefectComponent[]> {
    return this.components;
  }

  async componentExists(id: string): Promise<boolean> {
    return this.components.some((c) => c.id === id);
  }
}

describe('DefectsController', () => {
  let app: INestApplication;
  let repo: InMemoryDefectsRepository;
  const valid = { title: 'Payslip PDF wrong total', description: 'Steps', componentId: COMPONENT_ID };

  beforeEach(async () => {
    repo = new InMemoryDefectsRepository();
    const mod = await Test.createTestingModule({
      controllers: [DefectsController],
      providers: [DefectsService, { provide: DefectsRepository, useValue: repo }],
    }).compile();
    app = mod.createNestApplication();
    await app.init();
  });

  afterEach(() => app.close());

  it('creates a defect and returns it by id (AC 1, 7)', async () => {
    const res = await request(app.getHttpServer()).post('/defects').send(valid).expect(201);
    const got = await request(app.getHttpServer()).get(`/defects/${res.body.id}`).expect(200);
    expect(got.body).toMatchObject({ title: valid.title, description: valid.description, componentId: valid.componentId, component: 'Web App / Payslips' });
  });

  it('creates a defect with no severity and no priority (AC 3, 6)', async () => {
    const res = await request(app.getHttpServer()).post('/defects').send(valid).expect(201);
    expect(res.body).toMatchObject({ severity: null, priority: null });
  });

  it('returns severity Major and priority High as submitted (AC 8)', async () => {
    const res = await request(app.getHttpServer())
      .post('/defects')
      .send({ ...valid, severity: 'Major', priority: 'High' })
      .expect(201);
    expect(res.body).toMatchObject({ severity: 'Major', priority: 'High' });
  });

  it.each(['title', 'description', 'componentId'])('creates nothing when %s is empty (AC 2)', async (field) => {
    const res = await request(app.getHttpServer())
      .post('/defects')
      .send({ ...valid, [field]: '' })
      .expect(400);
    expect(res.body.errors[field]).toBeDefined();
    expect(repo.all()).toHaveLength(0);
  });

  it('rejects an unknown component', async () => {
    await request(app.getHttpServer())
      .post('/defects')
      .send({ ...valid, componentId: '22222222-2222-4222-8222-222222222222' })
      .expect(400);
    expect(repo.all()).toHaveLength(0);
  });

  it('returns 404 for an unknown id', async () => {
    await request(app.getHttpServer()).get('/defects/00000000-0000-0000-0000-000000000000').expect(404);
  });

  it('lists the components', async () => {
    const res = await request(app.getHttpServer()).get('/defect-components').expect(200);
    expect(res.body).toEqual([{ id: COMPONENT_ID, project: 'Web App', name: 'Payslips' }]);
  });
});
