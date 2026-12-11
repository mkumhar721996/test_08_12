summary: |
  Add a read-only "Defect detail" screen. The HR Payroll API (NestJS) gets `GET /defects/:id`, which returns one defect with its reported fields (title, description, severity, priority, project, component) and its attachment metadata (id, file name, content type, size), or 404 when none exists. The Web App (React/Vite/Tailwind) gets a `/defects/:id` view that fetches it through the API only (ADR-0001/0002) and renders the approved design's five states: default, second-defect, loading, not-found and error. A missing severity or priority shows its label with "Not set"; an empty attachments list shows "No attachments". Comments, history, state changes, editing and attachment upload/download are out of scope.
scope:
  - description: |
      API: defect read model and repository port. Define `Defect`, `DefectAttachment` types (severity and priority are `string | null`; `attachments` is an array) and an injectable `DEFECT_REPOSITORY` token with `findById(id: string): Promise<Defect | null>`. Ship an in-memory implementation as the only binding for now (see open questions) — no invented rows are seeded in production code.
      ```ts
      export interface DefectAttachment { id: string; fileName: string; contentType: string; sizeBytes: number }
      export interface Defect { id: string; title: string; description: string; severity: string | null; priority: string | null; project: string; component: string | null; attachments: DefectAttachment[] }
      export interface DefectRepository { findById(id: string): Promise<Defect | null> }
      ```
    files:
      - apps/api/src/defects/defect.types.ts
      - apps/api/src/defects/defect.repository.ts
      - apps/api/src/defects/in-memory-defect.repository.ts
    rationale: |
      Keeps the controller independent of storage, since the PostgreSQL schema and the create-defect write path belong to the sibling intake story.
  - description: |
      API: `DefectsController` with `@Get('defects/:id')` that calls the repository and throws `NotFoundException('Defect not found')` on null; `DefectsModule` registered in `AppModule`. Returns only the requested defect and its own attachments (AC 4, 5).
    files:
      - apps/api/src/defects/defects.controller.ts
      - apps/api/src/defects/defects.module.ts
      - apps/api/src/app.module.ts
    rationale: |
      ADR-0001/0002: screens reach data only through the HR Payroll API. Unchanged and still correct: apps/api/src/main.ts only calls NestFactory.create(AppModule), so it picks up the extra module with no edit; apps/worker/src/main.ts imports the worker's own separate AppModule in apps/worker/src/app.module.ts, not the API's, so it is unaffected.
  - description: |
      Web: load the design tokens and the design system's component stylesheet once. In `apps/web/src/index.css`, after `@import "tailwindcss";` add `@import "../design/tokens.css";` and `@import "../design/prototype-utils.css";` (the latter defines `.page`, `.page-header`, `.page-title`, `.page-body`, `.card`, `.badge`, `.breadcrumb`, `.alert`, `.alert-danger`, `.empty-state`, `.skeleton`, `.stack`, `.cluster`, `.grid`, `.list-row`). `index.css` is imported by `apps/web/src/main.tsx` line 3. Tokens are not loaded by the app today.
    files:
      - apps/web/src/index.css
    rationale: |
      Every UI step must style by token; nothing currently imports them.
  - description: |
      Web: API client and route. `fetchDefect(id): Promise<Defect>` calls `GET /api/defects/${encodeURIComponent(id)}`; throws `DefectNotFoundError` on 404 and a generic `Error` otherwise. Add a Vite dev proxy `/api` to the API in `vite.config.ts`. `App.tsx` parses `window.location.pathname` with the pattern `^/defects/([^/]+)$` (no router dependency) and renders `DefectDetailPage`; other paths keep the current placeholder.
    files:
      - apps/web/src/defects/defect-api.ts
      - apps/web/src/defects/defect.types.ts
      - apps/web/vite.config.ts
      - apps/web/src/App.tsx
    rationale: |
      Minimal routing for one screen; adding react-router is not justified by this story.
  - description: |
      Web: `DefectDetailPage` (page template: split/detail inside the app shell content area, using `.page`, `.page-header`, `.page-body`). One `<h1 class="page-title">` with the defect title and the id in `--font-family-mono`; `.breadcrumb` starting at "Boards" is NOT used since no defect section exists in the sidebar, so the breadcrumb shows "Defects / <id>" (see open questions). Main `.card` is a `<dl>` with labels Title, Description, Severity, Priority, Project, Component. Missing severity/priority render the label plus "Not set" in `--color-fg-faint`. Second `.card` "Attachments" is a `<ul>` of `.list-row` items (file name, content type, size) or an `.empty-state` reading "No attachments". Tokens: `--color-surface`, `--color-surface-subtle`, `--color-border`, `--color-fg`, `--color-fg-muted`, `--color-fg-faint`, `--font-size-3xl`/`xl`/`md`/`sm`, `--font-weight-medium`, `--space-1..3`, `--density-gap`, `--density-padding`, `--radius-card`, `--section-gap`. States: loading = `.skeleton` blocks for header and card; not-found = `.empty-state` with heading "Defect not found" and text saying no defect has this id plus what to try; error = `.alert .alert-danger` (`role="alert"`) with a retry `.btn`; default and second-defect are the same component keyed by id. Re-fetch when the id changes so only that defect's data is shown. Icons: only the `tag` glyph (decorative, `aria-hidden`) via the sprite `apps/web/design/icons.svg`, sized `--icon-size-md`. Copy: sentence case, plain, no exclamation marks.
    files:
      - apps/web/src/defects/DefectDetailPage.tsx
    rationale: |
      Implements the approved "Defect detail" screen and ACs 1-8.
