Schaid — Manual Attendance & Sheet Processing
Product Requirements & Technical Implementation Specification
Status: Audited / Ready for phased engineering implementation
Product: Schaid School ERP
Module: Attendance Management
Submodule: Manual Attendance & Sheet Processing
Primary institution type: Tertiary institutions
Target users: Institution administrators, department/faculty administrators, lecturers, authorized attendance officers
Document version: 1.1

## Revision 1.1 audit summary
This revision resolves ambiguities found during repository and requirements review:
- The frontend stack is now explicitly based on the existing React/TypeScript implementation, not Angular.
- Runtime storage and queue decisions are separated from the authoritative domain model so the specification does not assume Prisma or Redis behavior that the repository may not implement.
- Daily, lecture, examination and event sessions have explicit context requirements and a safe default for existing class-bound attendance sessions.
- State transitions, idempotency, conflict handling, exclusions, token expiry and download/print auditing are made explicit.
- OCR acceptance is defined as a measurable release gate rather than an inferred vendor capability.
- The implementation deliverables now include a migration and rollback plan.
1. Executive summary
Manual Attendance & Sheet Processing extends Schaid's existing Attendance Management module. It enables authorized administrators to configure reusable attendance templates, generate printable attendance sheets and structured CSV/XLSX templates, distribute sheets to lecturers or attendance officers, and import completed paper sheets through checkbox-oriented OCR/OMR processing.

The system must not create a second attendance database. All approved records must be validated and committed to Schaid's existing attendance domain so that digital attendance, manual attendance, reports, student profiles and analytics use one consistent source of truth.

The core workflow is:
1. An administrator configures an attendance sheet template and selects the academic context.
2. Schaid generates a print-ready PDF and/or a structured CSV/XLSX workbook.
3. A lecturer or authorized officer prints and completes the sheet manually.
4. The completed sheet is scanned or photographed and uploaded.
5. Schaid identifies the template/session, detects student rows and checkbox states, and matches student identifiers.
6. The uploader reviews and corrects extracted records.
7. An authorized user submits the reviewed batch for approval.
8. An administrator approves or rejects the batch.
9. Approved attendance is committed idempotently to the existing attendance records, with a complete audit trail.
Important format distinction: CSV is a data-exchange format, not a print-layout format. PDF is the canonical paper form. XLSX is useful for spreadsheet-based review and data entry. All formats must be generated from the same template definition and attendance session.
2. Product goals
2.1 Goals
- Support paper-based attendance without fragmenting attendance data.
- Let administrators define which metadata and columns appear on generated sheets.
- Support tertiary academic structures: institution, campus, faculty, department, programme, academic session, semester, course, class/group and lecturer.
- Generate consistent CSV, XLSX and print-ready PDF outputs.
- Make printed sheets machine-readable through stable identifiers and fixed checkbox geometry.
- Use OCR/OMR to assist data capture, not to silently make consequential attendance decisions.
- Require human review and explicit approval before imported attendance becomes official.
- Preserve traceability: who generated, printed, uploaded, reviewed, approved, changed and imported each batch.
- Allow teachers to generate and complete only sheets within their assigned scope.
2.2 Non-goals for the first release
- Face recognition or biometric attendance.
- Automatic attendance inference from student photographs.
- Automatic approval or direct database writes from OCR output.
- General-purpose OCR of arbitrary third-party attendance layouts.
- Handwriting recognition of free-text attendance statuses.
- Replacing Schaid's existing digital attendance workflows.
- Student self-service attendance correction.
- Offline mobile application synchronization (may be considered later).
3. Confirmed product decisions
Area	Decision
Institution type	Tertiary institutions
Attendance scenarios	Daily/class attendance and individual lecture/course attendance; also examinations and institutional events
Statuses	Present, Absent, Late, Excused
Export formats	CSV, PDF, XLSX
OCR	Checkbox/selection-mark recognition
Approval	Human review and approval required
Template permissions	Administrators configure templates
Teacher permissions	Teachers can generate and fill sheets assigned to them
Data destination	Existing Schaid attendance domain
Identity matching	Stable student identifier, never name-only matching
The four attendance statuses are mutually exclusive for a student within one attendance session. A row with no selected status is treated as Unmarked, not automatically Absent. A row with multiple selected statuses is a validation exception.

### 3.1 Repository and implementation constraints
The following constraints are authoritative for this repository:
- The frontend is React 19 + React Router + TypeScript, not Angular.
- The backend is Express + Zod + a modular monolith API convention.
- The application currently uses in-memory seeded runtime data with a Prisma/PostgreSQL schema maintained separately. Implementation of a production database-backed workflow must map both layers and must not write only to one.
- Manual attendance must reuse the existing `AttendanceSession` and `AttendanceRecord` domain concepts; it must not introduce a second official attendance status model.
- Existing attendance sessions are currently class-bound. A migration or separate academic context relation is required before daily, examination and event sessions can be represented outside a class; this must be decided in the domain-mapping phase.
- Existing queue, Redis, object storage and provider implementations must be verified before the spec is translated into infrastructure dependencies. "Where available" is not an implementation decision.
4. Users, roles and permissions
Authorization must be enforced by the backend for every operation. Hiding UI controls is not authorization.
4.1 Roles
Institution super administrator
- Manage institution-wide settings and permissions.
- Create, edit, publish, archive and assign templates.
- View all attendance batches and audit history within the institution.
- Approve, reject or return submitted batches.
- Reopen or correct approved batches only through an audited correction workflow.
Faculty/department administrator
- Configure or use templates if granted the relevant permission.
- Generate sheets for permitted faculties, departments, programmes, courses and groups.
- Review and approve batches only within their delegated scope.
- View relevant import history and reports.
Lecturer / teacher
- View assigned courses, groups and attendance sessions.
- Generate sheets from published templates within assigned scope.
- Download PDF/CSV/XLSX outputs.
- Upload completed sheets and correct OCR results for their own assigned sessions.
- Submit a batch for approval.
- Cannot publish institution-wide templates, approve their own batch by default, or change official records after approval.
Attendance officer / delegated staff (optional role)
- Generate and upload sheets for explicitly assigned sessions.
- Review extraction results if granted permission.
- Cannot approve unless separately granted approval permission.
4.2 Permission matrix
Capability	Institution admin	Faculty/department admin	Lecturer	Attendance officer
Create/edit templates	Yes	Scoped, if enabled	No	No
Publish/archive templates	Yes	Scoped, if enabled	No	No
Generate sheet	Yes	Scoped	Assigned scope	Assigned scope
Upload completed sheet	Yes	Scoped	Assigned scope	Assigned scope
Review OCR extraction	Yes	Scoped	Own assigned batches	If granted
Submit batch	Yes	Yes	Yes	If granted
Approve/reject batch	Yes	Scoped	No by default	No by default
View audit history	Institution-wide	Scoped	Own batches	Assigned batches
Separation of duties: the user who submits a batch must not approve that same batch unless an institution explicitly enables an audited emergency override. The default is to prohibit self-approval.
5. Information architecture and navigation
5.1 Navigation principle
Organize Schaid's academic workspace around main modules, each represented by a collapsible sidebar navigation group (dropdown/accordion). Each main module must reveal its related submodules when expanded.

Do not place every feature as a flat item in the global sidebar. Do not create a separate top-level sidebar item for every manual-attendance screen. The navigation should make the parent-child relationship clear and remain consistent with the existing Schaid navigation system.

