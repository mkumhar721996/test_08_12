summary: |
  Add a "My team" screen where a signed-in manager sees only their direct reports (name, job title, employment type), excluding reports-of-reports, other managers' staff and employees marked as left, with an empty state when there are none. The repo today holds only a health endpoint and a placeholder React page: there is no employee table, no auth and no router, so the plan builds the thin vertical slice end to end. A tenant-scoped `employees` migration (ADR-0015) and a Postgres-backed directory in the HR Payroll API (ADR-0001/0002) feed `GET /team/direct-reports`, and a `MyTeamPage` in the Web App renders the approved `table` design with its default, empty, loading and error states. Direct reports are filtered in the query (`manager_id = current employee AND left_at IS NULL`), so the exclusion rules are enforced server-side and not by the screen.
scope:
  - description: |
      Migration creating the `employees` table with only the columns this story reads:
      `id uuid primary key`, `tenant_id uuid not null`, `full_name text not null`, `job_title text not null`,
      `employment_type text not null`, `manager_id uuid null references employees(id)`, `left_at timestamptz null`,
      `okta_subject text null unique` (links the signed-in identity to the employee row). Index on `(tenant_id, manager_id)`.
      Enable row-level security with a policy `tenant_id = current_setting('app.tenant_id')::uuid` (ADR-0015).
      Plain SQL file; down script drops the table.
    files:
      - apps/api/migrations/0001_employees.sql
      - apps/api/migrations/0001_employees.down.sql
    rationale: |
      No employee storage exists anywhere in the repo (searched apps/api, apps/worker, apps/web). Direct-report lookup needs a reporting line (`manager_id`) and a leaver marker (`left_at`).
  - description: |
      Port and service. `EmployeeDirectory` is an injectable abstract class so the service is unit-testable with a fake.
      ```ts
      export interface TeamMember { id: string; name: string; jobTitle: string; employmentType: string }
      export abstract class EmployeeDirectory {
        abstract findDirectReports(tenantId: string, managerOktaSubject: string): Promise<TeamMember[]>;
      }
      @Injectable() export class TeamService {
        constructor(private readonly directory: EmployeeDirectory) {}
        listDirectReports(principal: Principal): Promise<TeamMember[]>
      }
      ```
      Postgres adapter `PgEmployeeDirectory` runs inside a transaction that first does `select set_config('app.tenant_id', $1, true)`, then
      `select e.id, e.full_name as name, e.job_title, e.employment_type from employees e join employees m on m.id = e.manager_id where m.okta_subject = $2 and e.left_at is null order by e.full_name`.
      Only the direct `manager_id` link is joined, so reports of reports and other managers' staff cannot match.
    files:
      - apps/api/src/team/employee-directory.ts
      - apps/api/src/team/pg-employee-directory.ts
      - apps/api/src/team/team.service.ts
      - apps/api/src/team/team.service.spec.ts
    rationale: |
      Keeps the filtering rule in one query, behind a port, and keeps SQL out of the controller (ADR-0002).
  - description: |
      Controller, guard and module. `GET /team/direct-reports` returns `{ "directReports": TeamMember[] }`.
      The route is guarded by `ManagerGuard`, which reads `request.principal` (`{ sub, tenantId, roles }`, populated by the Okta JWT validation of ADR-0010) and answers 403 unless `roles` includes `manager`; a missing principal is 401.
      No salary, bank or tax fields are ever selected. Register `TeamModule` in `AppModule`; add the `pg` dependency and a `DATABASE_URL` provider for the connection pool.
    files:
      - apps/api/src/team/team.controller.ts
      - apps/api/src/team/manager.guard.ts
      - apps/api/src/team/team.module.ts
      - apps/api/src/team/team.controller.spec.ts
      - apps/api/src/app.module.ts
      - apps/api/package.json
    rationale: |
      ADR-0001/0002 require the Web App to reach HR data only via the API, which enforces role-based access.
      Other users of `AppModule` stay correct without edits: `apps/api/src/main.ts` only calls `NestFactory.create(AppModule)` and just gets one more controller; `apps/worker/src/main.ts` imports the worker's own `./app.module`, a different file, so it is unaffected. The `pg` Pool is created lazily (no connection at boot), so the existing health e2e test still boots with no `DATABASE_URL`.
  - description: |
      Load the design system in the Web App: add `@import "../design/tokens.css";` and `@import "../design/prototype-utils.css";` after `@import "tailwindcss";` in `index.css`.
      `prototype-utils.css` is the only stylesheet that defines the classes the approved design uses (`.page`, `.page-header`, `.page-title`, `.page-body`, `.toolbar`, `.table-wrap`, `.table`, `.avatar`, `.badge`, `.alert`, `.alert-danger`, `.empty-state`, `.skeleton`, `.btn`, `.btn-secondary`, `.btn-sm`, `.text-muted`, `.text-xl`). Nothing loads it today (index.css contains only the tailwind import).
    files:
      - apps/web/src/index.css
    rationale: |
      Tokens and component classes must be loaded once, next to Tailwind, before any screen uses them.
  - description: |
      API client and screen. `fetchDirectReports(): Promise<TeamMember[]>` calls `GET /team/direct-reports` with the Okta bearer token and throws on a non-2xx response.
      `MyTeamPage` (`table` page template, inside `<main class="app-content">` with one `<h1 class="page-title">My team</h1>` and the sub-line "The people who report directly to you." in `.text-muted`):
      - breadcrumb "Settings / My team" (plain text, sidebar section Settings; no route exists yet), `--font-size-sm`, `--color-fg-muted`, `--space-1` below.
      - default: `.toolbar` with `<span role="status">` showing "2 direct reports" (singular "1 direct report"), then `.table-wrap > table.table[aria-label="Your direct reports"]` with columns Name, Job title, Employment type (`th scope="col"`); name cell is `.person` = decorative `.avatar` with two initials (`aria-hidden`) + `<strong>` name (`--font-weight-medium`); employment type in a `.badge`; then the scope note paragraph in `.text-muted`: "Only people who report directly to you are listed. People who report to your team members, employees of other managers and people who have left are not shown."
      - empty (AC 7): `.empty-state` with `<h2 class="text-xl">No direct reports assigned</h2>` and "No one reports to you yet. When HR assigns you as someone's manager, they appear here." The prototype's "Ask HR about your team" button only fires a toast; there is no endpoint behind it and the story names no such action, so it is left out.
      - loading: `section[aria-busy=true]` with three `.skeleton` rows of height `--density-row-height`, gap `--space-1`.
      - error: `.alert.alert-danger[role=alert]` "We couldn't load your team. Nothing has been changed. Check your connection and try again." with a `.btn.btn-secondary.btn-sm` "Try again" that refetches.
      Styling uses only tokens named in the design (`--color-fg-muted`, `--font-size-sm`/`-md`/`-xl`, `--font-weight-medium`, `--space-1`, `--space-2`, `--density-row-height`); no colour literals, no icons are drawn. Replace the placeholder `App` content so it renders `MyTeamPage` (no router exists; navigation shell belongs to a separate story). Update the existing placeholder test accordingly.
    files:
      - apps/web/src/api/team.ts
      - apps/web/src/team/MyTeamPage.tsx
      - apps/web/src/team/MyTeamPage.test.tsx
      - apps/web/src/App.tsx
      - apps/web/src/App.test.tsx
    rationale: |
      Builds the approved "My team" design with real data instead of the prototype's sample JSON.
