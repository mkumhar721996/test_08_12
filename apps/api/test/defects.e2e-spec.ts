import { Pool } from 'pg';
import { migrate } from '../scripts/migrate';
import { PgDefectsRepository } from '../src/defects/pg-defects.repository';

const describeDb = process.env.DATABASE_URL ? describe : describe.skip;

describeDb('PgDefectsRepository (needs DATABASE_URL)', () => {
  const repo = new PgDefectsRepository();
  let componentId: string;

  beforeAll(async () => {
    await migrate();
    componentId = (await repo.listComponents())[0].id;
  });

  afterAll(() => repo.onModuleDestroy());

  it('stores and reads back a defect with null severity and priority (AC 3, 6)', async () => {
    const d = await repo.create({ title: 't', description: 'd', componentId, severity: null, priority: null });
    expect(await repo.findById(d.id)).toMatchObject({ severity: null, priority: null });
  });

  it('stores and reads back severity and priority (AC 7, 8)', async () => {
    const d = await repo.create({ title: 't', description: 'd', componentId, severity: 'Major', priority: 'High' });
    expect(await repo.findById(d.id)).toMatchObject({ title: 't', description: 'd', componentId, severity: 'Major', priority: 'High' });
  });

  it('runs the migrations twice without error', async () => {
    await migrate();
    await expect(migrate()).resolves.toEqual([]);
  });
});
