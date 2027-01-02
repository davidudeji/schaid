# PRD.md — Schaid Research Management & Academic Research Workspace

**Product:** Schaid  
**Module:** Research Management  
**Document Type:** Product Requirements Document  
**Version:** 1.0  
**Status:** Implementation Specification  
**Priority:** High

---

# 1. Product Overview

## 1.1 Background

Schaid is an institutional academic and school management platform designed to support students, lecturers, researchers, supervisors and academic administrators.

The Research Management module should provide a centralized environment for managing academic research activities, including research projects, academic references, research papers, PDF documents, annotations, literature reviews, citations, research collaboration and academic writing.

The module should incorporate proven reference-management workflows from Zotero while extending them with institution-focused research management and AI-powered capabilities.

An existing Research Management module is already present in Schaid. However, some buttons and interactions are not functioning correctly.

This project must therefore address two objectives:

1. Audit, repair and improve the existing Research Management module.
2. Implement the additional research management capabilities described in this PRD.

**Do not rebuild the existing module blindly.** Inspect its architecture, identify reusable components and preserve all working functionality.

## 1.2 Product Vision

Make Schaid a complete academic research workspace where researchers can discover, organize, read, analyze, collaborate on and write academic research without relying on disconnected tools.

## 1.3 Product Objectives

- Provide a centralized academic reference library.
- Support Zotero integration.
- Allow researchers to manage research projects.
- Provide an integrated PDF reading and annotation experience.
- Generate academic citations and bibliographies.
- Support structured literature reviews.
- Enable research collaboration between students and supervisors.
- Provide AI-assisted research analysis.
- Integrate research activities with Schaid's academic workspace.
- Ensure every visible interactive control works correctly.
- Improve usability, accessibility and reliability.

---

# 2. Target Users

## 2.1 Students

Students should be able to:

- Create research projects.
- Collect academic references.
- Import research materials.
- Read and annotate academic papers.
- Prepare literature reviews.
- Insert citations into documents.
- Track research progress.
- Share research with supervisors.

## 2.2 Lecturers and Supervisors

Lecturers should be able to:

- Create and supervise research projects.
- Review student research.
- Share academic references.
- Provide feedback.
- Monitor research milestones.
- Review literature reviews and citations.
- Collaborate with research teams.

## 2.3 Researchers

Researchers should be able to:

- Manage large reference libraries.
- Organize research papers.
- Import Zotero libraries.
- Annotate academic PDFs.
- Compare research findings.
- Manage research notes.
- Generate bibliographies.
- Collaborate on research projects.

## 2.4 Institution Administrators

Administrators should be able to:

- Manage institutional research access.
- Configure research permissions.
- Monitor research activities.
- Manage research teams and institutional libraries.
- Review institutional research reports.

---

# 3. Existing Codebase Audit — Mandatory

Before implementing any new feature, the coding agent MUST inspect the existing application.

## 3.1 Codebase Discovery

Inspect:

- Project structure.
- Existing Research Management routes.
- Research dashboard.
- Existing components.
- Existing buttons and dropdowns.
- Existing modals and dialogs.
- Existing forms.
- API endpoints.
- Database schema.
- Authentication and authorization.
- Institution and tenant architecture.
- Existing file upload functionality.
- Existing PDF viewer.
- Existing document editor.
- Existing notification system.
- Existing AI integrations.
- Existing state management.
- Existing design system.

Identify existing implementations before creating new ones.

## 3.2 Existing Functionality Inventory

Create an inventory of every interactive element in the Research Management module.

For each element, document:

| Field | Description |
|---|---|
| Page | Page containing the element |
| Component | Component name |
| Control | Button, link, dropdown, menu, tab or form |
| Expected action | What should happen |
| Current behaviour | What currently happens |
| Backend dependency | Required API or service |
| Status | Working, broken, partial or missing |
| Priority | Critical, high, medium or low |

## 3.3 Button and Interaction Audit

Test every visible interactive element.

Check for:

