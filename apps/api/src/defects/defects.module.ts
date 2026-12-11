import { Module } from '@nestjs/common';
import { DEFECT_REPOSITORY } from './defect.repository';
import { DefectsController } from './defects.controller';
import { InMemoryDefectRepository } from './in-memory-defect.repository';

@Module({
  controllers: [DefectsController],
  providers: [{ provide: DEFECT_REPOSITORY, useFactory: () => new InMemoryDefectRepository() }],
})
export class DefectsModule {}