The exact names and order of existing main modules must be discovered from the current codebase and preserved unless the product owner explicitly approves a change. Do not invent or rename unrelated modules.
5.2 Expected navigation hierarchy
The following is the target hierarchy for the Attendance main module:
Schaid
├── Dashboard
├── Academic Management
│   └── [existing academic submodules discovered in the codebase]
├── Attendance Management
│   ├── Attendance Overview
│   ├── Digital Attendance
│   ├── Manual Attendance
│   │   ├── Overview
│   │   ├── Templates
│   │   ├── Generate Sheets
│   │   ├── Upload & Import
│   │   ├── Review Queue
│   │   └── Import History
│   └── Attendance Reports
├── [Other existing main modules]
│   └── [their existing submodules]
└── Settings
This hierarchy illustrates the required organization; it does not authorize the implementation agent to replace the entire existing sidebar. Keep every existing main module and its submodules intact. Integrate the manual attendance routes under the existing Attendance Management group.
5.3 Dropdown/accordion behavior
Each main module must:
- Have a clear text label and an appropriate icon consistent with the current design system.
- Expand/collapse when its navigation row is activated.
- Show a chevron or equivalent state indicator.
- Expose its submodules in a nested visual hierarchy.
- Indicate the active submodule clearly.
- Keep the parent group expanded while one of its child routes is active.
- Support keyboard activation and accessible expanded/collapsed state.
- Preserve existing role-based visibility rules.
- Avoid rendering links to routes the current user cannot access.
- Work on desktop and mobile navigation layouts.
Recommended behavior:
- Allow multiple groups to remain expanded if this matches the existing navigation pattern; otherwise preserve the current single-expanded-group behavior.
- When a user navigates directly to a child URL, automatically expand its parent group.
- Persist expansion state only if the existing application already has a standard preference/state mechanism. Do not introduce browser storage or a new persistence mechanism solely for this feature without a codebase review.
- Do not make the parent label a dead control. If the parent has a landing page, provide navigation and a separate chevron control for expansion. If it is only a group, make the row an accessible accordion trigger.
5.4 Manual Attendance screens
The Manual Attendance child group should contain:

Overview
- Summary of generated sheets, pending reviews, processing batches and recent imports.
- Shortcuts to generate a sheet and upload a completed sheet.
- Assigned sessions visible to the current teacher.
Templates
- Template list, version, status, scope and actions.
- Administrator-only create/edit/publish/archive controls.
Generate Sheets
- Template selection and attendance session setup.
- Roster preview and output format selection.
- Generate/download PDF, CSV and XLSX.
Upload & Import
- Upload PDF/JPG/PNG.
- Select or resolve sheet/session.
- Show processing status and extraction summary.
Review Queue
- OCR/OMR row correction.
- Page preview and confidence/exception handling.
- Submit, return, approve or reject according to permissions.
Import History
- Search and inspect completed/failed/rejected imports.
- View audit history and authorized source artifacts.
5.5 Route and page organization
Use the existing routing structure and lazy-loading conventions. Suggested route shape (adapt to existing route naming):
/attendance
/attendance/digital
/attendance/manual
/attendance/manual/templates
/attendance/manual/generate
/attendance/manual/imports
/attendance/manual/review
/attendance/manual/history
/attendance/reports
Route guards must enforce the same permission model as the backend. A route guard is a UX layer, not a replacement for backend authorization.

Avoid creating duplicate Attendance Management navigation groups in different layouts. Reuse the shared navigation configuration/component where the current application does so.
5.6 Navigation acceptance criteria
- Every existing main module appears in its established position and remains accessible.
- Every main module that has children is represented as a collapsible group.
- Expanding a group reveals only its own submodules.
- Manual Attendance is nested under Attendance Management, not added as a separate global main module.
- Direct navigation to a manual-attendance child route expands Attendance Management and Manual Attendance.
- Active child route and parent group are visually identifiable.
- Role-restricted items are not exposed to unauthorized users.
- Navigation remains usable with keyboard and assistive technology.
- Mobile navigation supports the same hierarchy without horizontal overflow.
- No existing routes, links, permissions or module functionality are broken.
6. Core domain concepts
6.1 Template
A reusable, versioned definition of the fields, columns, statuses, page layout and instructions used to generate a sheet.

A template is institution-scoped and can optionally be restricted to a faculty, department, programme or course type.
6.2 Attendance session
A specific attendance-taking event, for example:
- Daily class attendance for a cohort on a date.
- A lecture for a particular course, group and lecturer.
- An examination sitting.
- An institutional event.
The session is the authoritative context for the generated sheet. A generated sheet must not be allowed to silently change its session context during import.
6.3 Sheet instance
A generated artifact created from a specific template version and attendance session. It contains a unique opaque identifier and a machine-readable marker that links the paper sheet back to Schaid.
6.4 Import batch
A single upload and its processing lifecycle. One batch may contain a multi-page PDF or a set of images representing one or more generated sheets, subject to the supported batch rules.
6.5 Extracted attendance row
A provisional OCR/OMR result for one student and one attendance session. It is not an official attendance record until approved and committed.
7. Template configuration
Only authorized administrators can create and manage templates.
7.1 Template builder
The builder should use a guided, multi-step flow:

Step 1 — Basic information
- Template name.
- Description.
- Template category: daily/class, lecture/course, examination, event, or custom.
- Institution.
- Applicable campus/faculty/department/programme (optional restrictions).
- Default page size: A4 or Letter.
- Orientation: portrait or landscape.
- Default language (initial release: English).
- Version name/notes.
Step 2 — Attendance context fields
Administrators select which fields appear in the sheet header. Supported fields include:
- Institution name and logo.
- Campus.
- Faculty.
- Department.
- Programme.
- Academic session.
- Semester.
- Course code and course title.
- Class/group/level.
- Attendance date.
- Start/end time.
- Venue.
- Lecturer/invigilator/event coordinator.
- Attendance type.
- Sheet reference.
- Instructions.
- Signature fields for lecturer and/or attendance officer.
Some fields are mandatory for a given session type. For example, lecture attendance requires a course and session date; examination attendance requires an examination/event identifier and sitting date.

Step 3 — Student table columns
Allow administrators to configure:
- Display order.
- Column label.
- Width (within printable constraints).
- Visibility.
- Whether the column is fixed or optional.
- Whether it is included in CSV/XLSX.
- Whether it is printed.
- Whether it is machine-readable.
Recommended defaults:
1. Row number (display only; not a student identifier).
2. Student ID / matriculation number (required, machine-readable).
3. Student name (display only).
4. Programme/level (optional).
5. Present checkbox.
6. Absent checkbox.
7. Late checkbox.
8. Excused checkbox.
9. Remarks (optional; not OCR attendance input).
The first release should keep the four status columns visible together on the PDF. Administrators may hide non-essential descriptive columns but must not remove the stable student identifier or the four attendance status choices from an OCR-enabled template.

Step 4 — Header, title and instructions
Allow configuration of:
- Main title, e.g. "LECTURE ATTENDANCE REGISTER".
- Subtitle, e.g. "2026/2027 Academic Session — First Semester".
- Institution branding/logo.
- Header metadata order.
- Instructions to students and attendance taker.
- Footer text.
- Page numbering.
- Signature and date fields.
- Optional confidentiality notice.
System-generated values such as session ID, template version, sheet reference and generated timestamp must not be editable as arbitrary text.

