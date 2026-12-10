import { Module } from '@nestjs/common';
import { Pool } from 'pg';
import { EmployeeDirectory } from './employee-directory';
import { ManagerGuard } from './manager.guard';
import { PgEmployeeDirectory } from './pg-employee-directory';
import { TeamController } from './team.controller';
import { TeamService } from './team.service';

/** Needs DATABASE_URL; the pool connects lazily, so the app boots without it. */
@Module({
  controllers: [TeamController],
  providers: [
    TeamService,
    ManagerGuard,
    { provide: Pool, useFactory: () => new Pool({ connectionString: process.env.DATABASE_URL }) },
    { provide: EmployeeDirectory, useFactory: (pool: Pool) => new PgEmployeeDirectory(pool), inject: [Pool] },
  ],
})
export class TeamModule {}
