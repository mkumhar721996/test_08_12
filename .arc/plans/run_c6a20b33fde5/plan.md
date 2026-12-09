summary: |
  Build employee records end to end. In the HR Payroll API (NestJS) add an `employees` module backed by PostgreSQL (tables employees, departments, employee_changes, tenant row-level security): list with department filter and search, create, edit, view, and an HR-only change history. A role guard on Okta-issued JWT claims makes HR admins full-access, payroll admins read-only with pay data but no history, and employees limited to their own record without salary, bank and tax IDs. In the Web App (React, Vite, Tailwind) add the three approved screens (Employees list, Employee record, Employee form) with all drawn states, styled only from the design tokens. Records for people who have left are closed to edits; one record per person; department required, manager optional.
scope:
  - description: |
      API data layer. Add a `pg` connection provider and a SQL migration creating `departments`, `employees` and `employee_changes`, each with `tenant_id` and row-level security (ADR-0015). `employees` has: id, tenant_id, employee_number, full_name, work_email, job_title, employment_type (full_time, part_time, contract), start_date, end_date, status (active, left), department_id NOT NULL, manager_id NULL (FK to employees), okta_user_id, salary, bank_account, tax_id. A unique constraint on (tenant_id, lower(work_email)) enforces one record per person. `employee_changes` holds (employee_id, field, previous_value, new_value, changed_by, changed_at) for department and manager. A `EmployeesRepository` interface (abstract class used as the Nest token) has a Postgres implementation, which sets the tenant with `set_config('app.tenant_id', $1, true)` in the same transaction as every query.
    files:
      - apps/api/package.json
      - apps/api/migrations/001_employee_records.sql
      - apps/api/src/database/database.module.ts
      - apps/api/src/database/tenant-context.ts
      - apps/api/src/employees/employees.repository.ts
      - apps/api/src/employees/postgres-employees.repository.ts
    rationale: |
      ADR-0002 and ADR-0015: all HR data goes through the API, every tenant-owned table has a tenant id and RLS. The repository seam lets service tests use an in-memory fake.
  - description: |
      API access control. A `JwtAuthGuard` validates the Okta JWT (ADR-0010) and puts `{ sub, tenantId, roles }` on the request. A `@Roles('hr_admin' | 'payroll_admin' | 'employee')` decorator and `RolesGuard` enforce per-route roles. The guard is registered for the employees controller only, so `/health` stays public.
    files:
      - apps/api/src/auth/jwt-auth.guard.ts
      - apps/api/src/auth/roles.decorator.ts
      - apps/api/src/auth/roles.guard.ts
      - apps/api/src/auth/auth.types.ts
    rationale: |
      ADR-0002 requires role-based access in the API; ADR-0005 and ADR-0010 require Okta and JWT validation with no stored passwords.
  - description: |
      API employees module. Routes (all tenant scoped):
      `GET /employees?department=<id>&q=<term>` (hr_admin, payroll_admin) lists all employees; `q` is a case-insensitive match on name, email, job title and employee number.
      `GET /employees/me` (any role) returns the caller's own record via `okta_user_id`.
      `GET /employees/:id` (hr_admin, payroll_admin, or employee whose record it is): the view is shaped per role. HR and payroll get pay fields (salary, bank account, tax ID); the employee view omits them entirely, not null.
      `GET /employees/:id/history` (hr_admin only; payroll_admin and employee get 403).
      `POST /employees` (hr_admin): 400 when `departmentId` is missing or unknown, 409 `duplicate_employee` (body carries the existing record id) when the email is taken, with no write to the existing row; `managerId` optional.
      `PATCH /employees/:id` (hr_admin): 409 `record_left` when status is left; otherwise it updates the fields and, in the same transaction, writes one `employee_changes` row per changed department or manager holding the previous value. Changing the manager or department replaces it, so only one of each is ever stored.
      `GET /departments` (hr_admin, payroll_admin) feeds the filter and form dropdown.
      DTOs use `class-validator`.
    files:
      - apps/api/src/app.module.ts
      - apps/api/src/employees/employees.module.ts
      - apps/api/src/employees/employees.controller.ts
      - apps/api/src/employees/employees.service.ts
      - apps/api/src/employees/employee.views.ts
      - apps/api/src/employees/dto/create-employee.dto.ts
      - apps/api/src/employees/dto/update-employee.dto.ts
      - apps/api/src/employees/departments.controller.ts
      - apps/api/src/main.ts
    rationale: |
      `apps/worker/src/main.ts` imports `AppModule` from its own `apps/worker/src/app.module.ts`, not from the API, so the API `AppModule` change does not affect it; the Payroll Worker is unchanged. Likewise `apps/api/src/main.ts` only gains a global ValidationPipe and the existing health route stays public.
      Covers ACs 1-24 on the server: the role matrix, validation, the uniqueness and left-record rules, and history capture. Server-side shaping, not UI hiding, is what keeps pay data from an employee (AC 24) and history from payroll (AC 14).
  - description: |
      Web foundation. Load the design system once in the entry stylesheet: `@import "../design/tokens.css";` and `@import "../design/prototype-utils.css";` after `@import "tailwindcss";` in `src/index.css` (the app does not load tokens today; `index.css` holds only the tailwind import and `main.tsx:3` imports it). That stylesheet defines the classes the prototype uses (.page, .page-header, .toolbar, .table, .badge, .card, .alert, .field, .input, .btn, .skeleton, .empty-state, .field-error, .avatar, .cluster, .stack). Add the `.kv`, `.rec-head`, `.empno`, `.row-link` and `.grid-form` helpers from the prototype's own inline style to `src/index.css`, written on tokens only. Add `react-router-dom` with routes `/employees`, `/employees/new`, `/employees/:id`, `/employees/:id/edit`, `/me`, a typed `apiClient` and a session hook exposing the role from the Okta token. Change `App.tsx` to render the routes in a shell with breadcrumb `Settings / Employees`.
    files:
      - apps/web/package.json
      - apps/web/src/index.css
      - apps/web/src/App.tsx
      - apps/web/src/main.tsx
      - apps/web/src/api/client.ts
      - apps/web/src/auth/session.ts
    rationale: |
      Required by the design-loading rule. The prototype puts Employees under Settings in the sidebar because a new top-level section is a shell change, so no sidebar entry is added.
  - description: |
      Employees list screen (template `table`; icons `plus`, `search`, `filter`; tokens `--space-*`, `--density-row-height`, `--color-fg-muted`, `--color-fg-faint`). Page header "Employees" with a `New employee` primary button (icon `plus`) shown only to hr_admin (AC 7). Toolbar with a "Search employees" input and "Department" select with "All departments", plus a polite live region "N employees". Table columns: Employee (avatar initials, name link, mono employee number), Job title, Department, Manager ("None" faint), Status badge (Left as neutral badge, Active as success). Rows for left employees use muted text. States: loading (five `.skeleton` rows), empty ("No employee records yet" with a New employee button, HR only), no match ("No employees match" with "Clear filters"), error (danger alert "We couldn't load the employee list." with "Try again"). Payroll admins see an info alert "Employee records are read-only for you." Filter and search are sent to the API as query params, with the search debounced.
    files:
      - apps/web/src/employees/EmployeeListPage.tsx
      - apps/web/src/employees/EmployeeListPage.test.tsx
    rationale: |
      Design screen "Employees"; ACs 19-22 and 7.
  - description: |
      Employee record screen (template `split`; tokens as above plus `--color-primary-text`). Header with avatar, name, mono employee number, status badge, and `Edit record` only for hr_admin when the record is not left (AC 7, 10). Cards: "Employment details" (job title, employment type, start date, end date when left, work email) and "Department and manager" (exactly one Department row; Manager row omitted when there is none, AC 18). The "Pay and tax" card (salary, bank account, tax ID) shows only when the payload has pay fields (HR, payroll). The "Change history" card (Changed, Field, Previous value, New value, Changed by) is rendered only for hr_admin, which fetches `/history`. Banners: left (warning), payroll (info), own record (info). States: loading (skeletons), not-found (empty-state "We couldn't find that employee record" with "Back to employees"). The `/me` route renders the same page for the employee role.
    files:
      - apps/web/src/employees/EmployeeRecordPage.tsx
      - apps/web/src/employees/EmployeeRecordPage.test.tsx
    rationale: |
      Design screen "Employee record"; ACs 2, 4-14, 17, 18, 23, 24.
  - description: |
      Employee form screen (template `form`; shared by create and edit). Cards: Personal and contact (full name, work email), Employment (job title, employment type, start date), Department and manager. Department is a required select ("Choose a department" placeholder) with a `.field-error` beside it; manager is an optional select whose first option is "No manager" and which lists only active employees other than the one being edited. Buttons "Create record" or "Save changes", and "Cancel". Failed-save alerts: no department (danger "The record wasn't saved. Choose a department..."), duplicate (danger alert with the existing employee's number and an "Open existing record" link, plus the field-error on the email). Left record: edit route shows the warning alert "This record can't be edited" with a "View record" button and no form. Success shows a toast ("Employee record created" or "Changes saved") and navigates to the record. A non-HR user who opens the route is redirected to the list.
    files:
      - apps/web/src/employees/EmployeeFormPage.tsx
      - apps/web/src/employees/EmployeeFormPage.test.tsx
    rationale: |
      Design screen "Employee form"; ACs 1-3, 10-12, 15-17.
tests:
  - |
    API service, AC 1 and 17: create saves with a department and manager, and also with no manager.
    ```ts
    const created = await service.create(hr, { ...base, departmentId: 'd1', managerId: 'm1' });
    expect(await repo.findById(created.id)).toMatchObject({ departmentId: 'd1', managerId: 'm1' });
    const noMgr = await service.create(hr, { ...base2, departmentId: 'd1' });
    expect(noMgr.managerId).toBeNull();
    ```
  - |
    API service, AC 3: no department is rejected and nothing is stored.
    ```ts
    await expect(service.create(hr, { ...base, departmentId: undefined as any })).rejects.toBeInstanceOf(BadRequestException);
    expect(await repo.count()).toBe(0);
    ```
    Controller e2e: `POST /employees` with a missing department returns 400 through the ValidationPipe.
  - |
    API service, AC 2, 11, 12: edit persists and a re-read shows only the new department and manager.
    ```ts
    await service.update(hr, id, { managerId: 'B', departmentId: 'Y' });
    const view = await service.get(hr, id);
    expect(view.manager).toEqual({ id: 'B', name: 'Bea' });
    expect(view.department).toEqual({ id: 'Y', name: 'Sales' });
    ```
  - |
    API service, AC 4 and 5: the view has a single department object and a single manager object, not arrays.
    ```ts
    expect(Array.isArray(view.department)).toBe(false);
    expect(Array.isArray(view.manager)).toBe(false);
    ```
  - |
    API controller e2e, AC 6, 8, 19, 20: payroll and HR both get 200 with details, the list returns every seeded employee, and a fake repo holds three.
    ```ts
    await request(app.getHttpServer()).get('/employees').set(auth('payroll_admin')).expect(200).expect(r => expect(r.body).toHaveLength(3));
    ```
  - |
    API controller e2e, AC 7 and 14 on the server: payroll cannot write, and cannot read history.
    ```ts
    await request(app.getHttpServer()).post('/employees').set(auth('payroll_admin')).send(body).expect(403);
    await request(app.getHttpServer()).patch(`/employees/${id}`).set(auth('payroll_admin')).send({ jobTitle: 'x' }).expect(403);
    await request(app.getHttpServer()).get(`/employees/${id}/history`).set(auth('payroll_admin')).expect(403);
    ```
  - |
    API service, AC 9 and 10: a left record reports status left and edits are refused without a change.
    ```ts
    expect((await service.get(hr, leftId)).status).toBe('left');
    await expect(service.update(hr, leftId, { jobTitle: 'x' })).rejects.toBeInstanceOf(ConflictException);
    expect((await repo.findById(leftId)).jobTitle).toBe('Account executive');
    ```
  - |
    API service, AC 13: a manager and department change writes history rows with the previous values.
    ```ts
    await service.update(hr, id, { managerId: 'B', departmentId: 'Y' });
    const h = await service.history(hr, id);
    expect(h).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'department', previousValue: 'X' }),
      expect.objectContaining({ field: 'manager', previousValue: 'A' }),
    ]));
    ```
  - |
    API service, AC 15 and 16: a second record for the same email is a 409 and the existing row is untouched.
    ```ts
    const before = await repo.findById(first.id);
    await expect(service.create(hr, { ...base, jobTitle: 'Other' })).rejects.toBeInstanceOf(ConflictException);
    expect(await repo.findById(first.id)).toEqual(before);
    expect(await repo.count()).toBe(1);
    ```
  - |
    API service, AC 21 and 22: department filter and search narrow the list.
    ```ts
    expect((await service.list(hr, { department: 'eng' })).every(e => e.department.id === 'eng')).toBe(true);
    expect((await service.list(hr, { q: 'priya' })).map(e => e.fullName)).toEqual(['Priya Nair']);
    ```
  - |
    API controller e2e, AC 23 and 24: the employee sees job title and employment type of their own record, never pay fields, and cannot read another record.
    ```ts
    const res = await request(app.getHttpServer()).get('/employees/me').set(auth('employee', { sub: 'okta-1' })).expect(200);
    expect(res.body).toMatchObject({ jobTitle: 'Engineer', employmentType: 'full_time' });
    expect(res.body).not.toHaveProperty('salary');
    expect(res.body).not.toHaveProperty('bankAccount');
    expect(res.body).not.toHaveProperty('taxId');
    await request(app.getHttpServer()).get(`/employees/${otherId}`).set(auth('employee', { sub: 'okta-1' })).expect(403);
    ```
  - |
    Postgres repository integration test (runs only when `TEST_DATABASE_URL` is set; skipped otherwise, so the default `npm test` does not need a database): the migration applies, a row of tenant A is not visible under tenant B (RLS), and a duplicate email violates the unique index.
    ```ts
    await withTenant('B', c => expect(c.query('select * from employees')).resolves.toMatchObject({ rowCount: 0 }));
    ```
  - |
    Web list, AC 19-22 and 7: rows render, filter and search send query params, and a payroll admin sees no New employee control.
    ```tsx
    await user.selectOptions(screen.getByLabelText('Department'), 'Engineering');
    expect(api.listEmployees).toHaveBeenLastCalledWith({ department: 'eng', q: '' });
    expect(screen.queryByRole('button', { name: /new employee/i })).not.toBeInTheDocument();
    ```
    Also loading shows skeletons, empty shows "No employee records yet", and error shows "We couldn't load the employee list."
  - |
    Web record, AC 4-9, 14, 18, 23, 24: one Department and one Manager row; no Manager row without a manager; Left badge; no Edit record for left or payroll; History card only for HR; Pay card absent for an employee.
    ```tsx
    expect(screen.getAllByText('Department')).toHaveLength(1);
    expect(screen.queryByText('Manager')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /edit record/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Change history')).not.toBeInTheDocument();
    expect(screen.queryByText('Salary')).not.toBeInTheDocument();
    ```
  - |
    Web form, AC 1-3, 10-12, 15-17: save with no department shows the field-error and does not call the API; a 409 shows the duplicate alert with the existing number; no manager is sent as null; the left-record edit route shows "This record can't be edited" and no form.
    ```tsx
    await user.click(screen.getByRole('button', { name: 'Create record' }));
    expect(api.createEmployee).not.toHaveBeenCalled();
    expect(screen.getByText(/choose a department/i)).toBeInTheDocument();
    ```
  - |
    Playwright e2e in `apps/web/e2e/employees.spec.ts` against a stubbed API route: HR creates an employee, sees them in the list, filters by department and searches by name.
assumptions_or_open_questions:
  - |
    Authentication is not built yet: the API has no JWT validation and the web app has no Okta sign-in. This plan adds only the JWT guard and role claims needed here and a minimal session hook in the web app. The Okta sign-in flow (authorization code with PKCE) and the exact claim names (`roles`, `tenant_id`) are assumed; if a separate auth story is planned, the guard here should be replaced by it.
  - |
    Q3, the exact field list, is still open. The plan uses the design's fields (name, work email, job title, employment type, start date, end date, department, manager) plus salary, bank account and tax ID. Salary has no currency, as in the design. Bank and tax IDs are stored as given. Masking them to "ending 4821" and encrypting them at rest are not decided here.
  - |
    The employee identity that decides "second record for the same person" is the work email, unique per tenant and case-insensitive. If a different identifier such as a national ID is meant, the unique key changes.
  - |
    Nothing in the acceptance criteria says how a record becomes "left". This plan builds the closed behaviour (display, edit refused) but no control to mark someone as left, since the design has none. Left records exist only when data is loaded directly. A follow-up story is needed.
  - |
    Departments: no acceptance criterion creates them, but department is required. This plan reads departments from a table and adds no screen to manage them. Production needs them loaded before HR can create anyone.
  - |
    Open from the epic: whether the system starts empty or needs a migration from spreadsheets, how long records of former employees are kept, and whether an audit trail beyond department and manager history is kept. This plan assumes an empty start, no retention rule or purge, and history of only department and manager changes (AC 13). "Changed by" shows the HR admin's name and is stored as the Okta `sub`.
  - |
    The design's sample people, departments and history rows are the prototype's inventions and are not used as fixtures in production code.
decisions:
  - decision: Shape the employee view on the server per role and expose change history on a separate HR-only endpoint.
    rationale: Hiding fields in the UI would still leak salary, bank and tax IDs to employees (AC 24) and history to payroll (AC 14); ADR-0002 puts access control in the API.
    alternatives:
      - One endpoint returning everything, with the UI hiding fields
      - Null out the restricted fields instead of omitting them
    durable: true
    evidence:
      - apps/api/src/employees/employee.views.ts
      - apps/api/src/employees/employees.controller.ts
    scope: api
    status: follows
    follows_adr:
      - ADR-0002
  - decision: Use the `pg` driver with SQL migration files and a repository abstract class, with the tenant set by `set_config` in each transaction.
    rationale: PostgreSQL is the confirmed database; the project has no ORM yet and a thin driver keeps RLS explicit and the service testable with an in-memory fake.
    alternatives:
      - TypeORM
      - Prisma
    durable: true
    evidence:
      - apps/api/src/database/tenant-context.ts
      - apps/api/migrations/001_employee_records.sql
    scope: api
    status: proposed
  - decision: Return 409 with `duplicate_employee` and `record_left` error codes for the duplicate and left-record cases.
    rationale: Both are conflicts with current state, and the form needs to tell them apart from a 400 validation error.
    alternatives:
      - 422 for both
    durable: false
    evidence: []
    scope: api
    status: proposed
  - decision: Add `react-router-dom` and keep the employee screens under `/employees` and `/me`, with no new sidebar entry.
    rationale: The app has no router yet; the design places Employees under Settings because a new top-level section is a shell change.
    alternatives:
      - Local state switching between screens
    durable: true
    evidence:
      - apps/web/src/App.tsx
    scope: web
    status: proposed
  - decision: Record department and manager changes as one history row per changed field, written in the same transaction as the update.
    rationale: Atomicity guarantees the history never disagrees with the record (AC 13).
    alternatives:
      - Snapshot the whole record on each save
    durable: false
    evidence: []
    scope: api
    status: proposed
open_questions:
  - question: Should this story add a minimal Okta JWT guard, or will the authentication story land first and this story build on it?
    options:
      - Add a minimal guard in this story
      - Wait for a separate auth story
    recommendation: Add a minimal guard in this story
    rationale: Nothing in the repository validates tokens today and the role rules cannot be tested or enforced without one; it is isolated in apps/api/src/auth and easy to replace.
    durable: true
  - question: How do departments get created, given that department is required and no acceptance criterion covers it?
    options:
      - Load them with a seed script outside the app
      - Add HR admin screens for departments in this story
      - Split into a follow-up story
    recommendation: Load them with a seed script outside the app
    rationale: Keeps this story to the acceptance criteria; a department management screen is a separate piece of work.
    durable: true
estimated_points: 8
package_dependencies:
  - name: pg
    version: ^8.13.0
    ecosystem: npm
    rationale: PostgreSQL driver for the employees repository.
    component_id: comp_hr_payroll_api
  - name: "@types/pg"
    version: ^8.11.0
    ecosystem: npm
    rationale: Type definitions for pg.
    component_id: comp_hr_payroll_api
  - name: class-validator
    version: ^0.14.1
    ecosystem: npm
    rationale: DTO validation, including the required department.
    component_id: comp_hr_payroll_api
  - name: class-transformer
    version: ^0.5.1
    ecosystem: npm
    rationale: Required by the Nest ValidationPipe to build DTO instances.
    component_id: comp_hr_payroll_api
  - name: jose
    version: ^5.9.0
    ecosystem: npm
    rationale: Verify Okta-issued JWTs against the issuer JWKS (ADR-0010).
    component_id: comp_hr_payroll_api
  - name: react-router-dom
    version: ^7.1.0
    ecosystem: npm
    rationale: Routing between the list, record and form screens.
    component_id: comp_web_app
  - name: "@testing-library/user-event"
    version: ^14.5.0
    ecosystem: npm
    rationale: Drive the filter, search and form interactions in web tests.
    component_id: comp_web_app
notes: |
  ### Data & rollout

  - **Existing data**: None exists. The migration only creates new tables (departments, employees, employee_changes); no existing table is altered. `employees.department_id` is NOT NULL, `manager_id` is nullable, and the unique index on (tenant_id, lower(work_email)) applies to an empty table.
  - **Backfill / seed**: No backfill. Departments must be loaded before HR can create employees (see the open question). A seed script, if added, must use `insert ... on conflict do nothing` so it can be re-run.
  - **Settings**: The API needs `DATABASE_URL`, `OKTA_ISSUER` and `OKTA_AUDIENCE`, with no defaults; the API fails fast at start-up when any is unset. They are documented in `apps/api/.env.example`. `TEST_DATABASE_URL` is optional and enables the Postgres integration test. The web app needs `VITE_API_BASE_URL`, documented in `apps/web/.env.example`.
  - **Provisioning**: A PostgreSQL database with a non-superuser application role (superusers bypass RLS), the Okta application and API audience, and an Okta role claim mapping users to hr_admin, payroll_admin and employee, plus a tenant claim.
  - **Order and rollback**: Run `apps/api/migrations/001_employee_records.sql` before deploying the new API. Rollback: deploy the previous API version; the new tables are unused and can be left in place, or dropped with the down section at the bottom of the same file.

  Because the new tables are created empty, no existing-rows test is needed.

  ### Files and layering

  ```mermaid
  flowchart TD
    Web[web: Employee pages] -->|HTTP via apiClient| Ctl[EmployeesController]
    Ctl --> Guard[JwtAuthGuard and RolesGuard]
    Ctl --> Svc[EmployeesService]
    Svc --> Repo[EmployeesRepository]
    Repo --> PG[(PostgreSQL with RLS)]
    Mod[AppModule] --> Ctl
    Mod --> Health[HealthController]
    classDef touched fill:#f96,color:#000
    class Web,Ctl,Guard,Svc,Repo,Mod touched
  ```

  The Web App never reads data except through the API (ADR-0001, ADR-0002). The Payroll Worker is not touched.

  ### Design citations

  Read from the prototype `TEST-09-12-STORY-017-design-handoff.html`: three screens (Employees as `table`, Employee record as `split`, Employee form as `form`), the states listed in `design-pack.json`, and the class names above. The design pack has no element or component annotations (its `elements` and `components` maps are empty), so component names come from the prototype's class names and map to the stylesheet `prototype-utils.css` by reading it. The prototype defines `.kv`, `.rec-head`, `.empno`, `.row-link`, `.grid-form` and `[data-toast]` inline, so the plan redefines them in `index.css` on tokens. The prototype's toast uses `bottom: 56px`, a raw pixel value; use `--space-*` instead.

  Prototype and acceptance criteria agree, with one gap: the prototype lets a person with the role "employee" see only job title and employment type plus department and manager, which satisfies AC 23 and 24. The prototype also shows the work email to employees; that is not in the epic decision (only job title and employment type are visible to the employee), so the employee view API omits it. The prototype's employee state therefore differs slightly from the decision, and the decision wins.
review_focus: |
  In scope: the employees API module (list, view, create, edit, history, departments), the Postgres migration with RLS, the role guard, and the three web screens with their states. Out of scope: Okta sign-in flow, marking someone as left, department management, retention and audit beyond department and manager history. Riskiest areas are the per-role shaping of the view (pay fields and history must never reach the wrong role) and the tenant and RLS handling in the repository. The employee view deliberately omits work email to follow the settled field-visibility decision, even though the prototype shows it.