Step 5 — Print and OCR layout
- A4 portrait or landscape.
- Margins and row height within safe print bounds.
- Repeating table header on every page.
- Consistent checkbox dimensions and spacing.
- Sufficient contrast and line weight.
- No background patterns behind checkbox regions.
- Stable row alignment.
- Machine-readable QR code or barcode containing an opaque sheet token.
- Printed human-readable sheet reference.
- Calibration markers in page corners or a defined page frame to help detect rotation, scale and skew.
- Do not encode personal data in the QR code.
Step 6 — Preview and test
- Live preview using a representative student list.
- Preview first page and continuation pages.
- Validate no clipped columns or unreadable text.
- Generate a test sheet.
- Show an OCR-readiness indicator.
- Require an administrator to confirm before publishing an OCR-enabled template.
7.2 Template lifecycle
DRAFT → PUBLISHED → ARCHIVED
- Draft templates can be edited.
- Published templates are immutable versions.
- Editing a published template creates a new draft version.
- Existing sheet instances retain the exact template version used at generation.
- Archived templates cannot be used for new sheet generation but remain available for historical imports and audits.
- Deleting a template with generated sheets or imports is prohibited; archive it instead.
7.3 Template validation
A template cannot be published when:
- Student ID is missing from an OCR-enabled layout.
- A required status column is absent.
- Checkbox areas overlap or are too small for reliable marking.
- Printable column widths exceed the page's usable width.
- Required session metadata is unavailable.
- The template has no title.
- OCR layout metadata is incomplete.
- Preview generation fails.
8. Sheet generation
8.1 Generate-sheet flow
1. User opens Manual Attendance → Generate Sheets.
2. Selects an available published template.
3. Selects the attendance scenario.
4. Selects the academic context:
   - Academic session
   - Semester/term
   - Campus
   - Faculty
   - Department
   - Programme
   - Level/year
   - Course and group, where applicable
5. Selects date and time.
6. Selects the student cohort or roster.
7. Confirms the lecturer/attendance officer.
8. Reviews the generated student list and metadata.
9. Chooses PDF, CSV, XLSX, or a combination.
10. Generates and downloads the files.
The UI must only show academic entities that the user is authorized to access. The roster must be derived from valid enrolments for the selected academic context, not from an arbitrary client-supplied list.
8.2 Attendance scenario validation
Daily/class attendance
- Requires date and cohort/group.
- Course is optional depending on institution configuration.
- One session represents the relevant daily attendance event.
Lecture/course attendance
- Requires course, class/group, date and lecture session.
- Supports multiple lectures for the same course on the same date by using distinct session identifiers.
Examination attendance
- Requires examination identifier, course (where relevant), date, sitting/session and venue.
- A student must not be marked present for a different sitting by importing this sheet.
Institutional event
- Requires event identifier, date and target cohort/participant roster.
8.3 Output formats
PDF — canonical print artifact
- Print-ready, paginated PDF.
- Repeating column headers.
- Configured title and metadata.
- Stable student ID and checkboxes.
- QR code/sheet token and human-readable reference.
- Lecturer/attendance officer signature area.
- No interactive PDF form dependency.
- Designed for black-and-white printing and ordinary office scanners.
CSV — structured data exchange
- UTF-8 encoding.
- Stable machine field names independent of display labels.
- One student per row.
- Include student ID, student display name, session reference and status fields.
- Use explicit status values: PRESENT, ABSENT, LATE, EXCUSED, or blank for unmarked.
- Include a documented schema/version.
- Protect against spreadsheet formula injection when exporting user-controlled values.
- A CSV cannot preserve page layout, merged headings, logos or checkbox geometry. It is not the OCR print master.
XLSX — spreadsheet workflow
- Workbook with an Attendance sheet and a Read Me/Metadata sheet.
- Frozen header row.
- Filters.
- Data validation for status fields where practical.
- Stable student ID column.
- Session and template references in metadata.
- Do not depend on macros.
- Warn users that manually changing identifiers or session metadata can invalidate an import.
8.4 Download manifest
Every generated output should have a manifest or metadata record containing:
- sheetInstanceId
- attendanceSessionId
- templateId
- templateVersion
- institutionId
- generatedBy
- generatedAt
- format
- schemaVersion
- rosterSnapshotHash
The manifest should be stored server-side and linked to the generated artifact. The PDF's QR code should contain only a signed or random opaque token that resolves to this record after authorization.
- Sheet tokens must have an optional `expiresAt` policy set at generation. Expiry must block reuse for new imports and must not invalidate historical audit/import records.
9. Paper sheet design and OMR requirements
9.1 Recommended visual row
No.	Student ID	Student name	Present	Absent	Late	Excused
1	SCH/22/0001	Sample Student	□	□	□	□
2	SCH/22/0002	Sample Student	□	□	□	□
- Students or staff should fill exactly one box per student.
- The instructions must explain the accepted marking method, e.g. fill the box completely with a dark pen.
- Do not use tiny checkboxes, faint outlines, shaded cells or decorative marks near checkbox regions.
- Use a high-contrast monochrome print design.
- Keep student ID text clear and sufficiently separated from checkbox regions.
- The sheet must remain understandable if QR recognition fails.
9.2 OMR is distinct from OCR
- OCR reads text such as student IDs, course codes and dates.
- OMR/selection-mark detection determines whether a predefined checkbox is marked.
- Schaid needs both capabilities, but the attendance status decision must be based on checkbox geometry and selection-mark evidence, not free-form language interpretation.
9.3 Page and row mapping
Each template version must store a layout definition describing:
- Page dimensions and orientation.
- Page margins.
- Header region.
- Table start coordinate.
- Column boundaries.
- Student ID region.
- Each status checkbox region.
- Row height and row spacing.
- Calibration marker locations.
- Expected page count/continuation behavior.
For a generated sheet, persist the student-to-row mapping for every page. Never infer a student solely from their vertical position without validating the sheet reference, page identity and student ID.
9.4 Multi-page sheets
- Repeat metadata and table headers on each page.
- Include the same sheet reference on every page.
- Include page number and total page count where known.
- Include a page-specific marker so page order and missing pages can be detected.
- A page without a valid sheet reference must be routed to manual resolution.
- Detect duplicate pages within the same upload.
10. OCR/OMR import workflow
10.1 Upload inputs
First release supports:
- PDF (scanned or digitally generated).
- JPEG/JPG.
- PNG.
The system should support multi-page PDFs. TIFF and HEIC may be considered after the initial release.
10.2 Import flow
1. User opens Manual Attendance → Upload & Import.
2. Selects or scans a file.
3. Backend validates authorization, file signature, size, page count and supported format.
4. System computes a cryptographic file hash to detect exact duplicate uploads.
5. System attempts to resolve the sheet token/QR code.
6. If token resolution fails, user selects the attendance session and template manually; only authorized sessions/templates are selectable.
7. OCR extracts printed text and student identifiers.
8. OMR detects the four checkbox states for each student row.
9. Matching service maps extracted student IDs to the roster snapshot.
10. Validation engine classifies each row.
11. User reviews page-level and row-level results.
12. User corrects uncertain values and unresolved matches.
13. User submits the batch.
14. Authorized approver reviews the batch summary and exceptions.
15. Approver approves or rejects/returns it with a reason.
16. Approved batch is committed transactionally to existing attendance records.
17. User can view the final import report and audit history.
10.3 Extraction result fields
For each page:
- Page number.
- Detected sheet token/reference.
- Detected template version.
- Rotation/skew estimate.
- Page quality indicators.
- Detected row regions.
- OCR text blocks and confidence.
- OMR selection state and confidence for each checkbox.
- Page processing warnings.
For each student row:
- Expected row number.
- Extracted student ID.
- Matched internal student ID, if resolved.
- Present checkbox state/confidence.
- Absent checkbox state/confidence.
- Late checkbox state/confidence.
- Excused checkbox state/confidence.
- Derived provisional status.
- Validation flags.
- Reviewer override and reason, if any.
10.4 Status interpretation
Checkbox result	Provisional result
Present only	PRESENT
Absent only	ABSENT
Late only	LATE
Excused only	EXCUSED
No box marked	UNMARKED — review required
More than one box marked	CONFLICT — review required
Checkbox state uncertain	LOW_CONFIDENCE — review required
Student ID unresolved	UNMATCHED — review required
Never convert an unmarked row to ABSENT automatically. A blank may mean the student was overlooked or the paper was not completed.
10.5 Confidence and review rules
- Store provider confidence values without pretending they are calibrated probabilities.
- Thresholds must be configurable and evaluated against a representative institution dataset.
- Suggested initial review behavior:
  - High-confidence, unambiguous rows: visually highlighted as likely correct, but still included in the required batch review.
  - Medium/low confidence: flagged for explicit correction or confirmation.
  - Conflicting or unmatched rows: block batch submission until resolved or explicitly excluded with a reason.
