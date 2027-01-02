# Research Module Bug Report

## Critical

### 1. Real Zotero integration is absent

- Location: Zotero tab in [Research.tsx](/workspaces/schaid/src/pages/research/Research.tsx)
- Expected: OAuth/authorization callback, account verification, library/collection retrieval, paginated import, incremental sync.
- Actual: Local form stores a user-supplied ID and API key and creates synthetic library metadata.
- Root cause: No OAuth exchange, Zotero Web API client, collection synchronization, or credential vault exists.
- Recommended fix: Implement server-side OAuth/Web API v3 integration and encrypted credential storage. Do not accept long-lived API keys in a browser form.

### 2. Paper Open action has no implementation

- Location: Paper Library table in [Research.tsx](/workspaces/schaid/src/pages/research/Research.tsx)
- Expected: Open/download permitted PDF.
- Actual: Button is disabled.
- Root cause: No UI file retrieval or PDF viewer route is wired to paper `fileId`.
- Recommended fix: Add signed-URL/open and reader routes, permission checks, and a PDF viewer.

### 3. Research data is not durable

- Location: [store.ts](/workspaces/schaid/server/src/store.ts)
- Expected: Data persists after restarts and is represented in the database.
- Actual: Projects, Zotero connections, references, notes, papers, and milestones remain in memory.
- Root cause: No Prisma research models or repository implementation.
- Recommended fix: Introduce tenant-owned normalized models and migrate existing routes/references to database operations.

## High

### 4. Project switching is missing

- Location: Research page initialization in [Research.tsx](/workspaces/schaid/src/pages/research/Research.tsx)
- Expected: User can select among visible projects.
- Actual: Page loads the first returned project and has no selector.
- Root cause: Component stores only one `project` and never exposes project list selection.
- Recommended fix: Load project summaries, add a selector, and fetch selected project detail.

### 5. Reference editing/details are missing

- Location: References tab in [Research.tsx](/workspaces/schaid/src/pages/research/Research.tsx)
- Expected: Open details, edit metadata, and duplicate/archive actions.
- Actual: Rows have only delete; edit API exists but no UI.
- Root cause: UI exposes a subset of backend functionality and incomplete metadata.
- Recommended fix: Add reference detail/edit modal and complete metadata fields.

### 6. Team and milestone actions are missing

- Location: Team & supervisor and Supervisor review tabs.
- Expected: Add/remove member, change role, assign supervisor, and approve/request changes.
- Actual: Read-only displays; backend routes exist.
- Root cause: UI has no mutation forms or action handlers.
- Recommended fix: Add owner/supervisor-gated action controls and confirmation/error states.

### 7. Note management is incomplete

- Location: Research notes tab.
- Expected: Edit, delete, autosave, folders, export, and reference/PDF linking.
- Actual: Create and list work only; no edit/delete/export UI.
- Root cause: Note UI is not connected to PATCH API and lacks required data model fields.
- Recommended fix: Implement autosave with version conflict handling and note lifecycle controls.

### 8. Zotero duplicate prevention is incomplete

- Location: Zotero import route in [research.ts](/workspaces/schaid/server/src/routes/research.ts)
- Expected: library ID, item key, DOI, and normalized metadata matching.
- Actual: DOI-only match; imported item key/library fields are ignored.
- Root cause: Imported provenance fields are not modeled or checked.
- Recommended fix: Persist provenance and implement all PRD duplicate keys.

## Medium

### 9. Dashboard actions are mostly absent

- Location: Research Overview tab.
- Expected: Real totals, recent activity, milestone deadlines, and navigation actions.
- Actual: A few project metrics and static read-only panels.
- Root cause: No aggregate research dashboard endpoint or UI activity data.
- Recommended fix: Add dashboard summary queries and functional navigation controls.

### 10. Project edit/archive controls are absent

- Location: Project Overview.
- Expected: Edit, status change, archive, and delete confirmation.
- Actual: Project is display-only; PATCH/DELETE APIs exist.
- Root cause: No project management controls in UI.
- Recommended fix: Add owner-gated edit/archive dialog and explicit archive confirmation.

### 11. Zotero status endpoint has no synchronization state

- Location: Zotero tab/status API.
- Expected: import history, failed sync/retry/cancel, collection browsing.
- Actual: Returns connection, library, and last sync state only.
- Root cause: No synchronization job model or live library model.
- Recommended fix: Add sync job entities and status/history APIs.

## Data/Persistence Verification

- Existing API suite passes.
- No automated browser interaction test currently inventories or exercises Research controls.
- No database migration exists for any research entity.
