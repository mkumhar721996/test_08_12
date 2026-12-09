import { DbService } from './db.service';

const fakeClient = () => ({ query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() });

function serviceWith(client: ReturnType<typeof fakeClient>): DbService {
  const service = new DbService();
  (service as unknown as { pool: unknown }).pool = { connect: async () => client, end: async () => {} };
  return service;
}

describe('DbService.withTenant', () => {
  it('sets the tenant inside a transaction before the callback runs (ADR-0015)', async () => {
    const client = fakeClient();
    await serviceWith(client).withTenant('tenant-1', async (c) => {
      await c.query('select 1');
    });
    const sql = client.query.mock.calls.map((c) => c[0]);
    expect(sql).toEqual(['begin', `select set_config('app.tenant_id', $1, true)`, 'select 1', 'commit']);
    expect(client.query.mock.calls[1][1]).toEqual(['tenant-1']);
    expect(client.release).toHaveBeenCalled();
  });

  it('rolls back and releases when the callback fails', async () => {
    const client = fakeClient();
    await expect(
      serviceWith(client).withTenant('tenant-1', async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(client.query).toHaveBeenLastCalledWith('rollback');
    expect(client.release).toHaveBeenCalled();
  });
});