- Buttons that do nothing.
- Buttons without event handlers.
- Buttons with incorrect event handlers.
- Incorrect API endpoint connections.
- Missing API implementations.
- Forms that cannot submit.
- Dropdowns that cannot open.
- Modals that cannot close.
- Search fields that do not search.
- Filters that do not filter.
- Tabs that do not switch content.
- Pagination that does not work.
- Actions that fail silently.
- Incorrect loading states.
- Incorrect success and error handling.
- Broken navigation.
- Permission-related failures.
- Actions that update the UI without persisting data.

Do not mark an element as functional merely because it responds to a click.

A button is functional only when its intended action completes successfully and the resulting state is correct.

## 3.4 Audit Deliverables

Produce:

- `research-module-audit.md`
- `research-module-button-inventory.md`
- `research-module-bug-report.md`
- `research-module-implementation-plan.md`

Prioritize existing broken functionality before adding new features.

---

# 4. Information Architecture

Organize Research Management into clearly defined sections.

## 4.1 Recommended Navigation

Research Management

1. Overview
2. Research Projects
3. Research Library
4. Zotero Integration
5. Literature Reviews
6. Research Notes
7. PDF Reader
8. Citations & Bibliography
9. Research Teams
10. Research Planner
11. AI Research Assistant
12. Research Settings

Use expandable navigation groups where appropriate.

Avoid displaying every subfeature as a separate top-level navigation item.

The navigation should remain consistent with the existing Schaid sidebar and design system.

---

# 5. Functional Requirements

## MODULE 1: Research Dashboard

### Objective

Provide an overview of a user's research activities.

### Features

- Total research projects.
- Active projects.
- Completed projects.
- Total references.
- Recently added references.
- Recent research activity.
- Upcoming research milestones.
- Pending supervisor feedback.
- Recently opened research documents.
- Research progress indicators.

### Functional Actions

| Button | Expected behaviour |
|---|---|
| New Project | Open research project creation dialog |
| View Projects | Navigate to research projects |
| Add Reference | Open reference creation form |
| Import References | Open import options |
| Open Library | Navigate to reference library |
| View Activity | Display research activity |
| View Calendar | Open research planner |

Dashboard figures must be retrieved from actual application data.

Do not use hardcoded statistics.

---

## MODULE 2: Research Projects

### Objective

Allow users to create and manage academic research projects.

### Features

- Create research project.
- Edit project.
- Delete or archive project.
- Assign supervisor.
- Add research collaborators.
- Set project description.
- Define research objectives.
- Set research methodology.
- Define research questions.
- Set project deadlines.
- Create research milestones.
- Track project progress.
- Attach references.
- Attach documents.
- View project activity.

### Project Details

Each project should support:

- Project title.
- Abstract.
- Research topic.
- Research objectives.
- Research questions.
- Institution.
- Department.
- Academic programme.
- Project owner.
- Supervisor.
- Collaborators.
- Status.
- Start date.
- Expected completion date.
- Created date.

### Project Statuses

- Draft.
- Active.
- Under Review.
- Revision Required.
- Completed.
- Archived.

### Project Actions

- Create Project.
- Edit Project.
- Delete Project.
- Archive Project.
- Add Member.
- Remove Member.
- Assign Supervisor.
- Add Reference.
- Upload Document.
- Create Milestone.
- Update Progress.
- Submit for Review.

Every action must have proper validation, permission checks and confirmation where destructive.

---

## MODULE 3: Research Reference Library

### Objective

Implement a centralized reference-management system inspired by Zotero.

### 3.1 Reference Management

Users should be able to:

- Add references manually.
- Import references from Zotero.
- Import BibTeX files.
- Import RIS files.
- Import supported bibliographic formats.
- Edit reference metadata.
- Delete references.
- Archive references.
- Duplicate references.
- Merge duplicate references.
- Search references.
- Filter references.
- Sort references.
- Organize references into collections.
- Add tags.
- Add notes.
- Associate references with research projects.

### 3.2 Supported Reference Types

- Journal Article.
- Book.
- Book Chapter.
- Conference Paper.
- Thesis.
- Dissertation.
- Website.
- Technical Report.
- Newspaper Article.
- Magazine Article.
- Government Publication.
- Dataset.
- Patent.
- Software.
- Other.

