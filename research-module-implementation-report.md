# Research Module Implementation Report

## Features implemented

- Added capability metadata to project detail responses for owner, team, milestone, and supervisor controls.
- Owner-only project settings remain gated on the API and are hidden in the UI.
- Added member discovery to team/supervisor modals using the institution membership endpoint.
- Added member role updates and existing team add/remove workflows.
- Completed reference create/edit fields, including type, DOI, URL, publisher, volume, issue, pages, and container metadata.
- Added reference CSV export.
- Completed note title, privacy, content edit, delete, export, and optimistic version conflict handling.
- Added server-side duplicate DOI protection for reference edits.
- Replaced Zotero plaintext API-key state with a credential digest in the in-memory adapter.
- Added normalized Prisma schema models for Zotero credentials, libraries, collections, sync jobs, annotations, and literature reviews.
- Added a database migration for Zotero and research provenance fields.

## Existing defects repaired

- Project detail now exposes whether the current membership can manage or review.
- Team and milestone controls are hidden when the current capability is unavailable.
- Team role changes now have a dedicated PATCH API and UI select.
- Project settings PATCH now requires owner role.
- Note PATCH now supports title and privacy changes.
- Membership selectors replace raw membership ID entry where membership discovery is available.
- Reference edits include the previously missing URL/refType/volume/issue/pages fields.

## Components reused

- Schaid foundation panels, tables, modals, badges, and toolbar styles.
- Shared `apiFetch`, auth token, Zod validation, and standardized API errors.
- Existing project access and active-supervisor authorization helpers.
- Existing file signed-URL infrastructure and extracted-text reader.
- Existing Prisma models and citation rules.

## Database/API changes

- Extended `ResearchReference` provenance fields.
- Added Zotero credential, library, collection, sync job models.
- Added research annotation and literature review models.
- Added migration `202701020524_research_persistence`.
- Added `PATCH /research/projects/:id/members/:membershipId`.
- Expanded note PATCH and reference PATCH payloads.
- Expanded project detail with `capabilities`.

## Controls implemented or repaired

- Project settings
- Team add/remove/role
- Supervisor assignment
- Milestone creation/review
- Reference create/edit/delete/search/export
- Note create/edit/delete/export
- Zotero safety-state disconnect
- Paper extracted-text preview

## Automated validation

- `npm run test:api`: 17 tests passed.
- `npm run build:api`: passed.
- `npm run build`: passed.

## Known limitations

- Research mutations remain in the in-memory store and do not yet use Prisma repositories.
- The migration may require correction of preexisting Prisma schema relation errors before production migration.
- Zotero remains intentionally disabled until OAuth and a real credential vault are implemented.
- Paper preview is extracted text, not a full PDF.js reader.
- No live annotation CRUD or literature comparison matrix API is implemented yet.
- No source-grounded AI summarization or gap analysis is implemented.
- Browser automation was not added for all inventoried controls.
