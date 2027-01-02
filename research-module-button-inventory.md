# Research Module Button Inventory

| Page | Component | Control | Expected behaviour | Actual behaviour | Backend dependency | Status | Priority |
|---|---|---|---|---|---|---|---|
| All | Sidebar | Research workspace link | Navigate to research workspace | Routes to `/app/research`; hidden unless research permission exists | Auth permissions | Working | High |
| Research header | Header | New project | Open project creation dialog | Opens modal | `POST /research/projects` | Working | High |
| Research toolbar | Tabs | Overview | Switch to overview | Local tab state updates | Project detail | Working | Medium |
| Research toolbar | Tabs | Paper library | Switch to paper list | Local tab state updates | Project detail | Working | High |
| Research toolbar | Tabs | References | Switch to reference list | Local tab state updates | Project detail | Working | High |
| Research toolbar | Tabs | Zotero | Switch to Zotero view | Local tab state updates | Zotero status | Working | High |
| Research toolbar | Tabs | Research notes | Switch to notes | Local tab state updates | Project notes | Working | High |
| Research toolbar | Tabs | Team & supervisor | Switch to team view | Local tab state updates | Project members/supervisors | Working | Medium |
| Research toolbar | Tabs | Supervisor review | Switch to review view | Local tab state updates | Project milestones | Working | Medium |
| Project modal | Modal | X / backdrop / Cancel | Close dialog | Closes local modal | None | Working | Medium |
| Project modal | Form | Create project | Validate and create project | Calls API and switches loaded project | `POST /research/projects` | Working | High |
| Project overview | Metrics/cards | Metric cards | Display project progress | Read-only data display | Project detail | Working | Medium |
| Paper library | Open paper | Open PDF in reader | Button is disabled | No file viewer/download handler | Signed file URL + PDF route | Broken | Critical |
| References toolbar | Search input | Filter references | Filters title, author, and DOI | Local-only filtering works | None | Working | Medium |
| References toolbar | Add reference | Open reference form | Opens modal | Modal opens when project exists | Local state | Working | High |
| Reference modal | Reference type | Choose supported type | Select reference type | Local select works | Zod reference enum | Partial | High |
| Reference modal | Fields | Enter metadata | Validate/reference create | Calls API; limited metadata fields | `POST /research/projects/:id/references` | Partial | High |
| Reference modal | X / Cancel | Close form | Close dialog | Works | None | Working | Medium |
| Reference modal | Add reference | Persist reference | Calls API; closes modal; updates state | Works for valid fields | `POST /research/projects/:id/references` | Working | High |
| References list | Delete | Delete reference | Confirm and remove reference | Confirmation and API delete work | `DELETE /research/projects/:id/references/:refId` | Working | High |
| References list | Reference rows | Open/edit/details | View or edit reference | No row action or edit control | `PATCH /research/projects/:id/references/:refId` | Missing | High |
| Bibliography panel | Style select | Change citation style | Updates local style | Works | API receives style | Working | High |
| Bibliography panel | Generate | Generate bibliography | Generate formatted entries | Calls API and renders notice text | `POST /research/projects/:id/bibliography` | Working | High |
| Zotero panel | Account name | Enter optional label | Store account label | Local form calls API | Zotero connect API | Working | Medium |
| Zotero panel | Zotero user ID | Enter account ID | Validate and connect | Calls API; no real OAuth/Web API verification | Zotero connect API | Partial | Critical |
| Zotero panel | API key | Enter credential | Securely connect account | Sends credential to server; no OAuth and plaintext state | Zotero connect API | Broken/unsafe design | Critical |
| Zotero panel | Connect | Start connection | Connect and retrieve account/libraries | Creates synthetic local connection; no live Zotero call | Zotero connect API | Broken for real integration | Critical |
| Zotero panel | Disconnect | Remove account | Confirm and disconnect | Calls API and clears UI state | Zotero disconnect API | Working | High |
| Zotero panel | Library rows | Browse/import libraries | Browse collections and import selected items | No browse/import controls or live data | Zotero import API | Missing | Critical |
| Zotero panel | Import/sync controls | Import or sync | Import/sync progress and history | No controls | Zotero import/sync APIs | Missing | Critical |
| Notes form | Title/content/private | Enter note | Validate and persist note | Calls API and prepends note | `POST /research/projects/:id/notes` | Working | High |
| Notes form | Save note | Persist note | Calls API | Works while project exists | `POST /research/projects/:id/notes` | Working | High |
| Notes list | Edit/delete/export | Modify/manage note | Edit, delete, export, or autosave note | No controls | Note PATCH API only supports content | Missing | High |
| Team view | Member/supervisor displays | View access | Read team state | Read-only display works | Project detail | Working | Medium |
| Team view | Add/remove/role/supervisor controls | Manage team | Add/remove/change roles/assign supervisor | No controls | Existing member/supervisor APIs | Missing | High |
| Review view | Feedback/status displays | Review progress | Read review state | Read-only display works | Project detail | Working | Medium |
| Review view | Approve/request changes | Review milestone | Call supervisor review | No UI controls | Milestone review API | Missing | High |
