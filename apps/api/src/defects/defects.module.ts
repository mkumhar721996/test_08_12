import { Module } from '@nestjs/common';
import { DefectsController } from './defects.controller';
import { DefectsRepository } from './defects.repository';
import { DefectsService } from './defects.service';
import { PgDefectsRepository } from './pg-defects.repository';

@Module({
  controllers: [DefectsController],
  providers: [DefectsService, { provide: DefectsRepository, useClass: PgDefectsRepository }],
})
export class DefectsModule {}
