# Research Module Implementation Plan

## Phase 0 — Audit and Repair

- Inventory existing controls and routes.
- Repair reference creation, deletion, search, and Zotero connection surfaces.
- Preserve existing project, note, milestone, and citation behavior.

## Phase 1 — Reference Foundation

- Extend reference types and metadata.
- Add collection and tag persistence.
- Add duplicate matching, sorting, and merge workflows.
- Add reference editing and project-switcher UI.

## Phase 2 — Zotero Integration

- Implement OAuth/token exchange server-side.
- Retrieve personal/group libraries and collections through Zotero Web API v3.
- Add paginated synchronization, version tracking, retry, and cancellation.
- Expose only non-secret connection status to clients.

## Phase 3 — PDF and Notes

- Add PDF file retrieval and PDF.js-based reader.
- Persist robust annotation anchors and annotation categories.
- Extend notes with autosave, folders, rich text, references, and export.

## Phase 4 — Citation and Literature Review

- Expand citation styles and CSL-compatible formatting.
- Add literature review matrices and CSV/XLSX export.
- Integrate citation insertion with the document editor.

## Phase 5 — Collaboration and AI

- Add role management and granular permissions.
- Add review comments and research activity.
- Implement source-grounded AI summaries and research gap suggestions.
