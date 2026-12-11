// Applies the SQL files in apps/api/migrations in name order and records each in schema_migrations,
// so running it again is safe. Needs DATABASE_URL. Run with `npm run migrate`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';

const MIGRATIONS_DIR = join(__dirname, '..', 'migrations');

export async function migrate(connectionString = process.env.DATABASE_URL): Promise<string[]> {
  if (!connectionString) throw new Error('DATABASE_URL is not set.');
  const pool = new Pool({ connectionString });
  const applied: string[] = [];
  try {
    await pool.query('create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())');
    const files = readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith('.sql') && !f.endsWith('.down.sql'))
      .sort();
    for (const file of files) {
      const client = await pool.connect();
      try {
        await client.query('begin');
        await client.query('select pg_advisory_xact_lock(7001)');
        const done = await client.query('select 1 from schema_migrations where name = $1', [file]);
        if (done.rowCount === 0) {
          await client.query(readFileSync(join(MIGRATIONS_DIR, file), 'utf8'));
          await client.query('insert into schema_migrations (name) values ($1)', [file]);
          applied.push(file);
        }
        await client.query('commit');
      } catch (err) {
        await client.query('rollback');
        throw err;
      } finally {
        client.release();
      }
    }
  } finally {
    await pool.end();
  }
  return applied;
}

if (require.main === module) {
  migrate().then(
    (applied) => console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Nothing to apply.'),
    (err) => {
      console.error(err);
      process.exit(1);
    },
  );
}