### 3.3 Reference Metadata

Support:

- Title.
- Authors.
- Publication year.
- Journal.
- Publisher.
- Volume.
- Issue.
- Pages.
- DOI.
- ISBN.
- ISSN.
- URL.
- Abstract.
- Keywords.
- Publication date.
- Language.
- Reference type.

Metadata should be validated and normalized.

### 3.4 Collections

Users should be able to:

- Create collections.
- Rename collections.
- Delete collections.
- Create nested collections.
- Move references.
- Add references to multiple collections.
- View collection contents.
- Search within collections.

Deleting a collection must not automatically delete its underlying references.

### 3.5 Tags

Users should be able to:

- Create tags.
- Rename tags.
- Delete tags.
- Apply multiple tags.
- Filter references by tags.

### 3.6 Reference Actions

Every reference should support appropriate actions:

- Open.
- View Details.
- Edit.
- Add to Collection.
- Add to Project.
- Add Note.
- Open PDF.
- Copy Citation.
- Export.
- Delete.

---

## MODULE 4: Zotero Integration

### Objective

Allow existing Zotero users to connect their accounts and synchronize research references with Schaid.

### 4.1 Connection

Implement:

- Connect Zotero.
- OAuth 1.0a authorization.
- Authorization callback.
- Secure credential storage.
- Connection status.
- Account information.
- Disconnect account.
- Permission handling.

Do not expose OAuth credentials to the frontend.

### 4.2 Library Import

Allow users to:

- Retrieve personal libraries.
- Retrieve accessible group libraries.
- Browse collections.
- Select collections.
- Preview references.
- Import selected references.
- Import complete collections.
- Monitor import progress.

### 4.3 Synchronization

Implement one-way synchronization initially.

Direction:

Zotero → Schaid.

Support:

- Initial synchronization.
- Incremental synchronization.
- Manual synchronization.
- Automatic synchronization.
- Synchronization status.
- Last synchronized time.
- Failed synchronization reporting.
- Retry failed synchronization.
- Import cancellation.

Use Zotero Web API v3.

Implement version tracking, pagination, rate-limit handling and retry mechanisms.

### 4.4 Duplicate Prevention

Use:

1. Zotero library ID.
2. Zotero item key.
3. DOI where available.
4. Normalized metadata matching.

A repeated import must not create duplicate records.

### 4.5 Data Provenance

Every imported reference should retain:

- Source provider.
- External library identifier.
- External item identifier.
- Import date.
- Last synchronization date.
- Synchronization version.

Schaid must retain ownership of its internal reference records.

Deleting a Zotero item should not automatically destroy a Schaid reference that may already be associated with research projects.

### 4.6 Synchronization Interface

Display:

- Connected account.
- Connected libraries.
- Available collections.
- Import history.
- Synchronization progress.
- Synchronization errors.
- Last successful synchronization.

Actions:

- Connect.
- Disconnect.
- Import.
- Sync Now.
- Retry.
- Cancel Import.
- View History.

---

## MODULE 5: PDF Reader and Annotation

### Objective

Provide an integrated academic PDF reading experience.

### 5.1 PDF Viewer

Use PDF.js or another suitable existing PDF viewer.

Support:

- Open PDF.
- Page navigation.
- Zoom in.
- Zoom out.
- Fit to width.
- Fit to page.
- Search document.
- Fullscreen.
- Download where permitted.
- Print where permitted.
- Page thumbnails.

### 5.2 Annotation

Support:

- Text highlighting.
- Underlining.
- Text comments.
- Page-specific notes.
- Bookmarks.
- Annotation editing.
- Annotation deletion.
- Annotation navigation.
- Annotation search.

### 5.3 Annotation Organization

Provide optional annotation categories:

- Important Findings.
- Methodology.
- Literature Review.
- Research Gap.
- Limitations.
- Supporting Evidence.
- Personal Notes.

Users should be able to create custom categories.

### 5.4 Annotation Persistence

Annotations must persist across sessions.

Store:

- PDF identifier.
- Page number.
- Annotation type.
- Highlighted text.
- Text selection coordinates or robust selection anchors.
- Comment.
- Author.
- Timestamp.
- Updated timestamp.

