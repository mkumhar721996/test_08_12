summary: |
  Show the assigned Fundraising Consultant (full name, email, phone) as a read-only section below the existing fields of the organization detail panel opened from the "..." row menu. Visibility is decided by the HR Payroll API (ADR-0002): it returns the consultant block only to WFC Admin, to the assigned Fundraising Consultant, and to Org Admin / Org Staff of that same organization, and omits it otherwise. The Web App renders the section (with "Not on record" and "Unassigned" fallbacks) and offers the "..." menu only for rows the API says the caller can view. The repository currently has NO organization list, "..." menu, detail panel, Edit/Delete buttons, auth or data store (see open questions), so the plan also adds the minimum of those the story needs to be reachable.
scope:
  - description: |
      API domain types and the pure access rule. Create `organization.types.ts` with
      ```ts
      export type Role = 'wfc_admin' | 'fundraising_consultant' | 'org_admin' | 'org_staff';
      export interface Caller { userId: string; role: Role; organizationId?: string }
      export interface FundraisingConsultant { fullName: string; email: string | null; phone: string | null }
      export interface Organization { id: string; name: string; fundraisingConsultantId: string | null; /* existing fields */ }
      ```
      and `organization-access.ts` exporting `canViewOrganization(caller: Caller, org: Organization): boolean` (wfc_admin: all; fundraising_consultant: org.fundraisingConsultantId === caller.userId; org_admin/org_staff: org.id === caller.organizationId) and `canViewFundraisingConsultant` (same rule).
    files:
      - apps/api/src/organizations/organization.types.ts
      - apps/api/src/organizations/organization-access.ts
      - apps/api/src/organizations/organization-access.spec.ts
    rationale: "One rule shared by list filtering (AC11) and detail section (AC4-7)."
  - description: |
      API read endpoints in a new `OrganizationsModule` registered in `AppModule`: `GET /organizations` (only organizations the caller may view, so the Web App never offers "..." for others, AC11) and `GET /organizations/:id` (404 when the caller may not view it). The detail response carries `fundraisingConsultant`: an object `{ fullName, email, phone }` (email/phone `null` when not on record), `null` when none is assigned, and the key omitted entirely when the caller is not allowed (cannot happen for a viewable org under the current rule, but the service still gates it). Data comes through an `OrganizationsRepository` interface (`findAll()`, `findById(id)`, joined to the consultant); the implementation reads PostgreSQL with the tenant set first (ADR-0015). Caller comes from the Okta-validated JWT (ADR-0010) via a `CurrentUser` decorator.
    files:
      - apps/api/src/organizations/organizations.module.ts
      - apps/api/src/organizations/organizations.controller.ts
      - apps/api/src/organizations/organizations.service.ts
      - apps/api/src/organizations/organizations.repository.ts
      - apps/api/src/organizations/organizations.service.spec.ts
      - apps/api/src/organizations/organizations.controller.spec.ts
      - apps/api/src/app.module.ts
    rationale: "ADR-0001/0002: the web app reaches data only through the API, which enforces role access server-side so the section is never sent to unauthorized callers. apps/api/src/main.ts only bootstraps AppModule and stays unchanged (adding an imported module is additive); apps/worker/src/main.ts uses the worker's own separate AppModule in apps/worker/src/app.module.ts, which this plan does not touch."
  - description: |
      Load the design system in the Web App once: in `apps/web/src/index.css` add `@import "../design/tokens.css";` and `@import "../design/prototype-utils.css";` after `@import "tailwindcss";` (index.css currently only imports tailwindcss; it is imported by `main.tsx` line 3). These define `.btn`, `.btn-secondary`, `.btn-danger`, `.card`, `.drawer`, `.dropdown-menu`, `.dropdown-item`, `.text-muted`, `.skeleton`, `.empty-state`, `.alert-danger`, `.field-label`, `.table`, `.table-wrap`, `.page`, `.page-header`, `.page-body`.
    files:
      - apps/web/src/index.css
    rationale: "Tokens and component classes are not loaded by the app today."
  - description: |
      Web: typed client and view. `organizationsApi.ts` with `listOrganizations()` and `getOrganization(id)` calling `/organizations`. `OrganizationList` (page template `table`, inside the app shell) shows rows; each row has an icon-only "..." button (`aria-label="Actions for {name}"`, `.btn-icon` with a glyph from icons.svg; the sprite has no ellipsis glyph, so use `i-sliders` as stand-in, see open questions) opening a `.dropdown-menu` with "View details". Rows only exist for organizations the API returned. `OrganizationDetailPanel` (`.drawer`) shows the existing fields, then `FundraisingConsultantSection`, then the existing Edit and Delete buttons (`.btn-secondary`, `.btn-danger`, unchanged behaviour). `FundraisingConsultantSection` renders a heading "Fundraising Consultant" and a `<dl>` with Full name, Email, Phone one below another; null email/phone render the label with "Not on record"; a null consultant renders "Unassigned" with `.text-muted`; an undefined consultant renders nothing. No inputs or buttons inside. Styling only with tokens (`--space-*`, `--font-size-md`, `--font-weight-semibold`, `--color-fg-muted`, `--color-border`, `--density-gap`, `--icon-size-md`); states: loading (`.skeleton`), empty (`.empty-state`), error (`.alert-danger`).
    files:
      - apps/web/src/organizations/organizationsApi.ts
      - apps/web/src/organizations/OrganizationList.tsx
      - apps/web/src/organizations/OrganizationDetailPanel.tsx
      - apps/web/src/organizations/FundraisingConsultantSection.tsx
      - apps/web/src/organizations/FundraisingConsultantSection.test.tsx
      - apps/web/src/organizations/OrganizationDetailPanel.test.tsx
      - apps/web/src/organizations/OrganizationList.test.tsx
      - apps/web/src/App.tsx
      - apps/web/e2e/organizations.spec.ts
    rationale: "Pure presentational section keeps AC1, 2, 8, 9, 10 unit-testable; visibility rules stay in the API."
