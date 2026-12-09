import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DepartmentsController } from './departments.controller';
import { DEPARTMENTS_REPOSITORY } from './departments.repository';
import { DepartmentsService } from './departments.service';
import { PgDepartmentsRepository } from './pg-departments.repository';

@Module({
  imports: [AuthModule],
  controllers: [DepartmentsController],
  providers: [DepartmentsService, { provide: DEPARTMENTS_REPOSITORY, useClass: PgDepartmentsRepository }],
})
export class DepartmentsModule {}
