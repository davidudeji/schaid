# Schaid Research Management Module — Research & Design Specification

## 1. Role and Objective

Act as a Principal Product Designer, Research Management Systems Architect, Academic Technology Researcher, UX Researcher, and Senior Software Engineer.

Your task is to conduct comprehensive product research and produce a detailed product and design specification for the **Research Management module of Schaid**.

Do not jump directly into designing screens. First understand how established research management platforms work, identify their strengths and weaknesses, discover opportunities, and translate those findings into a cohesive, practical, and scalable product.

The objective is to design a powerful research environment that supports the complete academic research lifecycle, from initial research ideas to final paper submission and review.

The final product must be intuitive for students, supervisors, research teams, and institutional administrators.

---

# 2. Product Context

## About Schaid

Schaid is a multi-tenant School ERP and Academic Management Platform designed to connect students, lecturers, researchers, supervisors, and institutional administrators.

Its broader ecosystem includes:

- Authentication and access management.
- School administration.
- Learning Management System (LMS).
- Teaching management.
- Calendar and scheduling.
- Research management.
- Analytics and reporting.

The Research Management module must integrate with these existing modules rather than function as an isolated application.

## Product Vision

Build a centralized academic research workspace where users can:

- Create and manage research projects.
- Collaborate with other researchers.
- Work with assigned supervisors.
- Organize research papers and academic documents.
- Manage references and generate citations.
- Conduct and organize literature reviews.
- Track research progress and milestones.
- Receive feedback and reviews.
- Maintain a searchable research knowledge library.

The experience should combine the organization of project management software, the document capabilities of modern writing tools, and the academic functionality of reference management software.

## Core Design Principle

**One research project should have one connected workspace containing its people, documents, references, literature, milestones, discussions, and progress.**

Avoid designing these features as disconnected pages without meaningful relationships.

---

# 3. Research and Competitive Analysis

Before designing the module, investigate established products and academic research workflows.

Research the following products:

### Academic reference management

- Zotero
- Mendeley
- EndNote

### Research discovery and literature review

- ResearchRabbit
- Connected Papers
- Semantic Scholar
- Google Scholar

### Research project and collaboration management

- OSF (Open Science Framework)
- ResearchManager
- LabArchives

### Academic writing and collaboration

- Overleaf
- Google Docs
- Microsoft Word

### General project management

- Notion
- Linear
- Asana

Do not assume every product is directly comparable. Identify the particular capabilities each product contributes to the research workflow.

## Research Questions

Investigate:

1. How do researchers organize research projects?
2. How are research teams structured?
3. How do institutions assign supervisors?
4. How do supervisors monitor student research?
5. How are research milestones defined and tracked?
6. How do researchers organize academic papers and PDFs?
7. How does reference management work?
8. How are citations generated in different academic styles?
9. How do researchers organize literature reviews?
10. How do researchers record notes while reading academic papers?
11. How are research drafts submitted and reviewed?
12. How do supervisors provide feedback?
13. How do researchers track revisions and document versions?
14. What problems do students encounter when managing research?
15. What administrative challenges do research departments face?

## Research Deliverables

Produce:

- Competitor comparison matrix.
- Feature comparison.
- UX and workflow observations.
- Common user frustrations.
- Product opportunities.
- Recommended Schaid features.
- Features that should not be included in the initial release.
- Sources and references supporting major findings.

Prioritize official product documentation, credible academic publications, and reliable research sources.

Cite sources and include access dates. Clearly distinguish verified findings from assumptions and recommendations.

---

# 4. Users and Personas

Identify the major user groups and their responsibilities.

## 4.1 Student Researcher

Needs to:

- Create or join research projects.
- View project requirements.
- Collaborate with other researchers.
- Access assigned supervisors.
- Upload research documents.
- Organize research papers and references.
- Take research notes.
- Manage literature reviews.
- Track research milestones.
- Submit drafts for review.
- Receive feedback and implement corrections.
- Monitor research progress.

## 4.2 Research Supervisor

Needs to:

- View assigned research projects.
- Monitor individual student progress.
- Review research submissions.
- Comment on specific documents or sections.
- Provide feedback and revision requests.
- Approve or reject milestones.
- Schedule supervision meetings.
- Track outstanding submissions.
- View project activity and progress.