tests:
  - |
    API unit, write first, `apps/api/src/defects/defects.controller.spec.ts` (AC 1, 2, 4):
    ```ts
    repo.findById.mockResolvedValue(defectWithAttachments)
    await expect(controller.findOne('DEF-1')).resolves.toEqual(defectWithAttachments)
    expect(repo.findById).toHaveBeenCalledWith('DEF-1')
    ```
  - |
    API unit (AC 3): `repo.findById.mockResolvedValue(null)`, then `await expect(controller.findOne('NOPE')).rejects.toBeInstanceOf(NotFoundException)`.
  - |
    API e2e, `apps/api/test/defects.e2e-spec.ts` with the in-memory repository seeded by the test (AC 1, 3, 5): `GET /defects/DEF-1` returns 200 and `body.id === 'DEF-1'`, `body.attachments` has only DEF-1's files and no field of DEF-2; `GET /defects/missing` returns 404.
  - |
    Web unit, `apps/web/src/defects/DefectDetailPage.test.tsx` with `fetchDefect` mocked (AC 1, 4): `expect(await screen.findByRole('heading', { level: 1, name: /Login fails/ })).toBeInTheDocument()` and each of title, description, project, component text is present.
  - |
    Web unit (AC 2, 6): with two attachments `expect(screen.getByText('trace.log')).toBeInTheDocument()`; with `attachments: []` `expect(screen.getByText('No attachments')).toBeInTheDocument()`.
  - |
    Web unit (AC 7, 8): with `severity: null, priority: null`, `const sev = screen.getByText('Severity').closest('div')!; expect(within(sev).getByText('Not set')).toBeInTheDocument()` and the same for Priority.
  - |
    Web unit (AC 3 and error/loading states): 404 rejection shows `screen.getByText('Defect not found')`; other rejection shows `getByRole('alert')`; before resolve a `.skeleton` is in the document.
  - |
    Web unit (AC 5): render at id `A` then rerender with id `B`; `expect(screen.queryByText('Title of A')).not.toBeInTheDocument()` and B's attachments only are listed.
  - |
    Web e2e, `apps/web/e2e/defect-detail.spec.ts` with Playwright `page.route('**/api/defects/*', ...)` stubbing the API: opening `/defects/DEF-1` shows its title and "Not set"; `/defects/none` shows "Defect not found".