tests:
  - |
    AC1 (api, team.service.spec.ts) write first. Fake directory returns two rows for the manager.
    `expect(await service.listDirectReports(principal)).toHaveLength(2)` and the names equal `['Amara Okafor', 'Tomasz Wieczorek']`.
  - |
    AC2, AC3, AC8 (api, pg-employee-directory.spec.ts, runs only when `TEST_DATABASE_URL` is set, otherwise `describe.skip` with a logged reason). Seed a tenant: manager M, reports A and B, C reporting to A, D reporting to another manager, E reporting to M with `left_at` set.
    `expect(names).toEqual(['A', 'B'])`; `expect(names).not.toContain('C')`, `not.toContain('D')`, `not.toContain('E')`. Also seed a second tenant with the same okta_subject-less manager name and assert it never leaks (RLS).
  - |
    AC4-AC6 (api, team.controller.spec.ts with supertest and `EmployeeDirectory` overridden by a fake). `GET /team/direct-reports` as a manager principal:
    `expect(res.body.directReports[0]).toEqual({ id: expect.any(String), name: 'Amara Okafor', jobTitle: 'Senior accountant', employmentType: 'Full-time, permanent' })`.
    Also `expect(res.status).toBe(403)` for a principal without the `manager` role and 401 without a principal; `expect(Object.keys(res.body.directReports[0])).not.toContain('salary')`.
  - |
    AC7 (api, same controller spec). Fake returns `[]`: `expect(res.status).toBe(200); expect(res.body).toEqual({ directReports: [] })`.
  - |
    AC1, AC4, AC5, AC6 (web, MyTeamPage.test.tsx, fetch mocked via `vi.stubGlobal('fetch', ...)`). Two members returned:
    `expect(await screen.findByText('Amara Okafor')).toBeInTheDocument()`; `expect(screen.getByText('Senior accountant')).toBeInTheDocument()`; `expect(screen.getByText('Part-time, permanent')).toBeInTheDocument()`; `expect(screen.getByRole('status')).toHaveTextContent('2 direct reports')`; `expect(screen.getAllByRole('row')).toHaveLength(3)`.
  - |
    AC2, AC3, AC8 (web). The screen renders exactly what the API returns and never filters locally; assert the scope note is shown:
    `expect(screen.getByText(/People who report to your team members/)).toBeInTheDocument()`.
  - |
    AC7 (web). Fetch returns `{ directReports: [] }`:
    `expect(await screen.findByRole('heading', { name: 'No direct reports assigned' })).toBeInTheDocument()` and `expect(screen.queryByRole('table')).not.toBeInTheDocument()`.
  - |
    Loading and error states (web). Pending fetch: `expect(document.querySelector('[aria-busy="true"]')).not.toBeNull()`. Rejected fetch: `expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load your team.")`, then clicking "Try again" calls fetch a second time.
  - |
    App.test.tsx: replace the "Web App" heading assertion with `expect(screen.getByRole('heading', { level: 1, name: 'My team' })).toBeInTheDocument()` (fetch stubbed).
  - |
    Narrow runs: `(cd apps/api && npx jest src/team)` and `(cd apps/web && npx vitest run src/team src/App.test.tsx)`; the full configured command stays the final gate.
