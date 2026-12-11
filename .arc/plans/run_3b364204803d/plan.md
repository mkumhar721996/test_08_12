summary: |
  Add the "Report a defect" create form and the "Defect detail" view in the Web App, backed by new HR Payroll API endpoints that validate and store defects in PostgreSQL. A user fills title, description and project/component (required), optionally picks severity (Critical/Major/Minor/Trivial) and priority (High/Medium/Low), and submits. An invalid submit creates nothing and shows a danger summary at the top listing each empty required field plus an inline message under each. A valid submit stores the defect and opens it again on the detail view, which shows title, description, project/component, severity and priority ("Not set" when empty). Attachments, lists/search and component management are other stories. Both screens follow the approved prototype and the design tokens, which the Web App does not load yet.
scope:
  - description: |
      Load the design system in the Web App. Add to `apps/web/src/index.css`, after `@import "tailwindcss";`, imports of `../design/tokens.css` and `../design/prototype-utils.css`. tokens.css defines the `--token` variables and prototype-utils.css defines every class the prototype uses (`.page`, `.page-header`, `.page-body`, `.form-page`, `.form-section`, `.form-actions`, `.field`, `.field-hint`, `.field-error`, `.input`, `.textarea`, `.select`, `.is-invalid`, `.alert`, `.alert-danger`, `.btn`, `.btn-primary`, `.btn-secondary`, `.badge`, `.badge-*`, `.card`, `.divider`, `.skeleton`, `.toast`, `.breadcrumb`, `.stack*`, `.grid-2`). Today index.css holds only the tailwind import and main.tsx imports only index.css, so no token is loaded.
    files:
      - apps/web/src/index.css
    rationale: |
      The UI guidelines require token-only styling and the classes exist only in the design folder. Imported once, here.
  - description: |
      API: defect domain and validation. Create `apps/api/src/defects/defect.types.ts` with
      `export const SEVERITIES = ['Critical','Major','Minor','Trivial'] as const;`
      `export const PRIORITIES = ['High','Medium','Low'] as const;` and the `Defect` / `CreateDefectInput` types.
      Create `apps/api/src/defects/validate-defect.ts` exporting
      `validateCreateDefect(body: unknown): { ok: true; value: CreateDefectInput } | { ok: false; errors: Record<'title'|'description'|'componentId'|'severity'|'priority', string> }`
      (partial record). Title, description and componentId are required after trim (whitespace-only counts as empty); severity and priority are optional (absent or empty string becomes null) but must be in the lists when given. Hand-written, so no new validation dependency.
    files:
      - apps/api/src/defects/defect.types.ts
      - apps/api/src/defects/validate-defect.ts
      - apps/api/src/defects/validate-defect.spec.ts
    rationale: |
      Server-side validation is the authority for AC 2, so a client that skips the form still cannot create an incomplete defect.
  - description: |
      API: controller, service and repository. `DefectsController` (`apps/api/src/defects/defects.controller.ts`) exposes `POST /defects` (201 with the stored defect, 400 with `{ errors: { field: message } }` from the validator, 400 when componentId is unknown), `GET /defects/:id` (200, or 404 when not found) and `GET /defect-components` (200, `[{ id, project, name }]`). `DefectsService` calls an abstract `DefectsRepository` (`create`, `findById`, `listComponents`, `componentExists`). `PgDefectsRepository` implements it with the `pg` pool, and the module is registered in `AppModule`. Pool config comes from `DATABASE_URL`.
    files:
      - apps/api/src/defects/defects.controller.ts
      - apps/api/src/defects/defects.service.ts
      - apps/api/src/defects/defects.repository.ts
      - apps/api/src/defects/pg-defects.repository.ts
      - apps/api/src/defects/defects.module.ts
      - apps/api/src/defects/defects.controller.spec.ts
      - apps/api/src/app.module.ts
    rationale: |
      ADR-0001 and ADR-0002: the Web App reaches defect data only through the HR Payroll API. The repository abstraction lets controller tests run without a database. `apps/api/src/main.ts` is unchanged: it only calls `NestFactory.create(AppModule)`, and the change just adds `DefectsModule` to the module's imports. `apps/worker/src/main.ts` is unchanged and unaffected: it imports the worker's own `apps/worker/src/app.module.ts`, a different file from the API's.
  - description: |
      Database migration and runner. `apps/api/migrations/001_defects.sql` creates `defect_components(id uuid pk, project text not null, name text not null, unique(project,name))` seeded with a minimal set of components, and `defects(id uuid pk default gen_random_uuid(), number bigint generated always as identity, title text not null, description text not null, component_id uuid not null references defect_components, severity text null check in the four levels, priority text null check in the three levels, reporter_id text null, created_at timestamptz not null default now())`. `apps/api/scripts/migrate.ts` plus an npm script `migrate` apply the files in order, tracked in a `schema_migrations` table, so re-running is safe.
    files:
      - apps/api/migrations/001_defects.sql
      - apps/api/scripts/migrate.ts
      - apps/api/package.json
    rationale: |
      The API has no persistence layer yet. Defects must survive being opened again (AC 7, 8). PostgreSQL is the confirmed database.
  - description: |
      Web: API client and routing. `apps/web/src/defects/api.ts` exports `createDefect(input): Promise<{ ok: true; defect: Defect } | { ok: false; kind: 'validation'; errors: Record<string,string> } | { ok: false; kind: 'network' }>`, `getDefect(id)` and `listComponents()` using `fetch` against `/api` (Vite dev proxy to the API added in `apps/web/vite.config.ts`). `App.tsx` gets a tiny pathname router with no new dependency: `/defects/new` renders the form, `/defects/:id` the detail, and any other path keeps the current home heading, so the existing App test still passes.
    files:
      - apps/web/src/defects/api.ts
      - apps/web/src/App.tsx
      - apps/web/vite.config.ts
    rationale: |
      Connects the screens to the real endpoints instead of the prototype seed data.
  - description: |
      Web: "Report a defect" screen, page template `form` (`.page` > `.page-header` + `.page-body` > `form.form-page.stack-lg.stack`), inside the app shell. Elements as in the prototype: breadcrumb "Boards / Report a defect", one `h1` "Report a defect", intro paragraph `.text-muted`, danger summary `.alert.alert-danger` (role=alert, tabindex -1, flag icon `i-flag` from `icons.svg`, aria-hidden) with a list of links "Title is empty" etc. that focus the field, then a `.form-section` with Title (`.input`, maxlength 120, hint), Description (`.textarea`, rows 6, hint) and Project / component (`.select` with `optgroup` per project and a "Choose a project and component" first option, each with `.field-error`), then a `.form-section` with `.grid.grid-2` holding Severity and Priority `.select` with "Not set" first option and hints, then `.form-actions` with `.btn.btn-primary` "Create defect" and `.btn.btn-secondary` "Cancel". `novalidate` on the form, validation on submit in `validateDefectForm` (pure function, trimmed). Invalid: no request is sent, each empty field gets `.is-invalid`, `aria-invalid`, and "X is required. Enter a value." or "Choose one." in its `.field-error` (linked by aria-describedby), the summary title reads "The defect was not created. N required field(s) are empty:", and focus moves to the summary. Errors clear per field as it is filled, input is kept. While saving the button is disabled and reads "Creating defect…". Save-failed state: danger alert "The defect was not saved / We could not reach the server, so nothing was created. What you typed is still in the form. Try again in a moment." shown above the form with entries kept, replacing the prototype's separate "Back to the form" screen. Success: `.toast` "Defect DEF-0141 created" (role=status) then navigate to the detail. Tokens used: `--space-*`, `--color-danger`, `--color-danger-soft`, `--color-danger-text`, `--color-fg-muted`, `--color-fg-faint`, `--font-size-sm`, `--font-weight-medium`, `--control-height-md`, `--density-gap`, all via the classes above. The only local styles are the prototype's own small rules (`.req-mark`, `.summary-list`), written on these tokens in a CSS file imported by the screen.
    files:
      - apps/web/src/defects/DefectForm.tsx
      - apps/web/src/defects/validateDefectForm.ts
      - apps/web/src/defects/defects.css
      - apps/web/src/defects/DefectForm.test.tsx
      - apps/web/src/defects/validateDefectForm.test.ts
    rationale: |
      Covers AC 1 to 6, 9 and 10 and the default, error and save-failed states.
  - description: |
      Web: "Defect detail" screen, page template `split` as drawn (a single `.card.stack`). Breadcrumb "Boards / Defects / DEF-0141", `h1` with the title (`overflow-wrap: anywhere`), muted line with the id in `--font-family-mono`, a "Report another defect" `.btn-secondary` in `.page-actions`, a `.card` holding `dl.defect-facts` (Project / component, Severity, Priority as `.badge`; Critical and Major map to `badge-danger` and `badge-warning`, Minor to `badge-info`, Trivial plain; High `badge-danger`, Medium `badge-warning`, Low plain; unset renders "Not set" in `--color-fg-faint`, so the status is text and not colour alone), `hr.divider`, and an `h2.text-xl` "Description" with the body in `white-space: pre-line`. States: loading uses `.skeleton` blocks in the same card with `aria-busy`, error is `.alert-danger` "We could not open this defect" with a "Try again" `.btn-secondary.btn-sm`, and a 404 shows the same alert with text saying the defect was not found.
    files:
      - apps/web/src/defects/DefectDetail.tsx
      - apps/web/src/defects/DefectDetail.test.tsx
    rationale: |
      AC 7 and 8 need the stored defect opened again, showing exactly what was entered.
  - description: |
      End-to-end test of the whole path in Playwright against the running API and a test database.
    files:
      - apps/web/e2e/defects.spec.ts
    rationale: |
      Proves create then reopen survives a reload, which unit tests with a fake repository cannot.
