-- Employee records (ADR-0015: every tenant-owned table has a tenant id and row-level security).
-- Run as a role that owns the tables; the application role must NOT be a superuser (superusers bypass RLS).

create table departments (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null,
  name text not null,
  unique (tenant_id, name)
);

create table employees (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null,
  employee_number text not null,
  full_name text not null,
  work_email text not null,
  job_title text not null,
  employment_type text not null check (employment_type in ('full_time', 'part_time', 'contract')),
  start_date date not null,
  end_date date,
  status text not null default 'active' check (status in ('active', 'left')),
  department_id uuid not null references departments (id),
  manager_id uuid references employees (id),
  okta_user_id text,
  salary numeric(12, 2),
  bank_account text,
  tax_id text,
  check (manager_id is null or manager_id <> id),
  unique (tenant_id, employee_number)
);

-- One record per person: the work email is the identity, case-insensitive.
create unique index employees_tenant_email_key on employees (tenant_id, lower(work_email));
create unique index employees_tenant_okta_key on employees (tenant_id, okta_user_id) where okta_user_id is not null;

create table employee_changes (
  id uuid primary key default gen_random_uuid(),
  tenant_id text not null,
  employee_id uuid not null references employees (id),
  field text not null check (field in ('department', 'manager')),
  previous_value text,
  new_value text,
  changed_by text not null,
  changed_at timestamptz not null default now()
);
create index employee_changes_employee_idx on employee_changes (employee_id, changed_at desc);

alter table departments enable row level security;
alter table employees enable row level security;
alter table employee_changes enable row level security;
alter table departments force row level security;
alter table employees force row level security;
alter table employee_changes force row level security;

create policy tenant_isolation on departments
  using (tenant_id = current_setting('app.tenant_id', true))
  with check (tenant_id = current_setting('app.tenant_id', true));
create policy tenant_isolation on employees
  using (tenant_id = current_setting('app.tenant_id', true))
  with check (tenant_id = current_setting('app.tenant_id', true));
create policy tenant_isolation on employee_changes
  using (tenant_id = current_setting('app.tenant_id', true))
  with check (tenant_id = current_setting('app.tenant_id', true));

-- ==== down ====
-- drop table employee_changes;
-- drop table employees;
-- drop table departments;