## 4.3 Research Team Member

Needs to:

- Access shared research projects.
- Collaborate with authorized team members.
- Upload and organize documents.
- Share references and literature.
- Contribute research notes.
- Track assigned tasks.
- Participate in project discussions.
- View project progress.

## 4.4 Research Coordinator / Department Administrator

Needs to:

- Create and manage research programmes.
- Assign supervisors.
- Monitor research projects across departments.
- Manage research groups.
- Track project status and milestones.
- Identify delayed research projects.
- Review departmental research activity.
- Generate institutional reports.

## 4.5 Institution Administrator

Needs to:

- Configure institution-wide research settings.
- Manage access policies.
- View institutional research statistics.
- Configure research categories and requirements.
- Monitor compliance and audit activity.

For each persona, document:

- Goals.
- Responsibilities.
- Pain points.
- Permissions.
- Primary workflows.
- Important information.
- Success criteria.

---

# 5. Functional Scope

Research and design the following connected submodules.

## 5.1 Research Project Management

Create a structured environment for managing research projects.

### Features

- Create research projects.
- Edit project information.
- Archive and restore projects.
- Assign project owners.
- Add project descriptions and objectives.
- Define research topics and keywords.
- Categorize projects by faculty, department, programme, and research area.
- Set project start and expected completion dates.
- Define research status.
- Attach project documents.
- Link team members and supervisors.
- Maintain project activity history.

### Suggested project statuses

- Idea
- Proposal
- Awaiting Supervisor Review
- Approved
- In Progress
- Revision Required
- Completed
- Archived

Evaluate whether these statuses should be configurable by each institution.

### Project information

A project should support:

- Title.
- Abstract.
- Research objectives.
- Research questions.
- Research methodology.
- Research area.
- Keywords.
- Project owner.
- Team members.
- Assigned supervisor.
- Start date.
- Expected completion date.
- Current status.
- Related documents.
- Milestones.
- Activity history.

Design a central project overview that summarizes the most important information without overwhelming users.

## 5.2 Research Team Collaboration

Enable students and researchers to collaborate within a shared research project.

### Features

- Invite team members.
- Add and remove collaborators.
- Assign responsibilities.
- Define member roles.
- Assign research tasks.
- Share project documents.
- Share references.
- Discuss research activities.
- Track individual contributions.
- View recent project activity.

### Collaboration roles

Research possible roles such as:

- Project Owner.
- Research Lead.
- Researcher.
- Contributor.
- Viewer.
- Supervisor.

Distinguish project roles from Schaid's global RBAC permissions.

Investigate how to prevent unauthorized access to private research documents and notes.

## 5.3 Supervisor Assignment

Design a structured supervisor assignment and supervision workflow.

### Features

- Assign a supervisor to a research project.
- Allow authorized coordinators to change supervisors.
- View supervisor information.
- View assigned research students.
- Track supervisor workload.
- Record supervision meetings.
- Schedule appointments.
- Track supervisor feedback.
- Review and approve submissions.
- Record supervision history.

### Important workflows

1. Student creates a research project.
2. Project is submitted for supervisor assignment.
3. Coordinator assigns a supervisor.
4. Supervisor receives a notification.
5. Supervisor accepts or requests reassignment if institutional policy allows.
6. Student and supervisor begin working together.
7. Supervisor monitors progress and reviews submissions.

Research alternative assignment workflows, including students selecting supervisors where permitted.

## 5.4 Research Progress Tracking

Build a transparent system for monitoring project progress.

### Features

- Project progress overview.
- Milestone completion.
- Task completion.
- Submission status.
- Pending supervisor reviews.
- Overdue activities.
- Research timeline.
- Progress history.
- Supervisor observations.
- Project activity feed.

Avoid relying exclusively on manually entered progress percentages.

Investigate a meaningful progress calculation based on completed milestones, tasks, and approved deliverables.

Clearly distinguish:

- Task completion.
- Milestone completion.
- Document approval.
- Overall project status.

Progress calculations must be understandable and configurable rather than arbitrary.

## 5.5 Research Paper Management

Provide a central environment for managing academic papers and research documents.

### Features