Avoid relying exclusively on screen coordinates because PDF rendering and zoom levels can change.

### 5.5 PDF Actions

- Open.
- Close.
- Highlight.
- Underline.
- Add Comment.
- Edit Comment.
- Delete Annotation.
- Bookmark.
- Search.
- Download.
- Export Annotations.

---

## MODULE 6: Research Notes

### Objective

Provide a structured note-taking environment for academic research.

### Features

- Create notes.
- Edit notes.
- Delete notes.
- Autosave.
- Rich-text editing.
- Markdown support where appropriate.
- Link notes to references.
- Link notes to projects.
- Link notes to PDF annotations.
- Organize notes into folders.
- Search notes.
- Export notes.

### Note Types

- Research Summary.
- Literature Review Notes.
- Methodology Notes.
- Meeting Notes.
- Supervisor Feedback.
- Research Ideas.
- Personal Notes.

### Important Behaviour

Autosave must:

- Indicate saving status.
- Indicate successful saving.
- Handle network failures.
- Prevent accidental data loss.
- Recover unsaved changes where possible.

---

## MODULE 7: Citation and Bibliography Engine

### Objective

Provide accurate academic citation generation.

### Supported Citation Styles

Initial support:

- APA 7.
- Harvard.
- MLA 9.
- Chicago.
- Vancouver.

Use a CSL-compatible citation processor such as citeproc-js.

### Features

- Generate in-text citations.
- Generate bibliographies.
- Copy formatted citations.
- Change citation styles.
- Support multiple authors.
- Support page numbers.
- Support direct quotations.
- Support multiple references in one citation.
- Support footnotes where required.
- Automatically update bibliography.

### Document Integration

Users should be able to:

1. Open the Schaid document editor.
2. Select Insert Citation.
3. Search their reference library.
4. Select one or more references.
5. Configure citation details.
6. Insert citation.
7. Generate bibliography.

Citations must retain structured reference identifiers rather than only storing formatted text.

Changing the document citation style should update existing citations and bibliography entries.

---

## MODULE 8: Literature Review Workspace

### Objective

Help researchers systematically analyze and compare academic papers.

### Features

- Create literature review.
- Link research project.
- Add references.
- Organize research themes.
- Extract research findings.
- Record research methodology.
- Identify limitations.
- Identify research gaps.
- Compare research papers.
- Track publication years.
- Write literature review sections.

### Literature Review Matrix

Include columns for:

| Field | Description |
|---|---|
| Author | Paper authors |
| Year | Publication year |
| Research Topic | Subject |
| Objectives | Research objectives |
| Methodology | Research method |
| Sample | Study population/sample |
| Findings | Main results |
| Limitations | Study limitations |
| Research Gap | Identified gaps |
| Relevance | Relevance to current project |

Allow users to customize matrix columns.

Support export to CSV and XLSX.

### AI-Assisted Literature Review

AI may assist with:

- Paper summarization.
- Thematic grouping.
- Research comparison.
- Finding extraction.
- Identifying methodological differences.
- Suggesting research gaps.

AI must distinguish between source-supported findings and generated suggestions.

All AI-generated evidence claims must link to source references and available passages.

Do not fabricate authors, quotations, findings, DOI values or citations.

---

## MODULE 9: Research Teams and Collaboration

### Objective

Support collaborative academic research.

### Features

- Create research team.
- Invite members.
- Remove members.
- Assign roles.
- Share references.
- Share collections.
- Share research notes.
- Collaborate on research projects.
- Review comments.
- Track activity.
- Manage permissions.

### Roles

- Project Owner.
- Supervisor.
- Researcher.
- Collaborator.
- Viewer.

### Permissions

Implement granular permissions for:

- Viewing.
- Creating.
- Editing.
- Deleting.
- Sharing.
- Reviewing.
- Approving.

Institution-level access must remain separate from Zotero group-library permissions.

---

## MODULE 10: AI Research Assistant

### Objective

Provide AI-powered research support grounded in the user's actual research materials.

### Features

