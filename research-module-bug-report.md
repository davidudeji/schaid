# Research Module Bug Report

## Critical

### 1. Research state is not durable

- Location: [store.ts](/workspaces/schaid/server/src/store.ts)
- Expected: Project and research mutations survive process restarts.
- Actual: Research projects, notes, references, papers, and Zotero connections live only in memory.
- Root cause: API routes mutate `SchaidStore`; no Prisma repositories or migrations are used.
- Recommended fix: Add normalized tenant-owned models and repository operations, then migration tests.

### 2. Zotero integration is unavailable

- Location: [Research.tsx](/workspaces/schaid/src/pages/research/Research.tsx), [research.ts](/workspaces/schaid/server/src/routes/research.ts)
- Expected: OAuth, live library/collection access, import, and sync.
- Actual: Connect is disabled; server payload-import routes remain but not OAuth.
- Root cause: No OAuth exchange or Zotero Web API client.
- Recommended fix: Implement OAuth and a server-side credential vault before enabling connection UI.

### 3. Paper preview is not a PDF viewer

- Location: Paper Library in [Research.tsx](/workspaces/schaid/src/pages/research/Research.tsx)
- Expected: In-app PDF with navigation and document controls.
- Actual: Signed file metadata plus extracted text is shown.
- Root cause: No PDF.js viewer or permitted signed-PDF delivery.
- Recommended fix: Add permission-checked PDF delivery and PDF.js viewer controls.

## High

### 4. UI permissions are not consistently owner-gated

- Location: Project settings and team controls
- Expected: Owner-only controls hidden or disabled for lower roles.
- Actual: Controls may appear and API rejects unauthorized mutations.
- Root cause: UI does not currently receive or enforce a local owner role consistently.
- Recommended fix: Derive owner/supervisor/viewer capabilities and hide or disable unauthorized actions.

### 5. Team controls depend on membership IDs

- Location: Add member and Assign supervisor modals
- Expected: Member discovery with names and roles.
- Actual: Raw `mem_...` identifiers must be entered.
- Root cause: No tenant membership search/list API for the Research UI.
- Recommended fix: Add scoped membership lookup and searchable member selectors.

### 6. Zotero sync and duplicate provenance are incomplete

- Location: [research.ts](/workspaces/schaid/server/src/routes/research.ts)
- Expected: Item-key/library/DOI/metadata duplicate detection and sync history.
- Actual: Import duplicates DOI/item metadata only in route logic; no durable provenance or sync jobs.
- Root cause: Provenance and sync state are in-memory and not normalized.
- Recommended fix: Persist provider/library/item provenance and implement incremental sync jobs.

### 7. No role-change UI permission regression tests

- Location: Team role API and UI
- Expected: Viewer cannot mutate, owner can manage roles, cross-tenant members rejected.
- Actual: API behavior is present, but no focused automated regression suite.
- Root cause: Existing broad acceptance test is not a complete permission matrix.
- Recommended fix: Add targeted tests for owner, contributor, viewer, supervisor, and cross-tenant roles.

## Medium

### 8. Note update payload is content-only

- Location: Note edit modal and note PATCH API
- Expected: Edit title/privacy/content and optional rich text or folders.
- Actual: Only content is editable by the current modal/API.
- Root cause: UI/API scope is incomplete.
- Recommended fix: Extend note fields and optimistic concurrency, with autosave and export behavior.

### 9. Project creation may expose stale metadata

- Location: Project create/update state
- Expected: Project summary and detail stay synchronized.
- Actual: Summary state is replaced locally, while other server-derived fields may not refresh.
- Root cause: UI is manually merging in-memory responses rather than reloading canonical detail.
- Recommended fix: Reload canonical project detail after mutations or use a shared cache.