- Upload research papers.
- Create document records.
- Organize papers by project.
- Categorize papers.
- Add titles and abstracts.
- Record publication information.
- Add authors.
- Add keywords.
- Add publication dates.
- Track document versions.
- Preview supported documents.
- Search and filter papers.
- Link papers to references and literature reviews.

### Document types

Support relevant academic document types:

- Research proposal.
- Literature review.
- Research methodology.
- Research chapters.
- Research paper.
- Thesis.
- Dissertation.
- Journal article.
- Conference paper.
- Research report.
- Supplementary document.

Investigate document versioning and revision history.

## 5.6 PDF and Document Library

Create a centralized academic document repository.

### Features

- Upload PDFs and supported document formats.
- Create folders and collections.
- Organize documents by project.
- Search document metadata.
- Filter by author, title, date, and category.
- Preview PDFs.
- Download documents.
- Add document tags.
- Mark documents as favorites.
- Track reading status.
- Link documents to references.
- Share documents with authorized collaborators.
- Manage document permissions.

### Suggested reading statuses

- Unread.
- Reading.
- Read.
- Needs Review.

Investigate whether annotations, highlights, bookmarks, and comments should be part of the MVP or a later release.

Consider storage limits, upload validation, access control, and secure file delivery.

## 5.7 Research Notes

Create a research note-taking environment connected to papers and projects.

### Features

- Create notes.
- Edit and delete notes.
- Organize notes into folders.
- Link notes to research projects.
- Link notes to specific papers.
- Add tags.
- Search notes.
- Pin important notes.
- Create private notes.
- Create shared project notes.
- Support rich-text formatting.
- Track note creation and modification dates.

### Note relationships

A note may be associated with:

- A research project.
- A research paper.
- A literature review.
- A research milestone.
- A particular document section.

Investigate whether notes should support document excerpts, page references, and highlighted passages.

Distinguish private personal notes from shared research notes.

## 5.8 Reference Management

Build a structured reference management system.

### Features

- Add references manually.
- Import reference metadata where supported.
- Create references from uploaded papers.
- Edit reference information.
- Organize references into collections.
- Tag references.
- Search references.
- Link references to projects.
- Detect potential duplicates.
- Track reference usage.
- Export references in supported formats.

### Reference types

Support:

- Journal articles.
- Books.
- Book chapters.
- Conference papers.
- Websites.
- Theses and dissertations.
- Reports.
- Working papers.
- Preprints.
- Other academic sources.

### Reference metadata

Investigate the appropriate fields for each reference type.

Common fields include:

- Title.
- Authors.
- Publication year.
- Journal or publisher.
- Volume.
- Issue.
- Pages.
- DOI.
- ISBN.
- URL.
- Access date.
- Abstract.
- Keywords.
- Publication type.

Do not assume every reference has every field.

Investigate metadata import using DOI, ISBN, and supported scholarly metadata services.

## 5.9 Citation Generation

Enable researchers to generate citations and bibliographies from saved references.

### Features

- Generate in-text citations.
- Generate bibliographies.
- Select citation styles.
- Change citation styles.
- Copy citations.
- Export bibliographies.
- Insert citations into supported research documents.
- Update bibliographies when references change.

### Citation styles

Investigate support for:

- APA 7th Edition.
- MLA 9th Edition.
- Chicago.
- Harvard.
- IEEE.
- Vancouver.

Use a reliable citation formatting library or established citation data model rather than manually implementing every formatting rule.

Investigate CSL (Citation Style Language) and compatible libraries.

Explain how citation formatting should handle missing metadata, multiple authors, edited books, online sources, and other edge cases.

Do not promise perfect citation generation without validating output against style specifications.

## 5.10 Literature Review Management

Provide a structured workspace for organizing and synthesizing academic literature.

### Features

- Create literature reviews.
- Define review objectives.
- Add research questions.
- Link references to a review.
- Group papers by themes.
- Categorize findings.
- Record research gaps.
- Compare methodologies.
- Record key findings.
- Add synthesis notes.
- Track reviewed and unreviewed sources.
- Create literature review outlines.
- Link findings to research objectives.

### Suggested literature review workflow

1. Create a literature review.
2. Define its scope and research questions.
3. Add relevant references.
4. Organize references into themes.
5. Read and annotate sources.
6. Extract important findings.
7. Identify similarities and differences.
8. Identify research gaps.
9. Organize the synthesis.
10. Link the review to the main research project.