tests:
  - |
    API unit (Jest) `organization-access.spec.ts`, written first, covers AC4-7 and AC11:
    ```ts
    expect(canViewOrganization({ userId: 'u1', role: 'wfc_admin' }, orgA)).toBe(true);
    expect(canViewOrganization({ userId: 'fc1', role: 'fundraising_consultant' }, { ...orgA, fundraisingConsultantId: 'fc1' })).toBe(true);
    expect(canViewOrganization({ userId: 'fc1', role: 'fundraising_consultant' }, { ...orgA, fundraisingConsultantId: 'fc2' })).toBe(false);
    expect(canViewOrganization({ userId: 'u2', role: 'org_staff', organizationId: 'A' }, orgB)).toBe(false);
    ```
  - |
    API service spec (AC5): WFC Admin gets the consultant for any organization.
    ```ts
    expect((await service.getOrganization(wfcAdmin, 'B')).fundraisingConsultant).toEqual({ fullName: 'Ada Lovelace', email: 'ada@x.org', phone: '555-0100' });
    ```
  - |
    API service spec (AC6): Org Admin / Org Staff of A see the section for A; for B the request is refused.
    ```ts
    expect((await service.getOrganization(orgAdminA, 'A')).fundraisingConsultant).toBeDefined();
    await expect(service.getOrganization(orgStaffA, 'B')).rejects.toBeInstanceOf(NotFoundException);
    ```
  - |
    API service spec (AC7): assigned Fundraising Consultant sees the section; an unassigned organization is not viewable and is refused with NotFoundException.
  - |
    API service spec (AC8, AC9, AC10): null email and phone are returned as null, no consultant is returned as null.
    ```ts
    expect(detail.fundraisingConsultant).toEqual({ fullName: 'Ada Lovelace', email: null, phone: null });
    expect((await service.getOrganization(wfcAdmin, 'C')).fundraisingConsultant).toBeNull();
    ```
  - |
    API list spec (AC11): `listOrganizations(orgStaffA)` returns only organization A; the FC list returns only assigned organizations.
    ```ts
    expect((await service.listOrganizations(orgStaffA)).map((o) => o.id)).toEqual(['A']);
    ```
  - |
    API controller e2e (supertest, `apps/api/test`): `GET /organizations/B` as Org Staff of A returns 404; `GET /organizations/A` returns 200 with `fundraisingConsultant`.
  - |
    Web unit (Vitest + Testing Library) `FundraisingConsultantSection.test.tsx` (AC1, AC2, AC8, AC9, AC10):
    ```tsx
    render(<FundraisingConsultantSection consultant={{ fullName: 'Ada Lovelace', email: null, phone: '555-0100' }} />)
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.getByText('Email').nextElementSibling).toHaveTextContent('Not on record')
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
    render(<FundraisingConsultantSection consultant={null} />)
    expect(screen.getByText('Unassigned')).toHaveClass('text-muted')
    ```
    A second case with null phone expects `screen.getByText('Phone').nextElementSibling` to have text 'Not on record'.
  - |
    Web unit `OrganizationDetailPanel.test.tsx` (AC1, AC3, AC4-7): section follows the existing fields in DOM order, Edit and Delete are still rendered, and the section is absent when `fundraisingConsultant` is undefined.
    ```tsx
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
    expect(screen.queryByText('Fundraising Consultant')).toBeNull() // undefined consultant
    ```
  - |
    Web unit `OrganizationList.test.tsx` (AC11, plus loading/empty/error states): one "..." button per row returned by the mocked API and none for rows it did not return; `.skeleton` while loading, `.empty-state` for an empty list, `.alert-danger` on failure.
  - |
    Playwright `apps/web/e2e/organizations.spec.ts` (AC1, AC3): with the API mocked via `page.route`, open "..." then "View details" and expect the Fundraising Consultant heading after the existing fields and the Edit and Delete buttons.
