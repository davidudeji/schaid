# Research Module Button Inventory

| Page | Control | Expected behavior | Actual behavior | Backend dependency | Status | Priority |
|---|---|---|---|---|---|---|
| Header | Select research project | Switch and load selected project | Loads project detail and updates selected state | `GET /research/projects/:id` | Working | High |
| Header | Project settings | Owner can edit status/title/description/archive | Opens modal; API owner-gates mutations | `PATCH/DELETE /research/projects/:id` | Working, UI not owner-hidden | High |
| Header | New project | Create project | Opens form and creates project | `POST /research/projects` | Working | High |
| Toolbar | Seven tab buttons | Switch views | Switch local tab state | Project detail APIs | Working | Medium |
| Overview | Approve/Changes milestone | Supervisor reviews milestone | Calls review API with comment prompt | Milestone review route | Working but supervisor-only | High |
| Library | Open | Open signed paper file | Retrieves signed URL and shows extracted text modal | Signed file API | Partial; no PDF viewer | Critical |
| References | Search | Filter title, author, DOI | Local filtering | None | Working | Medium |
| References | Add reference | Add supported metadata | Opens form and persists | Reference POST | Working | High |
| References | Edit reference | Edit complete metadata | Opens prefilled modal and persists | Reference PATCH | Working | High |
| References | Delete reference | Confirm and delete | Confirmed API delete and local removal | Reference DELETE | Working | High |
| Bibliography | Style select | Choose APA/MLA/Chicago/Harvard/IEEE | Local style selection | Bibliography POST | Working | Medium |
| Bibliography | Generate | Format stored references | Calls API and renders text notice | Bibliography POST | Working | High |
| Zotero | Connect unavailable | Must be disabled until real OAuth | Clearly disabled with unavailable message | None | Working safety state | Critical |
| Zotero | Disconnect | Disconnect account | Works only when connection exists | Zotero DELETE | Working | High |
| Notes | Title/content/private | Create note | Validates and persists | Note POST | Working | High |
| Notes | Save note | Create note | Updates local state | Note POST | Working | High |
| Notes | Export Markdown | Download notes | Generates Markdown blob | None | Working | Medium |
| Notes | Edit | Edit note content | Optimistic concurrency sends expected version | Note PATCH | Working | High |
| Notes | Delete | Confirm/delete note | Confirmed API delete | Note DELETE | Working | High |
| Team | Add member | Owner adds membership and role | Opens form and persists | Member POST | Working | High |
| Team | Role select | Owner changes role | Persisted role update | Member PATCH | Working | High |
| Team | Remove | Owner removes member | Confirmed delete | Member DELETE | Working | High |
| Team | Assign supervisor | Assign active membership | Persists supervisor dates | Supervisor POST | Working | High |
| Review | Add milestone | Create milestone with due date | Opens form and persists | Milestone POST | Working | High |
| Review | Approve/Changes | Available to active supervisor | Calls review API | Milestone review POST | Working | High |
| Project modal | Create/Cancel/X/backdrop | Submit or dismiss | Native form validation and local close | Project POST | Working | Medium |
| Reference modal | Fields/submit/cancel | Edit/create complete metadata | Calls API and updates state | Reference POST/PATCH | Working | High |
| Project settings modal | Fields/archive/cancel/save | Edit/archive owner project | Calls API and updates state | Project PATCH/DELETE | Working, confirmation for archive | High |
| Milestone modal | Fields/create/cancel | Create milestone | Calls API and updates state | Milestone POST | Working | High |
| Member modal | ID/role/add/cancel | Add team member | Calls API and updates state | Member POST | Working | High |
| Supervisor modal | ID/dates/assign/cancel | Assign supervisor | Calls API and updates state | Supervisor POST | Working | High |
| Note edit modal | Content/save/cancel | Edit with conflict detection | Calls versioned PATCH | Note PATCH | Working | High |
| Paper preview | Close/X/backdrop | Close reader | Local close | Signed file API | Working for text preview | Medium |

Controls that remain missing or partial:
- PDF navigation, zoom, search, thumbnails, print, and download
- Zotero connect, collection browse, preview, import, sync, pagination, retry, cancellation, and history
- Rich note folders/autosave/links and Markdown/rich text distinction
- Literature matrix, structured citations, CSV/XLSX export
