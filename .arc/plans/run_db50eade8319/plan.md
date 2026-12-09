summary: |
  Build the flat "Departments" maintenance feature end to end. HR admins add, rename and delete departments; payroll admins see the same list read-only. The HR Payroll API (NestJS) gets a tenant-scoped PostgreSQL `departments` table (row-level security, case-insensitive unique name per tenant), role-guarded REST endpoints (GET/POST/PATCH/DELETE) and server-side validation (blank name, duplicate name, no delete while employees are assigned). The Web App (React/Vite/Tailwind) gets the approved "Departments" screen (table template, inline add/rename form with a single name field and no parent control, delete confirmation modal, loading/empty/error/payroll-read-only states) styled only with the design tokens. Nothing in the repo today has a database, authentication or employees, so the plan also adds the minimum of each that this story needs (see decisions and open questions).
scope:
  - description: |
      Load the design system in the web app: add to `apps/web/src/index.css`, after `@import "tailwindcss";`, imports of `../design/tokens.css` and `../design/prototype-utils.css`. The latter defines every class the approved prototype uses that is not prototype-local (`.btn`, `.btn-primary/-secondary/-danger/-sm`, `.field`, `.input`, `.field-hint`, `.field-error`, `.card`, `.card-flush`, `.page`, `.page-header`, `.page-title`, `.page-body`, `.toolbar`, `.toolbar-spacer`, `.stack`, `.cluster`, `.text-muted`, `.text-xl`). Nothing currently imports the tokens (`index.css` is only `@import "tailwindcss"`; `main.tsx` imports `./index.css`). The prototype-local rules (`.crumb`, `.table-wrap`, `.skel-row`, `.dept-name`, `.row-actions`, `.form-panel`, `th.col-actions`, toast) are re-declared in `apps/web/src/departments/departments.css` on the same tokens (copied from the prototype's `<style>`; no literals).
    files:
      - apps/web/src/index.css
      - apps/web/src/departments/departments.css
    rationale: |
      The app does not load the tokens yet; a one-time import is required before any UI step. Classes `.table`, `.alert`, `.alert-info`, `.alert-danger`, `.badge`, `.empty-state`, `.skeleton`, `.modal`, `.backdrop` must be confirmed present in prototype-utils.css by the implementer; any missing one is defined in departments.css on tokens only.
  - description: |
      API data layer. SQL migration `0001_departments.sql` creates `departments(id uuid pk default gen_random_uuid(), tenant_id uuid not null, name text not null check (btrim(name) <> ''), created_at timestamptz default now())` with `create unique index on departments (tenant_id, lower(name))`, `enable row level security` and a policy `tenant_id = current_setting('app.tenant_id')::uuid` (ADR-0015). It also creates the minimal `employees(id uuid pk, tenant_id uuid not null, department_id uuid references departments(id) on delete restrict)` with the same RLS, so "has employees" is real data and the database itself refuses deleting an assigned department; the employee-records story adds its own columns with ALTER TABLE. `DbService` wraps a `pg` Pool and exposes `withTenant<T>(tenantId: string, fn: (client: PoolClient) => Promise<T>): Promise<T>` which opens a transaction and runs `select set_config('app.tenant_id', $1, true)` before any query. `migrate.ts` applies the `.sql` files in order, recorded in a `schema_migrations` table (idempotent), run via `npm run migrate`.
    files:
      - apps/api/migrations/0001_departments.sql
      - apps/api/src/db/db.service.ts
      - apps/api/src/db/db.module.ts
      - apps/api/src/db/migrate.ts
      - apps/api/package.json
      - apps/api/.env.example
    rationale: |
      ADR-0015 requires tenant id and RLS on every tenant-owned table and the tenant set before any query; ADR-0002 routes all data access through the API.
  - description: |
      API auth and roles. `JwtAuthGuard` validates the Okta-issued bearer JWT (ADR-0005, ADR-0010) with `jose` (`createRemoteJWKSet` from `OKTA_ISSUER`, audience `OKTA_AUDIENCE`) and sets `req.principal = { userId, tenantId, role }` from claims `sub`, `tenant_id` and `role` (`hr_admin` | `payroll_admin`). `@Roles(...roles)` decorator plus `RolesGuard` reject others with 403. Signature: `export const Roles = (...roles: Role[]) => SetMetadata('roles', roles)`.
    files:
      - apps/api/src/auth/auth.module.ts
      - apps/api/src/auth/jwt-auth.guard.ts
      - apps/api/src/auth/roles.decorator.ts
      - apps/api/src/auth/roles.guard.ts
      - apps/api/src/auth/principal.ts
    rationale: |
      ADR-0002 requires the API to enforce role-based access; no auth code exists in the repo yet. Claim names are an assumption (open question).
  - description: |
      Departments API. `DepartmentsController` at `/departments`: `GET /` (roles hr_admin, payroll_admin) returns `{ departments: { id, name, employeeCount }[], canManage: boolean }` sorted by name (case-insensitive); `POST /` body `{ name }`, `PATCH /:id` body `{ name }`, `DELETE /:id` (hr_admin only). `DepartmentsService` trims the name, rejects blank with 400 `{ field: 'name', code: 'blank', message }`, rejects a case-insensitive duplicate (excluding the department being renamed) with 409 `{ field: 'name', code: 'duplicate', message }`, refuses delete with 409 `{ code: 'has_employees' }` when `employeeCount > 0` and 404 for an unknown id. Duplicates are also guarded by the unique index (23505 mapped to the same 409). There is no parent field anywhere in the DTOs or table (flat list); unknown body properties are rejected with a whitelisting ValidationPipe-free manual check in the service (only `name` is read). Repository interface `DepartmentsRepository { list(); create(name); rename(id, name); remove(id); }` with `PgDepartmentsRepository` (via `DbService.withTenant`) so the service is unit-tested with a fake.
    files:
      - apps/api/src/departments/departments.controller.ts
      - apps/api/src/departments/departments.service.ts
      - apps/api/src/departments/departments.repository.ts
      - apps/api/src/departments/pg-departments.repository.ts
      - apps/api/src/departments/departments.module.ts
      - apps/api/src/app.module.ts
    rationale: |
      Serves ACs 1, 2, 5-14 from real storage instead of the prototype's sample data. Unchanged and why - apps/api/src/main.ts only calls NestFactory.create(AppModule) and listens, so it picks up the added modules without edits (it keeps no global prefix; the web proxy strips /api). apps/worker/src/main.ts imports the worker's own AppModule in apps/worker/src/app.module.ts, a different file from the API's app.module.ts, so it is unaffected.
  - description: |
      Web data client and page. `src/departments/api.ts` exposes `listDepartments(): Promise<{ departments: Department[]; canManage: boolean }>`, `createDepartment(name)`, `renameDepartment(id, name)`, `deleteDepartment(id)`; failures throw `ApiError { status, code, field? }`. The bearer token comes from an injected `getAccessToken: () => Promise<string>` (Okta sign-in itself is not part of this story). `DepartmentsPage` follows the prototype screen "Departments" (template `table`): breadcrumb "Settings / Departments", `h1.page-title` "Departments", muted description "The flat list of departments employees are assigned to.", toolbar with a live-region count ("7 departments") and, for HR only, a primary "Add department" button with the `plus` icon. States: loading (five `.skeleton.skel-row` blocks, `aria-busy`), empty (`.empty-state` "No departments yet" with the same add button for HR), error (`.alert.alert-danger role=alert` "We couldn't load the departments." with a "Try again" secondary button that refetches), payroll (`canManage=false`: `.alert.alert-info` "You are signed in as a payroll admin. The department list is read-only for you.", table without the Actions column). Table `.table` in `.table-wrap.card.card-flush`: columns Department, Employees ("No employees" / "1 employee" / "n employees") and, for HR, Actions: secondary small "Rename" button (aria-label "Rename {name}"), a secondary small "Delete" button with the `trash` icon (aria-label "Delete {name}") only when `employeeCount === 0`, otherwise muted text "Has employees, can't be deleted". `DepartmentForm` is the inline `.card.form-panel` above the table with one `Department name` input, hint "Departments are one flat list, so there is no parent to choose.", `.field-error` (role=alert, `aria-invalid` on the input) next to the field, submit "Add department" / "Save name", "Cancel"; heading "Add department" or "Rename {name}". Client-side blank check shows "Enter a department name. A department can't be added without one."; server 409 duplicate shows "A department named “X” already exists. {Y keeps its current name. }Choose a different name." and the list is left unchanged. The submit button shows "Saving…" while pending. `DeleteDepartmentDialog` is the `.modal` + `.backdrop` (role=dialog, aria-modal, labelled) "Delete department": "Delete “X”? It has no employees, so no employee record changes. This can't be undone." with `btn-danger` "Delete department" and secondary "Keep department". A `.toast`-style status message confirms: "Department “X” added", "Department renamed to “X”", "Department “X” deleted". Icons only `plus` and `trash` from `apps/web/design/icons.svg` (inline the sprite once in `index.html` or a small `Icon` component that wraps it). `App.tsx` renders the page inside the existing single-page entry (no router: it has none today). Add a Vite dev proxy `/api` to the API in `vite.config.ts`.
    files:
      - apps/web/src/departments/api.ts
      - apps/web/src/departments/DepartmentsPage.tsx
      - apps/web/src/departments/DepartmentsTable.tsx
      - apps/web/src/departments/DepartmentForm.tsx
      - apps/web/src/departments/DeleteDepartmentDialog.tsx
      - apps/web/src/departments/Icon.tsx
      - apps/web/src/App.tsx
      - apps/web/vite.config.ts
      - apps/web/index.html
    rationale: |
      Builds the approved Departments screen. Tokens used: --color-fg, --color-fg-muted, --color-bg, --color-danger-text, --space-1/2, --density-gap, --density-row-height, --radius-md, --shadow-3, --z-toast, --container-sm, --font-weight-medium, --icon-size-md. The prototype's 28px-high row buttons on phone are flagged advisory by its review (under 36px); use the default `.btn` height (`--control-height-md`) for Rename/Delete rather than `.btn-sm` on narrow screens to meet the guideline touch target.
tests:
  - |
    AC1 (api, jest) apps/api/src/departments/departments.service.spec.ts — written first, fails until the service exists:
    ```ts
    const created = await service.create('Engineering');
    expect(created.name).toBe('Engineering');
    expect((await service.list()).map((d) => d.name)).toContain('Engineering');
    ```
    Web (vitest) DepartmentsPage.test.tsx: submitting "Legal" in the add form calls createDepartment and `expect(await screen.findByText('Legal')).toBeInTheDocument()`.
  - |
    AC2 (api + web): `await service.rename(id, 'People ops'); expect((await service.list()).find((d) => d.id === id)?.name).toBe('People ops');` Web: clicking "Rename Sales", changing the field to "Revenue" and clicking "Save name" shows "Revenue" in the table and the toast "Department renamed to “Revenue”".
  - |
    AC3 (web): after clicking "Add department", `expect(screen.queryByLabelText(/parent/i)).not.toBeInTheDocument(); expect(screen.queryByRole('combobox')).not.toBeInTheDocument(); expect(screen.getAllByRole('textbox')).toHaveLength(1);`. API: `expect(await service.create('X')).not.toHaveProperty('parentId')`.
  - |
    AC4 (web): after clicking "Rename Sales" the same three assertions as AC3 hold, with the field's value `Sales`.
  - |
    AC5 (web + api): with `canManage: false` — `expect(screen.queryByRole('button', { name: /add department/i })).toBeNull(); expect(screen.queryByRole('button', { name: /^rename/i })).toBeNull();`. API roles.guard.spec.ts / departments.controller.spec.ts: a `payroll_admin` principal on POST, PATCH and DELETE gets `ForbiddenException` (403); an unauthenticated request gets 401.
  - |
    AC6 (api + web): `await expect(service.create('   ')).rejects.toMatchObject({ status: 400 }); expect(await service.list()).toHaveLength(before);` Web: submitting the blank form makes no call: `expect(createDepartment).not.toHaveBeenCalled()` and the table row count is unchanged.
  - |
    AC7 (web): `expect(screen.getByRole('alert')).toHaveTextContent("Enter a department name.");` and `expect(screen.getByLabelText('Department name')).toHaveAttribute('aria-invalid', 'true');` API: the 400 body is `{ field: 'name', code: 'blank' }`.
  - |
    AC8 (api): with Finance existing, `await expect(service.create(' finance ')).rejects.toMatchObject({ status: 409 }); expect((await service.list()).filter((d) => d.name.toLowerCase() === 'finance')).toHaveLength(1);` Web: the table still has one "Finance" row after the 409.
  - |
    AC9 (web): the form shows `expect(screen.getByRole('alert')).toHaveTextContent('A department named “Finance” already exists.')` next to the Department name field; API 409 body `{ field: 'name', code: 'duplicate' }`.
  - |
    AC10 (api + web): with X and Y existing, `await expect(service.rename(yId, 'X')).rejects.toMatchObject({ status: 409 }); expect((await service.list()).find((d) => d.id === yId)?.name).toBe('Y');` Web: after renaming Sales to Finance the table still shows "Sales", and the message says "Sales keeps its current name."; renaming a department to its own name or a different case of it succeeds.
  - |
    AC11 (web): for a row with `employeeCount: 0`, `expect(screen.getByRole('button', { name: 'Delete Facilities' })).toBeInTheDocument();`
  - |
    AC12 (web + api e2e): `expect(screen.queryByRole('button', { name: 'Delete Engineering' })).toBeNull(); expect(screen.getByText("Has employees, can't be deleted")).toBeInTheDocument();` API e2e against Postgres: with an employee row assigned, `DELETE /departments/:id` returns 409 `{ code: 'has_employees' }` and the department is still listed.
  - |
    AC13 (api + web): `await service.remove(emptyId); expect((await service.list()).some((d) => d.id === emptyId)).toBe(false);` Web: click "Delete Facilities", confirm "Delete department" in the dialog, `await waitFor(() => expect(screen.queryByText('Facilities')).toBeNull())`; "Keep department" closes the dialog and keeps the row.
  - |
    AC14 (api + web): payroll_admin `GET /departments` returns every department: `expect(res.body.departments).toHaveLength(7); expect(res.body.canManage).toBe(false);` Web: payroll state renders all seven names and the "7 departments" count.
  - |
    Data layer (api e2e, `npm run test:e2e`, needs DATABASE_URL_TEST): migration applies twice without error (idempotent); a second tenant cannot read or rename the first tenant's departments through `withTenant` (RLS); the unique index rejects `Finance` vs `finance` in one tenant but allows it across tenants. Web states: loading shows five `.skeleton` blocks with `aria-busy="true"`; empty shows "No departments yet" with an "Add department" button for HR; error shows "We couldn't load the departments." and "Try again" refetches.
assumptions_or_open_questions:
  - |
    Sign-in and the Okta OIDC flow in the Web App do not exist in the repository (only a placeholder App.tsx). This plan injects `getAccessToken` into the page and validates JWTs in the API, but a real sign-in screen is not planned here.
  - |
    Okta token claim names (`tenant_id`, `role` with values `hr_admin` / `payroll_admin`) and the env vars `OKTA_ISSUER`, `OKTA_AUDIENCE` are assumptions; confirm against the Okta setup.
  - |
    The prototype puts Departments under the "Settings" nav entry and a breadcrumb "Settings / Departments" (its own stated assumption, mirroring STORY-017). The repo has no app shell or router yet, so the page is rendered directly from App.tsx without the sidebar shell.
  - |
    Deferred project-wide questions (data migration into employee records, retention and audit trail of employee data) do not affect this story; departments start empty per tenant and no audit trail is written here.
  - |
    Deleted departments are hard-deleted with no undo (matching the prototype's "can't be undone" wording); no audit of who deleted what, per the open retention/audit question.
decisions:
  - decision: Compare department names case-insensitively after trimming, enforced by a unique index on (tenant_id, lower(name)).
    rationale: The prototype normalises names this way; the database constraint prevents races that an application-only check would miss.
    alternatives:
      - Case-sensitive comparison
      - Application-level check only
    durable: true
    evidence:
      - apps/api/migrations/0001_departments.sql
    scope: api
    status: proposed
  - decision: Compute employeeCount from the employees table and block deletion server-side (409 has_employees) as well as hiding the control.
    rationale: Hiding the control alone is not enforcement; ADR-0002 puts rules in the API.
    alternatives:
      - Hide the control in the UI only
    durable: false
    evidence: []
    scope: api
    status: follows
    follows_adr:
      - ADR-0002
  - decision: Set the tenant per request via set_config inside a transaction in DbService.withTenant and rely on RLS for isolation.
    rationale: Required by the tenant rule.
    alternatives: []
    durable: true
    evidence:
      - apps/api/src/db/db.service.ts
    scope: api
    status: follows
    follows_adr:
      - ADR-0015
  - decision: Return `canManage` in the GET /departments response so the UI shows management controls from the API's own role decision.
    rationale: The web app never decides permissions itself; the API remains the single enforcement point.
    alternatives:
      - Decode the JWT role in the web app
      - Separate GET /me endpoint
    durable: false
    evidence: []
    scope: api
    status: proposed
  - decision: Use `pg` with plain SQL migrations (a small runner) and `jose` for JWT validation.
    rationale: Smallest dependency footprint for PostgreSQL and Okta JWTs; no ORM choice is pinned by the stack.
    alternatives:
      - TypeORM or Prisma
      - passport-jwt
    durable: true
    evidence:
      - apps/api/package.json
    scope: api
    status: proposed
open_questions:
  - question: Should this story create a minimal `employees` table (id, tenant_id, department_id with ON DELETE RESTRICT) so "has employees" is real, or should it wait for the employee-records story?
    options:
      - Create the minimal employees table here
      - Count through a port that returns 0 until the employee story lands
    recommendation: Create the minimal employees table here
    rationale: ACs 11-13 need an employee count to be testable end to end; a port returning 0 would leave AC12 unverifiable. The employee-records story extends the table with ALTER TABLE, so conflict is small.
    durable: true
estimated_points: 8
package_dependencies:
  - name: pg
    version: ^8.13.0
    ecosystem: npm
    rationale: PostgreSQL client for the departments repository and migration runner.
    component_id: comp_hr_payroll_api
  - name: "@types/pg"
    version: ^8.11.0
    ecosystem: npm
    rationale: Type definitions for pg.
    component_id: comp_hr_payroll_api
  - name: jose
    version: ^5.9.0
    ecosystem: npm
    rationale: Validate Okta-issued JWTs against the issuer's JWKS in JwtAuthGuard.
    component_id: comp_hr_payroll_api
notes: |
  ### Data & rollout
  - **Existing data**: `departments` and `employees` are new tables, so no existing rows are touched; both carry `tenant_id` and RLS from creation. If an `employees` table already exists when this lands (STORY-017 or the employee story), the implementer drops the `create table employees` statement and only adds the missing `department_id` foreign key.
  - **Backfill / seed**: none; each tenant starts with no departments. `npm run migrate` is idempotent (tracked in `schema_migrations`).
  - **Settings**: `DATABASE_URL` (no default; the API refuses to start without it), `DATABASE_URL_TEST` (e2e only), `OKTA_ISSUER`, `OKTA_AUDIENCE`; documented in `apps/api/.env.example`.
  - **Provisioning**: a PostgreSQL database with a non-superuser application role (superusers bypass RLS) and Okta app configured to include `tenant_id` and `role` claims.
  - **Order and rollback**: run `npm run migrate` before deploying the API; the web app deploys after the API. Rollback: the new tables are unused by older code, so they are safe to leave in place; a `down` is `drop table departments cascade` only if no data matters.

  Design reading: the prototype is a single screen "Departments" with states default, payroll, add-blank, add-duplicate, rename-duplicate, loading, empty and error. Its sample data and fake 300 ms waits are not carried over. The design pack has no annotated elements or component map (coverage 0), so components map to prototype-utils.css classes directly. The prototype's modal for delete and toast follow the same classes.

  ```mermaid
  flowchart TD
    Page[DepartmentsPage] --> Client[departments api.ts]
    Client --> Ctl[DepartmentsController]
    Ctl --> JG[JwtAuthGuard]
    Ctl --> RG[RolesGuard]
    Ctl --> Svc[DepartmentsService]
    Svc --> Repo[PgDepartmentsRepository]
    Repo --> Db[DbService.withTenant]
    Db --> PG[(PostgreSQL RLS)]
    App[App.tsx] --> Page
    Css[index.css tokens] --> App
    classDef touched fill:#f96,color:#000
    class Page,Client,Ctl,JG,RG,Svc,Repo,Db,App,Css touched
  ```
review_focus: |
  IN: Departments list, add, rename, delete with the HR/payroll split, server-side validation and a minimal auth/DB foundation; OUT: employee assignment, reporting, Okta sign-in screen, app shell/router, audit trail. Riskiest areas are the tenant/RLS plumbing in DbService.withTenant and the JWT role guard, since neither exists yet and every later story will build on them. Deliberate: delete is blocked in both UI and API, names compare case-insensitively, and the plan creates a minimal employees table (open question) so AC11-13 are testable.