Investigate evidence tables and literature matrices.

Consider a literature matrix with columns such as:

- Author and year.
- Research objective.
- Methodology.
- Sample or dataset.
- Key findings.
- Limitations.
- Research gaps.
- Relevance to the current project.

Do not treat a literature review as simply a folder containing PDFs.

## 5.11 Research Milestones

Provide structured milestones for tracking research deliverables.

### Features

- Create milestones.
- Define milestone descriptions.
- Set due dates.
- Assign responsible users.
- Attach deliverables.
- Track completion.
- Submit milestones for review.
- Approve or request revisions.
- Record comments.
- Maintain milestone history.

### Example milestones

- Research topic selection.
- Proposal submission.
- Proposal approval.
- Literature review completion.
- Methodology approval.
- Data collection completion.
- Data analysis completion.
- Draft submission.
- Final thesis submission.
- Final approval.

Milestone templates should be configurable by institution, department, and research programme.

## 5.12 Research Feedback and Reviews

Create a transparent review process between students, supervisors, and authorized reviewers.

### Features

- Submit documents for review.
- Assign reviewers.
- Add general feedback.
- Add document-specific comments.
- Request revisions.
- Approve submissions.
- Reject submissions with explanations.
- Track review history.
- Compare document versions.
- Notify users about review updates.

### Review statuses

- Draft.
- Submitted.
- Under Review.
- Revision Required.
- Resubmitted.
- Approved.
- Rejected.

### Review workflow

1. Researcher uploads or prepares a document.
2. Researcher submits it for review.
3. Supervisor receives a notification.
4. Supervisor reviews the submission.
5. Supervisor provides feedback.
6. Supervisor approves or requests revisions.
7. Researcher makes corrections.
8. Researcher resubmits.
9. Review history is retained.

Investigate comment threads, section-level feedback, annotations, and document comparison.

Preserve previous submissions and feedback rather than overwriting historical records.

---

# 6. Information Architecture

Design a coherent navigation structure.

Investigate the following proposed structure and improve it where necessary.

## Research Workspace

### Overview
- Research dashboard.
- Recent projects.
- Pending reviews.
- Upcoming milestones.
- Recent activity.

### My Research
- My projects.
- Shared projects.
- Archived projects.
- Project invitations.

### Projects
- Project overview.
- Project details.
- Research team.
- Supervisor.
- Documents.
- References.
- Notes.
- Literature review.
- Milestones.
- Tasks.
- Reviews.
- Activity.

### Library
- All papers.
- PDF library.
- Collections.
- Favorites.
- Reading list.

### References
- All references.
- Collections.
- Citation styles.
- Bibliographies.

### Notes
- All notes.
- Personal notes.
- Shared notes.
- Pinned notes.

### Reviews
- Submitted for review.
- Awaiting my review.
- Revision requests.
- Approved submissions.

### Supervision
For supervisors and authorized administrators:

- Assigned students.
- Active projects.
- Pending reviews.
- Upcoming meetings.
- Delayed milestones.

Do not expose navigation items that a user's permissions do not allow them to access.

---

# 7. UX and Product Design Requirements

Design the module as a modern academic productivity platform.

## Design direction

- Professional.
- Minimal.
- Academic.
- Trustworthy.
- Structured.
- Information-rich without being cluttered.
- Consistent with Schaid's existing visual identity.

Use the approved Schaid brand tokens.

### Core brand colors

- Institutional Navy: #0B1B3A
- Electric Blue: #0866F5
- Academic Blue: #174A91
- Soft Blue: #EAF2FF

### Design principles

1. Prioritize information hierarchy.
2. Keep navigation predictable.
3. Avoid unnecessary cards.
4. Avoid decorative gradients.
5. Use whitespace deliberately.
6. Use consistent typography and spacing.
7. Use tables when users need to compare structured information.
8. Use clear status indicators.
9. Keep primary actions easy to locate.
10. Design responsive layouts.
11. Use accessible colors and interaction states.
12. Maintain consistency across every research workspace.

Follow WCAG 2.2 AA accessibility requirements.

## Required screens to investigate and design

### Student / Researcher

