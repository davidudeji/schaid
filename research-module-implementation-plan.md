# Research Module Implementation Plan

This plan starts after the audit gate and is not implemented feature completion.

## P0 — Safety and Persistence

1. Reuse and extend the existing Prisma project, member, supervisor, milestone, task, paper, note, and reference models.
2. Replace in-memory research mutations with tenant-scoped Prisma repository operations.
3. Add institution ownership to every project child and enforce cascades.
4. Add unique constraints for project/member, DOI, item-key/library provenance, and paper version/checksum combinations.
5. Implement a real encrypted credential or OAuth token store; remove payload-import API-key design.
6. Add restart-persistence and cross-tenant integration tests.

## P1 — Repair existing UI and APIs

1. Hide or disable project/team/supervisor controls for unauthorized roles.
2. Replace raw membership IDs with scoped member/supervisor discovery.
3. Reload canonical project detail after create/update/archive and role changes.
4. Complete reference create/edit validation and duplicate error presentation.
5. Improve note title/privacy editing and optimistic conflict resolution.
6. Replace the paper extracted-text modal with an authorized PDF viewer.
7. Clearly remain in disabled Zotero safety state until OAuth exists.

## P2 — Zotero foundation

1. Implement OAuth authorization and server-side callback/token exchange.
2. Retrieve personal/group libraries and collections.
3. Add collection preview and selected-item import.
4. Persist provider, library ID, item key, import/sync dates, and library version.
5. Implement item-key, DOI, and normalized metadata duplicate detection.
6. Add pagination, incremental sync, retry, cancellation, history, and errors.

## P3 — PDF and notes

1. Integrate PDF.js or an existing suitable viewer.
2. Add page navigation, zoom, search, thumbnails, download, and permitted print.
3. Persist text anchors and page-specific annotations.
4. Add annotation edit/delete/navigation/search/export.
5. Add note folders, rich text/Markdown, reference/PDF links, search, and export.

## P4 — Citations and literature review

1. Add complete CSL-compatible citation and bibliography support.
2. Add citation insertion and structured citation identifiers.
3. Add literature review records and a configurable comparison matrix.
4. Add CSV/XLSX export.

## P5 — Collaboration and AI

1. Implement granular role and permission checks.
2. Add activity history and review comments.
3. Implement source-grounded summarization and gap analysis.
4. Prevent private resources from entering AI context and attribute claims to source passages.

## P6 — Quality and final validation

1. Add focused API tests for every mutation and role matrix.
2. Add browser tests for every inventoried control.
3. Test loading, empty, validation, network, confirmation, responsive, accessibility, and console states.
4. Run API, web build, migrations, and test suites.
5. Document remaining limitations in the implementation report.
