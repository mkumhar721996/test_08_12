summary: |
  Give a signed-in employee a "My details" page that shows only their own profile and employment details (name, employee ID, job title, employment type, department, manager, start date, work location, contact details) and lets them edit only their contact details (phone, personal email, home address). The HR Payroll API (NestJS) gets a small `employees` module: a JWT-authenticated self-service endpoint `GET /me/employee`, `PATCH /me/employee/contact`, and `GET /employees/:id` that answers 404 for any id that is not the caller's own. The response is a whitelisted DTO that never contains salary, bank ID or tax ID. The Web App renders the approved `split` design (profile + employment cards left, contact card right, inline edit) with loading, error and not-found states. Nothing of the employee-record data model exists in the repo yet (only the health endpoint and a placeholder App), so this plan also creates the minimal employee table (with tenant id and row-level security), a repository, and the auth guard.
scope:
  - description: |
      API data layer. Add the `employees` table via a SQL migration with `tenant_id`, row-level security (ADR-0015), identity link `okta_subject`, profile columns, contact columns, and the HR-only columns `salary`, `bank_id`, `tax_id` (present in the table, never selected by self-service code). Add an `EmployeesRepository` interface with `findByOkta(subject)` and `updateContact(subject, contact)` plus a Postgres implementation (`pg`) that sets the tenant (`SELECT set_config('app.tenant_id', $1, true)` inside a transaction) before every query and selects an explicit column list (no `SELECT *`).
    files:
      - apps/api/migrations/001_employees.sql
      - apps/api/src/employees/employees.repository.ts
      - apps/api/src/employees/pg-employees.repository.ts
      - apps/api/src/employees/pg-employees.repository.spec.ts
    rationale: |
      ADR-0002 and ADR-0015: all data access goes through the API, every tenant-owned table has tenant id + RLS, tenant set before any query. An explicit column list is the structural guard for AC4.
  - description: |
      API auth. Add `JwtAuthGuard` that validates the Okta-issued bearer JWT (issuer, audience, signature via remote JWKS using `jose`) and attaches `{ subject, tenantId }` to the request; add a `@CurrentUser()` param decorator. Configuration comes from `OKTA_ISSUER`, `OKTA_AUDIENCE` and the tenant claim name `TENANT_CLAIM` (default `tenant_id`); the guard rejects with 401 when unset or invalid (safe default).
    files:
      - apps/api/src/auth/jwt-auth.guard.ts
      - apps/api/src/auth/jwt-auth.guard.spec.ts
      - apps/api/src/auth/current-user.decorator.ts
      - apps/api/.env.example
    rationale: ADR-0010 (API validates Okta JWTs) and ADR-0005 (no passwords stored). The signed-in employee is identified only from the token, never from a request parameter, so an employee cannot name another record.
  - description: |
      API employees module and controller. Endpoints, all behind `JwtAuthGuard`:
      `GET /me/employee` returns `EmployeeSelfView`; `GET /employees/:id` returns the same view only when `:id` equals the caller's own employee id, otherwise 404 `{ "message": "Employee record not found" }`, identical to a record that does not exist (AC5, design not-found state); `PATCH /me/employee/contact` accepts only `{ phone, personalEmail, address }`, validated by a hand-written validator (personal email must match a simple email shape, max lengths), unknown keys are rejected with 400 so job title, employment type or pay cannot be written (AC6/AC7 at the API). Register in `AppModule`.
      ```ts
      export interface EmployeeSelfView {
        id: string; name: string; initials: string; employeeId: string;
        jobTitle: string; employmentType: string; department: string;
        manager: string | null; startDate: string; location: string;
        contact: { workEmail: string; phone: string; personalEmail: string; address: string };
      }
      ```
      The mapper `toSelfView(row)` builds this object field by field (a whitelist), so a new column added later is never leaked.
    files:
      - apps/api/src/employees/employees.module.ts
      - apps/api/src/employees/employees.controller.ts
      - apps/api/src/employees/employees.controller.spec.ts
      - apps/api/src/employees/employee-self-view.ts
      - apps/api/src/employees/employee-self-view.spec.ts
      - apps/api/src/employees/update-contact.dto.ts
      - apps/api/src/app.module.ts
      - apps/api/test/employees.e2e-spec.ts
    rationale: |
      Covers AC1-AC7 on the server, the layer that must enforce them (ADR-0002); the client hiding a field is not a control.
      `apps/api/src/main.ts` is unchanged: it only calls `NestFactory.create(AppModule)` and listens, so the new module is picked up with no edit (the health route stays public, only the new routes use the guard). `apps/worker/src/main.ts` uses the worker's own separate `AppModule` in `apps/worker/src/app.module.ts`, which this plan does not touch.
  - description: |
      Web: load the design tokens and the design system's component stylesheet once, in the app's entry stylesheet `apps/web/src/index.css`, next to `@import "tailwindcss";` (the app loads neither today: index.css line 1 is only the Tailwind import). Add `@import "../design/tokens.css";` and `@import "../design/prototype-utils.css";`. `prototype-utils.css` defines the classes the design uses (`.page`, `.page-header`, `.page-title`, `.page-body`, `.card`, `.stack`, `.badge`, `.avatar`, `.alert`, `.alert-danger`, `.field`, `.field-error`, `.input`, `.skeleton`, `.empty-state`, `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-sm`, `.toast`, `.text-muted`, `.text-xl`). Screen-specific rules from the prototype (`.me-layout`, `.me-head`, `.facts`, `.card-title`, `.skel-card`, `.contact-form`, `.form-row`, `.crumb`) are defined in a new `apps/web/src/my-details/my-details.css` using only the tokens the prototype uses (`--density-gap`, `--space-1`, `--space-2`, `--density-row-height`, `--color-fg-muted`, `--font-size-sm`, `--font-size-md`, `--font-weight-medium`).
    files:
      - apps/web/src/index.css
      - apps/web/src/my-details/my-details.css
    rationale: Required by the design-system rules, so tokens must be imported once and a class may only be named if a loaded stylesheet defines it. The icon sprite `apps/web/design/icons.svg` is inlined once in `index.html` or a `SpriteSheet` component so `<use href="#i-user"/>` resolves.
  - description: |
      Web data client and hook. `employeeApi.ts` exposes `getMyEmployee(): Promise<EmployeeSelfView>` (`GET /me/employee`), `getEmployee(id)` (`GET /employees/:id`, rejects with `NotFoundError` on 404) and `updateMyContact(contact)` (`PATCH /me/employee/contact`), attaching `Authorization: Bearer <token>` from an injected `getAccessToken()` seam. `useMyEmployee()` returns `{ status: 'loading' | 'error' | 'not-found' | 'ready', employee, retry, saveContact }`.
    files:
      - apps/web/src/my-details/employeeApi.ts
      - apps/web/src/my-details/employeeApi.test.ts
      - apps/web/src/my-details/useMyEmployee.ts
      - apps/web/src/my-details/types.ts
    rationale: Replaces the prototype's inline sample data (Amara Okafor) with the real API; ADR-0001/0002, the Web App reaches data only through the HR Payroll API.
  - description: |
      Web "My details" screen, `split` page template inside the existing shell, from the approved prototype: breadcrumb "Settings / My details", `<h1 class="page-title">My details</h1>` with the muted line "Your profile and employment details. Only you can see this page."; left column `.stack` of two `.card`s (profile: `.avatar` with initials, `<h2 class="text-xl">` name, "Employee ID" in `--font-family-mono`; Employment details: `<dl class="facts">` with Job title, Employment type in a `.badge`, Department, Manager, Start date, Work location, and the muted note "To change your job title or employment type, ask HR. Pay and tax details are handled by payroll and are not shown here."); right column `.card` "Contact details" with a `btn btn-secondary btn-sm` "Edit contact details" (icon `user`, `aria-hidden`) that swaps the read-only `facts` (Work email, Phone, Personal email, Home address, note "Work email is set by HR. You can change the rest.") for a `.contact-form` of `.field`/`.input` Phone (`type=tel`), Personal email (`type=email`), Home address (`textarea`), buttons "Save changes" (`btn-primary`) and "Cancel". Invalid personal email shows `.field-error` ("Enter an email address like name@example.org. Your other changes are kept.") with `aria-invalid`, focus moved to the field; success shows a toast "Contact details saved". Loading: two `.skeleton.skel-card` left, one right, `aria-busy="true"`. Error: `.alert.alert-danger role="alert"` "We couldn't load your details." with a "Try again" button. Not found: `.empty-state` "Record not found" with "Go to my details". No control to edit job title, employment type, salary, bank ID or tax ID exists anywhere, and no pay/bank/tax text is rendered. Colours, type and spacing come only from tokens (via the stylesheet classes above). Components: `MyDetailsPage`, `ProfileCard`, `EmploymentCard`, `ContactCard`, `ContactForm`. Mount from `App.tsx` when `window.location.pathname === '/me'` (no router dependency); keep the existing heading for other paths so `App.test.tsx` still passes.
    files:
      - apps/web/src/my-details/MyDetailsPage.tsx
      - apps/web/src/my-details/ProfileCard.tsx
      - apps/web/src/my-details/EmploymentCard.tsx
      - apps/web/src/my-details/ContactCard.tsx
      - apps/web/src/my-details/ContactForm.tsx
      - apps/web/src/my-details/MyDetailsPage.test.tsx
      - apps/web/src/App.tsx
      - apps/web/e2e/my-details.spec.ts
    rationale: Builds design states default, edit-contact, edit-error, loading, error, not-found for AC1-AC7. The prototype's phone-size advisory (the Edit button 28px tall, under the 36px target) is resolved by dropping `btn-sm` so the control takes `--control-height-md`.
