# Research Module Bug Report

## Repaired

1. **Broken References interactions**
   - Previous view had no add form, search, or delete controls.
   - Added persisted manual reference creation and deletion plus local filtering.

2. **Disabled bibliography workflow**
   - Bibliography generation now remains gated only by project/reference availability and has API error handling.

3. **Missing Zotero UI/API**
   - Added connection status, connect, and disconnect actions.
   - Added server-side credential storage and project import endpoint.
   - API credentials are never returned to the frontend.

4. **Silent Open paper action**
   - The previous disabled Open button remains explicitly unavailable until a PDF file retrieval and viewer route is implemented.

## Remaining Defects / Limitations

- No live Zotero Web API OAuth 1.0a or Web API v3 retrieval is implemented.
- The UI loads the first visible project and lacks a project switcher.
- Project editing, member administration, milestone creation, and task editing need dedicated UI controls.
- PDF viewing and annotation are not implemented.
- Literature review matrices, CSV/XLSX export, and AI assistance are not implemented.
- Research state is in memory and does not survive process restarts.