- The approver must see the original page image beside extracted data.
- A reviewer override must record old value, new value, user, timestamp and reason.
- Preserve original OCR output even after corrections.
10.6 OCR provider architecture
Implement an adapter interface rather than binding the domain to one vendor.
interface AttendanceDocumentProcessor {
  process(input: {
    file: Buffer;
    mimeType: string;
    templateVersionId: string;
    expectedPageLayout: AttendancePageLayout;
  }): Promise<AttendanceDocumentResult>;
}
Provider adapters may include:
- GoogleDocumentAIAdapter
- AzureDocumentIntelligenceAdapter
- OpenSourceOcrOmrAdapter
Recommended evaluation path:
1. Build the first OMR pipeline around Schaid's own fixed-layout PDF template.
2. Evaluate an open-source approach using OpenCV for page alignment, checkbox-region analysis and filled-mark detection, plus OCR for student ID text.
3. Benchmark against a managed document service such as Google Document AI Form Parser or Azure Document Intelligence Layout/General Document.
4. Select a production provider based on accuracy, cost, data residency, latency, operational burden and institution procurement requirements.
Google Document AI Form Parser documents extraction of tables, text, key-value pairs and checkbox selection marks. Azure Document Intelligence documents selection-mark state, confidence and geometry. These are relevant managed-service candidates, not guarantees of accuracy on Schaid's exact form design.

Do not assume a general OCR API alone can reliably interpret Schaid's checkbox sheet. Run a labelled evaluation using real printed, completed, scanned and photographed sheets before selecting thresholds or promising accuracy.
11. Review and approval experience
11.1 Batch review screen
Use a split-pane review interface:

Left pane
- Original PDF/image viewer.
- Page navigation.
- Zoom and rotate.
- Highlighted student row and checkbox regions.
- Page quality warnings.
Right pane
- Extracted attendance table.
- Student ID and matched student.
- Four attendance statuses.
- Confidence/validation indicators.
- Editable status selector.
- Row-level correction reason.
- Filters: all, unresolved, low confidence, conflicts, unmarked, corrected.
11.2 Batch summary
Display:
- Total expected students.
- Rows detected.
- Matched students.
- Unmatched students.
- Present / Absent / Late / Excused totals.
- Unmarked rows.
- Conflicting rows.
- Duplicate rows.
- Excluded rows.
- Pages processed and pages with warnings.
Totals must reconcile. For a complete roster, each student must be represented by exactly one final status or an explicit exclusion/unmarked resolution.
11.3 Approval actions
Approver can:
- Approve and import.
- Return for correction.
- Reject with a reason.
- Exclude individual rows with a reason, if permitted.
- View the original document and complete audit history.
Approval must not be available while blocking exceptions remain. If an institution allows exceptions to be excluded, the approver must explicitly acknowledge the excluded count.
11.4 Batch lifecycle
The only normal lifecycle is:

`UPLOADED -> QUEUED -> PROCESSING -> REVIEW_REQUIRED -> SUBMITTED -> APPROVED -> IMPORTED`

Alternative terminal/exception states:
- FAILED
- REJECTED
- RETURNED_FOR_CORRECTION
- CANCELLED

Allowed transitions:
- `UPLOADED -> QUEUED | FAILED | CANCELLED`
- `QUEUED -> PROCESSING | FAILED | CANCELLED`
- `PROCESSING -> REVIEW_REQUIRED | FAILED | CANCELLED`
- `REVIEW_REQUIRED -> SUBMITTED | CANCELLED`
- `SUBMITTED -> APPROVED | REJECTED | RETURNED_FOR_CORRECTION`
- `RETURNED_FOR_CORRECTION -> REVIEW_REQUIRED | CANCELLED`
- `APPROVED -> IMPORTED`
- `FAILED -> QUEUED` only through an authorized/replayable retry

Terminal states are `IMPORTED`, `REJECTED`, `CANCELLED`, and `FAILED` when no retry is available.
Do not allow a client to set arbitrary status strings. Every transition must validate actor permission, institution scope, batch state and an optional idempotency key.
12. Data model proposal
Adapt names and relations to the existing Schaid Prisma schema. Reuse existing Institution, User, Student, Enrollment, Course, AcademicSession, Semester, Department, Faculty and Attendance models where available. Do not create duplicate student or attendance entities.
12.1 AttendanceSheetTemplate
- id
- institutionId
- name
- description
- category
- scopeConfig (JSON, validated)
- status (DRAFT, PUBLISHED, ARCHIVED)
- createdById
- createdAt
- updatedAt
12.2 AttendanceSheetTemplateVersion
- id
- templateId
- version
- titleConfig (JSON, validated)
- metadataFields (JSON, validated)
- columns (JSON, validated)
- pageConfig (JSON, validated)
- ocrLayout (JSON, validated)
- schemaVersion
- publishedAt
- createdById
- createdAt
Unique constraint: (templateId, version).
12.3 AttendanceSheetInstance
- id
- institutionId
- templateVersionId
- attendanceSessionId
- rosterSnapshot or normalized roster snapshot relation
- rosterSnapshotHash
- sheetTokenHash
- referenceCode
- pageCount
- generatedById
- generatedAt
- expiresAt (optional)
- artifactMetadata (JSON)
Persist the roster snapshot or an immutable roster version so changes in enrolment after generation do not silently alter the meaning of a printed sheet.

An implementation must also persist the resolved academic context required by the selected scenario. At minimum:
- scenario type (DAILY, LECTURE, EXAMINATION, EVENT)
- date and time
- institution/campus
- academic session and semester
- faculty/department/programme/level or cohort
- class/course and lecture identifier where applicable
- examination/event identifier and sitting/venue where applicable
- lecturer/invigilator/coordinator