tests:
  - |
    AC1 (API) `employees.controller.spec.ts`: write first, fails until the controller exists.
    ```ts
    const res = await controller.getMine({ subject: 'okta|amara', tenantId: 't1' });
    expect(res).toMatchObject({ name: 'Amara Okafor', employeeId: 'EMP-0412', department: 'Finance', contact: { workEmail: 'amara.okafor@example.com' } });
    ```
  - |
    AC1 (Web) `MyDetailsPage.test.tsx`: with `getMyEmployee` mocked, the profile name, employee ID and the Employment details and Contact details headings render.
    ```ts
    expect(await screen.findByRole('heading', { name: 'Amara Okafor' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Employment details' })).toBeInTheDocument()
    ```
  - |
    AC2 `MyDetailsPage.test.tsx` and `employees.controller.spec.ts`: job title shown.
    ```ts
    expect(screen.getByText('Job title').nextElementSibling).toHaveTextContent('Senior accountant')
    expect(res.jobTitle).toBe('Senior accountant')
    ```
  - |
    AC3 same files: employment type shown in a badge.
    ```ts
    expect(screen.getByText('Employment type').nextElementSibling).toHaveTextContent('Full-time, permanent')
    expect(res.employmentType).toBe('Full-time, permanent')
    ```
  - |
    AC4 `employee-self-view.spec.ts` (API) and `MyDetailsPage.test.tsx` (Web): the mapper whitelists, and the page never renders pay/bank/tax. The row fixture carries salary, bank_id and tax_id.
    ```ts
    const view = toSelfView({ ...row, salary: '90000', bank_id: 'NG0123', tax_id: 'TX-99' });
    expect(Object.keys(view)).not.toEqual(expect.arrayContaining(['salary']));
    expect(JSON.stringify(view)).not.toMatch(/90000|NG0123|TX-99|salary|bank|tax/i);
    ```
    ```ts
    expect(document.body).not.toHaveTextContent(/salary|bank id|tax id/i)
    ```
    `pg-employees.repository.spec.ts` asserts the issued SQL text names columns explicitly and does not contain `*`, `salary`, `bank_id` or `tax_id`.
  - |
    AC5 `test/employees.e2e-spec.ts` (supertest, fake repository): another employee's id returns the same 404 as an unknown id and the body holds none of their data; no token returns 401.
    ```ts
    await request(app.getHttpServer()).get('/employees/emp-other').set('Authorization', `Bearer ${tokenFor('okta|amara')}`).expect(404);
    await request(app.getHttpServer()).get('/employees/emp-unknown').set('Authorization', `Bearer ${tokenFor('okta|amara')}`).expect(404);
    await request(app.getHttpServer()).get('/me/employee').expect(401);
    ```
    `jwt-auth.guard.spec.ts`: expired token, wrong issuer, wrong audience, and unset `OKTA_ISSUER` all give `UnauthorizedException`. Web: `getEmployee` 404 renders the "Record not found" empty state with a "Go to my details" button.
  - |
    AC6 API `employees.controller.spec.ts`/e2e: PATCH then GET returns the new values; invalid email gives 400; a body with `jobTitle`, `salary` or any unknown key gives 400 and writes nothing.
    ```ts
    await request(app.getHttpServer()).patch('/me/employee/contact').set(auth).send({ phone: '+234 1', personalEmail: 'new@example.org', address: '1 High St' }).expect(200);
    const res = await request(app.getHttpServer()).get('/me/employee').set(auth).expect(200);
    expect(res.body.contact.phone).toBe('+234 1');
    await request(app.getHttpServer()).patch('/me/employee/contact').set(auth).send({ salary: '1' }).expect(400);
    ```
    Web: click "Edit contact details", change phone, click "Save changes", assert `updateMyContact` called with the new values, the read-only view shows the new phone and the toast "Contact details saved" appears. An invalid email shows the `.field-error` text, `aria-invalid="true"`, and does not call `updateMyContact`.
  - |
    AC7 `MyDetailsPage.test.tsx`: the only edit control is the contact one, and the contact form has exactly three inputs.
    ```ts
    expect(screen.getAllByRole('button', { name: /edit/i })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Edit contact details' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit contact details' }))
    expect(screen.queryByLabelText(/job title|employment type|salary|bank|tax/i)).toBeNull()
    expect(screen.getAllByRole('textbox')).toHaveLength(3)
    ```
  - |
    States (design: loading, error): `MyDetailsPage.test.tsx` renders `.skeleton` with `aria-busy="true"` while pending, and on rejection `screen.getByRole('alert')` with "We couldn't load your details."; "Try again" calls `retry` once.
  - |
    Tenant isolation `pg-employees.repository.spec.ts`: the first statement in the transaction is `set_config('app.tenant_id', ...)` before any `SELECT`/`UPDATE`. Migration check: `001_employees.sql` contains `ENABLE ROW LEVEL SECURITY` and a policy on `tenant_id`.
  - |
    E2E `apps/web/e2e/my-details.spec.ts` (Playwright, API stubbed with `page.route`): open `/me`, see job title and employment type, edit and save phone, reload and see the change, and see no text matching salary, bank or tax.