assumptions_or_open_questions:
  - |
    The story speaks of an "existing" organization list, "..." row menu, detail panel and Edit/Delete buttons, but I searched `apps/web/src` (only App.tsx, main.tsx, index.css) and `apps/api/src` (only the health controller) and found none of them, nor any auth, role model, database access or consultant data. The plan therefore builds minimal versions. Confirm whether another story is meant to land first.
  - |
    How the API learns the caller's role, organization and consultant id (Okta JWT claim names, ADR-0010) is not defined anywhere in the repository. The plan assumes a `CurrentUser` decorator yielding a `Caller` and mocks it in tests.
  - |
    No organization or consultant schema or Postgres access exists. The plan assumes the `OrganizationsRepository` is backed by PostgreSQL tables (with tenant id and RLS per ADR-0015) created by the story that owns organizations; the migration is not planned here.
  - |
    `apps/web/design/icons.svg` has no "..." (ellipsis) glyph. The plan uses `i-sliders` as the stand-in, which is a design-system gap to confirm.
  - |
    Unauthorized detail requests return 404 rather than 403 so the existence of other organizations is not revealed.
decisions:
  - decision: Enforce Fundraising Consultant visibility in the API, not in the Web App.
    rationale: ADR-0002 puts role-based access in the API, and an omitted field cannot leak through the network response, unlike a hidden element.
    alternatives:
      - Return the block to everyone and hide it in the UI
    durable: true
    evidence:
      - apps/api/src/organizations/organization-access.ts
    scope: api
    status: follows
    follows_adr:
      - ADR-0002
  - decision: Filter the organization list server-side so the "..." menu is rendered only for viewable rows.
    rationale: Satisfies AC11 with one access rule shared by list and detail.
    alternatives:
      - Return all rows with a canView flag
    durable: false
    evidence: []
    scope: api
    status: proposed
  - decision: Represent the detail field as an object when assigned, null when unassigned, and omitted when not allowed.
    rationale: Lets the UI distinguish "Unassigned" from "no section" without extra flags.
    alternatives:
      - A separate visibility boolean
    durable: false
    evidence: []
    scope: project-wide
    status: proposed
open_questions:
  - question: The organization list, "..." menu, detail panel and Edit/Delete buttons do not exist in the repo. Should this story build minimal versions of them, or wait for the story that does?
    options:
      - Build minimal versions here
      - Wait for the prerequisite story
    recommendation: Build minimal versions here
    rationale: The ACs cannot be verified without a reachable panel; the minimal build is small, but it may collide with the owning story if that lands later.
    durable: false
estimated_points: 8
package_dependencies: []
notes: |
  ### Data & rollout

  None for this change's own files: no migration, setting or seed is planned. It does read organization and consultant records, which depend on tables from the organizations story (see open questions); if those tables do not exist, a migration (consultant FK on organization, nullable so existing rows read as "Unassigned") must come first, and deploy order is migrate, then API, then web.

  ### Design system

  The app loads no tokens today: `apps/web/src/index.css` contains only `@import "tailwindcss";` and `main.tsx` line 3 imports it. The plan adds imports of `apps/web/design/tokens.css` and `prototype-utils.css`. The UI uses the `table` page template inside the app shell; the panel is a `.drawer`.

  ```mermaid
  flowchart TD
    Main[main.tsx] --> App[App.tsx]
    App --> List[OrganizationList]
    List --> Panel[OrganizationDetailPanel]
    Panel --> FCSection[FundraisingConsultantSection]
    List --> Client[organizationsApi.ts]
    Client --> Ctl[organizations.controller.ts]
    Ctl --> Svc[organizations.service.ts]
    Svc --> Access[organization-access.ts]
    Svc --> Repo[organizations.repository.ts]
    AppMod[app.module.ts] --> Ctl
    Css[index.css] --> Main
    classDef touched fill:#f96,color:#000
    class App,List,Panel,FCSection,Client,Ctl,Svc,Access,Repo,AppMod,Css touched
  ```
review_focus: |
  Hold the change to the read-only Fundraising Consultant section and the minimal list, menu and panel needed to reach it; editing the consultant is out of scope. The riskiest part is the access rule (`canViewOrganization`), which must be enforced in the API and cover all four roles and the "other organization" cases. The 404 for unauthorized detail requests and the three-way field shape (object, null, omitted) are deliberate.
