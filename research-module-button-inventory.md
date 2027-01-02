# Research Module Button Inventory

| Page | Component | Control | Expected action | Backend dependency | Status |
|---|---|---|---|---|---|
| Research | Header | New project | Open project creation modal | `POST /research/projects` | Working |
| Research | Toolbar | View tab controls | Switch research views | Local state | Working |
| Research | Project modal | Create project | Persist project | `POST /research/projects` | Working |
| Research | Project modal | Cancel / close | Close modal | Local state | Working |
| Research | References | Search references | Filter visible references | Local state | Working |
| Research | References | Add reference | Open reference form | Local state | Working |
| Research | Reference modal | Add reference | Persist reference | `POST /research/projects/:id/references` | Working |
| Research | Reference modal | Cancel / close | Close modal | Local state | Working |
| Research | References | Delete reference | Confirm and delete reference | `DELETE /research/projects/:id/references/:refId` | Working |
| Research | References | Generate bibliography | Format selected bibliography | `POST /research/projects/:id/bibliography` | Working |
| Research | Zotero | Connect Zotero | Store server-side connection metadata | `POST /research/zotero/connect` | Working |
| Research | Zotero | Disconnect | Remove server-side connection | `DELETE /research/zotero/disconnect` | Working |
| Research | Notes | Save note | Persist private/shared note | `POST /research/projects/:id/notes` | Working |
| Research | Team | Supervisor/member displays | Show project access | `GET /research/projects/:id` | Working |
| Research | Review | Review feedback displays | Show milestone feedback | `GET /research/projects/:id` | Working |
| Research | Paper library | Open paper | Open or download PDF | File/PDF route | Disabled until file route exists |