1. Research dashboard.
2. My research projects.
3. Create research project.
4. Project overview.
5. Research team.
6. Supervisor details.
7. Research documents.
8. PDF library.
9. Paper details and reading view.
10. Research notes.
11. Reference manager.
12. Citation style selector.
13. Literature review workspace.
14. Literature matrix.
15. Research milestones.
16. Research progress timeline.
17. Submission workspace.
18. Review feedback.
19. Project activity.

### Supervisor

1. Supervision dashboard.
2. Assigned students.
3. Student research overview.
4. Project review workspace.
5. Document review screen.
6. Feedback and revision screen.
7. Milestone approval.
8. Supervision meeting schedule.
9. Supervision history.

### Administrator / Coordinator

1. Research administration dashboard.
2. Research project directory.
3. Supervisor assignment.
4. Supervisor workload.
5. Department research overview.
6. Project status monitoring.
7. Milestone monitoring.
8. Research activity reports.

For each screen, explain:

- Purpose.
- Primary user.
- Information displayed.
- Primary actions.
- Secondary actions.
- Navigation.
- Important states.
- Responsive behavior.

Do not design every screen as an independent dashboard. Reuse coherent project-level navigation and shared patterns.

---

# 8. Core User Journeys

Map the following end-to-end journeys.

## Journey A: Starting a Research Project

1. Student opens Research.
2. Student creates a project.
3. Student enters project information.
4. Student adds collaborators if permitted.
5. Student submits the project for approval or supervisor assignment.
6. Coordinator assigns a supervisor.
7. Project workspace becomes active.
8. Student sees the next required milestone.

## Journey B: Supervisor Monitoring Research

1. Supervisor opens their dashboard.
2. Supervisor views assigned students.
3. Supervisor selects a research project.
4. Supervisor reviews project progress.
5. Supervisor checks milestones and submissions.
6. Supervisor opens a pending document.
7. Supervisor provides feedback.
8. Supervisor requests revisions or approves the submission.
9. Student receives a notification.

## Journey C: Managing Academic Literature

1. Researcher opens the project library.
2. Researcher uploads an academic paper.
3. System extracts or accepts available metadata.
4. Researcher creates or confirms its reference record.
5. Researcher organizes the paper into a collection.
6. Researcher adds notes and tags.
7. Researcher links the paper to a literature review.
8. Researcher adds findings to a literature matrix.

## Journey D: Generating Citations

1. Researcher opens References.
2. Researcher selects references.
3. Researcher chooses a citation style.
4. System generates citations and bibliography entries.
5. Researcher copies or exports the results.
6. Researcher can change styles without recreating reference records.

## Journey E: Submitting Research for Review

1. Researcher prepares a document.
2. Researcher submits a version for review.
3. Supervisor receives a notification.
4. Supervisor reviews the document.
5. Supervisor leaves feedback.
6. Researcher receives revision requests.
7. Researcher uploads a new version.
8. Previous versions and feedback remain accessible.
9. Supervisor approves the final submission.

Create workflow diagrams for these journeys and identify edge cases.

---

# 9. Data Architecture and Entity Research

Develop a conceptual ERD for the module.

Investigate the relationships and responsibilities of the following entities.

## Project management

- ResearchProject
- ResearchProjectMember
- ResearchProjectRole
- ResearchProjectInvitation
- ResearchProjectTask
- ResearchProjectActivity

## Supervision

- SupervisorAssignment
- SupervisionMeeting
- SupervisionRecord

## Research documents

- ResearchDocument
- DocumentVersion
- DocumentFolder
- DocumentPermission
- DocumentTag
- DocumentTagAssignment

## Research notes

- ResearchNote
- NoteFolder
- NoteTag
- NoteTagAssignment

## References

- Reference
- ReferenceAuthor
- ReferenceCollection
- ReferenceCollectionItem
- CitationStyle
- ProjectReference

## Literature review

- LiteratureReview
- LiteratureReviewSource
- LiteratureTheme
- LiteratureMatrixEntry
- LiteratureFinding

## Milestones

- ResearchMilestone
- MilestoneAssignment
- MilestoneSubmission
- MilestoneReview

## Feedback and reviews

- ResearchSubmission
- ResearchReview
- ReviewComment
- ReviewCommentThread
- ReviewAttachment