1. Summarize academic papers.
2. Explain complex academic concepts.
3. Extract research objectives.
4. Extract methodology.
5. Identify findings.
6. Identify limitations.
7. Compare academic papers.
8. Generate research questions.
9. Suggest literature review themes.
10. Identify potential research gaps.
11. Generate research outlines.
12. Explain research methodologies.
13. Help organize research notes.

### Source Grounding

Every response must identify the sources used.

Where available, include:

- Paper title.
- Author.
- Publication year.
- Page number.
- Supporting passage.
- Reference link.

AI must not claim to have read an inaccessible PDF.

### AI Safety

- Respect project permissions.
- Do not expose another researcher's private documents.
- Do not fabricate citations.
- Preserve source attribution.
- Distinguish generated suggestions from verified research evidence.
- Allow users to review generated content before adding it to documents.

---

## MODULE 11: Research Planner

### Objective

Help users organize academic research activities.

### Features

- Research calendar.
- Project deadlines.
- Research milestones.
- Supervisor meetings.
- Reading schedules.
- Literature review deadlines.
- Research tasks.
- Task reminders.
- Progress tracking.

### Task Statuses

- Pending.
- In Progress.
- Completed.
- Overdue.

Allow users to link tasks to research projects.

---

# 6. Button and Interaction Functional Requirements

**This section is mandatory and must be treated as a release-blocking requirement.**

Every visible interactive element in the Research Management module must have a defined behaviour.

## 6.1 Interaction Inventory

Audit all existing controls and create an exhaustive inventory.

Include:

- Primary buttons.
- Secondary buttons.
- Icon buttons.
- Dropdown menus.
- Dropdown options.
- Navigation links.
- Tabs.
- Search fields.
- Filter controls.
- Sort controls.
- Checkboxes.
- Radio buttons.
- Form submission buttons.
- Modal actions.
- Table row actions.
- Pagination controls.
- File upload controls.
- Drag-and-drop areas.
- Context menus.
- Tooltips that contain actions.

## 6.2 Button Behaviour Contract

Every button must implement the following where applicable:

1. Receive the correct user interaction.
2. Execute its intended action.
3. Validate required input.
4. Check authorization.
5. Call the appropriate backend service.
6. Display loading state.
7. Handle successful execution.
8. Handle failure.
9. Update the interface with the correct data.
10. Persist changes when required.

## 6.3 Button States

Implement appropriate states:

- Default.
- Hover.
- Focus.
- Active.
- Loading.
- Disabled.
- Success.
- Error.

Prevent duplicate submissions during loading.

## 6.4 No Fake Functionality

The following are unacceptable:

- Buttons with empty click handlers.
- Buttons that only display alerts without implementing the action.
- Buttons that navigate to nonexistent pages.
- Forms that display success without saving data.
- Delete buttons that only remove elements from the frontend.
- Export buttons that do not produce downloadable files.
- Import buttons that do not import data.
- Search fields that only update their appearance.
- Dropdowns with nonfunctional options.
- Placeholder buttons presented as completed features.

If a feature is not implemented, do not present it as fully functional.

Either implement it or clearly mark it as unavailable or coming soon.

## 6.5 Error Handling

Display clear messages for:

- Network failures.
- Unauthorized actions.
- Missing information.
- Invalid file types.
- File upload failures.
- Duplicate references.
- Synchronization failures.
- Database errors.
- Permission restrictions.

Use the existing Schaid notification/toast system.

## 6.6 Destructive Actions

Actions such as deleting projects, references, collections or annotations must:

- Require confirmation.
- Explain what will be deleted.
- Identify associated data affected.
- Respect permissions.
- Persist deletion.
- Update the UI after successful completion.

Prefer archive or soft deletion where appropriate.

---

# 7. UI/UX Requirements

## 7.1 General Design Principles

Follow Schaid's existing design system.

Do not introduce a disconnected visual style.

Prioritize:

- Clear hierarchy.
- Consistent spacing.
- Readable typography.
- Responsive layouts.
- Accessible controls.
- Meaningful empty states.
- Clear loading states.
- Consistent modal behaviour.
- Consistent button styles.

