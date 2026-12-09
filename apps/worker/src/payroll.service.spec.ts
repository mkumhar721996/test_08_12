import { PayrollService } from './payroll.service';

describe('PayrollService', () => {
  it('reports ok status', () => {
    expect(new PayrollService().status()).toEqual({ status: 'ok' });
  });
});