## Supporting infrastructure

- Notification
- AuditLog
- FileAsset

For each entity, document:

- Purpose.
- Important fields.
- Relationships.
- Ownership.
- Tenant scope.
- Access rules.
- Lifecycle.

### Important architecture rules

1. All institution-owned research data must be tenant-scoped.
2. Do not rely on frontend checks for authorization.
3. Distinguish personal resources from project-shared resources.
4. Preserve document and review history.
5. Avoid duplicating existing Schaid user, institution, department, and course records.
6. Use consistent IDs and timestamps.
7. Define deletion and archival behavior.
8. Use database constraints to enforce important relationships.
9. Define how concurrent edits are handled.
10. Design file metadata separately from binary file storage.

Produce an ERD using Mermaid or another readable diagram format.

Do not create an unnecessarily complicated schema. Explain why each entity is necessary and identify entities that can be deferred.

---

# 10. API Design

Propose a REST API structure for the Research Management module.

Organize endpoints by domain.

### Projects

- GET /research/projects
- POST /research/projects
- GET /research/projects/:projectId
- PATCH /research/projects/:projectId
- DELETE /research/projects/:projectId
- GET /research/projects/:projectId/activity

### Team collaboration

- GET /research/projects/:projectId/members
- POST /research/projects/:projectId/members
- PATCH /research/projects/:projectId/members/:memberId
- DELETE /research/projects/:projectId/members/:memberId

### Supervision

- GET /research/supervision/assignments
- POST /research/projects/:projectId/supervisor
- GET /research/supervisors/:supervisorId/projects
- POST /research/projects/:projectId/meetings

### Documents

- GET /research/projects/:projectId/documents
- POST /research/projects/:projectId/documents
- GET /research/documents/:documentId
- POST /research/documents/:documentId/versions
- GET /research/documents/:documentId/versions

### Notes

- GET /research/notes
- POST /research/notes
- GET /research/notes/:noteId
- PATCH /research/notes/:noteId
- DELETE /research/notes/:noteId

### References

- GET /research/references
- POST /research/references
- PATCH /research/references/:referenceId
- DELETE /research/references/:referenceId
- POST /research/references/import
- POST /research/citations/generate

### Literature reviews

- GET /research/projects/:projectId/literature-reviews
- POST /research/projects/:projectId/literature-reviews
- POST /research/literature-reviews/:reviewId/sources
- GET /research/literature-reviews/:reviewId/matrix

### Milestones

- GET /research/projects/:projectId/milestones
- POST /research/projects/:projectId/milestones
- PATCH /research/milestones/:milestoneId
- POST /research/milestones/:milestoneId/submit
- POST /research/milestones/:milestoneId/review

### Reviews

- GET /research/reviews
- POST /research/submissions
- POST /research/submissions/:submissionId/review
- POST /research/reviews/:reviewId/comments

Treat these as starting examples, not a finalized API contract.

For each endpoint, define:

- HTTP method.
- Purpose.
- Request payload.
- Response structure.
- Authentication requirements.
- Authorization rules.
- Validation.
- Error handling.
- Pagination and filtering where necessary.

Use consistent response and error formats across Schaid.

---

# 11. Permissions and Security

Develop a role-permission matrix.

Investigate permissions for:

- Student Researcher.
- Project Owner.
- Research Team Member.
- Supervisor.
- Research Coordinator.
- Department Administrator.
- Institution Administrator.

Consider permissions such as:

- Create project.
- View project.
- Edit project.
- Invite collaborators.
- Assign tasks.
- Upload documents.
- View private documents.
- Manage references.
- Create notes.
- View shared notes.
- Submit work.
- Review work.
- Approve milestones.
- Assign supervisors.
- View departmental analytics.
- Manage institutional settings.

### Security requirements

- Enforce tenant isolation.
- Enforce server-side authorization.
- Validate file types and file sizes.
- Use secure file storage.
- Protect document access with authorization checks.
- Validate uploads.
- Prevent unauthorized document sharing.
- Maintain audit logs for important actions.
- Protect research submissions and review history.
- Implement rate limits where appropriate.
- Validate all input.
- Avoid exposing private notes to project collaborators.
- Define data retention and deletion policies.