Avoid unnecessary cards, decorative icons and excessive navigation items.

## 7.2 Research Library Layout

Recommended layout:

**Left sidebar**
- All References.
- Collections.
- Tags.
- Recently Added.
- Favorites.

**Main content**
- Search.
- Filters.
- Sort.
- Reference table/list.
- Bulk actions.

**Details panel**
- Bibliographic metadata.
- Abstract.
- Authors.
- Attachments.
- Notes.
- Annotations.
- Related projects.

## 7.3 Responsive Behaviour

Support:

- Desktop.
- Laptop.
- Tablet.
- Mobile.

On smaller screens, use collapsible navigation and appropriately responsive reference and PDF layouts.

## 7.4 Accessibility

Support:

- Keyboard navigation.
- Visible focus states.
- Accessible labels.
- Screen-reader-compatible controls.
- Appropriate contrast.
- Semantic buttons and links.
- Keyboard-operable dialogs.

---

# 8. Technical Architecture

## 8.1 Architectural Principles

- Modular architecture.
- Separation of concerns.
- Reusable components.
- Type-safe APIs.
- Server-side authorization.
- Tenant isolation.
- Background processing.
- Reliable persistence.
- Testable services.

Inspect the current stack before choosing or installing dependencies.

## 8.2 Recommended Logical Modules

```text
research-management/
│
├── dashboard/
├── projects/
├── references/
├── collections/
├── tags/
├── zotero/
├── pdf-reader/
├── annotations/
├── notes/
├── citations/
├── literature-reviews/
├── collaboration/
├── planner/
├── ai-assistant/
│
├── services/
├── hooks/
├── components/
├── schemas/
├── types/
├── utilities/
└── tests/
```

Adapt this structure to the existing project conventions instead of forcing a new folder architecture.

## 8.3 Backend Services

Create or reuse services for:

- ResearchProjectService.
- ReferenceService.
- CollectionService.
- TagService.
- ZoteroIntegrationService.
- ZoteroSyncService.
- PDFService.
- AnnotationService.
- ResearchNoteService.
- CitationService.
- LiteratureReviewService.
- ResearchCollaborationService.
- ResearchPlannerService.
- ResearchAIService.

Avoid placing all business logic inside UI components.

## 8.4 Database Requirements

Inspect the existing schema before adding tables.

Potential entities:

- ResearchProject.
- ResearchProjectMember.
- ResearchMilestone.
- ResearchReference.
- ReferenceCreator.
- ReferenceCollection.
- ReferenceCollectionItem.
- ReferenceTag.
- ReferenceAttachment.
- ReferenceNote.
- ReferenceAnnotation.
- ExternalIntegration.
- ExternalLibrary.
- ExternalReferenceMapping.
- SyncJob.
- SyncConflict.
- Citation.
- LiteratureReview.
- LiteratureReviewEntry.
- ResearchTask.
- ResearchActivity.

All relevant entities must support institution and ownership boundaries.

Use proper foreign keys, indexes, constraints and transactions.

Do not duplicate existing models.

---

# 9. Security and Privacy

Implement:

- Institution-level data isolation.
- Project-level permissions.
- Server-side authorization.
- Secure OAuth credential storage.
- File access authorization.
- Signed download URLs where appropriate.
- Input validation.
- File type and size validation.
- Secure upload processing.
- Rate limiting.
- Audit logging.
- Protection against unauthorized data access.

Zotero credentials must never be stored in local storage or exposed through frontend API responses.

PDF access must respect copyright, licensing and user permissions.

AI services must receive only documents the requesting user is authorized to access.

---

# 10. Performance Requirements

Target the following:

| Metric | Target |
|---|---|
| Initial module loading | Under 3 seconds on a reasonable connection |
| Typical reference search | Under 1 second |
| Reference list pagination | Under 1 second |
| UI interaction feedback | Immediate |
| Large imports | Asynchronous |
| PDF loading | Progressive where supported |
| Failed jobs | Automatic controlled retries |

Use pagination, debounced search, lazy loading and background processing.

Avoid loading entire reference libraries or large PDFs into memory unnecessarily.

---

# 11. Testing and Quality Assurance