assumptions_or_open_questions:
  - |
    Authentication is not implemented in the repo (no Okta/JWT code in apps/api). The plan assumes the Okta JWT validation of ADR-0010 will populate `request.principal` with `sub`, `tenantId` and `roles`; this story only consumes it. If no other story delivers that, a stub principal source is needed for the guard to work at runtime.
  - |
    Where the `manager` role comes from (an Okta group claim versus derived from having reports) is not stated. The plan assumes an Okta role claim, because AC7 requires a manager with no reports to still reach the screen.
  - |
    Other stories in the epic (STORY-017 employee list, STORY-019 my details) will also need the `employees` table. If one merges first, drop this story's migration and reuse its table, adding only missing columns (`manager_id`, `left_at`).
  - |
    Employment type is stored and shown as free text (for example "Full-time, permanent") because the prototype follows STORY-019's values and no enum is defined anywhere.
  - |
    The deferred questions on migrating existing employee data and on record retention and audit are not answered here. The plan assumes employee records start empty and that a leaver's row is kept (`left_at` set), so retention is unaffected.
  - |
    Breadcrumb "Settings / My team" and sidebar placement under Settings come from the prototype; the app has no shell or router yet, so the breadcrumb is plain text and a nav entry is left to the shell story.
decisions:
  - decision: Filter direct reports in the API query, never in the browser.
    rationale: Keeps ACs 2, 3 and 8 enforced server-side and stops other employees' data reaching the client at all.
    alternatives:
      - Return all employees and filter in the web app
    durable: true
    evidence:
      - apps/api/src/team/pg-employee-directory.ts
    scope: api
    status: follows
    follows_adr:
      - ADR-0002
  - decision: Resolve the signed-in manager from the Okta subject on the JWT principal, not from a client-supplied id.
    rationale: A manager id in the URL would let any manager list another manager's team.
    alternatives:
      - Route parameter /managers/:id/team
    durable: true
    evidence:
      - apps/api/src/team/team.controller.ts
    scope: api
    status: follows
    follows_adr:
      - ADR-0010
  - decision: Give `employees` a tenant_id with row-level security and set `app.tenant_id` in the transaction before the query.
    rationale: Every tenant-owned table requires this.
    alternatives: []
    durable: true
    evidence:
      - apps/api/migrations/0001_employees.sql
    scope: api
    status: follows
    follows_adr:
      - ADR-0015
  - decision: Use the `pg` driver with plain SQL migration files rather than an ORM.
    rationale: Smallest footprint for one table and one query; no ORM exists in the stack.
    alternatives:
      - TypeORM
      - Prisma
    durable: true
    evidence:
      - apps/api/package.json
    scope: api
    status: proposed
  - decision: Omit the prototype's "Ask HR about your team" button from the empty state.
    rationale: It only triggers a prototype toast, has no backend, and the story names no such action; the empty-state text still points to HR.
    alternatives:
      - Keep a button that does nothing
    durable: false
    evidence: []
    scope: web
    status: proposed
