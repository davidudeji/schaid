# Research Module Implementation Plan

This is the prioritized audit-first plan. It does not represent implemented feature completion.

## P0 — Safety and Persistence

1. Add normalized Prisma models for projects, memberships, supervisors, milestones, tasks, papers, versions, annotations, notes, references, collections, tags, and Zotero connections.
2. Replace in-memory research mutations with tenant-scoped database repository operations.
3. Remove plaintext API-key/Zotero credential storage design and implement an encrypted credential store or OAuth token vault.
4. Add database constraints for duplicate DOI/item key/library provenance and tenant ownership.
5. Add integration tests for tenant isolation and restart persistence.

## P1 — Repair Existing UI and Working APIs

1. Add project selection/switching and selected-project state.
2. Add owner-gated project edit/archive controls.
3. Add reference details/edit modal and complete metadata fields.
4. Add team add/remove/role controls and supervisor assignment UI.
5. Add milestone creation and supervisor review controls.
6. Add note edit/delete/export/autosave UI with optimistic concurrency handling.
7. Wire library paper Open to signed file retrieval and an in-app PDF viewer.
8. Replace audit-only Zotero placeholders with real connection or clearly disable the control until OAuth exists.

## P2 — Zotero Foundation

1. Implement OAuth/Web API credential exchange server-side.
2. Retrieve personal/group libraries and collections.
3. Add collection preview and selected-item/import workflows.
4. Persist provenance: provider, library ID, item key, import date, sync date, and library version.
5. Implement item-key, DOI, and normalized metadata duplicate detection.
6. Add paginated synchronization, incremental version tracking, retry, cancellation, history, and error reporting.

## P3 — PDF and Note Features

1. Integrate PDF.js or an existing suitable viewer.
2. Support page navigation, zoom, search, thumbnails, download, and print where permitted.
3. Persist text anchors and page-specific annotations.
4. Add annotation editing/deletion/navigation/search/export.
5. Add note folders, rich text/Markdown, links to references/PDF annotations, search, and export.

## P4 — Citations and Literature Review

1. Complete CSL-compatible citation/bibliography support.
2. Add citation insertion and structured citation identifiers.
3. Add literature review records and a customizable comparison matrix.
4. Add CSV/XLSX export.

## P5 — Collaboration and AI

1. Add complete role and granular permission enforcement.
2. Add research activity and review comments.
3. Implement source-grounded paper summarization and gap analysis.
4. Ensure private resources cannot enter AI context and every claim is attributable to source passages.

## P6 — Quality and Final Validation

1. Add component/API tests for every inventoried control.
2. Run responsive, accessibility, console/network, and permission testing.
3. Run API and build suites, then document any remaining known limitations.