## 11.1 Unit Tests

Test:

- Reference validation.
- Metadata normalization.
- Duplicate detection.
- Citation formatting.
- Permission checks.
- Collection management.
- Annotation persistence.
- Synchronization logic.

## 11.2 Integration Tests

Test:

- Reference creation and updates.
- Database persistence.
- Zotero authorization.
- Zotero API integration.
- Reference import.
- Synchronization.
- File uploads.
- Citation generation.
- Project-reference associations.

Use mocked Zotero API responses for deterministic tests.

## 11.3 End-to-End Tests

Use the existing E2E testing framework, or introduce Playwright if the project does not have one and it fits the stack.

Test complete workflows:

1. Create a research project.
2. Add a reference.
3. Edit reference details.
4. Create a collection.
5. Add references to a collection.
6. Upload a PDF.
7. Open the PDF.
8. Create an annotation.
9. Save a research note.
10. Insert a citation.
11. Generate a bibliography.
12. Connect Zotero.
13. Import references.
14. Synchronize changes.
15. Disconnect Zotero.
16. Delete or archive records.
17. Verify permissions.

## 11.4 Button Testing

Every control in the interaction inventory must have an associated test.

Test:

- Correct action.
- Correct navigation.
- Correct API call.
- Correct response handling.
- Loading state.
- Disabled state.
- Error state.
- Successful state.
- Data persistence.
- Permission enforcement.

A visual response to clicking is not sufficient evidence that the button works.

## 11.5 Regression Testing

Before release:

- Test all previously working research features.
- Test existing routes.
- Verify existing project data.
- Verify existing references.
- Verify existing permissions.
- Verify unrelated Schaid modules remain unaffected.

---

# 12. Acceptance Criteria

The implementation is accepted only when all applicable requirements below are satisfied.

### Existing Functionality

- [ ] All existing research pages have been audited.
- [ ] All existing buttons have been inventoried.
- [ ] Broken interactions have been repaired.
- [ ] Existing working functionality has been preserved.
- [ ] No broken navigation remains.
- [ ] No silent failures remain.

### Reference Management

- [ ] Users can create references.
- [ ] Users can edit references.
- [ ] Users can delete or archive references.
- [ ] Users can search references.
- [ ] Users can filter references.
- [ ] Users can create collections.
- [ ] Users can manage tags.
- [ ] Duplicate detection works.
- [ ] References can be linked to projects.

### Zotero

- [ ] Users can connect Zotero.
- [ ] Credentials are securely stored.
- [ ] Libraries can be retrieved.
- [ ] Collections can be selected.
- [ ] References can be imported.
- [ ] Duplicate imports are prevented.
- [ ] Synchronization works.
- [ ] Sync failures are recoverable.
- [ ] Users can disconnect Zotero.

### PDF and Notes

- [ ] PDFs can be opened.
- [ ] PDF navigation works.
- [ ] Search works.
- [ ] Highlights persist.
- [ ] Annotations persist.
- [ ] Notes persist.
- [ ] PDF permissions are enforced.

### Citations

- [ ] Supported citation styles work.
- [ ] In-text citations can be inserted.
- [ ] Bibliographies are generated.
- [ ] Citation style changes update citations.
- [ ] References remain linked to citations.

### Literature Review and AI

- [ ] Literature review projects can be created.
- [ ] References can be added to reviews.
- [ ] Research matrices can be edited.
- [ ] Exports work.
- [ ] AI responses are source-grounded.
- [ ] AI cannot access unauthorized documents.

### Quality

- [ ] Unit tests pass.
- [ ] Integration tests pass.
- [ ] Critical E2E tests pass.
- [ ] No critical authorization vulnerabilities remain.
- [ ] No critical console errors remain.
- [ ] No critical API errors remain.
- [ ] Responsive layouts work.
- [ ] Existing Schaid functionality remains intact.

---

# 13. Implementation Strategy

Implement the module in controlled phases.

## Phase 0 — Existing Module Audit

Deliver:

- Codebase analysis.
- Button inventory.
- Broken functionality report.
- Existing architecture map.
- Dependency analysis.
- Implementation plan.