For a repository where `AttendanceSession` remains class-bound, extend the existing session model or introduce a validated context relation rather than encoding tenant context into free-text sheet fields.
12.4 AttendanceImportBatch
- id
- institutionId
- attendanceSessionId
- sheetInstanceId (nullable only for supported manual-resolution cases)
- uploadedById
- status
- originalFileKey
- originalFileName
- mimeType
- fileSize
- fileSha256
- pageCount
- processorProvider
- processorVersion
- processingStartedAt
- processingCompletedAt
- submittedAt
- approvedById
- approvedAt
- rejectionReason
- importedAt
- createdAt
- updatedAt
Unique/duplicate detection should be designed around institution, session, sheet instance and file hash. Do not rely on filename.
12.5 AttendanceImportPage
- id
- batchId
- pageNumber
- detectedSheetReference
- detectedToken
- rotation
- qualityScore (if supported)
- processingStatus
- warnings (JSON)
- pageImageKey (optional normalized preview)
- createdAt
Unique constraint: (batchId, pageNumber).
12.6 AttendanceImportRow
- id
- batchId
- pageId
- rowNumber
- expectedStudentId (nullable)
- matchedStudentId (nullable)
- extractedStudentIdentifier
- presentState
- absentState
- lateState
- excusedState
- presentConfidence
- absentConfidence
- lateConfidence
- excusedConfidence
- provisionalStatus
- finalStatus (nullable until reviewed)
- validationFlags (JSON)
- reviewedById
- reviewedAt
- reviewReason
- isExcluded
- createdAt
- updatedAt
12.7 AttendanceImportAuditEvent
- id
- institutionId
- batchId
- actorId
- eventType
- entityType
- entityId
- before (JSON, minimized)
- after (JSON, minimized)
- reason
- ipAddress (if permitted by privacy policy)
- createdAt
Audit events should be append-only to application roles. Avoid storing unnecessary student personal data in audit payloads.
12.8 Database constraints and indexes
- Index all institution and session foreign keys.
- Unique template version per template.
- Unique page number per batch.
- Unique row number per page.
- Unique sheet reference/token hash as appropriate.
- Enforce tenant scoping in every query.
- Use a database transaction for final attendance commit.
- Enforce the existing attendance uniqueness rule, typically student + attendance session, in the database.
- Add a unique idempotency key or import source reference to prevent duplicate commits.
- Avoid a second attendance status table if the existing Attendance model already supports the required statuses.
13. API design proposal
Use the existing Schaid API conventions, authentication, tenant middleware, validation, error envelope and versioning. These are proposed routes and should be reconciled with existing endpoints before implementation.
Templates
- POST /api/attendance/manual/templates
- GET /api/attendance/manual/templates
- GET /api/attendance/manual/templates/:templateId
- PATCH /api/attendance/manual/templates/:templateId
- POST /api/attendance/manual/templates/:templateId/versions
- POST /api/attendance/manual/templates/:templateId/publish
- POST /api/attendance/manual/templates/:templateId/archive
- POST /api/attendance/manual/templates/:templateId/preview
Sheet generation
- POST /api/attendance/manual/sheets/generate
- GET /api/attendance/manual/sheets/:sheetInstanceId
- GET /api/attendance/manual/sheets/:sheetInstanceId/download?format=pdf
- GET /api/attendance/manual/sheets/:sheetInstanceId/download?format=csv
- GET /api/attendance/manual/sheets/:sheetInstanceId/download?format=xlsx
Upload and processing
- POST /api/attendance/manual/imports
- GET /api/attendance/manual/imports
- GET /api/attendance/manual/imports/:batchId
- POST /api/attendance/manual/imports/:batchId/process
- GET /api/attendance/manual/imports/:batchId/rows
- PATCH /api/attendance/manual/imports/:batchId/rows/:rowId
- POST /api/attendance/manual/imports/:batchId/submit
- POST /api/attendance/manual/imports/:batchId/return
- POST /api/attendance/manual/imports/:batchId/reject
- POST /api/attendance/manual/imports/:batchId/approve
- GET /api/attendance/manual/imports/:batchId/audit
API rules
- Validate request bodies and query parameters with Zod.
- Derive institution and actor IDs from authenticated context, never trust client-supplied tenant IDs.
- Enforce permissions and academic scope server-side.
- Use pagination for lists and row results.
- Use idempotency keys for generation, processing and commit operations where retries are possible.
- Accept an `Idempotency-Key` header or an explicit request field for every mutation that may be retried.
- Reusing an idempotency key must return the original result only when the institution, actor, method and canonical request payload match. Payload mismatch must return a stable conflict error.
- The commit idempotency key must be unique per institution and batch and must be enforced at the database layer.
- File hashes identify duplicate content; they do not replace sheet-instance, session and actor authorization.
- Return stable error codes for validation, permission, duplicate and state-transition errors.
- Do not return storage keys or raw signed tokens to unauthorized users.
- Use background jobs for OCR and large document rendering.
- Use short-lived authorized download URLs or an authenticated download proxy.
14. Processing architecture
Keep this as a module within Schaid's existing modular monolith.

Suggested internal services:
- AttendanceTemplateService
- AttendanceSheetGenerationService
- AttendanceSessionResolver
- AttendanceRosterSnapshotService
- AttendanceImportService
- AttendanceDocumentValidationService
- AttendanceOcrOmrOrchestrator
- AttendanceStudentMatchingService
- AttendanceImportValidationService
- AttendanceImportReviewService
- AttendanceImportApprovalService
- AttendanceImportCommitService
- AttendanceImportAuditService
14.1 Background processing
Use the existing Redis-backed job infrastructure if available.

Suggested job stages:
1. Validate and persist upload.
2. Create page previews / normalize orientation.
3. Detect sheet token and page markers.
4. Run OCR and OMR.
5. Match identifiers to roster snapshot.
6. Validate statuses and duplicates.
7. Persist extraction results.
8. Notify uploader that review is ready.
Jobs must be retry-safe. A retry must not create duplicate attendance records or duplicate pages/rows.
14.2 File storage
Store original uploads and generated artifacts in private S3-compatible object storage. Store metadata and references in PostgreSQL.
- No public bucket access.
- Use opaque object keys.
- Apply institution-scoped authorization before downloads.
- Define retention and deletion policies with the institution.
- Keep originals immutable for audit purposes.
- Store normalized page images separately from originals.
- Do not put student identifiers or names in object keys.
14.3 Final import transaction
On approval:
1. Start database transaction.
2. Lock or otherwise safely serialize the target batch/session commit.
3. Revalidate batch state, approver permissions and unresolved exceptions.
4. Revalidate each student against the sheet roster snapshot and current institutional policy.
5. Check existing attendance for the same student/session.
6. Apply the configured conflict policy.
7. Create or update attendance using the existing attendance service/domain rules.
8. Write import source references and audit events.
9. Mark the batch IMPORTED.
10. Commit transaction.
If any required operation fails, roll back the entire commit or use a carefully designed per-row transaction strategy with an explicit partial-import state. The default should be atomic batch import.
14.4 Existing digital attendance conflicts
Define a policy before implementation. Recommended default:
- If no attendance exists for student + session: create it.
- If an attendance record already exists from digital attendance: do not overwrite silently.
- Show a conflict and require an authorized approver to choose whether to keep the existing record or replace it.
- Every replacement must record old value, new value, source and reason.
- A repeated import of the same approved batch must be idempotent and must not create another record.
15. Security, privacy and data integrity
Attendance records are institutional student records. Apply least privilege and institution-level tenant isolation.
15.1 Upload security
Follow OWASP file-upload guidance:
- Allowlist extensions and expected formats.
- Validate file signatures; do not trust browser MIME type alone.
- Enforce file size, page count and image dimension limits.
- Generate server-side filenames/object keys.
- Store uploads outside the public web root or in private object storage.
- Scan files where infrastructure supports it.
- Decode and re-encode images safely.
- Apply parser timeouts, memory limits and page limits.
- Protect upload routes with authentication, authorization, CSRF protections where applicable and rate limits.
- Treat PDFs as untrusted input; do not serve active content inline without safe handling.
- Never execute uploaded files.
15.2 Privacy
- Process only the student data required for attendance.
- Do not encode personal data in QR tokens.
- Avoid sending student names/IDs to third-party OCR providers unless institution policy and data-processing terms permit it.
- Document provider region, retention, subprocessors and data deletion behavior.
- Restrict original document access to authorized roles.
- Define retention for source scans, previews and extraction payloads.
- Log access to sensitive import artifacts where required.
- Support institutional data export and deletion policies.
15.3 Auditability
Audit:
- Template creation, edits, publishing and archiving.
- Sheet generation, download/print artifact access and print intent.
- Upload, processing and processing failure.
- OCR extraction and provider/version.
- Row corrections and exclusions.
- Submission, return, rejection and approval.
- Final attendance create/update.
- Conflict resolution and administrative overrides.
Audit logs must not be editable through normal application APIs.
A physical print cannot be cryptographically proven by the application. The audit log must therefore distinguish `GENERATED`, `DOWNLOAD_AUTHORIZED`, `DOWNLOAD_COMPLETED` and `PRINT_PREVIEW_OPENED`, and must not claim that a printed copy was actually received or completed.
16. Frontend requirements
Use the existing Schaid React/TypeScript design system, shared components, route conventions and API client patterns. Do not introduce a separate visual system.
16.1 Main pages
1. Manual Attendance Overview
   - Summary counts and action queue.
   - Recent batches.
   - Assigned sessions and templates.
2. Template List
   - Search, filter by category/status/scope.
   - Version and last-updated information.
   - Create, edit draft, preview, publish, archive actions.
