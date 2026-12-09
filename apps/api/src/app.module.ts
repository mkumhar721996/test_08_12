import { Module } from '@nestjs/common';
import { DbModule } from './db/db.module';
import { DepartmentsModule } from './departments/departments.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [DbModule, DepartmentsModule],
  controllers: [HealthController],
})
export class AppModule {}