assumptions_or_open_questions:
  - |
    Q3 (can employees edit their own contact details) is open in the item. This plan follows the approved design and AC6: phone, personal email and home address are editable; work email is read-only (HR-set). If the answer is "no", AC6 and the PATCH endpoint and form are removed.
  - |
    The repo has no employee data model, no database access, no Okta validation and no web sign-in yet (read: `apps/api/src/app.module.ts` has only `HealthController`; `apps/web/src/App.tsx` is a placeholder). STORY-017 is named as settling the visibility rule but none of its code is in this checkout, so this plan creates the minimal `employees` table. If STORY-017 or a sibling story lands the table first, the migration and repository must be merged with it, not duplicated.
  - |
    Web sign-in (Okta OIDC authorization code with PKCE, ADR-0010) is not in the repo. This plan only adds an injected `getAccessToken()` seam in `employeeApi.ts`; the real sign-in flow is assumed to be delivered by another story. Until then the page cannot be used end to end outside tests.
  - |
    Which JWT claims identify the employee and the tenant is unknown. Assumed: `sub` maps to `employees.okta_subject`, and tenant comes from a `tenant_id` claim (configurable via `TENANT_CLAIM`). Needs confirmation against the Okta setup.
  - |
    Database connectivity: `DATABASE_URL` and a migration runner do not exist. Migrations are plain SQL under `apps/api/migrations/` applied manually (`psql -f`) until the project picks a runner. Repository tests use a fake `pg` client, not a live PostgreSQL.
  - |
    Epic-level open questions (migration of existing data, retention of former employees' records, audit trail of who changed employee data) are not answered by this item. Contact-detail changes here are not audited; if an audit trail is required, it is a follow-up on the PATCH endpoint.
  - |
    The design places My details under Settings in the sidebar as an assumption (a top-level section is a shell change). The plan mounts the page at `/me` and does not edit the shell navigation, since no app shell component exists in `apps/web/src` yet.
open_questions:
  - question: Should employees be able to edit their own contact details (phone, personal email, home address), as AC6 and the design assume?
    options:
      - Yes, edit phone, personal email and home address
      - No, read-only
    recommendation: Yes, edit phone, personal email and home address
    rationale: AC6 and the approved design both require it; the item text calls it open (Q3), so a person should confirm before the PATCH endpoint is built.
    durable: true
decisions:
  - decision: Identify the employee from the validated JWT subject, never from a URL or body parameter.
    rationale: Makes "only your own record" structural; `GET /employees/:id` exists only to answer 404 for other ids (AC5).
    alternatives:
      - Accept an employee id and compare against the caller's role
    durable: true
    evidence:
      - apps/api/src/employees/employees.controller.ts
      - apps/api/src/auth/jwt-auth.guard.ts
    scope: api
    status: follows
    follows_adr:
      - ADR-0002
      - ADR-0010
  - decision: Return the same 404 for another employee's record as for a record that does not exist.
    rationale: Avoids revealing which ids exist, and matches the design's not-found state.
    alternatives:
      - Return 403 Forbidden
    durable: true
    evidence:
      - apps/api/src/employees/employees.controller.ts
    scope: api
    status: proposed
  - decision: Build the self-service response with a field-by-field whitelist mapper and select explicit columns, so salary, bank ID and tax ID never leave the repository.
    rationale: A new column added for HR later cannot leak to employees by accident; satisfies AC4 and the settled rule that pay, bank and tax IDs are HR-only.
    alternatives:
      - Select all columns and delete sensitive fields before responding
    durable: true
    evidence:
      - apps/api/src/employees/employee-self-view.ts
    scope: api
    status: proposed
  - decision: Set the tenant with `set_config('app.tenant_id', ..., true)` inside a transaction before each query and rely on row-level security.
    rationale: ADR-0015 requires tenant set before any query and RLS on tenant-owned tables.
    alternatives: []
    durable: true
    evidence:
      - apps/api/src/employees/pg-employees.repository.ts
    scope: api
    status: follows
    follows_adr:
      - ADR-0015
  - decision: Use `jose` for JWT validation and `pg` for PostgreSQL access in the API.
    rationale: Small libraries that fit NestJS without adding an ORM; the stack fixes PostgreSQL and Okta JWTs but not the client libraries.
    alternatives:
      - TypeORM or Prisma
      - '@nestjs/passport with passport-jwt'
    durable: true
    evidence:
      - apps/api/package.json
    scope: api
    status: proposed
  - decision: Mount the page by a pathname check in App.tsx instead of adding a router library.
    rationale: One screen exists, so a router is not yet justified; avoids a new dependency.
    alternatives:
      - react-router
    durable: false
    evidence: []
    scope: web
    status: proposed
  - decision: Drop `btn-sm` on the Edit contact details button.
    rationale: The design review flagged the small button as 28px tall on phone, under the 36px touch-target rule (`--control-height-md`).
    alternatives:
      - Keep btn-sm as drawn
    durable: false
    evidence: []
    scope: web
    status: proposed
estimated_points: 8
package_dependencies:
  - name: jose
    version: ^5.9.0
    ecosystem: npm
    rationale: Verify Okta-issued JWTs against the remote JWKS in `JwtAuthGuard` (ADR-0010).
    component_id: comp_hr_payroll_api
  - name: pg
    version: ^8.13.0
    ecosystem: npm
    rationale: PostgreSQL client for `PgEmployeesRepository` (ADR-0002, ADR-0015).
    component_id: comp_hr_payroll_api
  - name: '@types/pg'
    version: ^8.11.0
    ecosystem: npm
    rationale: Types for `pg` under ts-jest and `tsc --noEmit`.
    component_id: comp_hr_payroll_api
notes: |
  ### Data & rollout
  - **Existing data**: `001_employees.sql` creates a new table, so no existing rows are touched. If a sibling story has already created `employees`, this migration must be reconciled with it (see open questions) rather than run twice.
  - **Backfill / seed**: none required by this story; the table starts empty (the epic's migration-of-existing-data question is open). Linking an employee to an Okta user needs `okta_subject` populated by HR/onboarding; until then `GET /me/employee` returns 404 for that user and the web page shows "Record not found". The migration uses `CREATE TABLE IF NOT EXISTS` so it is safe to re-run.
  - **Settings**: `OKTA_ISSUER`, `OKTA_AUDIENCE` (no default; the guard returns 401 when unset), `TENANT_CLAIM` (default `tenant_id`), `DATABASE_URL` (no default; the module fails at start-up without it). Documented in a new `apps/api/.env.example`, listed in the scope's auth item by name only.
  - **Provisioning**: a PostgreSQL database, an application role that is not the table owner (so RLS applies to it), an Okta API authorization server with a tenant claim, and the web app's access to the API origin.
  - **Order and rollback**: run the migration first, then deploy the API, then the web app. Rollback: `DROP TABLE employees` (a down section is kept as a comment at the end of the SQL file); the web page degrades to its error state if the API is older.

  ```mermaid
  flowchart TD
    Web[MyDetailsPage] -->|fetch with bearer token| Ctrl[EmployeesController]
    Ctrl --> Guard[JwtAuthGuard]
    Ctrl --> Map[toSelfView whitelist]
    Ctrl --> Repo[PgEmployeesRepository]
    Repo --> DB[(PostgreSQL employees, RLS)]
    App[AppModule] --> Mod[EmployeesModule]
    Mod --> Ctrl
    Index[index.css] --> Tokens[design/tokens.css and prototype-utils.css]
    AppTsx[App.tsx] --> Web
    classDef touched fill:#f96,color:#000
    class Web,Ctrl,Guard,Map,Repo,App,Mod,Index,AppTsx touched
  ```

  Design source: `TEST-09-12-STORY-019-design-handoff.html` (one screen, "My details", `split` template). The design pack lists no annotated elements, so component names above come from the prototype's own classes. Prototype conflict: AC4/AC7 and the prototype agree (no pay, bank or tax shown, not even masked). The prototype's note copy mentions "Pay and tax details", which is kept as the only wording about them. The prototype uses a literal `bottom: 56px` for the toast and `font-family` via token; the toast comes from `.toast` in `prototype-utils.css`, not the inline `[data-toast]` rule.
review_focus: |
  Hold the change to the employee self-service read (own record) and contact-details edit; HR editing, the HR list, auditing and web sign-in are out. The riskiest part is data exposure: check that the API never selects or serialises salary, bank ID or tax ID, that the caller is identified only from the validated JWT, and that another employee's id is indistinguishable from a missing one. The new `employees` table, `jose`/`pg` choices and the `/me` path mount are deliberate gap-fillers because none of that exists in the repo yet.