open_questions:
  - question: Should this story create the `employees` table, or wait for the employee story that owns it?
    options:
      - Create the minimal table here
      - Wait for STORY-017 or STORY-019 to merge first
    recommendation: Create the minimal table here
    rationale: Nothing exists in the repo today and the story cannot be tested end to end without it; a later story can extend the same table.
    durable: true
estimated_points: 5
package_dependencies:
  - name: pg
    version: ^8.13.0
    ecosystem: npm
    rationale: PostgreSQL client for the API's employee directory adapter.
    component_id: comp_hr_payroll_api
  - name: "@types/pg"
    version: ^8.11.0
    ecosystem: npm
    rationale: Type definitions for pg under strict TypeScript.
    component_id: comp_hr_payroll_api
notes: |
  ### Data & rollout
  - **Existing data**: no `employees` table exists, so the migration creates it empty; no existing rows are affected.
  - **Backfill / seed**: none required; records are assumed to start empty (open deferred question on migration of existing data). Migration is `create table if not exists`, safe to re-run.
  - **Settings**: `DATABASE_URL` for the API pool (no default; the pool is lazy so boot succeeds without it and only the team route fails with a 500 until it is set). Document it in `apps/api/README` if one exists, otherwise in the module's doc comment. `TEST_DATABASE_URL` optional for the adapter spec.
  - **Provisioning**: a PostgreSQL database and an application role that is not table owner and does not bypass RLS (otherwise RLS is silently skipped).
  - **Order and rollback**: run `0001_employees.sql` before deploying the API; roll back by deploying the previous API then running `0001_employees.down.sql` (the table is unused by older code).

  ```mermaid
  flowchart TD
    Web[MyTeamPage + api/team.ts] -->|GET /team/direct-reports| Ctl[TeamController + ManagerGuard]
    Ctl --> Svc[TeamService]
    Svc --> Port[EmployeeDirectory]
    Port --> Pg[PgEmployeeDirectory]
    Pg --> DB[(employees, RLS)]
    App[App.tsx] --> Web
    Css[index.css imports tokens.css, prototype-utils.css] --> Web
    Mod[app.module.ts] --> Ctl
    classDef touched fill:#f96,color:#000
    class Web,Ctl,Svc,Port,Pg,DB,App,Css,Mod touched
  ```

  Design read: `TEST-09-12-STORY-020-design-handoff.html` (one screen "My team", `table` template, states default, empty, loading, error). The design pack's element and token maps are empty, so token names come from the handoff's CSS and `tokens.css`. The pack has no component catalogue entries; prototype classes map to `prototype-utils.css` definitions, which the plan imports. The prototype and ACs do not conflict.

  The prototype's `.table td` uses `--font-size-md` and `.person`/`.scope-note` rules live in its inline style; define these few rules in the app on the same tokens (a small block in `MyTeamPage` styles or `index.css`).
review_focus: |
  IN scope: direct-report listing only (API query, guard, migration, one screen with four states); OUT: approvals, wider reporting chain, search/filter, row links, auth/Okta wiring, navigation shell. Riskiest part is the SQL filter plus RLS and tenant setting (ACs 2, 3, 8) — check the join uses only `manager_id` and `left_at is null`, and that the guard and principal wiring cannot let one manager see another's team. Deliberate: the empty state omits the prototype's "Ask HR" button, and the employees table is created minimally here because none exists.