assumptions_or_open_questions:
  - |
    No defect storage or create endpoint exists in the repo (read apps/api/src: only health) and creating defects is a sibling story, so the real PostgreSQL-backed repository and schema are not part of this plan. Until it lands, the in-memory repository is empty in production, so every id returns not-found outside tests.
  - |
    Attachment limits (size, types) are still to be confirmed project-wide; this story only lists attachment metadata, with no upload, download or limit enforcement.
  - |
    Retention, backup/restore, and user/defect volume questions deferred from the epic are not answerable from this story and do not affect a read-only view.
  - |
    Authentication (Okta JWT, ADR-0010), role-based access (ADR-0002) and tenant row-level security (ADR-0015) are not wired in the API yet; the endpoint adds none and should gain them when that infrastructure lands.
  - |
    The sidebar has no defect section (Overview, Boards, My tasks, Settings only; a new top-level section is a shell change), so the breadcrumb root and the entry link to the defect detail route are undecided. Brand wording says "task/board" while the story says "defect"; the plan uses "defect" as the story does.
decisions:
  - decision: Expose the defect as GET /defects/:id returning 404 when missing.
    rationale: Standard REST read; the web app maps 404 to the not-found state.
    alternatives:
      - 200 with a null body
    durable: true
    evidence:
      - apps/api/src/defects/defects.controller.ts
    scope: api
    status: proposed
  - decision: Hide storage behind a DEFECT_REPOSITORY port with an in-memory binding for now.
    rationale: Persistence belongs to the intake story; the port lets it swap in PostgreSQL without touching the controller or web app.
    alternatives:
      - Add TypeORM/Prisma and a migration here
    durable: true
    evidence:
      - apps/api/src/defects/defect.repository.ts
    scope: api
    status: proposed
  - decision: Route /defects/:id by parsing window.location without adding a router library.
    rationale: One screen needs one route; avoids a new dependency.
    alternatives:
      - react-router
    durable: false
    evidence: []
    scope: web
    status: proposed
open_questions:
  - question: Should this story ship with an empty in-memory repository, or wait for or include the PostgreSQL-backed defect storage from the intake story?
    options:
      - Ship with the port and in-memory repository
      - Include PostgreSQL storage and migration in this story
    recommendation: Ship with the port and in-memory repository
    rationale: Storage and the write path are the sibling create-defect story's work; including them here would double the scope.
    durable: true
estimated_points: 5
package_dependencies: []
notes: |
  ### Data & rollout

  None — read-only endpoint and screen; no schema, stored data, settings or provisioning (storage is deferred, see open questions). Deploy API before web; rollback is reverting the change.

  Tokens are loaded via `apps/web/src/index.css` (imports of `../design/tokens.css` and `../design/prototype-utils.css`); `apps/web/src/main.tsx:3` imports that file, and `vite.config.ts` already uses `@tailwindcss/vite`. Classes named in the UI step all exist in `prototype-utils.css` (`.page`, `.page-header`, `.page-body`, `.page-title`, `.card`, `.badge`, `.breadcrumb`, `.alert-danger`, `.empty-state`, `.skeleton`, `.list-row`, `.stack`, `.cluster`).

  ```mermaid
  flowchart TD
    Main[web main.tsx] --> App[web App.tsx]
    App --> Page[DefectDetailPage]
    Page --> Client[defect-api.ts]
    Client -->|GET /api/defects/:id| Ctl[DefectsController]
    Ctl --> Port[DEFECT_REPOSITORY]
    Port --> Mem[in-memory repository]
    AppMod[api app.module.ts] --> Ctl
    classDef touched fill:#f96,color:#000
    class App,Page,Client,Ctl,Port,Mem,AppMod touched
  ```
review_focus: |
  Hold the change to the read-only detail view (fields plus attachment list) and its API read endpoint; editing, comments, history, upload and persistence are out. Riskiest parts are the id-change refetch (AC 5, stale data from another defect) and the state handling for loading, not-found and error. The empty in-memory repository is deliberate pending the intake story's storage.