tests:
  - |
    API validator (apps/api/src/defects/validate-defect.spec.ts), written first, covers AC 2, 3, 6. Run narrow: `cd apps/api && npx jest src/defects/validate-defect.spec.ts`.
    ```ts
    it.each(['title','description','componentId'])('rejects empty %s', (f) => {
      const r = validateCreateDefect({ title:'t', description:'d', componentId:'c', [f]: '   ' });
      expect(r.ok).toBe(false);
      expect(r.ok === false && r.errors[f as 'title']).toBeDefined();
    });
    it('accepts no severity and no priority', () => {
      const r = validateCreateDefect({ title:'t', description:'d', componentId:'c' });
      expect(r).toEqual({ ok: true, value: expect.objectContaining({ severity: null, priority: null }) });
    });
    it('rejects a severity outside the four levels', () => {
      expect(validateCreateDefect({ title:'t', description:'d', componentId:'c', severity:'Huge' }).ok).toBe(false);
    });
    it('exposes the offered levels', () => {
      expect(SEVERITIES).toEqual(['Critical','Major','Minor','Trivial']);
      expect(PRIORITIES).toEqual(['High','Medium','Low']);
    });
    ```
  - |
    API controller (apps/api/src/defects/defects.controller.spec.ts) with an in-memory repository, covers AC 1, 2, 7, 8. Run `cd apps/api && npx jest src/defects/defects.controller.spec.ts`.
    ```ts
    it('creates a defect and returns it by id (AC 1, 7)', async () => {
      const res = await request(app.getHttpServer()).post('/defects').send(valid).expect(201);
      const got = await request(app.getHttpServer()).get(`/defects/${res.body.id}`).expect(200);
      expect(got.body).toMatchObject({ title: valid.title, description: valid.description, componentId: valid.componentId });
    });
    it('returns severity Major and priority High as submitted (AC 8)', async () => {
      const res = await request(app.getHttpServer()).post('/defects').send({ ...valid, severity:'Major', priority:'High' }).expect(201);
      expect(res.body).toMatchObject({ severity: 'Major', priority: 'High' });
    });
    it('creates nothing when a required field is empty (AC 2)', async () => {
      await request(app.getHttpServer()).post('/defects').send({ ...valid, title: '' }).expect(400);
      expect(repo.all()).toHaveLength(0);
    });
    it('returns 404 for an unknown id', async () => {
      await request(app.getHttpServer()).get('/defects/00000000-0000-0000-0000-000000000000').expect(404);
    });
    ```
  - |
    Repository and migration (apps/api/test/defects.e2e-spec.ts via `npm run test:e2e`, needs DATABASE_URL), proves the Postgres path and that the migration is re-runnable.
    ```ts
    it('stores and reads back a defect with null severity and priority (AC 3, 6)', async () => {
      const d = await repo.create({ title:'t', description:'d', componentId, severity:null, priority:null });
      expect(await repo.findById(d.id)).toMatchObject({ severity: null, priority: null });
    });
    it('runs the migrations twice without error', async () => {
      await migrate(); await expect(migrate()).resolves.not.toThrow();
    });
    ```
  - |
    Form validation (apps/web/src/defects/validateDefectForm.test.ts), AC 2, 9. Run `cd apps/web && npx vitest run src/defects/validateDefectForm.test.ts`.
    ```ts
    it('flags every empty required field', () => {
      expect(validateDefectForm({ title:'', description:' ', componentId:'' }))
        .toEqual({ title: 'Title is required. Enter a value.', description: 'Description is required. Enter a value.', componentId: 'Project / component is required. Choose one.' });
    });
    ```
  - |
    Form component (apps/web/src/defects/DefectForm.test.tsx) with `createDefect` mocked. Run `cd apps/web && npx vitest run src/defects/DefectForm.test.tsx`.
    ```ts
    it('creates the defect with title, description and component only (AC 1, 3, 6)', async () => {
      // fill the three fields, click 'Create defect'
      expect(createDefect).toHaveBeenCalledWith({ title:'T', description:'D', componentId:'c1', severity:null, priority:null });
    });
    it('offers the four severities and three priorities (AC 4, 5)', () => {
      expect(within(screen.getByLabelText('Severity')).getAllByRole('option').map(o => o.textContent))
        .toEqual(['Not set','Critical','Major','Minor','Trivial']);
      expect(within(screen.getByLabelText('Priority')).getAllByRole('option').map(o => o.textContent))
        .toEqual(['Not set','High','Medium','Low']);
    });
    it.each(['Title','Description','Project / component'])('does not submit when %s is empty (AC 2)', async (label) => {
      // fill all but this one, submit
      expect(createDefect).not.toHaveBeenCalled();
    });
    it('shows a message next to each empty required field (AC 9)', async () => {
      // submit empty form
      expect(screen.getByLabelText(/^Title/)).toHaveAccessibleDescription(/Title is required/);
      expect(screen.getByLabelText(/^Description/)).toHaveAccessibleDescription(/Description is required/);
    });
    it('shows a summary at the top listing the empty fields (AC 10)', async () => {
      // submit with only the title filled
      const summary = screen.getByRole('alert');
      expect(within(summary).getByText(/The defect was not created. 2 required fields are empty/)).toBeInTheDocument();
      expect(within(summary).getByRole('link', { name: 'Description is empty' })).toBeInTheDocument();
      expect(within(summary).getByRole('link', { name: 'Project / component is empty' })).toBeInTheDocument();
    });
    it('keeps what was typed and says nothing was saved when the server cannot be reached', async () => {
      // createDefect resolves { ok:false, kind:'network' }
      expect(screen.getByText('The defect was not saved')).toBeInTheDocument();
      expect(screen.getByLabelText(/^Title/)).toHaveValue('T');
    });
    ```
  - |
    Detail component (apps/web/src/defects/DefectDetail.test.tsx) with `getDefect` mocked, AC 7, 8 and its states. Run `cd apps/web && npx vitest run src/defects/DefectDetail.test.tsx`.
    ```ts
    it('shows the entered title, description and component (AC 7)', async () => {
      expect(await screen.findByRole('heading', { level: 1, name: 'Payslip PDF shows last month\'s tax total' })).toBeInTheDocument();
      expect(screen.getByText('Web App / Payslips')).toBeInTheDocument();
    });
    it('shows severity Major and priority High (AC 8)', async () => {
      expect(await screen.findByText('Major')).toBeInTheDocument();
      expect(screen.getByText('High')).toBeInTheDocument();
    });
    it('shows Not set when none was chosen', async () => {
      expect((await screen.findAllByText('Not set'))).toHaveLength(2);
    });
    it('shows a retry alert when the load fails', async () => {
      expect(await screen.findByRole('alert')).toHaveTextContent('We could not open this defect');
    });
    ```
  - |
    Playwright (apps/web/e2e/defects.spec.ts), AC 1, 7, 8, 10. Run `cd apps/web && npx playwright test e2e/defects.spec.ts`.
    ```ts
    test('create a defect then reload and find it', async ({ page }) => {
      await page.goto('/defects/new');
      await page.getByLabel(/^Title/).fill('Payslip PDF wrong total');
      await page.getByLabel(/^Description/).fill('Steps...');
      await page.getByLabel(/^Project \/ component/).selectOption({ index: 1 });
      await page.getByLabel('Severity').selectOption('Major');
      await page.getByLabel('Priority').selectOption('High');
      await page.getByRole('button', { name: 'Create defect' }).click();
      await page.reload();
      await expect(page.getByRole('heading', { level: 1, name: 'Payslip PDF wrong total' })).toBeVisible();
      await expect(page.getByText('Major')).toBeVisible();
    });
    test('empty submit shows the summary', async ({ page }) => {
      await page.goto('/defects/new');
      await page.getByRole('button', { name: 'Create defect' }).click();
      await expect(page.getByRole('alert')).toContainText('3 required fields are empty');
    });
    ```
