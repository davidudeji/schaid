# Research Management Implementation Report

## Delivered in this implementation pass

- Added project selection across visible research projects.
- Added project edit/status settings and confirmed archive actions.
- Added reference edit and delete controls with complete modal fields.
- Added team member add/remove controls.
- Added supervisor assignment controls.
- Added milestone creation and approve/request-changes controls.
- Added note edit, delete, and Markdown export controls.
- Added optimistic note update handling through the existing versioned PATCH API.
- Added paper Open/preview behavior using signed file URLs and extracted text.
- Disabled the unverified Zotero connection form and clearly marked live OAuth/Web API connection as unavailable.
- Added Zotero reference provenance fields.
- Added item-key, DOI, and normalized metadata duplicate matching.
- Added manual-reference provenance.
- Added research note DELETE API support.

## Existing functionality preserved

- Existing project, member, supervisor, milestone, paper, reference, note, bibliography, and Zotero import routes.
- Existing tenant and project-access enforcement.
- Existing owner-only team management and project archive rules.
- Existing active-supervisor milestone review enforcement.
- Existing citation formatting and private-note behavior.

## Components reused

- Existing Schaid foundation panels, tables, modals, badges, and toolbar styles.
- Existing `apiFetch` and `ApiClientError`.
- Existing signed file URL infrastructure.
- Existing Express/Zod authorization and validation patterns.

## API changes

- Added `DELETE /research/projects/:id/notes/:noteId`.
- Added `PATCH /research/projects/:id/members/:membershipId` for owner-controlled role changes.
- Restricted project settings updates to project owners.
- Expanded Zotero import duplicate detection and provenance metadata.
- Added provenance to manually-created references.
- Replaced Zotero plaintext API-key storage with a server-side credential digest.

## UI changes

- Updated [Research.tsx](/workspaces/schaid/src/pages/research/Research.tsx) with project switching and mutation workflows.
- Added owner-gated project and team controls.
- Added supervisor and milestone workflow controls.
- Added note lifecycle controls and Markdown export.
- Added reference edit/delete controls.
- Added paper preview.

## Validation

- `npm run test:api`: 17 tests passed.
- `npm run build:api`: passed.
- `npm run build`: passed.

## Known limitations

- No Prisma research migration or restart-persistent repository was added.
- Zotero OAuth, live library/collection retrieval, pagination, sync jobs, cancellation, and retry history remain unimplemented.
- Live Zotero API-key connection was deliberately disabled to avoid a false or insecure integration.
- Paper preview uses signed file metadata and extracted text, not a full PDF.js reader.
- Literature review matrices, CSV/XLSX export, structured citations, and source-grounded AI are not implemented.
- Database constraints and normalized collections/tags/annotations still require a persistence migration.