Repair critical existing defects before proceeding.

## Phase 1 — Reference Library Foundation

Deliver:

- Database models.
- Reference CRUD.
- Collections.
- Tags.
- Search.
- Filtering.
- Duplicate detection.

## Phase 2 — Zotero Integration

Deliver:

- OAuth.
- Library retrieval.
- Collection retrieval.
- Import functionality.
- Incremental synchronization.
- Sync monitoring.

## Phase 3 — PDF and Research Notes

Deliver:

- PDF reader.
- Annotation tools.
- Research notes.
- Annotation persistence.
- Reference attachment management.

## Phase 4 — Citation Engine

Deliver:

- Citation styles.
- Citation insertion.
- Bibliography generation.
- Document editor integration.

## Phase 5 — Literature Review

Deliver:

- Literature review workspace.
- Research matrix.
- Reference comparison.
- Export functionality.

## Phase 6 — Collaboration and AI

Deliver:

- Research team collaboration.
- Supervisor feedback.
- AI paper summaries.
- Research comparison.
- Research gap assistance.
- Source-grounded research assistance.

## Phase 7 — Final QA

Deliver:

- Complete interaction audit.
- Automated test results.
- Regression report.
- Security review.
- Performance review.
- Final implementation report.

---

# 14. Instructions for AI Coding Agents

These instructions are mandatory.

## Before Coding

1. Read the root `AGENTS.md` and applicable project instructions.
2. Inspect the entire existing Research Management module.
3. Understand the current application architecture.
4. Identify existing reusable components and services.
5. Inspect the database schema.
6. Inspect current API implementations.
7. Inventory every interactive control.
8. Identify broken and incomplete functionality.
9. Produce the audit documents.
10. Propose a phased implementation plan.

Do not start by replacing existing components.

## During Implementation

1. Follow existing project conventions.
2. Reuse existing design-system components.
3. Reuse existing authentication and authorization.
4. Reuse existing API services where possible.
5. Avoid duplicate database models.
6. Keep components focused and reusable.
7. Implement actual functionality rather than placeholder click handlers.
8. Validate all user inputs.
9. Handle loading, empty, success and error states.
10. Add automated tests alongside implementation.
11. Protect existing functionality.
12. Do not silently ignore failed API requests.
13. Never expose secrets or credentials.
14. Keep all implementation changes scoped to the Research Management module unless an existing shared service genuinely requires modification.

## After Implementation

1. Run linting.
2. Run type checking.
3. Run unit tests.
4. Run integration tests.
5. Run E2E tests.
6. Test every button in the interaction inventory.
7. Verify all important workflows.
8. Check browser console errors.
9. Check network/API errors.
10. Verify database persistence.
11. Verify tenant isolation.
12. Verify responsive behaviour.

## Final Report

Produce:

`research-management-implementation-report.md`

Include:

- Features implemented.
- Existing defects repaired.
- Components reused.
- Components created.
- Database changes.
- API endpoints created or updated.
- Dependencies added.
- Buttons and interactions tested.
- Automated test results.
- Known limitations.
- Outstanding issues.

Never report an unfinished feature as completed.

Never claim all buttons work unless every inventoried control has been tested.

---

# 15. Definition of Done

The Research Management module is considered complete when:

1. Existing functionality is preserved.
2. Previously broken interactions are repaired.
3. All implemented buttons perform their intended actions.
4. Reference management works end to end.
5. Zotero integration works end to end.
6. PDF reading and annotation work.
7. Research notes persist.
8. Citation generation works.
9. Literature review workflows work.
10. Collaboration respects permissions.
11. AI functionality provides traceable evidence.
12. Automated tests pass.
13. No critical security issues remain.
14. The module is responsive and usable.
15. The implementation report accurately documents the delivered work.

**Final Product Goal:**

Schaid should provide an integrated academic research environment combining the strengths of Zotero-style reference management, academic PDF annotation, citation generation, collaborative research management and AI-assisted academic writing.

The priority is not the number of features displayed on the screen. The priority is ensuring that every implemented feature works reliably, saves the correct data and provides a meaningful research workflow.