assumptions_or_open_questions:
  - |
    The prototype's project/component options (Web App / Payslips and so on) are invented sample data. Component management belongs to story 036, so this plan seeds a minimal `defect_components` table in the migration. The real list of components needs confirming.
  - |
    Reporter and reported-on date: the prototype's detail view shows "reported by Amara Okafor", but the API has no Okta authentication or user context yet (ADR-0005, ADR-0010). The plan stores a nullable `reporter_id` and `created_at`, and the detail shows "Reported on <date>" without a name until sign-in exists. This departs from the prototype's reporter name.
  - |
    No tenant context exists in the API (ADR-0015 requires a tenant id and row-level security on tenant-owned tables). Whether defects are tenant-owned is not stated by the story, and the plan does not add tenancy. If they are, a tenant_id column, RLS policy and request tenant setting must be added before this ships.
  - |
    Defect ids: the prototype shows ids like DEF-0141. The plan stores a uuid `id` plus an identity `number`, and shows `DEF-` followed by the zero-padded number. The route uses the uuid.
  - |
    The Web App has no app shell, sidebar or router yet. The plan renders the screens in the content area with a minimal pathname router. Building the sidebar shell from `apps/web/design/app-shell.html` is not in this story. The prototype places defects under Boards, with no Defects section in the shell.
  - |
    Open project-wide questions (retention, backup and restore, expected users and defects, environments) are not answered by this story and no retention behaviour is built.
  - |
    Prototype advisory notes: the summary links are 19px tall (under 24px) and the page has no landmark around the screen label. The plan gives the summary links a block display with `--control-height-md` min height, and renders the page inside `<main>`.
  - |
    Attachments are excluded by the story (separate story), so the project-wide attachment limits decision does not apply here.
