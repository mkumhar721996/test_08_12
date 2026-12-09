-- Flat department list per tenant (ADR-0015: tenant id + row-level security).
create table departments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  name text not null check (btrim(name) <> ''),
  created_at timestamptz not null default now()
);

create unique index departments_tenant_name_key on departments (tenant_id, lower(name));

alter table departments enable row level security;
alter table departments force row level security;
create policy departments_tenant on departments
  using (tenant_id = current_setting('app.tenant_id')::uuid)
  with check (tenant_id = current_setting('app.tenant_id')::uuid);

-- Minimal employees table so "has employees" is real data; the employee-records story adds columns.
create table employees (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  department_id uuid references departments (id) on delete restrict
);

alter table employees enable row level security;
alter table employees force row level security;
create policy employees_tenant on employees
  using (tenant_id = current_setting('app.tenant_id')::uuid)
  with check (tenant_id = current_setting('app.tenant_id')::uuid);
