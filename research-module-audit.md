# Research Module Audit

## Scope

Audited the existing Schaid Research Management route, React page, shared navigation, in-memory store, Express API, file APIs, citation domain rules, authentication/permissions, and API acceptance tests.

## Architecture

- Route: `/app/research` in [App.tsx](/workspaces/schaid/src/App.tsx)
- Navigation: [Sidebar.tsx](/workspaces/schaid/src/components/layout/Sidebar.tsx)
- UI: [Research.tsx](/workspaces/schaid/src/pages/research/Research.tsx)
- API: [research.ts](/workspaces/schaid/server/src/routes/research.ts)
- Shared state: [store.ts](/workspaces/schaid/server/src/store.ts)
- Citation rules: [rules.ts](/workspaces/schaid/server/src/domain/rules.ts)
- Test suite: [schaid.test.ts](/workspaces/schaid/server/tests/schaid.test.ts)

## Reusable Implementations

- Existing JWT authentication, tenant middleware, membership lookup, permissions, Zod validation, and standardized API errors.
- Existing project access helper that restricts project reads/writes to institution members and active supervisors.
- Existing signed file storage/download infrastructure under `/files`.
- Existing project members, supervisors, milestones, tasks, papers, notes, references, and paper review structures.
- Existing private-note filtering and note version-conflict support.
- Existing citation formatting for APA, MLA, Chicago, Harvard, and IEEE.
- Existing notification creation for supervision and review events.

## Persistence Findings

| Data | Persistence | Finding |
|---|---|---|
| Research projects | In-memory `SchaidStore` | Reset on process restart; no database model |
| Zotero connections | In-memory `SchaidStore` | Reset on process restart; credentials stored unencrypted |
| References | In-memory project data | API persists only for the process lifetime |
| Notes | In-memory project data | Private filtering is implemented; no delete/export/autosave |
| Papers | In-memory project data + shared file store | Paper metadata can persist only in memory; file data may be separate |
| Milestones/tasks/reviews | In-memory project data | No dedicated UI for mutation |

No Prisma research models are present. All research entities are currently unpersisted across server restarts.

## Authorization and Isolation

- Project reads and writes are scoped to `institutionId`.
- Nonmembers and inactive supervisors receive 404 for inaccessible projects.
- Viewers are blocked from project mutations.
- Owners control team membership removal and project archival.
- Only active assigned supervisors can approve/review milestones.
- Private notes are filtered from project detail and note-list responses; server update logic prevents a private note's owner being changed by another user.
- Zotero connection status and credential operations are scoped to institution and user.
- Zotero import verifies project write access before mutating references.

## Known Data and API Risks

1. Zotero API keys are accepted and held as plaintext server state.
2. The current Zotero implementation is a payload-import adapter, not an OAuth/Web API v3 integration.
3. Zotero duplicate matching currently checks DOI only; item key/library provenance and normalized metadata matching are absent.
4. Reference editing API exists, but UI editing/metadata normalization is incomplete.
5. The first visible project is automatically selected; there is no project selector or selected-project route state.
6. Project list can expose metadata-only entries to metadata administrators, but project detail still requires project access.

## Architectural Problems

- Research entities are embedded in `SchaidStore.researchProjects` instead of normalized database models.
- The UI duplicates route-state/data-loading logic rather than using a shared research service or React Query cache.
- The backend mixes domain behavior and route logic.
- Zotero connection state is not represented by a durable, encrypted credential store.
- Reference and paper models lack complete provenance fields required by the PRD.
- The module only exposes a subset of the existing backend capabilities.

## Validation

Ran `npm run test:api`: 16 tests passed. Existing API acceptance tests validate research duplicate DOI blocking, project updates, owner-controlled team membership, citation formatting, private note behavior, and the newly added Zotero import shape.