decisions:
  - decision: Validate defects on the server in the API and again on the client form before sending.
    rationale: AC 2 must hold for any client, and the form needs inline messages without a round trip.
    alternatives:
      - Client-only validation
      - class-validator decorators (new dependency)
    durable: false
    scope: project-wide
    status: proposed
    evidence: []
  - decision: Store defects in PostgreSQL through a repository abstraction using the pg driver and plain SQL migrations.
    rationale: PostgreSQL is the confirmed database and the API has no persistence layer yet. A plain SQL runner avoids adding an ORM.
    alternatives:
      - TypeORM
      - Prisma
      - In-memory store
    durable: true
    scope: api
    status: proposed
    evidence:
      - apps/api/package.json
      - apps/api/src/app.module.ts
  - decision: Route in the Web App with a small pathname router instead of adding a routing library.
    rationale: Only two routes are needed and the stack lists none.
    alternatives:
      - react-router-dom
    durable: false
    scope: web
    status: proposed
    evidence: []
  - decision: Route all Web App data access through the HR Payroll API.
    rationale: The ADR says screens reach data only through the API.
    alternatives: []
    durable: false
    scope: web
    status: follows
    follows_adr:
      - ADR-0001
      - ADR-0002
    evidence: []
open_questions:
  - question: Should defects be tenant-owned (tenant id plus row-level security) in this story?
    options:
      - Yes, add tenant_id and RLS now
      - No, defer to a tenancy story
    recommendation: No, defer to a tenancy story
    rationale: The API has no tenant or Okta context to set before queries, so adding RLS now cannot be exercised or tested end to end. It must be done before production use.
    durable: true
    deviates_adr:
      - ADR-0015
