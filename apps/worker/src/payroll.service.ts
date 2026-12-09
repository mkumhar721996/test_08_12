import { Injectable } from '@nestjs/common';

@Injectable()
export class PayrollService {
  status(): { status: string } {
    return { status: 'ok' };
  }
}