3. Template Builder
   - Guided configuration.
   - Column ordering and visibility.
   - Metadata selection.
   - Print layout settings.
   - OCR readiness validation.
   - Preview and publish.
4. Generate Sheet
   - Template and academic context selection.
   - Roster preview.
   - Output format selection.
   - Download generated artifacts.
5. Upload & Import
   - Drag-and-drop and file picker.
   - Supported file guidance.
   - Upload progress and processing state.
   - Duplicate-upload warning.
6. OCR Review
   - Original page viewer and extracted row table.
   - Confidence and exception filters.
   - Inline correction.
   - Submit for approval.
7. Approval Queue
   - Batch summary and exception review.
   - Approve, return or reject with reason.
   - Self-approval prevention.
8. Import History
   - Search by date, course, session, uploader, status and reference.
   - View batch details and audit history.
   - Download authorized original/result reports.
16.2 UX rules
- Use explicit labels, not icon-only controls for critical actions.
- Distinguish processing, review-required, submitted, approved, imported and failed states.
- Never communicate that attendance has been saved before the transaction succeeds.
- Preserve unsaved corrections when navigating within a batch.
- Warn before leaving a page with unsaved edits.
- Make tables usable at typical laptop widths and provide a responsive stacked view on smaller screens.
- Provide keyboard navigation and accessible labels for checkbox/status controls.
- Use clear confirmation dialogs for approval, rejection and conflict replacement.
- Show the original document next to the extracted data during review.
17. Validation rules
A batch must fail or require correction when:
- Sheet token is invalid or belongs to another institution.
- Template version cannot be resolved.
- Attendance session is missing, closed or outside the user's scope.
- Page references conflict or required pages are missing.
- A student ID cannot be matched to the roster snapshot.
- A student appears more than once in the same session.
- More than one attendance checkbox is marked.
- No checkbox is marked and the row has not been explicitly resolved.
- The same session/student already has a conflicting attendance record.
- The uploader is not authorized for the sheet/session.
- The batch is already imported or is in an incompatible lifecycle state.
Names are not sufficient to resolve ambiguous student matches. Use student ID and, where necessary, a human resolution flow against the original roster.
18. Reporting
After successful import, manual attendance records must appear in the existing Schaid attendance reports.

Add source filters:
- Digital
- Manual import
- Administrative correction
Import-specific reporting:
- Sheets generated by template and period.
- Upload and processing success/failure rates.
- OCR/OMR exception rate.
- Unmatched student rate.
- Average review time.
- Approval/rejection/return counts.
- Duplicate/conflict counts.
- Attendance totals by course, department, faculty, semester and session.
Do not treat OCR confidence as a measure of student attendance or lecturer performance.
19. Non-functional requirements
Reliability
- Processing jobs are retry-safe.
- Imports are idempotent.
- Original uploads are immutable.
- Batch state transitions are validated.
- Failed processing can be retried without duplicate records.
Performance targets (initial engineering targets)
- Template list and overview API: p95 under 500 ms under normal institutional load.
- Generate a typical 100-student PDF: target under 10 seconds.
- Upload acknowledgement: target under 2 seconds after validation and storage handoff.
- OCR processing is asynchronous; show progress rather than holding an HTTP request open.
- Review table supports at least 1,000 rows through server-side pagination/virtualization.
These are proposed targets and must be validated with production-like load tests.
Scalability
- Keep OCR provider calls outside request/response transactions.
- Use a queue with bounded concurrency.
- Apply per-institution and global processing limits.
- Support multi-page documents and large cohorts.
- Keep object storage separate from relational metadata.
Observability
- Structured logs with batch ID, institution ID and job ID.
- Metrics for processing latency, provider errors, retry count and extraction exceptions.
- Trace generation, upload, processing, review and commit stages.
- Do not log raw student records or full OCR payloads by default.
20. Testing strategy and acceptance criteria
20.1 Unit tests
- Template schema validation.
- Permission checks and tenant isolation.
- Status interpretation.
- Checkbox conflict detection.
- Student ID matching.
- Roster snapshot resolution.
- Duplicate detection.
- State transition validation.
- Idempotency behavior.
- Audit event creation.
20.2 Integration tests
- Template create/edit/publish/version lifecycle.
- PDF/CSV/XLSX generation from the same session.
- Upload validation and object storage.
- OCR/OMR adapter contract.
- Queue retry behavior.
- Review and correction persistence.
- Approval and transactional commit.
- Digital attendance conflict handling.
- Report integration.
20.3 OCR/OMR evaluation set
Build a labelled test corpus using generated Schaid sheets and real test markings. Include:
- Clean 300-DPI scans.
- Ordinary office scanner output.
- Mobile phone photographs.
- Rotated and skewed pages.
- Low-light and uneven lighting.
- Faint or partially filled marks.
- Crosses, ticks and filled boxes.
- Erasures and multiple marks.
- Folded or creased paper.
- Multi-page sheets with reordered/missing pages.
- Photocopies and compressed PDFs.
Measure separately:
- Student ID exact-match accuracy.
- Checkbox state precision/recall per status.
- Row detection accuracy.
- Page/sheet identification accuracy.
- Unresolved/exception rate.
- End-to-end correct attendance row rate.
Do not ship automatic interpretation thresholds based only on vendor demo performance. Establish acceptance thresholds using the labelled corpus and institution-approved risk tolerance.

### 20.3.1 Release gate
Before production pilot approval, the institution and Schaid must sign off on a release report containing:
- Corpus size and demographic/scan-condition coverage.
- Exact dataset split and reproducible evaluation command.
- Student ID exact-match accuracy and row-level accuracy.
- Per-status precision, recall and false-positive rate.
- Multi-mark/conflict detection recall.
- Page and sheet-identification accuracy.
- End-to-end correct-row rate and unresolved/exception rate.
- Failure analysis for every unsupported scan condition.

