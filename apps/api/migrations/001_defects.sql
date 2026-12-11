create extension if not exists pgcrypto;

create table defect_components (
  id uuid primary key default gen_random_uuid(),
  project text not null,
  name text not null,
  unique (project, name)
);

create table defects (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity,
  title text not null,
  description text not null,
  component_id uuid not null references defect_components (id),
  severity text null check (severity in ('Critical', 'Major', 'Minor', 'Trivial')),
  priority text null check (priority in ('High', 'Medium', 'Low')),
  reporter_id text null,
  created_at timestamptz not null default now()
);

insert into defect_components (project, name) values
  ('Web App', 'Payslips'),
  ('Web App', 'Leave requests'),
  ('HR Payroll API', 'Authentication'),
  ('HR Payroll API', 'Employee records'),
  ('Payroll Worker', 'Payroll runs'),
  ('Payroll Worker', 'Attendance import')
on conflict (project, name) do nothing;
