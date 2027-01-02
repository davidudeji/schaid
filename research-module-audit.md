# Research Module Audit

## Codebase Findings

- The Research module is implemented by `src/pages/research/Research.tsx`.
- The backend uses `server/src/routes/research.ts` on the `/api/v1` Express router.
- Research state is held in the in-memory `SchaidStore.researchProjects` collection.
- Existing project, reference, bibliography, note, team, milestone, and PDF paper review behavior is implemented in the existing API.
- The route is tenant scoped and uses the existing authentication, membership, permission, and notification infrastructure.

## Architecture

- UI: React/TypeScript with existing Schaid foundation styles and Lucide icons.
- API: Express 5 with Zod request validation.
- State: in-memory store for the demo/MVP implementation.
- Citation formatting: existing `formatCitation` and `formatBibliography` domain rules.

## Audit Summary

| Area | Status |
|---|---|
| Project creation | Working |
| Project data loading | Working |
| Project update/archive | API working; UI project editing remains limited |
| Reference list | Working |
| Reference create/delete/search | Implemented |
| Reference edit | API working; UI edit remains limited |
| Bibliography generation | Working for valid stored records |
| Research notes | Working with private-note tenant/author behavior |
| Team and supervisor display | Working |
| Zotero connection status | Implemented in server memory |
| Zotero import | Implemented for validated payload imports; live Web API retrieval is not yet implemented |
| PDF open | Disabled until file download/view routing exists |
| Literature review matrix | Not implemented |
| AI assistant | Not implemented |
| Research planner | Existing project tasks/milestones are not exposed by dedicated UI |

## Critical Findings

1. The Paper Library Open control was disabled and could not open a PDF.
2. The References view had no working add, search, or delete controls.
3. Zotero had no connection/import UI or server endpoints.
4. Reference data did not expose provenance or Zotero synchronization metadata.
5. The module did not expose a project switcher, so only the first visible project was loaded.