estimated_points: 8
package_dependencies:
  - name: pg
    version: ^8.13.0
    ecosystem: npm
    component_id: comp_hr_payroll_api
    rationale: PostgreSQL driver for the defects repository and the migration runner.
  - name: "@types/pg"
    version: ^8.11.0
    ecosystem: npm
    component_id: comp_hr_payroll_api
    rationale: Type definitions for pg.
  - name: tsx
    version: ^4.19.0
    ecosystem: npm
    component_id: comp_hr_payroll_api
    rationale: Runs the TypeScript migration script from an npm script.
notes: |
  ### Data & rollout
  - **Existing data**: no defect tables exist today, so the migration only creates new tables and touches no existing row.
  - **Backfill / seed**: the migration seeds `defect_components` with a few rows, using `insert ... on conflict (project, name) do nothing`, so it is idempotent. `scripts/migrate.ts` records applied files in `schema_migrations` and skips them on re-run.
  - **Settings**: `DATABASE_URL` (no default; the API refuses to start the defects repository without it, with a clear message). Document it in `apps/api/README` or `.env.example` if one exists, otherwise in the migrate script header. The Web App dev proxy target is `API_URL`, default `http://127.0.0.1:3000`, the API's current default.
  - **Provisioning**: a PostgreSQL database reachable by the API and `pgcrypto` or PG13+ for `gen_random_uuid()`. Nothing else.
  - **Order and rollback**: run `npm run migrate` in `apps/api` before deploying the new API, then the API, then the Web App. Rollback: the tables are new and unused by older code, so leaving them is safe; a `001_defects.down.sql` drops `defects` then `defect_components`.

  Design source: the approved prototype `TEST-09-12-STORY-032-design.html`, screens "Report a defect" (form) and "Defect detail" (split). The design pack lists no per-element annotations, so component names come from the prototype's classes in `prototype-utils.css`. Icon used: `flag` only (from `icons.svg`), aria-hidden next to the alert text. `Badge` maps to `.badge`, the summary callout to `.alert-danger`. Design tokens are loaded today by nothing: `apps/web/src/main.tsx` line 3 imports only `./index.css`, whose single line 1 is the tailwind import.

  ```mermaid
  flowchart TD
    Form[DefectForm.tsx] --> Client[defects/api.ts]
    Detail[DefectDetail.tsx] --> Client
    App[App.tsx router] --> Form
    App --> Detail
    Client --> Ctrl[DefectsController]
    Ctrl --> Val[validate-defect.ts]
    Ctrl --> Svc[DefectsService]
    Svc --> Repo[PgDefectsRepository]
    Repo --> DB[(PostgreSQL)]
    Mod[AppModule] --> Ctrl
    Css[index.css] --> Tokens[design/tokens.css and prototype-utils.css]
    classDef touched fill:#f96,color:#000
    class Form,Detail,Client,App,Ctrl,Val,Svc,Repo,Mod,Css touched
  ```
review_focus: |
  IN: create form, validation (server and client), persistence and the detail view for one defect; OUT: attachments, lists/search, component management, auth and tenancy, retention. Riskiest area: the new Postgres layer and migration (no persistence exists yet) and the exact error-summary/inline-message accessibility behaviour for AC 9 and 10. Deliberate departures from the prototype: no reporter name until Okta sign-in exists, save-failed shown inline instead of as a separate screen, ADR-0015 tenancy deferred (see open question).