Research privacy implications of academic research data, particularly unpublished research, student work, and confidential documents.

---

# 12. Integrations With Other Schaid Modules

The Research Management module must integrate with the wider platform.

## Authentication and Access Management

Reuse:

- Existing user accounts.
- Institution memberships.
- Global roles and permissions.
- Session management.

Do not create a second identity system.

## School Administration

Reuse:

- Institutions.
- Faculties.
- Departments.
- Programmes.
- Academic sessions.
- Student records.
- Staff records.

Research projects should be associated with the relevant institution and academic structures.

## Learning Management System

Consider integration with:

- Course research assignments.
- Student learning resources.
- Research-related course materials.
- Academic assessment records.

Avoid duplicating LMS assignment and assessment functionality.

## Teaching Management

Reuse lecturer and staff information for supervisor assignment.

Clarify the distinction between lecturer responsibilities and research supervision permissions.

## Calendar and Scheduling

Integrate:

- Research milestones.
- Submission deadlines.
- Supervision meetings.
- Review deadlines.
- Research events.

Avoid building a separate calendar system.

## Notifications

Notify relevant users about:

- Supervisor assignments.
- Project invitations.
- Submission updates.
- Review feedback.
- Milestone deadlines.
- Overdue activities.
- Document comments.
- Meeting schedules.

## Analytics

Provide research-related reporting without duplicating platform-wide analytics infrastructure.

---

# 13. Non-Functional Requirements

Research and define requirements for:

### Performance

- Efficient project listing.
- Paginated document libraries.
- Fast reference search.
- Efficient metadata retrieval.
- Optimized PDF previews.
- Background processing for expensive operations.

### Scalability

- Multiple institutions.
- Large research libraries.
- Multiple collaborators.
- High document volumes.
- Concurrent project activity.

### Reliability

- Reliable document uploads.
- Version preservation.
- Transactional project updates.
- Backup and recovery.
- Safe handling of failed imports.

### Accessibility

- WCAG 2.2 AA.
- Keyboard navigation.
- Screen-reader support.
- Visible focus states.
- Accessible forms and tables.

### Usability

- Clear navigation.
- Consistent terminology.
- Helpful empty states.
- Meaningful validation errors.
- Predictable workflows.
- Responsive design.

### Maintainability

- Modular domain boundaries.
- Reusable UI components.
- Clear API contracts.
- Consistent validation.
- Automated testing.
- Documented architecture.

---

# 14. Product Metrics

Define measurable indicators of product success.

Potential metrics:

- Number of active research projects.
- Percentage of projects with assigned supervisors.
- Average time from project creation to supervisor assignment.
- Milestone completion rate.
- On-time submission rate.
- Average review turnaround time.
- Number of papers added to research libraries.
- Number of references created.
- Literature review completion rate.
- Number of active research collaborators.
- Percentage of research projects with recent activity.

Explain how each metric should be calculated and which user roles should be able to access it.

Avoid vanity metrics that do not measure actual research progress.

---

# 15. MVP Prioritization

Do not attempt to implement every feature simultaneously.

Classify features into three releases.

## P0 — Core MVP

The first usable release must include:

1. Research project creation and management.
2. Project overview.
3. Research team membership.
4. Basic supervisor assignment.
5. Project status tracking.
6. Research document uploads.
7. Basic PDF/document library.
8. Basic research notes.
9. Reference creation and management.
10. Basic citation generation.
11. Research milestones.
12. Document submission and supervisor feedback.
13. Basic research progress overview.
14. Notifications for important research activities.
15. Tenant isolation and permission enforcement.

The MVP must allow a student and supervisor to manage a real research project from creation through document review.

## P1 — Enhanced Research Workspace

- Advanced literature review management.
- Literature matrix.
- Reference metadata import.
- Duplicate reference detection.
- Advanced document search.
- Document annotations.
- Advanced document version comparison.
- Review comment threads.
- Supervisor workload dashboard.
- Research activity analytics.
- Research meeting records.
- Configurable milestone templates.

## P2 — Advanced Research Capabilities

Investigate:

- Advanced PDF annotations and highlighting.
- Collaborative document editing.
- Advanced citation integrations.
- Research discovery integrations.
- AI-assisted literature organization.
- AI-assisted paper summarization.
- Research gap discovery.
- Research recommendation systems.
- Advanced research analytics.
- Institutional research repositories.
- Research data management.
- Advanced collaboration tools.

