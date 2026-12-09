import { Module } from '@nestjs/common';
import { OrganizationsController } from './organizations.controller';
import {
  OrganizationsRepository,
  PostgresOrganizationsRepository,
  SQL_CLIENT,
  SqlClient,
  TENANT_ID,
} from './organizations.repository';
import { OrganizationsService } from './organizations.service';

// The PostgreSQL driver is wired by the story that owns the database; until then queries fail loudly.
const unconfiguredSqlClient: SqlClient = {
  query: () => Promise.reject(new Error('Database client is not configured')),
};

@Module({
  controllers: [OrganizationsController],
  providers: [
    OrganizationsService,
    { provide: OrganizationsRepository, useClass: PostgresOrganizationsRepository },
    { provide: SQL_CLIENT, useValue: unconfiguredSqlClient },
    { provide: TENANT_ID, useFactory: () => process.env.TENANT_ID ?? '' },
  ],
})
export class OrganizationsModule {}
