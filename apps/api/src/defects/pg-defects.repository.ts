import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import { CreateDefectInput, Defect, DefectComponent, Priority, Severity } from './defect.types';
import { DefectsRepository } from './defects.repository';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface DefectRow {
  id: string;
  number: string;
  title: string;
  description: string;
  component_id: string;
  component: string;
  severity: Severity | null;
  priority: Priority | null;
  created_at: Date;
}

const SELECT_DEFECT = `select d.id, d.number, d.title, d.description, d.component_id,
  c.project || ' / ' || c.name as component, d.severity, d.priority, d.created_at
  from defects d join defect_components c on c.id = d.component_id`;

function toDefect(row: DefectRow): Defect {
  return {
    id: row.id,
    number: Number(row.number),
    title: row.title,
    description: row.description,
    componentId: row.component_id,
    component: row.component,
    severity: row.severity,
    priority: row.priority,
    createdAt: row.created_at.toISOString(),
  };
}

@Injectable()
export class PgDefectsRepository extends DefectsRepository implements OnModuleDestroy {
  private pool?: Pool;

  // The pool is created on first use so the API can start (and other routes work) without a database.
  private getPool(): Pool {
    if (!this.pool) {
      const connectionString = process.env.DATABASE_URL;
      if (!connectionString) {
        throw new Error('DATABASE_URL is not set; the defects repository needs a PostgreSQL connection string.');
      }
      this.pool = new Pool({ connectionString });
    }
    return this.pool;
  }

  async create(input: CreateDefectInput): Promise<Defect> {
    const { rows } = await this.getPool().query<{ id: string }>(
      `insert into defects (title, description, component_id, severity, priority)
       values ($1, $2, $3, $4, $5) returning id`,
      [input.title, input.description, input.componentId, input.severity, input.priority],
    );
    return (await this.findById(rows[0].id)) as Defect;
  }

  async findById(id: string): Promise<Defect | null> {
    if (!UUID.test(id)) return null;
    const { rows } = await this.getPool().query<DefectRow>(`${SELECT_DEFECT} where d.id = $1`, [id]);
    return rows[0] ? toDefect(rows[0]) : null;
  }

  async listComponents(): Promise<DefectComponent[]> {
    const { rows } = await this.getPool().query<DefectComponent>(
      'select id, project, name from defect_components order by project, name',
    );
    return rows;
  }

  async componentExists(id: string): Promise<boolean> {
    if (!UUID.test(id)) return false;
    const { rowCount } = await this.getPool().query('select 1 from defect_components where id = $1', [id]);
    return (rowCount ?? 0) > 0;
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool?.end();
  }
}