The system must not enable automatic pre-population outside the evaluated fixed-layout conditions. Human review remains mandatory. Numeric thresholds are institution-configurable and must be versioned with the evaluation report; vendor marketing metrics are not sufficient.
20.4 Acceptance criteria
Template configuration
- Admin can create, preview, publish and archive a template.
- Published versions cannot be mutated.
- Required identifiers/status columns cannot be removed from OCR-enabled templates.
- Preview accurately reflects generated PDF output.
Generation
- Authorized lecturer can generate a sheet only for assigned academic scope.
- PDF, CSV and XLSX contain the same roster and session identity.
- PDF includes the configured title, important metadata, student IDs, four status checkboxes and sheet reference.
- Multi-page PDFs repeat headers and preserve page references.
Upload and extraction
- Supported PDF/JPG/PNG uploads are validated.
- Duplicate file uploads are detected.
- The system resolves a valid sheet reference or routes the file to authorized manual resolution.
- Extracted rows are matched against the roster snapshot.
- Blank, conflicting, uncertain and unmatched rows are visibly flagged.
- OCR output never writes directly to official attendance.
Review and approval
- Lecturer can correct and submit assigned batches.
- Lecturer cannot approve their own batch by default.
- Approver can inspect the original page and extracted values.
- Every correction and decision is audited.
- Blocking exceptions prevent approval unless explicitly resolved/excluded under policy.
Commit
- Approval writes to the existing attendance records.
- Duplicate commits are prevented.
- Existing digital records are not silently overwritten.
- A failed transaction does not leave an incorrectly marked batch as imported.
- Existing attendance reports reflect imported records.
21. Delivery plan
Phase 0 — Existing system audit
- Inspect current attendance schema, endpoints, services, roles and reports.
- Identify existing attendance session and enrollment concepts.
- Confirm existing statuses and uniqueness constraints.
- Identify current PDF, spreadsheet and object-storage utilities.
- Map the feature onto existing models before adding migrations.
Exit condition: approved domain mapping and migration plan.
Phase 1 — Template and generation foundation
- Template CRUD and versioning.
- Admin template builder.
- Attendance session selection.
- Roster snapshot.
- PDF generation.
- CSV/XLSX generation.
- Sheet reference and QR token.
- Permission enforcement.
Exit condition: users can generate and print correct sheets without OCR.
Phase 2 — Upload and import foundation
- Secure upload.
- Batch lifecycle and queue.
- Page normalization.
- OCR/OMR provider interface.
- First fixed-layout OMR implementation.
- Student ID matching.
- Extraction persistence.
Exit condition: test sheets can be processed into provisional attendance rows.
Phase 3 — Review and approval
- Split-pane document review.
- Exception handling and correction.
- Submission and approval queue.
- Audit trail.
- Transactional commit to existing attendance.
Exit condition: approved manual records appear in existing attendance reports.
Phase 4 — Pilot and hardening
- Pilot with one faculty/department.
- Collect real scan samples.
- Evaluate OMR accuracy and exception rates.
- Tune print layout and thresholds.
- Load, security and tenant-isolation tests.
- Document operating procedures and retention policy.
Exit condition: institution signs off on accuracy, workflow and operational readiness.
22. Recommended technical choices
Concern	Recommended approach
Frontend	Existing Schaid React/TypeScript application and shared design system
API	Existing Node.js/Express modular monolith
Validation	Zod
Database	Existing PostgreSQL + Prisma schema
Background work	Existing Redis-backed queue, if already deployed
File storage	Private S3-compatible object storage
PDF	Server-side HTML-to-PDF renderer or existing PDF service
CSV/XLSX	SheetJS or an equivalent maintained spreadsheet library
QR code	Standard QR generation library; opaque signed/random token only
OMR	OpenCV fixed-layout checkbox detection as an initial benchmark
OCR	Pluggable managed or open-source OCR adapter
Audit	Append-only application audit events plus database constraints
OCR/OMR implementation recommendation
For the first release, do not make a paid OCR service a hard dependency.

A cost-conscious proof of concept can use:
- OpenCV for image normalization, page alignment and checkbox-region analysis.
- Tesseract or another locally hosted OCR engine for printed student identifiers.
- A provider adapter so Google Document AI or Azure Document Intelligence can be evaluated or enabled later.
A managed service may reduce operations work and provide robust selection-mark extraction, but introduces per-page cost, external data processing and provider-specific behavior. The final selection must follow a measured proof of concept and the institution's privacy requirements.
23. Risks and mitigations
Risk	Mitigation
Poor scan quality	Print guidance, page quality checks, rescan workflow
Incorrect checkbox detection	Fixed geometry, calibration markers, confidence flags, human review
Similar student names	Match by stable student ID, never name alone
Sheet copied or reused	Unique session-bound sheet token and duplicate detection
Roster changes after printing	Immutable roster snapshot and explicit stale-roster warning
Digital/manual conflict	Conflict queue and audited replacement policy
Unauthorized attendance changes	Server-side RBAC, scope checks, separation of duties
Malicious uploads	Allowlist, signature validation, size limits, private storage, scanning
OCR vendor outage	Queue retries, failure state, provider adapter and manual fallback
Provider data exposure	Data minimization, institutional approval and provider retention review
24. Open decisions before production
These are institution configuration/policy decisions. Each must be persisted and audited; none may be inferred from a user's role at runtime.

| Decision | Safe default | Requirement to change |
|---|---|---|
| Scoped template publishing | Institution administrators only; faculty/department publishing disabled | Institution policy grant plus scoped permission |
| Multiple sheets/import batches per session | One APPROVED/IMPORTED batch per sheet instance; corrective batches require a parent batch and explicit conflict resolution | Institution-configured allow-multiple policy |
| Digital/manual conflict replacement | Never replace silently; approver must explicitly choose replacement | Institution policy plus approver permission and reason |
| Source scan retention | Configurable, with no default longer than the institution's active privacy policy; original remains immutable until retention expires | Institution retention policy and deletion audit |
| OCR provider | Local/fixed-layout benchmark first; no external provider enabled by default | Institution privacy approval and DPA/procurement review |
| Examination/event approval chain | Same separation of duties and approval rules as lecture attendance, unless a stricter policy is configured | Institution policy |
25. External technical references
These references inform implementation choices and should be rechecked during engineering:
- Google Document AI — Form Parser: extraction of text, tables, key-value pairs and checkbox selection marks.
- Google Document AI — Enterprise Document OCR: OCR capabilities including optional checkbox extraction.
- Microsoft Azure Document Intelligence — Layout model: selection-mark states, confidence and geometry.
- Microsoft OCR/OMR sample recipes: OpenCV approaches to checkbox detection and their limitations.
- SheetJS — Data Export: CSV and spreadsheet generation.
- SheetJS — Data Import: reading spreadsheet files.
- OWASP — File Upload Cheat Sheet: secure upload validation, storage and processing.
26. Final engineering principle
A generated paper sheet is a controlled representation of a Schaid attendance session, not an independent attendance record.

The session and roster snapshot establish what the sheet represents. OCR/OMR produces provisional evidence. Human review resolves uncertainty. Approval authorizes the import. The existing attendance domain remains the single source of truth.

