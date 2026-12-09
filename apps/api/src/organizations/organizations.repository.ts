import { Inject, Injectable } from '@nestjs/common';
import { OrganizationWithConsultant } from './organization.types';

export abstract class OrganizationsRepository {
  abstract findAll(): Promise<OrganizationWithConsultant[]>;
  abstract findById(id: string): Promise<OrganizationWithConsultant | null>;
}

export interface SqlClient {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export const SQL_CLIENT = Symbol('SQL_CLIENT');
export const TENANT_ID = Symbol('TENANT_ID');

interface Row {
  id: string;
  name: string;
  fundraising_consultant_id: string | null;
  consultant_full_name: string | null;
  consultant_email: string | null;
  consultant_phone: string | null;
}

const SELECT = `
  SELECT o.id, o.name, o.fundraising_consultant_id,
         c.full_name AS consultant_full_name, c.email AS consultant_email, c.phone AS consultant_phone
  FROM organizations o
  LEFT JOIN fundraising_consultants c ON c.id = o.fundraising_consultant_id`;

function toOrganization(row: Row): OrganizationWithConsultant {
  return {
    id: row.id,
    name: row.name,
    fundraisingConsultantId: row.fundraising_consultant_id,
    fundraisingConsultant:
      row.fundraising_consultant_id === null || row.consultant_full_name === null
        ? null
        : {
            fullName: row.consultant_full_name,
            email: row.consultant_email,
            phone: row.consultant_phone,
          },
  };
}

@Injectable()
export class PostgresOrganizationsRepository extends OrganizationsRepository {
  constructor(
    @Inject(SQL_CLIENT) private readonly db: SqlClient,
    @Inject(TENANT_ID) private readonly tenantId: string,
  ) {
    super();
  }

  // ADR-0015: the tenant is set before any query.
  private async withTenant(sql: string, params: unknown[] = []): Promise<Row[]> {
    await this.db.query(`SELECT set_config('app.tenant_id', $1, false)`, [this.tenantId]);
    return this.db.query<Row>(sql, params);
  }

  async findAll(): Promise<OrganizationWithConsultant[]> {
    return (await this.withTenant(`${SELECT} ORDER BY o.name`)).map(toOrganization);
  }

  async findById(id: string): Promise<OrganizationWithConsultant | null> {
    const rows = await this.withTenant(`${SELECT} WHERE o.id = $1`, [id]);
    return rows.length ? toOrganization(rows[0]) : null;
  }
}