AI features must be optional, transparent, and grounded in actual source documents. Do not fabricate academic references, research findings, or citations.

---

# 16. Technical Architecture Recommendations

Evaluate architectural options without assuming the technology stack has already been finalized.

The proposed direction is a modular architecture within Schaid.

Research:

- Domain boundaries.
- Project and membership ownership.
- File storage strategy.
- Document versioning.
- Citation generation architecture.
- Search infrastructure.
- Background jobs.
- Notification integration.
- Audit logging.
- Multi-tenant data isolation.
- API versioning.

Consider a modular monolith as the initial architecture unless research establishes a compelling reason for distributed services.

Keep business logic separate from controllers, database access, and UI components.

Do not introduce microservices, event streaming, or complex distributed infrastructure without a demonstrated requirement.

---

# 17. Implementation Roadmap

Produce an implementation plan that aligns with Schaid's selected development roadmap.

The relevant weeks are:

- Week 1: Product requirements, architecture, and data modelling.
- Week 2: Authentication, roles, permissions, and tenant isolation.
- Week 3: Academic administration and user records.
- Week 4: Calendar, scheduling, and notifications.
- Week 5: Learning Management System.
- Week 6: Teaching Management.
- Week 9: Research Management.
- Week 11: Platform integration, security, and testing.
- Week 12: Deployment, documentation, and acceptance testing.

Research Management is primarily implemented during Week 9, but its dependencies must be established in earlier weeks.

Produce a practical breakdown of:

- Development phases.
- Features.
- Dependencies.
- Backend tasks.
- Frontend tasks.
- Database tasks.
- Testing tasks.
- Acceptance criteria.

Separate essential implementation tasks from future enhancements.

---

# 18. Testing and Acceptance Criteria

Develop test scenarios for:

- Project creation.
- Project editing.
- Project membership.
- Supervisor assignment.
- Permission enforcement.
- Tenant isolation.
- Document upload.
- Document download.
- Document versioning.
- Private notes.
- Shared notes.
- Reference creation.
- Citation generation.
- Literature review organization.
- Milestone completion.
- Submission workflow.
- Supervisor feedback.
- Review history.
- Notifications.
- Search and filtering.

Include:

- Unit tests.
- Integration tests.
- API tests.
- Authorization tests.
- End-to-end tests.
- File upload tests.
- Performance tests.

Define acceptance criteria for every P0 feature.

---

# 19. Required Final Deliverables

Produce a complete research and design package containing:

1. Executive summary.
2. Product vision.
3. Competitor research report.
4. Competitor comparison matrix.
5. User personas.
6. User needs and pain points.
7. Functional requirements.
8. Non-functional requirements.
9. Feature prioritization.
10. Information architecture.
11. Navigation structure.
12. User journey maps.
13. Workflow diagrams.
14. Screen inventory.
15. Detailed screen specifications.
16. UX recommendations.
17. Conceptual data model.
18. Entity relationship diagram.
19. Entity descriptions.
20. API design specification.
21. Role-permission matrix.
22. Security requirements.
23. Integration architecture.
24. Technical architecture recommendations.
25. MVP implementation plan.
26. Testing strategy.
27. Acceptance criteria.
28. Product success metrics.
29. Risks and unresolved decisions.
30. References and source links.

---

# 20. Quality Standards

The final output must meet these standards:

- Conduct real research before making product recommendations.
- Use evidence from established products and credible sources.
- Do not merely copy competitor features.
- Explain why important features are necessary.
- Distinguish the MVP from future capabilities.
- Design complete end-to-end workflows.
- Maintain clear boundaries between research, LMS, teaching, and administration.
- Avoid duplicated functionality across Schaid modules.
- Consider multi-tenancy and academic permissions from the beginning.
- Make the experience practical for real university workflows.
- Avoid overengineering.
- Keep the architecture maintainable.
- Ensure every major feature has a clear user, purpose, workflow, and acceptance criteria.

**Final objective:** Deliver a research-backed, implementation-ready specification for a professional Research Management module that makes Schaid a connected academic research environment rather than just another school administration platform.