This principle should guide the database design, API boundaries, UI workflow, security controls and acceptance tests.
Implementation-agent instructions: codebase discovery and safe integration
A. Mandatory codebase understanding before changing code
This specification describes product behavior, but it does not describe the exact current repository implementation. Before writing or modifying code, the AI coding agent must inspect the actual Schaid repository and produce a short Codebase Discovery Report. Do not assume a framework version, folder structure, route convention, component library, database schema, authentication mechanism, queue provider or storage provider based only on this document.
A.1 Inspect the repository
Read the repository's existing project instructions and documentation first, including any applicable:
- AGENTS.md
- README.md
- CONTRIBUTING.md
- architecture or developer documentation
- package manifests and lockfiles
- environment example files (never expose secret values)
- module-specific documentation
Then inspect:
- Frontend framework and exact version.
- Backend framework/runtime and exact version.
- Monorepo/workspace structure, if any.
- Build, lint, test, type-check and migration commands.
- Existing application entry points.
- Existing route registration and lazy-loading conventions.
- Sidebar/navigation configuration and responsive navigation implementation.
- Shared UI components, design tokens and icon conventions.
- Authentication, authorization, roles, permissions and tenant/institution scoping.
- API client conventions, response/error envelopes and request validation.
- Existing Attendance Management pages, components, services, endpoints and state management.
- Existing student, enrollment, course, class/group, faculty, department, academic session and semester models.
- Existing attendance session, attendance status, uniqueness constraints and report queries.
- Database access layer, Prisma schema/migrations and transaction patterns.
- Existing background jobs, Redis/queue implementation and retry conventions.
- Existing file upload, object storage, signed URL and file validation services.
- Existing PDF, CSV, XLSX and QR/barcode utilities.
- Existing audit logging and notification patterns.
- Existing automated tests and fixtures.
Use the actual repository as the source of truth. If this project differs from the stack proposed in this document, follow the established repository stack and report the difference rather than introducing a parallel stack.
A.2 Trace existing attendance end to end
Before proposing a schema change, trace the current digital attendance workflow:
1. How an attendance session is created.
2. How its academic context is represented.
3. How the eligible student roster is resolved.
4. How a lecturer is authorized to take attendance.
5. How an attendance record is created or updated.
6. How duplicate attendance is prevented.
7. How attendance statuses are represented.
8. How attendance reports and student attendance summaries are calculated.
9. How changes are audited, if supported.
Identify the existing domain services and reuse them. The manual import must call the same attendance domain/application service used by digital attendance wherever possible. Do not write directly to attendance tables from an OCR worker or controller.
A.3 Trace navigation end to end
Inspect every place where navigation is defined or rendered:
- Desktop sidebar.
- Mobile drawer/menu.
- Role-specific navigation.
- Breadcrumbs.
- Route configuration.
- Active-route matching.
- Permission filtering.
- Module landing pages.
Identify whether the application uses a data-driven navigation configuration, nested route definitions, separate menu components or another pattern. Extend the existing pattern. Do not create a second independent sidebar or hardcode a one-off manual attendance menu into multiple components.
A.4 Codebase Discovery Report
Before implementation, provide a concise report containing:
Area	What the agent must report
Repository structure	Relevant frontend/backend paths and workspace layout
Existing navigation	Main modules, child modules and navigation source of truth
Attendance domain	Existing models, services, endpoints and status enum
Academic domain	Existing session, semester, course, cohort and enrollment relations
Authorization	Roles, permissions and institution scoping
File processing	Existing upload/storage and document-generation utilities
Background jobs	Existing queue, worker and retry pattern
Database	Relevant tables, indexes, constraints and migration approach
Testing	Commands and relevant existing test suites
Integration plan	Exact files/modules expected to change and why
Gaps/decisions	Missing infrastructure or conflicts with this specification
Do not include secrets, tokens, credentials, personal student records or private environment values in the report.
A.5 Resolve conflicts before coding
If existing code conflicts with this specification:
- Preserve established application conventions where they do not violate a product requirement.
- Reuse existing entities and services instead of duplicating them.
- Identify any requirement that cannot be met without a migration or architectural change.
- Explain the impact and propose the smallest safe change.
- Ask for a decision when the conflict changes product behavior, data ownership, permissions or irreversible data migration.
- Do not silently invent fields, routes, permissions or status values.
Do not rewrite unrelated modules or perform broad refactors as part of this feature.
B. AI implementation boundaries and repository rules
The coding agent must:
1. Treat the existing repository as authoritative for implementation details.
2. Read local instructions before editing each relevant area.
3. Follow established naming, folder, import, lint and formatting conventions.
4. Reuse existing components, services, hooks, utilities and design tokens.
5. Keep manual attendance inside the existing Attendance Management domain.
6. Reuse the existing attendance records and reporting pipeline.
7. Use existing authentication and permission infrastructure.
8. Keep institution/tenant isolation on every query and mutation.
9. Validate all external input on the server.
10. Keep OCR/OMR processing asynchronous and retry-safe using the existing queue infrastructure where available.
11. Add database migrations only after mapping existing entities and constraints.
12. Add tests for new behavior and regression tests for reused attendance behavior.
13. Avoid new dependencies when existing libraries can safely meet the requirement.
14. If a new dependency is necessary, explain its purpose, maintenance status, license, security implications and alternatives before adding it.
15. Never commit secrets, sample production data, private student records or real institutional documents.
16. Never weaken existing authorization to make a workflow easier.
17. Never mark a batch imported before the attendance transaction succeeds.
18. Never allow OCR output to directly overwrite official attendance without review and approval.
19. Never use student name as the only matching key.
20. Never create duplicate main-module navigation or duplicate attendance models.
B.1 Expected implementation sequence
The AI agent must work in this order:

Task 1 — Discovery
- Complete the Codebase Discovery Report.
- Map this specification to existing code.
- Identify gaps and dependencies.
Task 2 — Architecture and navigation plan
- Document the proposed module boundaries.
- Show the current main-module navigation and the proposed nested Attendance Management tree.
- Identify the shared navigation configuration/component to extend.
- Confirm permissions and route guards.
Task 3 — Domain and data plan
- Map existing attendance entities.
- Propose only necessary new template, sheet-instance, import-batch, page, row and audit entities.
- Define indexes, unique constraints and migration/rollback plan.
- Define how the final commit uses the existing attendance service.
Task 4 — Template and generation
- Implement template configuration and versioning.
- Implement PDF/CSV/XLSX generation.
- Implement sheet references and roster snapshots.
- Verify output consistency.
Task 5 — Upload and extraction
- Implement secure upload and batch lifecycle.
- Implement OCR/OMR adapter and fixed-layout extraction.
- Add provider-independent tests and a labelled evaluation corpus.
Task 6 — Review and approval
- Implement the review UI and correction workflow.
- Implement approval permissions and separation of duties.
- Implement transactional, idempotent attendance commit.
Task 7 — Integration and quality
- Integrate existing reports.
- Add audit events and observability.
- Run tests, type-check, lint, migrations and build.
- Fix regressions in existing attendance and navigation.
B.2 Required deliverables from the coding agent
- Codebase Discovery Report.
- Architecture and navigation plan.
- Database schema/migration plan.
- Forward migration and rollback procedure, including data backfill and verification queries.
- Domain-mapping decision for any attendance scenario that cannot be represented by the existing class-bound attendance session.
- Permission matrix mapped to actual roles/permissions.
- Implemented frontend routes and nested navigation.
- Implemented backend endpoints/services/workers.
- PDF, CSV and XLSX generation.
- OCR/OMR processing and review flow.
- Automated tests and OCR/OMR evaluation results.
- Updated developer documentation and environment-variable documentation (without secrets).
- Deployment notes, migration instructions and rollback guidance.
- Known limitations and unresolved decisions.
B.3 Definition of done
The feature is not complete merely because the screens render.

It is complete only when:
- It follows the repository's architecture and navigation conventions.
- Existing main modules and routes still work.
- Manual Attendance appears under the correct collapsible Attendance Management group.
- Permissions are enforced by the backend.
- Generated artifacts represent the correct session and roster snapshot.
- Imports are reviewed and approved before official attendance changes.
- Approved data uses the existing attendance domain and appears in existing reports.
- Duplicate and conflicting records are handled safely.
- Audit history is available.
- Automated tests, lint, type-check and production build pass, or any pre-existing failures are clearly documented.
- Setup, migration and operational instructions are documented.
C. Main-module dropdown organization requirements
This section is authoritative for the navigation organization requested by the product owner.
C.1 Main-module grouping
The global navigation must be organized into the existing main modules. Each main module with children must be a collapsible dropdown/accordion group. The child items must be nested under their correct parent.

The coding agent must first discover the actual list of main modules from the codebase. Do not assume the illustrative module list in Section 5 is complete or rename existing modules.
C.2 Attendance grouping
The Attendance Management group must contain:
- Attendance Overview
- Digital Attendance
- Manual Attendance
  - Overview
  - Templates
  - Generate Sheets
  - Upload & Import
  - Review Queue
  - Import History
- Attendance Reports
If the current product calls this parent module Attendance rather than Attendance Management, preserve the existing label unless the product owner approves a rename. The product hierarchy matters more than forcing a new label.
C.3 Interaction and visual behavior
- Main-module dropdowns must be visually distinct from their child links.
- Use the current design system's spacing, typography, color tokens, active state and icon set.
- Use a chevron that communicates expanded/collapsed state.
- Indent child links consistently.
- Active child links must be easy to identify.
- The active child route must automatically expand all ancestors.
- Keep the hierarchy understandable on mobile.
- Avoid excessive animation; respect reduced-motion preferences.
- Provide aria-expanded, an accessible name and keyboard support.
- Ensure focus indicators are visible.
- Do not use color alone to communicate active or permission state.
- Avoid nesting interactive buttons inside other interactive buttons.
- If the group label navigates to a landing page, provide a separate expand/collapse control.
- Do not add a new navigation state-management library for this behavior.
C.4 Navigation regression tests
Test:
- Each main module opens and closes.
- Child links route to the expected page.
- Direct URL entry opens the correct parent groups.
- Browser back/forward preserves correct active navigation.
- Role-restricted items are hidden and their routes remain backend-protected.
- Mobile menu opens, expands, navigates and closes correctly.
- Existing main-module groups remain present and functional.
- No duplicate links or duplicate parent groups appear.