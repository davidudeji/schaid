# Research Module Audit

## Scope

Target: Research Management at `/app/research`.

Inspected:
- [Research.tsx](/workspaces/schaid/src/pages/research/Research.tsx)
- [research.ts](/workspaces/schaid/server/src/routes/research.ts)
- [store.ts](/workspaces/schaid/server/src/store.ts)
- [schema.prisma](/workspaces/schaid/prisma/schema.prisma)
- [App.tsx](/workspaces/schaid/src/App.tsx)
- [Sidebar.tsx](/workspaces/schaid/src/components/layout/Sidebar.tsx)
- [api.ts](/workspaces/schaid/src/lib/api.ts)
- [rules.ts](/workspaces/schaid/server/src/domain/rules.ts)
- [schaid.test.ts](/workspaces/schaid/server/tests/schaid.test.ts)

## Architecture map

- React route: `/app/research`
- Shared layout/navigation: sidebar and permission-aware workspace navigation
- UI: seven local tabs for overview, library, references, Zotero, notes, team/supervisor, and review
- API: `/api/v1/research/*`
- Shared server state: `SchaidStore.researchProjects` and `SchaidStore.zoteroConnections`
- File access: shared signed-file URL infrastructure
- Citation formatting: shared server-side rules
- Authentication: JWT cookie/token auth, tenant middleware, membership and permission checks

## Reusable implementations

- Existing JWT auth, tenant context, Zod validation, and standardized API errors
- Existing project-access helper for institution, participant, supervisor, and viewer checks
- Existing private-note filtering and note optimistic-version conflict handling
- Existing signed file URL infrastructure
- Existing citation formatting for APA, MLA, Chicago, Harvard, and IEEE
- Existing project, member, supervisor, milestone, paper, reference, note, and Zotero API route patterns
- Existing Schaid foundation panels, tables, modals, badges, and toolbar styles

## Persistence findings

| Entity | Current storage | Restart persistence | Database model |
|---|---|---|---|
| Project, membership, supervisor | `SchaidStore.researchProjects` | No | Prisma models exist but API does not use them |
| Milestone/task | In-memory project object | No | Prisma models exist; no repository |
| Paper/version/review | In-memory project object and shared files | Project metadata no | Prisma models exist |
| Note | In-memory project object | No | Prisma model exists |
| Reference/provenance | In-memory project object | No | Prisma model exists, provenance fields incomplete |
| Zotero connection | In-memory `zoteroConnections` | No | No durable credential model |
| Tag/collection/annotation | Not implemented | No | Prisma or dedicated API missing |

## Authorization findings

- Reads and writes are institution-scoped.
- Cross-institution project IDs do not resolve.
- Nonmembers and inactive supervisors receive 404.
- Viewers cannot mutate project records.
- Project settings, archival, team membership, and team role changes require project ownership.
- Milestone review requires an active supervisor assignment.
- Private notes are omitted from detail/list responses and private note mutation checks require ownership.
- Zotero connection operations are institution-and-user scoped.
- Reference duplicate DOI checks are project scoped.

## Remaining risks

1. Research mutations do not use Prisma; server restart loses all changes.
2. The Zotero control is intentionally disabled and has no OAuth or live Web API.
3. Paper Open uses extracted text in a modal, not a PDF.js viewer.
4. Team and milestone controls depend on raw membership IDs and do not expose names or member discovery.
5. Owner-gated UI controls are not hidden for nonowners, although API calls are denied.
6. Browser testing for loading, network failure, permissions, responsiveness, and console errors is not automated.
7. No annotations, literature comparison matrix, CSV/XLSX export, or source-grounded AI is implemented.

## Validation

- `npm run test:api`: 17 tests passed.
- `npm run build:api`: passed.
- `npm run build`: passed.
- No focused browser automation currently covers the Research inventory.
