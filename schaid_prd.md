# Schaid Product Requirements and Delivery Specification

**Status:** Product specification for review  
**Product:** Schaid, a multi-tenant academic and research management platform  
**Last consolidated:** 15 December 2026  
**Decision owner:** Product owner to be named (D-12)  
**Source:** Consolidated from the supplied Schaid PRD and its requirement catalog

> This document is the product and delivery source of truth. Requirements are
> identified by stable IDs so implementation plans, tests, and future phase
> specifications can link back to them. Items marked **Open** require an
> explicit decision; they are not permission to invent a business rule.

## 1. Executive summary

Schaid gives each participating institution one secure workspace for academic
administration, scheduling, teaching, learning, and research. Multiple
institutions share a deployment, but each institution's records are isolated.
A person has one account and may have one membership in each institution and
multiple roles within each membership.

The first release is intentionally staged:

1. Establish secure tenancy, identity, authorization, audit, and platform
   operations.
2. Make an institution and its academic structure usable, then schedule its
   classes and events.
3. Complete the teaching and learning loop: publish content, collect work,
   record attendance and grades, and release results.
4. Deliver the research workspace and verified citation workflow.
5. Harden, pilot, and release only after the security, reliability, and
   acceptance gates pass.

The product's defining safeguards are tenant isolation, server-side
authorization, auditable changes to sensitive records, and citations generated
only from bibliographic data users have actually stored. The system must never
invent missing citation details.

### 1.1 Product outcomes

| ID | Outcome | Proposed measure |
| --- | --- | --- |
| OBJ-1 | An administrator can establish a usable academic structure | A new School Administrator completes initial setup in under 60 minutes |
| OBJ-2 | Teaching and learning for a class happen in one workflow | At least 80% of active pilot classes use content, an assignment, or an announcement by week four of the pilot |
| OBJ-3 | Scheduling conflicts are identified before publication | Every timetable and exam save is checked for room, lecturer, and class conflicts |
| OBJ-4 | Research can move from project setup to a trustworthy bibliography | A researcher can create a project, record references, and generate a bibliography without leaving Schaid |
| OBJ-5 | Institutions' data remains private from one another | Zero confirmed cross-tenant exposures in automated tests and production |

Targets are proposals until confirmed with the product owner and pilot
institutions. They are not release guarantees until operational capacity is
validated.

## 2. Audit findings and specification decisions

This consolidation corrects structure and traceability issues in the source;
it does not claim that open product choices have been approved.

| Finding in source material | Treatment in this specification |
| --- | --- |
| Sections and requirement catalogs were out of order; some topics appeared after the glossary | Reordered into product scope, phases, functional requirements, architecture, and release criteria |
| Source ended with a malformed, incomplete AC-SYS-006 line | Restored as a complete acceptance criterion: expired signed URLs are rejected and require a fresh permission check |
| Source requires Angular, while the repository uses React 19, Vite, React Router, and TanStack Query | Align the proposed frontend target to the existing React scaffold. Confirm before any framework migration |
| A separate school-ERP outline includes payments, fees, admissions, HR/payroll, inventory, library circulation, parent portal, and class-rep QR sharing | These are not MVP requirements. Keep them out of the committed roadmap until product scope is approved |
| Source calls the roadmap an eight-week MVP but assumes a one-to-two-person team and includes six large modules | Treat phases as dependency-ordered gates, not promised calendar weeks. Estimate after team capacity and scope are confirmed |
| Grade handling for Absent conflicts with the stated formula; D-11 is unresolved | Do not finalize grades affected by an Absent marker until the institution's rule is configured and D-11 is resolved |
| Hard conflicts are described as both blocking and overridable | Hard conflicts block by default. Only an authorized administrator may override with a recorded reason, as specified by AC-CAL-003 |
| Institution Archived is described as read-only in one place but its access behavior is not fully defined elsewhere | Archival behavior requires D-7 and must be specified before enabling the Archived state |
| P0, P1, and P2 are mixed with week labels and conditional priorities | Keep priority separate from phase. Phase gates determine sequence; priority describes release importance |
| A job requires both an institution and an acting user, but scheduled/system work may not have a human actor | Tenant context is mandatory; actor is either a user ID or an explicit system principal. Never use an absent actor as a fabricated user |
| A companion RBAC design proposes broad "System Admin" bypass access | Reject blanket bypass. Use the role, permission, and tenant rules in this specification; platform operators cannot read tenant content by default |

### 2.1 Stack decision

The current repository is a React/Vite frontend with React Router and TanStack
Query. This specification uses that existing stack as the frontend baseline:

- React and TypeScript, with the current Vite build.
- React Router for navigation and TanStack Query for server-state caching.
- Existing UI styling and component patterns, subject to a separate design
  system decision.
- A Node.js, Express, TypeScript API; PostgreSQL with Prisma; Zod request
  validation; Redis only for job processing and rate limiting; and private
  cloud object storage.

The API and persistent backend are proposed architecture, not evidence that
they already exist in the repository. Do not start a framework migration
without an explicit product/engineering decision.

## 3. Product scope

### 3.1 MVP scope

| Capability | MVP outcome |
| --- | --- |
| Authentication and access | Invitation-based accounts, memberships, role-based permissions, institution switching, password reset, and platform institution onboarding |
| Institution administration | Institution settings, academic sessions, semesters, faculties, departments, programs, courses, classes, student/staff profiles, allocations, and enrollment |
| Calendar and scheduling | User calendars, recurring class schedules, exams, availability, appointments, reminders, and conflict detection |
| Learning | Class modules and lessons, materials, assignments, submissions, objective quizzes, private student notes, progress, and announcements |
| Teaching | Rosters, attendance, assessment components, scores, grade calculation, publication, semester close, and operational class summaries |
| Research | Projects, members, supervisor assignment, milestones, tasks, PDF library, notes, references, citations, and review |
| Shared platform | Tenant-scoped files, notifications, audit, search within lists, pagination, standard errors, exports, preferences, and role dashboards |

### 3.2 Explicitly out of MVP

These items require separate scope approval and are not implied by the broader
ERP description or the presence of placeholder screens in the repository:

- Fee collection, invoicing, payment gateways, financial accounting, and
  expense management.
- Admissions workflows, hostel management, payroll, HR workflows, and
  inventory/asset management.
- Parent/guardian portal, class-representative attendance QR workflows, and
  student-facing payment links.
- Native mobile applications; the web application must be responsive.
- Real-time co-editing, plagiarism checks, paid academic-paper discovery, and
  complex analytics.
- Enterprise billing, SMS, push delivery, SSO, and external calendar sync.

### 3.3 Priorities

| Priority | Meaning |
| --- | --- |
| P0 | Required for the first usable release; must pass its phase gate |
| P1 | Valuable follow-up after the protected P0 core is stable |
| P2 | Future capability; not designed as a release commitment |

Phases in section 5 are ordered by dependency. They are not estimates and do
not constitute a promise to ship the entire MVP in eight weeks.

## 4. Users, roles, and authorization model

### 4.1 User categories

| Role | Scope and responsibility |
| --- | --- |
| Super Administrator | Platform operations, institution onboarding and suspension, and platform health |
| School Administrator | Institution settings, academic structure, people and role administration, and institution-wide operations |
| Department Administrator | Academic operations and resources limited to assigned departments |
| Lecturer | Teaching resources and records limited to allocated classes |
| Student | Own enrolled classes, learning activity, grades, attendance, and personal study data |
| Research Supervisor | Projects to which the person is currently assigned |
| Researcher | Research projects where the person is a member |

Researcher is a capability held by a Student or Lecturer, not a separate
identity. A supervisor is assumed to be a Lecturer in the same institution;
external supervisors are out of MVP (A-2).

### 4.2 Access rules

1. A user account is global; institution membership and academic data are
   tenant-scoped.
2. A user has at most one membership per institution and may hold multiple
   roles through that membership.
3. Effective permissions are the union of permissions granted by the
   membership's roles.
4. Authorization is enforced on every API request in this order: tenant,
   active membership, permission, then resource relationship.
5. Resource checks narrow access further: allocated lecturer, enrolled
   student, assigned supervisor, or project member.
6. Frontend navigation and disabled controls improve usability but are never
   security controls.
7. An institution must always have at least one active School Administrator.
8. A Super Administrator can view institution metadata but cannot read
   academic or research content by default. Support access is unresolved
   (D-3); impersonation is not allowed.
9. A cross-tenant or otherwise concealed resource returns 404, like a missing
   resource. A known resource that the user may not act on returns 403 where
   revealing its existence is acceptable.

### 4.3 Role boundaries

- **School Administrator:** may administer data within their institution, but
  not another institution or the platform permission catalog.
- **Department Administrator:** may administer assigned departments; cannot
  create departments, change institution settings, or manage School
  Administrators.
- **Lecturer:** manages teaching content, attendance, and grades only for
  allocated classes; cannot view unrelated students or edit locked grades
  without an authorized override.
- **Student:** sees own records and published material for enrolled classes;
  cannot see another student's submissions, grades, attendance, or private
  notes.
- **Research Supervisor:** sees assigned projects only, with assignment dates
  bounding access; cannot edit a researcher's private notes.
- **Researcher:** manages projects as allowed by project role; cannot assign
  supervisors or view other teams' projects.

## 5. Phased delivery plan

Every phase must deliver working, testable behavior and pass its exit gate.
Later phases may not weaken prior security or data-integrity guarantees.

### Phase 0 — Product decisions and delivery readiness

**Purpose:** Resolve decisions that materially affect the data model,
authorization, legal basis, and release acceptance before building dependent
features.

**Work**

- Name the product owner and scope approver (D-12).
- Confirm the platform-operator meaning of Super Administrator (D-4).
- Confirm name/email sharing across institutions (D-8).
- Decide whether support access to tenant data will ever be allowed (D-3);
  default remains no access.
- Confirm student age/minor scope (D-10) and privacy/legal review needs.
- Choose hosting region/provider, email provider, and available budget (D-9).
- Confirm team size, delivery estimates, and pilot institution.
- Approve a grade scale, pass mark, rounding, and Absent treatment (D-5,
  D-11) before grade finalization is enabled.
- Select Chicago and Harvard variants (D-6) before claiming citation-style
  compliance.
- Confirm data retention, offboarding, and archive behavior (D-7).
- Approve UX direction and identify which existing screens are prototypes
  rather than product requirements.

**Exit gate:** Each blocking decision has an owner, an accepted value, and a
recorded decision. Unresolved decisions remain explicitly gated and cannot be
silently embedded in business logic.

### Phase 1 — Platform foundation, tenancy, and identity

**Scope:** AUTH, TEN, and shared SYS foundation.

**Deliver**

- API and frontend application foundations, strict TypeScript, CI, migration
  workflow, modular-monolith boundaries, and local development environment.
- Tenant request context and tenant-scoped data access; tenant ownership and
  composite foreign keys in the schema.
- A PostgreSQL row-level-security feasibility spike and decision record.
- Invitation-based onboarding, login, institution selection, refresh-token
  rotation, logout, password reset, profile, memberships, role assignment,
  institution lifecycle, and last-School-Administrator protection.
- Permission registry and route declaration checks; every protected route
  must declare its required permission.
- Append-only audit foundation, email/job outbox, notification skeleton,
  private file-service skeleton, common error envelope, validation, and
  pagination.
- Automated cross-tenant test harness and two-tenant fixtures.
- Basic responsive application shell, authentication pages, People,
  institution administration, and audit views.

**Exit gate**

- A person can accept an invitation, authenticate, switch institutions, and
  be denied an unauthorized operation.
- A platform administrator can create an institution and invite its first
  School Administrator.
- The last active School Administrator cannot be disabled or de-roled.
- Tenant A cannot read, change, or delete tenant B data through the data layer,
  API, file service, or worker.
- The RLS decision is recorded; if RLS is not used, application scoping and
  the endpoint test matrix remain mandatory.
- Critical identity, access, and cross-tenant acceptance tests pass in CI.

### Phase 2 — Institution administration and calendar

**Scope:** ADMIN and CAL, institution settings, file-backed logos/avatars, and
operational notifications.

**Deliver**

- Institution profile/settings, sessions, semesters, faculties, departments,
  programs, courses, classes, student/staff profiles, lecturer allocations,
  and enrollment.
- User calendar, recurring timetable slots, exams, events, availability,
  appointments, reminders, and calendar conflict checks.
- Department scoping and resource-level authorization for administrative
  operations.
- List search/filtering, status lifecycle rules, archive-instead-of-delete
  behavior for referenced records, and auditable overrides.

**Exit gate**

- An administrator can establish the academic structure and enroll students
  into a class.
- Duplicate enrollment, over-capacity enrollment, invalid session/semester
  dates, cross-department access, and destructive deletion of in-use records
  are rejected with actionable errors.
- Hard timetable conflicts block saves unless an authorized administrator
  supplies a reason; soft conflicts require confirmation.
- Recurring events remain at the configured local time across daylight-saving
  transitions.

### Phase 3 — Teaching and learning

**Scope:** LMS and TEACH, integrated with ADMIN and CAL.

**Deliver**

- Class modules, lessons, scanned materials, assignments, submissions,
  objective quizzes, private notes, lesson progress, and announcements.
- Lecturer class dashboard, roster, attendance, assessment components,
  scores, feedback, final-grade calculation, publication, semester close,
  audited overrides, and class performance summaries.
- Deadline and quiz-window events synchronized from their source records into
  CAL; notifications and reminders run asynchronously.
- File upload validation, quarantine/scan lifecycle, and permission-checked
  downloads.

**Exit gate**

- A lecturer can publish class content and an assignment; an enrolled student
  can submit work and receive a timestamped receipt.
- A quiz timer is enforced by the server, answers persist across reconnects,
  and objective questions are scored without accepting late answers.
- Attendance and scores are visible only to authorized users; students see
  grades only after publication.
- Assessment weights, scoring, grade scale, absent treatment, and semester
  locks produce deterministic results; open grading decisions block
  finalization.
- A closed-semester edit requires an authorized override, a reason, history,
  notification, and audit entry.

### Phase 4 — Research workspace

**Scope:** RES, supported by AUTH, ADMIN, CAL, SYS files, and notifications.

**Deliver**

- Projects, project roles, team membership, supervisor assignments, tasks,
  milestones, PDF library, file versions, tags, and project progress.
- Private/team research notes with conflict detection.
- Typed bibliographic references, verification states, citation generation in
  APA, MLA, Chicago, Harvard, and IEEE using pinned CSL data/processor
  versions.
- Supervisor review of a specific paper version and milestone approval.

**Exit gate**

- A researcher can create a project, add permitted collaborators, manage
  milestones and papers, and generate a bibliography from stored fields.
- Users outside a project and supervisors without an active assignment cannot
  access project content.
- Missing citation fields are named; no field is inferred, completed, or
  fabricated; unverified references are visibly flagged.
- Review outcomes and feedback are attached to the reviewed version and
  retained.

### Phase 5 — Pilot hardening and release

**Scope:** Complete all approved P0 requirements; stabilize, secure, document,
and operate the system.

**Deliver**

- End-to-end journeys for each role, full cross-tenant endpoint coverage,
  accessibility checks, performance/load checks, security review, backup
  restore rehearsal, monitoring, alerts, seeded pilot data, and runbooks.
- Accessibility and responsive-design fixes; error, empty, loading, and
  confirmation states for all P0 screens.
- Dependency and secrets review, production configuration, privacy notice and
  processor agreement, and operational incident procedures.
- A deployment and rollback plan; no production data in test/development.

**Exit gate**

- Every approved P0 acceptance criterion passes; any approved deferral is
  documented and does not include tenant isolation, identity, authorization,
  academic structure, enrollment, assignment submission, grading integrity,
  conflict detection, or citation integrity.
- Cross-tenant tests cover every tenant-scoped endpoint, worker, and file
  operation.
- Restore from backup has been demonstrated; monitoring and incident ownership
  are in place.
- Legal and privacy prerequisites are met for the pilot jurisdiction.
- Product owner explicitly accepts pilot readiness.

### 5.1 Post-MVP work

| Priority | Candidates |
| --- | --- |
| P1 | Configurable role-permission UI, self-registration, active-session UI, CSV imports, flashcards, study planner, short-answer quizzes, score CSV import, holidays, one-off recurring-event changes, research literature matrix, DOI lookup, BibTeX/RIS, global search, large exports, feature switches, institution export |
| P2 | Administrator MFA, transcripts/GPA, question banks/proctoring, calendar external sync, PDF annotations, suggested PDF metadata, dedicated tenant databases, advanced analytics |
| Separate scope approval | Fees, payments, accounting, admissions, HR/payroll, inventory, library circulation, parent portal, SMS, and native applications |

## 6. Functional requirements

### 6.1 Authentication and access (AUTH)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| AUTH-001 | An invited person accepts an invitation, sets a password, creates an account or links an existing account, and receives a membership in the inviting institution | P0 | 1 |
| AUTH-002 | Passwords meet the 12-character minimum, are checked against a common-password list, and are stored only as strong salted hashes | P0 | 1 |
| AUTH-003 | Login uses email/password, is rate-limited, and temporarily locks after five failures in 15 minutes | P0 | 1 |
| AUTH-004 | Password reset requests do not reveal account existence; tokens are single-use, expire in 30 minutes, and successful reset ends other sessions | P0 | 1 |
| AUTH-005 | Users with multiple memberships choose and switch active institutions; the choice determines tenant context | P0 | 1 |
| AUTH-006 | Multiple roles on a membership grant the union of role permissions | P0 | 1 |
| AUTH-007 | A School Administrator assigns/removes roles on a membership | P0 | 1 |
| AUTH-008 | A School Administrator configures role-to-catalog-permission mapping; the platform controls the catalog | P1 | Post-MVP |
| AUTH-009 | A School Administrator deactivates/reactivates memberships; deactivation revokes sessions; the last active School Administrator is protected | P0 | 1 |
| AUTH-010 | A Super Administrator suspends/reactivates an institution; suspended institutions refuse access and retain data | P0 | 1 |
| AUTH-011 | Logout ends the current session; refresh tokens rotate and reuse of a rotated token revokes its family; session list/revocation UI is P1 | P0/P1 | 1 |
| AUTH-012 | Users edit their own name, phone, avatar, and preferred name; email changes require re-verification and are P1 | P0/P1 | 1 |
| AUTH-013 | Every API request is authorized server-side against membership, role, permission, and resource relationship | P0 | 1 |
| AUTH-014 | Self-registration with institution join code, email verification, and admin approval | P1 | Post-MVP |
| AUTH-015 | Two-factor authentication for administrators | P2 | Future |

**Validation and policy:** email is valid, lowercase, unique, and at most 254
characters; full name is 1–100 characters; invitations expire after seven
days, are single-use, and bind to one email and institution; reset tokens
expire after 30 minutes. Wrong credentials and reset requests use
non-enumerating responses.

### 6.2 Tenancy and institutions (TEN)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| TEN-001 | A Super Administrator creates an institution and invites its first School Administrator | P0 | 1 |
| TEN-002 | Institution short code is unique platform-wide and immutable | P0 | 1 |
| TEN-003 | Tenant comes from the authenticated session and is validated against an active membership | P0 | 1 |
| TEN-004 | Every tenant table carries institution ownership; unique constraints and parent references include the tenant | P0 | 1 |
| TEN-005 | Tenant data access goes through the tenant-scoped data layer | P0 | 1 |
| TEN-006 | Apply PostgreSQL RLS if the Phase 1 spike confirms the pooled Prisma setup is safe; otherwise retain application controls and tests | P0 if spike passes; otherwise P1 | 1 |
| TEN-007 | Object keys are tenant-prefixed; signed download URLs require a fresh permission check | P0 | 2 |
| TEN-008 | Jobs and cache keys carry tenant context; system jobs use an explicit system principal where no user initiated them | P0 | 1 |
| TEN-009 | CI runs cross-tenant tests for every tenant-scoped endpoint | P0 | 1 onward |
| TEN-010 | Institution lifecycle supports Pending, Active, Suspended, and (once defined) Archived | P0 for first three | 1 |
| TEN-011 | Institution-specific settings include time zone, grade scale, pass mark, attendance threshold, calendar defaults, logo, and contacts | P0 | 2 |
| TEN-012 | Per-tenant feature switches and storage quota | P1 | Post-MVP |
| TEN-013 | Institution data export on offboarding | P1 | Post-MVP |
| TEN-014 | Institution subdomains and dedicated databases for large tenants | P2 | Future |

**Tenant ownership:** User account, Institution, and Permission catalog are
global. Memberships, roles/assignments, academic structure, learning,
teaching, research, notifications, files, and audit records are
institution-owned. Every tenant row must carry `institution_id`.

### 6.3 School administration (ADMIN)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| ADMIN-001 | Maintain institution profile, contacts, time zone, grade scale, and attendance threshold | P0 | 2 |
| ADMIN-002 | Create/edit academic sessions; sessions cannot overlap and only one may be Active | P0 | 2 |
| ADMIN-003 | Create/edit semesters within a session; dates remain within session, semesters cannot overlap, lifecycle is Draft/Active/Closed | P0 | 2 |
| ADMIN-004 | Manage faculties and departments; each department belongs to one faculty | P0 | 2 |
| ADMIN-005 | Manage programs and courses; course code is unique per institution; archive records in use | P0 | 2 |
| ADMIN-006 | Create classes unique by course, semester, and section, with capacity | P0 | 2 |
| ADMIN-007 | Allocate one or more active staff lecturers to a class | P0 | 2 |
| ADMIN-008 | Enroll/withdraw students; reject duplicates, over-capacity, closed terms, and inactive students; record actor/time | P0 | 2 |
| ADMIN-009 | Create/edit student profiles with institution-unique student number, program, level, and status | P0 | 2 |
| ADMIN-010 | Create/edit staff profiles with staff number, department, and title | P0 | 2 |
| ADMIN-011 | Display a student's read-only academic record from teaching data | P0 | 3 |
| ADMIN-012 | Close a semester after listing classes without finalized grades and requiring explicit confirmation | P0 | 3 |
| ADMIN-013 | Import students from CSV with row-level validation report | P1 | Post-MVP |
| ADMIN-014 | Generate transcripts and calculate GPA | P2 | Future |

**Key constraints:** a course code is unique within an institution; a class
is unique by course/semester/section; enrollment is unique by class/student;
concurrent enrollment cannot exceed capacity; an in-use course or program is
archived instead of deleted.

### 6.4 Calendar and scheduling (CAL)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| CAL-001 | User calendar has month/week/day/agenda views and displays only relevant events | P0 | 2 |
| CAL-002 | Administrators create recurring timetable slots within semester dates | P0 | 2 |
| CAL-003 | Save checks conflicts; hard conflicts block by default, soft conflicts warn, authorized override requires reason | P0 | 2 |
| CAL-004 | Administrators create and publish exam schedules; affected users are notified | P0 | 2 |
| CAL-005 | LMS publishes derived deadline/quiz events through a stable interface; CAL cannot edit the source event | P0 | 2 (interface), 3 (use) |
| CAL-006 | Lecturers and supervisors define weekly availability | P0 | 2 |
| CAL-007 | Researchers request appointments in supervisor availability; supervisor confirms/declines | P0 | 4 |
| CAL-008 | Users set reminders; jobs deliver in-app reminders, email reminders are P1 | P0/P1 | 2 |
| CAL-009 | School Administrators maintain institutional calendar and events | P0 | 2 |
| CAL-010 | Users create private personal events | P0 | 2 |
| CAL-011 | Holidays cancel timetable occurrences unless retained | P1 | Post-MVP |
| CAL-012 | Cancel or move one occurrence in a recurring series | P1 | Post-MVP |
| CAL-013 | iCal export and external calendar synchronization | P2 | Future |

**Conflict rules:** overlapping lecturer, room, class-group, or confirmed
supervisor bookings are hard conflicts. A student enrolled in overlapping
classes and an exam within one hour of another exam for the same class are
soft conflicts. End time equal to another event's start is not overlap. A
hard-conflict override is limited to authorized administrators and audited
with a reason.

### 6.5 Learning management (LMS)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| LMS-001 | Create/order/edit/delete class modules and lessons | P0 | 3 |
| LMS-002 | Attach validated files and external HTTP(S) links to learning content | P0 | 3 |
| LMS-003 | Draft/Published content; only enrolled students see Published content | P0 | 3 |
| LMS-004 | Create/edit/publish/close assignments with instructions, attachments, maximum score, deadline, and late-work setting | P0 | 3 |
| LMS-005 | Assignment/quiz time changes update CAL events and notify enrolled students | P0 | 3 |
| LMS-006 | Student submits text/files before deadline, replaces before deadline, receives timestamped receipt | P0 | 3 |
| LMS-007 | Late submissions are refused or accepted-and-flagged per assignment setting | P0 | 3 |
| LMS-008 | Build objective quizzes with single/multiple choice and true/false, time/attempt limits, and open window | P0 | 3 |
| LMS-009 | Server times quiz, saves answers, auto-submits at expiry, scores objective questions | P0 | 3 |
| LMS-010 | Student creates/edits/deletes private class or lesson notes | P0 | 3 |
| LMS-011 | Student flashcard decks and review mode | P1 | Post-MVP |
| LMS-012 | Personal study planner linked to classes/assignments | P1 | Post-MVP |
| LMS-013 | Student tracks lesson completion and per-class progress | P0 | 3 |
| LMS-014 | Class announcements, pinned state, and enrolled-student notification | P0 | 3 |
| LMS-015 | Copy content from a prior class | P1 | Post-MVP |
| LMS-016 | Short-answer quiz questions with manual marking | P1 | Post-MVP |
| LMS-017 | Question banks, randomized questions, and proctoring | P2 | Future |

**Key constraints:** learning content belongs to a class offering, not the
catalog course. Draft content is not visible to students. A student may have
one current submission per assignment, with prior versions retained. Quiz
time is authoritative on the server. After attempts exist, edits affecting
quiz scoring are blocked; wording-only fixes are audited.

### 6.6 Teaching management (TEACH)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| TEACH-001 | Lecturer dashboard lists allocated classes, next sessions, grading work, and recent submissions | P0 | 3 |
| TEACH-002 | Lecturer sees rosters only for allocated classes | P0 | 3 |
| TEACH-003 | Record attendance as Present/Absent/Late/Excused; lecturer edits within seven days, later edits are admin-only | P0 | 3 |
| TEACH-004 | Define assessment components, maximum score, and weight; weights total 100 before final grades compute | P0 | 3 |
| TEACH-005 | Enter scores or link assignment/quiz scores; Absent and Excused are distinct markers | P0 | 3 |
| TEACH-006 | Compute final score/grade using institution scale and approved rounding | P0 | 3 |
| TEACH-007 | Publish component scores; students see only their own published result and feedback | P0 | 3 |
| TEACH-008 | Record per-student/per-component feedback | P0 | 3 |
| TEACH-009 | Lecturer submits final grades; semester close locks them | P0 | 3 |
| TEACH-010 | Show class performance: mean, median, high/low, distribution, pass and attendance rates | P0 | 3 |
| TEACH-011 | School/Department Administrator overrides locked grade with reason; old value retained and student notified | P0 | 3 |
| TEACH-012 | Import scores from CSV | P1 | Post-MVP |
| TEACH-013 | Attendance threshold warnings | P1 | Post-MVP |
| TEACH-014 | Department Administrator grade-release approval | P1 | Post-MVP |
| TEACH-015 | Cross-course/semester analytics | P2 | Future |

**Grade policy:** proposed final score is the sum of each normalized component
score times its weight, rounded to one decimal place, half up. Grade bands,
points, pass mark, rounding, and treatment of Absent must be confirmed. Until
D-5 and D-11 are resolved, no ambiguous final grade may be published or
finalized. Excused/Absent markers are never silently coerced to zero.

### 6.7 Research management (RES)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| RES-001 | Student or Lecturer creates a project and manages its status | P0 | 4 |
| RES-002 | Owner manages project members from the same institution with Owner/Contributor/Viewer roles | P0 | 4 |
| RES-003 | Milestones have due dates/status; Overdue is derived | P0 | 4 |
| RES-004 | Tasks have assignee, due date, status, and optional milestone | P0 | 4 |
| RES-005 | Assigned supervisor approves milestone or requests changes with comment | P0 | 4 |
| RES-006 | Administrator assigns/ends supervisor assignment; supervisor sees assigned projects only | P0 | 4 |
| RES-007 | Project library stores paper metadata, reading status, notes, and tags | P0 | 4 |
| RES-008 | Upload scanned PDF versions, detect duplicate checksums, and serve downloads through signed URLs | P0 | 4 |
| RES-009 | Create/edit/delete typed references with verification state; block duplicate DOI per project | P0 | 4 |
| RES-010 | Generate citations in APA/MLA/Chicago/Harvard/IEEE only from stored data; report missing fields and never infer | P0 | 4 |
| RES-011 | Generate project bibliography in selected style and flag unverified records | P0 | 4 |
| RES-012 | Project-scoped tags apply to papers, references, notes, and tasks | P0 | 4 |
| RES-013 | Private/team notes support version-conflict detection | P0 | 4 |
| RES-014 | Request review of a specific paper version | P0 | 4 |
| RES-015 | Supervisor records version-specific feedback/outcome; researcher is notified; history retained | P0 | 4 |
| RES-016 | Project progress shows approved milestone percentage, open tasks, and overdue items | P0 | 4 |
| RES-017 | Literature review matrix and CSV export | P1 | Post-MVP |
| RES-018 | Fetch DOI metadata with source and retrieval timestamp | P1 | Post-MVP |
| RES-019 | BibTeX/RIS import and export | P1 | Post-MVP |
| RES-020 | Task board and researcher request for supervisor | P1 | Post-MVP |
| RES-021 | Page-anchored PDF annotations and shared highlights | P2 | Future |
| RES-022 | PDF metadata suggestions requiring human confirmation | P2 | Future |

**Reference integrity:** reference types include journal article, book,
chapter, conference paper, thesis, website, and report. Required fields depend
on type and style. An Imported or Confirmed reference becomes Unconfirmed when
an included field is edited. Missing required data blocks generation and is
listed by field. Output may contain only stored values formatted by the
selected pinned CSL style. The chosen Chicago and Harvard variants remain D-6.

**Privacy:** project content is visible only to members and currently assigned
supervisors. Administrators may see project metadata only, not notes,
references, or files. Private notes are visible only to their author.

### 6.8 Shared capabilities (SYS)

| ID | Requirement | Priority | Phase |
| --- | --- | --- | --- |
| SYS-001 | In-app notifications for invitations, assignments, deadlines, scores, announcements, reviews, and appointments | P0 | 1–4 |
| SYS-002 | Email for invitations and reset (P0); configurable event email categories (P1); security email cannot be disabled | P0/P1 | 1 |
| SYS-003 | Background delivery retries up to three times with exponential backoff; failure does not roll back user action | P0 | 1 |
| SYS-004 | Private object storage, tenant-prefixed keys, File metadata, no availability until validation and scan pass | P0 | 1–3 |
| SYS-005 | Short-lived permission-checked signed download URLs; storage buckets are private | P0 | 1–3 |
| SYS-006 | Lists support text search and relevant filters | P0 | 2 onward |
| SYS-007 | Permission-filtered cross-module search | P1 | Post-MVP |
| SYS-008 | Append-only audit of auth, roles, memberships, enrollment, grades, settings, overrides, and exports | P0 | 1 onward |
| SYS-009 | School Administrators view/filter institution audit; application cannot edit/delete entries | P0 | 1 |
| SYS-010 | CSV roster/attendance/grade exports and text bibliography; neutralize spreadsheet formula cells | P0 | 3–4 |
| SYS-011 | Large exports as expiring background-job links; PDF reports and BibTeX/RIS export | P1 | Post-MVP |
| SYS-012 | All lists paginated: default 25, max 100; notifications/audit use cursors | P0 | 1 |
| SYS-013 | Standard error envelope, status mapping, field details, request ID; no stack traces to client | P0 | 1 |
| SYS-014 | HTTPS JSON REST API under `/api/v1`; Zod validation and generated OpenAPI; tenant never trusted from body alone | P0 | 1 |
| SYS-015 | Idempotency keys on submission and other retry-sensitive operations | P1 | Post-MVP |
| SYS-016 | Per-user time zone/date format/notification categories/default institution; per-membership landing page; English-only MVP | P0/P1 | 1 |
| SYS-017 | Operational dashboards from permission-scoped indexed queries; no separate analytics store in MVP | P0 | 1–5 |

## 7. Business rules and lifecycle

### 7.1 Cross-module rules

| ID | Rule |
| --- | --- |
| BR-01 | Account email is unique after lowercase normalization; a user has at most one membership per institution |
| BR-02 | Roles belong to memberships; effective permission is the union of active membership roles |
| BR-03 | Check tenant, active membership, permission, then resource relationship on every request |
| BR-04 | Every institution retains at least one active School Administrator |
| BR-05 | Sessions do not overlap; at most one session is Active; semesters fit within and do not overlap in their session |
| BR-06 | Course code is institution-unique; class is unique by course, semester, and section |
| BR-07 | Enrollment is unique, capacity-limited, requires active student and non-closed semester |
| BR-08 | Lecturer may manage content, attendance, and grades only for allocated classes |
| BR-09 | Students see only Published learning content for classes in which they are enrolled |
| BR-10 | Submission versions are retained; late-work behavior follows the assignment setting |
| BR-11 | Quiz timing and attempt limit are enforced by the server |
| BR-12 | Assessment weights total 100 before final grades; scores are in range; Absent/Excused are markers |
| BR-13 | Scores are student-visible only after publication; locked grades require audited override |
| BR-14 | Students see only their own submissions, grades, attendance, and private notes |
| BR-15 | Grade calculation uses the approved institution scale and rounding; no unresolved absent policy is guessed |
| BR-16 | Calendar event ends after it starts; hard conflicts block unless authorized override with reason |
| BR-17 | Derived calendar events are changed only at their source |
| BR-18 | Research project content is limited to members and assigned supervisors; administrators see metadata only |
| BR-19 | Project has one Owner; ownership must transfer before the owner can be removed |
| BR-20 | Supervisor assignment is time-bounded; supervisor is a Lecturer membership under A-2 |
| BR-21 | Milestone is Overdue after due date until Approved; only assigned supervisor can approve |
| BR-22 | DOI is unique within project; editing imported reference details makes it Unconfirmed |
| BR-23 | Citations use only stored fields; missing required values block generation |
| BR-24 | Files are unavailable until validated/scanned and belong to one owning record |
| BR-25 | Deletion of a record with dependents is refused; archive/deactivate instead |
| BR-26 | Audit entries are append-only and committed with the sensitive change they describe |
| BR-27 | Store timestamps in UTC; interpret calendar-day values in the institution IANA time zone |

### 7.2 Lifecycle states

| Entity | Lifecycle |
| --- | --- |
| Institution | Pending → Active ↔ Suspended; Active/Suspended → Archived only after D-7 archive behavior is defined |
| Membership | Invited → Active ↔ Inactive; Invited → Expired |
| Semester | Draft → Active → Closed; reopening Closed requires School Administrator and reason |
| Class | Draft → Open for enrollment → Running → Closed |
| Enrollment | Enrolled → Withdrawn or Completed |
| Assignment | Draft → Published → Closed |
| Submission | Submitted/on-time/late → Graded, with versions retained |
| Quiz attempt | In progress → Submitted/Auto-submitted → Scored |
| Score | Draft → Published → Finalized |
| Research project | Draft → Active/On hold → Completed → Archived |
| Milestone | Not started → In progress → Submitted → Approved or Changes requested |
| Review | Requested → Approved or Changes requested |
| Reference | Unconfirmed/Confirmed/Imported; edited Imported/Confirmed data becomes Unconfirmed |
| File | Uploaded → Scanning → Available or Rejected; deletion is controlled by record lifecycle |

## 8. Conceptual data model

This is a product-level model, not an implementation schema. Every tenant-owned
record has `institution_id`, immutable identity, timestamps, and appropriate
actor/audit data. Parent-child relationships must be constrained by both
record ID and institution ID.

### 8.1 Identity and platform

| Entity | Ownership | Principal fields and constraints |
| --- | --- | --- |
| User | Global | Lowercase unique email, password hash, name, optional phone/avatar, status, optional platform-admin flag |
| Institution | Global | Name, immutable unique short code, IANA time zone, country, logo, lifecycle status, validated settings |
| Membership | Tenant | User, institution, status, joined date; unique user/institution |
| Role | Tenant template copy | Name/key, system flag; attached to membership |
| Permission | Global | Unique immutable code and description |
| RolePermission | Tenant | Role/permission pair; unique pair |
| MembershipRole | Tenant | Membership, role, optional department scope |
| Invitation | Tenant | Email, role keys, token hash, expiry, used time, inviter |
| Session/Refresh token | Global user session with active institution context | Hashed token, family, expiry/revocation, device metadata |
| Password reset token | Global | User, token hash, expiry, used time |

### 8.2 Academic, learning, and teaching

Institution, AcademicSession, Semester, Faculty, Department, Program, Course,
Class, ClassLecturer, StudentProfile, StaffProfile, Enrollment, CourseModule,
Lesson, Assignment, Submission/version, Quiz, QuizQuestion, QuizAttempt,
QuizAnswer, StudentNote, Announcement, LessonProgress, AttendanceSession,
Attendance, AssessmentComponent, Grade/history, and FinalGrade.

Important uniqueness and relationship rules include institution/course code,
institution/student number, institution/staff number, class/course/semester/
section, class/student enrollment, class/lecturer allocation, student/lesson
progress, and component/student score.

### 8.3 Calendar, research, and shared records

CalendarEvent, Availability, Appointment, Reminder, Notification,
ResearchProject, ProjectMember, SupervisorAssignment, Milestone, ResearchTask,
ResearchPaper/version, Reference, ResearchNote, Tag/TagLink, ReviewRequest,
ReviewFeedback, File, AuditLog, and OutboxJob.

Research notes and project content must retain ownership and visibility
metadata. Files reference exactly one owning record, use a tenant-prefixed
storage key, store a content checksum and scan status, and are not made public.
AuditLog is append-only. OutboxJob contains tenant context and a user actor or
explicit system principal.

## 9. User experience requirements

### 9.1 Application shell

- Responsive left navigation on desktop/tablet; up to five primary bottom
  navigation items and a More menu on phones.
- Institution switcher appears only for users with multiple memberships.
- Active institution name and logo remain visible.
- Top-level navigation includes role-appropriate pages, notification state,
  profile, and breadcrumbs.
- Switching institution clears tenant-specific client cache and reloads
  permissions before rendering tenant data.
- Role dashboards answer operational questions rather than showing the same
  widgets to every user.

### 9.2 Role dashboard content

| Role | Dashboard focus |
| --- | --- |
| Super Administrator | Institutions by status, onboarding queue, platform health, job backlog, and storage usage |
| School Administrator | Setup checklist, semester state, unresolved conflicts, user counts, recent audit events |
| Department Administrator | Classes missing lecturers, conflicts, capacity, supervisor assignments |
| Lecturer | Today's classes, attendance, submissions to grade, upcoming deadlines |
| Student | Deadlines, timetable, course progress, published results |
| Research Supervisor | Review requests, milestones, appointments, inactive projects |
| Researcher | Project status, due milestones, tasks, supervisor feedback, reading list |

### 9.3 Forms and standard states

- Client-side validation mirrors server rules; server error codes drive field
  messages.
- Validate on blur and submit; long forms have a linked error summary.
- Preserve user input after errors. Disable submission only while a request is
  in flight or an explicit business rule prevents it.
- Every list/form defines empty, loading, error, success, and confirmation
  states.
- Destructive or wide-impact actions name the affected record and consequence;
  confirm buttons state the action.
- Transient failures offer retry; page-level failures include request ID and a
  way back. Offline state is visible.
- Long-running edits indicate saved/unsaved state.
- Never rely on color alone to convey status.

### 9.4 Accessibility and responsiveness

All P0 screens target WCAG 2.1 AA: semantic controls, keyboard operation,
logical focus, visible focus, labels, accessible validation/status messages,
dialog focus management, adequate contrast, reduced-motion support, and
keyboard alternatives for calendars/tables. Layouts are usable from 360 px to
1920 px, at 200% zoom, on current major browsers.

## 10. API and integration architecture

### 10.1 Architecture

- Modular monolith: one API deployment and a worker from the same codebase;
  no microservices in MVP.
- API modules expose service interfaces. Other modules do not import internal
  implementation details or directly mutate each other's tables.
- REST JSON under `/api/v1`; validate body, query, and path parameters with
  Zod and generate OpenAPI from the same contracts.
- PostgreSQL is the system of record. Prisma migrations are versioned.
- Redis is limited to background jobs and rate limiting; it holds no
  irreplaceable business data.
- Files use private S3-compatible object storage and permission-checked
  short-lived signed URLs.

### 10.2 Security and API conventions

**Error envelope**

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request is invalid.",
    "details": [
      { "field": "email", "code": "INVALID_FORMAT", "message": "Enter a valid email address." }
    ],
    "requestId": "request-id"
  }
}
```

Status mapping: validation 400; unauthenticated 401; forbidden 403; missing
or concealed cross-tenant resource 404; version conflict 409; business rule
422; rate limit 429. No stack trace or secret is returned to clients.

All lists are paginated (default 25, maximum 100); audit and notification
lists use cursor pagination. Resource IDs are resolved within tenant scope.
Request bodies cannot select a tenant for data operations.

### 10.3 Authentication endpoint outline

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /auth/login` | Public, rate-limited | Authenticate, return memberships/access token, set secure refresh cookie |
| `POST /auth/select-institution` | Authenticated | Validate active membership and issue tenant-context token |
| `POST /auth/refresh` | Refresh cookie | Rotate token; reuse revokes token family |
| `POST /auth/logout` | Authenticated | Revoke current refresh session |
| `POST /auth/invitations/accept` | Public | Accept one-use invitation, create/link account and membership |
| `POST /auth/password-reset/request` | Public, rate-limited | Non-enumerating reset request |
| `POST /auth/password-reset/confirm` | Public | Validate one-use reset and end other sessions |
| `GET/PATCH /me` | Authenticated | Read/update supported profile fields |
| `GET /me/memberships` | Authenticated | List institutions and roles |
| `POST /platform/institutions` | Platform permission | Create Pending institution and invite first administrator |
| `POST /platform/institutions/:id/suspend` | Platform permission | Suspend institution |
| `POST /platform/institutions/:id/reactivate` | Platform permission | Reactivate institution |
| `GET /platform/institutions` | Platform permission | Return institution metadata only |
| `POST /invitations` | `user.invite` | Invite user to active institution |
| `GET/PATCH /memberships` | Membership permissions | List/update membership |
| `PUT /memberships/:id/roles` | `role.assign` | Replace membership roles |
| `GET /audit-logs` | `audit.read` | Cursor-paginated, filtered audit log |
| `GET /notifications` | Authenticated | List own notifications |
| `POST /notifications/:id/read` | Authenticated | Mark own notification read |
| `GET /health`, `GET /ready` | Public | Liveness/readiness |

Every route must register its permission and tenant behavior. The exact
endpoint inventory expands with each module; the endpoint-level test matrix is
part of CI.

### 10.4 Files, jobs, email, and external services

- Outbox records are committed with the action that creates a job; workers
  restore tenant context and reject missing context.
- Retry transient job failures up to three times with exponential backoff.
  Permanent failures are observable by operators.
- A scheduled/system job carries institution context and an explicit system
  principal. No data operation runs without tenant context.
- Email provider is behind an interface. Development uses a local mail
  catcher. Invitation and reset templates are versioned.
- Uploads are type-checked by content, size-limited, stored under a tenant
  prefix, quarantined while scanning, and downloadable only after approval.
- External calls have timeouts and explicit failure states. DOI lookup is P1
  and sends only the DOI. No other user/research data is disclosed.
- Citation formatting uses pinned CSL styles and a pinned processor. Tests
  compare examples to reviewed fixtures; D-6 selects style variants.

## 11. Non-functional requirements

Targets are proposals pending pilot validation and load testing.

| ID | Area | Requirement/target |
| --- | --- | --- |
| NFR-SEC-1 | Security | TLS 1.2+ in transit; database, backups, and object storage encrypted at rest |
| NFR-SEC-2 | Authentication | Strong password hashing; access token 15 minutes; refresh tokens rotated and stored hashed |
| NFR-SEC-3 | Web | OWASP Top 10 defenses, validated inputs, safe output encoding, CSRF protection for cookie flows, security headers, CORS allow-list |
| NFR-SEC-4 | Tenancy | Zero cross-tenant reads/writes; automated cross-tenant coverage for every tenant endpoint |
| NFR-SEC-5 | Supply chain | Dependency scans; no unresolved high/critical issue at release; no secrets in source |
| NFR-PERF-1 | Performance | p95 reads <300 ms and writes <800 ms at agreed load, excluding file transfer |
| NFR-PERF-2 | Frontend | LCP <2.5 seconds on a mid-range phone/4G for dashboard and calendar |
| NFR-PERF-3 | Calendar | Conflict checks <1 second for an institution with 500 classes |
| NFR-PERF-4 | Quiz | Sustain 500 concurrent quiz attempts without answer loss |
| NFR-SCALE-1 | Capacity | Initial planning target: 50 institutions, 25,000 users, 1,000 concurrent users, 5 TB files |
| NFR-SCALE-2 | Scale path | Stateless API scales horizontally; no code change required to add instances |
| NFR-AVAIL-1 | Availability | 99.5% monthly MVP target, excluding announced maintenance |
| NFR-REL-1 | Reliability | Retry jobs up to three times; permanent failure visible; notification failure does not fail originating action |
| NFR-REL-2 | Reliability | 5xx under 1% weekly target |
| NFR-MAINT-1 | Maintainability | Strict TypeScript; module interfaces; lint rejects cross-module internal imports |
| NFR-MAINT-2 | Testing | 70% line coverage target for business-rule services; every P0 AC automated |
| NFR-MAINT-3 | Delivery | Versioned migrations; CI lint, type-check, unit, integration, and E2E |
| NFR-ACC-1 | Accessibility | WCAG 2.1 AA on P0 flows |
| NFR-RESP-1 | Compatibility | Usable 360–1920 px; current two versions of Chrome, Edge, Firefox, and Safari |
| NFR-PRIV-1 | Privacy | Data minimization; jurisdictional legal review before pilot |
| NFR-PRIV-2 | Privacy | Export/erase/anonymize subject to retention rules and law; D-7 unresolved |
| NFR-INT-1 | Integrity | Database constraints, transactions for multi-step changes, version checks for concurrent edits |
| NFR-BKP-1 | Recovery | Daily full backup, proposed 7-day point-in-time recovery, object versioning |
| NFR-BKP-2 | Recovery | Proposed RPO 15 minutes/RTO 4 hours; restore rehearsal before release and quarterly |
| NFR-AUD-1 | Audit | Sensitive audit event available within one second; proposed retention at least two years |
| NFR-OBS-1 | Operations | Structured request/job IDs, health endpoints, error tracking, queue and error-rate alerts |

## 12. Security, privacy, and data governance

### 12.1 Security controls

- Deny by default; permission declaration required at route registration and
  checked at startup/CI.
- Use Argon2id or an approved equivalent, random single-use invitation/reset
  tokens stored only as hashes, rate limits, secure refresh cookies, rotation,
  and revocation.
- Use Prisma tenant scoping plus composite tenant foreign keys. Raw SQL is
  isolated to reviewed code. RLS is defense in depth if the spike succeeds.
- Validate every request. Sanitize rich text on save and display. Never render
  unsanitized user HTML.
- Validate uploads by actual content, enforce limits, scan before release,
  generate storage names, and use safe download disposition/content type.
- HTTPS/HSTS, CSP, restricted CORS, CSRF protection for cookie-authenticated
  state changes, and secret-manager storage/rotation.
- Logs exclude passwords, tokens, full file contents, and unnecessary
  personal data. Audit records include actor, action, entity, time, request
  ID, and before/after summary without secrets.
- Security review of authorization and tenancy before pilot; external
  penetration test before general release.

### 12.2 Privacy requirements

- Collect only fields in this specification; no national ID, health, or
  financial account data in MVP.
- Institution is the controller and Schaid the processor, subject to legal
  review and signed data-processing terms.
- Test/development environments use synthetic or anonymized data only.
- Academic and research access follows least privilege.
- Retention schedule and erasure/anonymization rules require D-7.
- Breach response, affected-institution notification, and jurisdictional
  deadlines must be reviewed before pilot.
- MVP assumes tertiary/adult students (A-7). If minors are in scope, stop and
  revise consent, guardian, and privacy requirements before onboarding.

## 13. Acceptance criteria

These criteria are release tests, not examples only. Each P0 requirement must
have an automated test, even where an individual scenario is not repeated
below.

### 13.1 Identity, authorization, and tenancy

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-AUTH-001 | Valid, unused invitation to a new email | Invitee supplies valid name and 12+ character password | Account and active membership exist, invitation is consumed, and user can authenticate |
| AC-AUTH-002 | Invitation is expired or used | Link is opened | Link is reported invalid; no new account or membership is created |
| AC-AUTH-003 | Password is 11 characters | Registration or reset is submitted | Request fails with field-level 12-character requirement |
| AC-AUTH-004 | Five failed logins occurred in 15 minutes | Correct password is sent during lockout | Login remains refused with generic message until lock expires |
| AC-AUTH-005 | Reset requested for existing and absent email | Requests are submitted | Response status and content are indistinguishable |
| AC-AUTH-006 | Reset token has been used | Token is submitted again | Reuse is refused; first reset revoked other sessions |
| AC-AUTH-007 | User belongs to institutions A and B | User switches to B | Only B data is displayed; an A resource returns 404 |
| AC-AUTH-008 | User has Lecturer and Researcher roles | User opens app and calls an unrelated protected endpoint | Role features are combined; endpoint requiring neither permission returns 403 |
| AC-AUTH-009 | Membership has open sessions | Administrator deactivates membership | Refresh tokens are revoked; next protected request is denied within access-token lifetime |
| AC-AUTH-010 | Institution has one active School Administrator | Attempt to deactivate/de-role that person | Change is refused with rule explanation |
| AC-AUTH-011 | Student token | Student calls admin endpoint with valid resource ID | API returns 403 and changes nothing |
| AC-TEN-001 | A record belongs to A; caller is authenticated in B | Caller reads/edits/deletes record through every tenant route | Request returns 404 and reveals no A data |
| AC-TEN-002 | Create body contains another institution ID | Request is submitted | Foreign ID is rejected or ignored; record is created only in caller tenant |
| AC-TEN-003 | File belongs to A | B requests its download URL or reuses A URL | New URL is refused; expired/invalid URL cannot download |
| AC-TEN-004 | Job lacks tenant context | Worker receives job | Job is rejected and logged; no data is touched |
| AC-TEN-005 | Institution is suspended | Its user calls API | Request is refused with suspension status; data is unchanged |

### 13.2 Administration and calendar

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-ADMIN-001 | Existing session spans September to August | Admin creates overlapping session | Save is refused |
| AC-ADMIN-002 | Semester end is outside parent session | Admin saves semester | Save is refused with date field error |
| AC-ADMIN-003 | Course code exists in one institution | Same tenant and another tenant create same code | Same-tenant duplicate is refused; other tenant succeeds |
| AC-ADMIN-004 | Class capacity is reached | Two admins concurrently enroll last available place | Exactly one succeeds; capacity is never exceeded |
| AC-ADMIN-005 | Student is already enrolled | Admin repeats enrollment | Duplicate is refused |
| AC-ADMIN-006 | Department admin owns Physics only | They edit Chemistry class | Request is refused with 403 |
| AC-ADMIN-007 | Course has dependent classes | Admin requests deletion | Deletion is refused; archive option and dependent count are shown |
| AC-ADMIN-008 | Semester has classes without finalized grades | Admin closes semester | Affected classes are listed; explicit confirmation required; edits lock after close |
| AC-CAL-001 | Lecturer has Monday 10:00–12:00 slot | Admin books 11:00–13:00 | Hard conflict blocks save and identifies conflicting slot |
| AC-CAL-002 | Same room booked 10:00–12:00 | Another booking starts at 12:00 | Save succeeds; touching endpoints are not overlap |
| AC-CAL-003 | Hard conflict exists | Authorized administrator overrides | Reason is mandatory and override is audited |
| AC-CAL-004 | Student is enrolled in overlapping classes | Admin schedules overlap | Soft conflict warning requires confirmation |
| AC-CAL-005 | Student enrolled in class X | Student opens calendar | Sees X, institution events, own events; not other classes or users' private events |
| AC-CAL-006 | Supervisor has availability and one appointment | Researcher requests unavailable and then free slot | First request fails; second is accepted |
| AC-CAL-007 | Two researchers request same free slot concurrently | Both submit | Exactly one booking succeeds |
| AC-CAL-008 | Reminder is due for event | Job runs once | One in-app reminder is delivered; deleted event produces no reminder |
| AC-CAL-009 | Weekly slot spans daylight-saving change | Calendar renders occurrences | Slot remains at same local time |

### 13.3 Learning and teaching

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-LMS-001 | Lesson is Draft | Enrolled student opens class | Lesson is not listed and direct resource returns 404; after publish it appears |
| AC-LMS-002 | Student is not enrolled | Student requests class content | API returns 404 |
| AC-LMS-003 | Deadline is 23:59 institution time | Student submits at 23:58 | Submission is on time and receipt contains timestamp |
| AC-LMS-004 | Late work is disabled and deadline passed | Student submits | Request is refused with deadline message |
| AC-LMS-005 | Late work is allowed and earlier version exists | Student resubmits after deadline | New version is flagged Late; earlier version remains |
| AC-LMS-006 | Renamed executable or over-limit file | Upload is attempted | Content/size validation rejects it; file is not downloadable |
| AC-LMS-007 | Lecturer publishes assignment | Publish succeeds | Calendar deadline exists and enrolled students receive in-app notification |
| AC-LMS-008 | Published deadline changes | Lecturer saves change | Calendar event updates, users are notified, audit has old/new date |
| AC-LMS-009 | Quiz attempt expires at 10:30 | Answer arrives at 10:31 | Attempt auto-submitted at 10:30; late answer ignored |
| AC-LMS-010 | Two quiz attempts used | Student requests third | Request is refused |
| AC-LMS-011 | Connection drops during quiz | Student reconnects before expiry | Saved answers return; server timer continues |
| AC-LMS-012 | Student has private note | Lecturer/admin lists student's notes | Note is absent and direct ID returns 404 |
| AC-TEACH-001 | Lecturer assigned only to X | Lecturer requests Y roster | API returns 404 |
| AC-TEACH-002 | Attendance is older than seven days | Lecturer edits; then admin edits | Lecturer change is refused; admin edit succeeds and is audited |
| AC-TEACH-003 | Student enrolls after an attendance session | Attendance rate is computed | Earlier session is excluded |
| AC-TEACH-004 | Component weights total 90 | Lecturer computes final grades | Operation is blocked and states required total 100 |
| AC-TEACH-005 | Component maximum is 20 | Scores -1, 0, 20, and 21 submitted | Only 0 and 20 are accepted |
| AC-TEACH-006 | Student has Absent marker | Final grade is calculated | No implicit zero or exclusion rule is applied; finalization waits for D-11 policy |
| AC-TEACH-007 | Score is Draft | Student requests grades, then score is published | Draft is hidden; after publish only own score and feedback are visible |
| AC-TEACH-008 | Scores 12/20 at 30% and 70/100 at 70% | Approved calculation runs | Result is 67.0 under one-decimal half-up rule |
| AC-TEACH-009 | Semester closed and grade finalized | Lecturer edits; admin overrides | Lecturer refused; override requires reason, retains old value, notifies student, and audits |
| AC-TEACH-010 | 40 students, four absent from exam | Summary is generated | Statistics state that they use the 36 scored students |

### 13.4 Research and shared services

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-RES-001 | Project has members A and B | Non-member C requests it | C receives 404; administrators see metadata only |
| AC-RES-002 | Supervisor assigned only to P | Supervisor requests Q | Request returns 404 |
| AC-RES-003 | Assignment ended yesterday | Supervisor opens project today | Access denied; historical feedback remains attributed |
| AC-RES-004 | Milestone due yesterday and not Approved | Project opens, then supervisor approves | Milestone is Overdue first and no longer overdue after approval |
| AC-RES-005 | User is project Contributor | Contributor approves milestone | Request returns 403 |
| AC-RES-006 | PDF under limit and DOCX | Both uploaded to research library | PDF becomes available after scan; DOCX is refused |
| AC-RES-007 | Same checksum exists in project | Duplicate uploaded | Warning links existing paper; explicit keep-both choice is possible |
| AC-RES-008 | Complete journal reference | APA citation generated | Only stored values appear, formatted by pinned style |
| AC-RES-009 | Required year is absent | Citation generated | Generation is refused and lists year; no guessed date or placeholder |
| AC-RES-010 | Reference has no DOI | Citation generated | No DOI is invented or fetched |
| AC-RES-011 | Confirmed title is edited | Save succeeds | State becomes Unconfirmed and output is flagged |
| AC-RES-012 | DOI already exists in project | Same DOI is added | Save is refused with link to existing reference |
| AC-RES-013 | Bibliography generated in IEEE and APA | Each style renders | Ordering follows style rules; unverified items are marked |
| AC-RES-014 | Two users edit same note | Second save is stale | Version conflict; second text is preserved for merge |
| AC-RES-015 | Paper version is in review | User deletes it | Deletion refused; newer version may be uploaded |
| AC-RES-016 | Version 2 has review request | Supervisor requests changes | Feedback/outcome attach to version 2; researcher notified; version 3 starts separate review |
| AC-RES-017 | Note is Private | Other member/supervisor lists notes | Private note is not returned |
| AC-SYS-001 | Email provider is down | User invites colleague | Invitation persists and user sees success; job retries three times; failure is observable |
| AC-SYS-002 | List has 240 records | Default and oversized pages requested | Default returns 25; requested size 500 is capped at 100 |
| AC-SYS-003 | Administrator changed a grade | Audit queried | Actor, time, student, old/new values, and reason are present; entry cannot be changed in app |
| AC-SYS-004 | Export cell begins with formula character | CSV is generated | Cell is neutralized against spreadsheet formula execution |
| AC-SYS-005 | Invalid request is sent | API responds | Standard error shape, request ID, field details, no stack trace |
| AC-SYS-006 | Signed link is six minutes old (five-minute TTL) | Download is attempted | Link is rejected; a fresh permission check is needed for a new link |

## 14. Delivery, quality, and operations

### 14.1 Required automated checks

- Unit tests for business rules and calculation logic.
- Integration tests against PostgreSQL, including constraints and concurrent
  enrollment/booking behavior.
- Cross-tenant test for every tenant-scoped route, worker operation, and
  file-access operation.
- End-to-end journeys for invitation, login, institution switching,
  administration, scheduling, submission, grading/publication, and research
  review.
- Accessibility and responsive checks on P0 user journeys.
- Load tests for approved performance/capacity targets.
- Dependency, secret, and migration checks in CI.

### 14.2 Operational readiness

- Structured logs with request/job IDs and tenant IDs where appropriate;
  never log credentials, tokens, or file contents.
- Health/readiness endpoints, error tracking, queue-backlog and error-rate
  alerts.
- Documented backups, tested restoration, deployment/rollback procedure, and
  incident response ownership.
- Email sending domain uses appropriate SPF/DKIM setup; invitation/reset
  delivery and failure are monitored.
- Production data remains out of development and test environments.

## 15. Risks, dependencies, and decisions

### 15.1 Key risks and mitigations

| ID | Risk | Mitigation |
| --- | --- | --- |
| R-P1 | Six large modules exceed available capacity | Protect security/data-integrity core; phase delivery; scope-trim only with product-owner approval |
| R-P2 | Institutions differ on grades, attendance, and scheduling | Confirm settings with pilot; block ambiguous finalization |
| R-P3 | Research workflow sees low adoption | Keep core flow short; measure pilot use before P1 investment |
| R-T1 | Time zones, recurrence, and daylight saving cause scheduling defects | Use IANA time zones, UTC instants, and transition fixtures |
| R-T2 | Modular boundaries erode | Enforce lint rules and review module interface changes |
| R-T3 | Prisma/pooling prevents safe RLS usage | Phase 1 spike; retain tenant data layer and mandatory tests regardless |
| R-T4 | Quiz peak causes answer loss | Server timer, answer persistence, and concurrency/load test |
| R-T5 | Citation output differs from style rules | Pin CSL versions and validate reviewed examples |
| R-S1 | Tenant flaw exposes institutional data | Layered controls, test matrix, security review, and external test |
| R-S2 | Malicious/oversized upload | Content checks, limits, quarantine, scanning, private storage |
| R-S3 | Administrator takeover | Rate limit, audit alerts, and reconsider administrator MFA priority |
| R-D1 | Student/research data has unreviewed legal/retention duties | Legal review and retention decision before pilot |
| R-D2 | Minors are onboarded unexpectedly | Confirm D-10 before onboarding; pause if minor scope applies |
| R-A1 | Institutions cannot re-enter existing records manually | CSV import is first P1 candidate; provide assisted pilot onboarding |
| R-A2 | Attendance/grading is slower than existing process | Keyboard-friendly workflow and pilot usability measurement |
| R-O1 | Backups are not restorable | Rehearse restore before release and quarterly |
| R-O2 | Key-person dependency | Document interfaces, decisions, and runbooks |
| R-O3 | Invitation/reset email is marked spam | Verify sending domain, monitor delivery, support resend |
| R-E1 | Email, DOI, or virus scan provider outage | Retry jobs; manual reference entry; retain scanned files in quarantine |

### 15.2 Open decisions

| ID | Decision | Needed before |
| --- | --- | --- |
| D-1 | Invitation-only or self-registration with institution code/admin approval? Default: invitation-only | Any registration expansion |
| D-2 | Institution-specific web subdomains? | Post-MVP |
| D-3 | May platform staff ever access tenant content for support? Default: no | Phase 1 policy freeze |
| D-4 | Does Super Administrator mean platform operator or institution owner? Assumed platform operator | Phase 1 authorization |
| D-5 | Grade scale, pass mark, grade points, and rounding | Phase 3 grade release |
| D-6 | Chicago and Harvard citation variants | Phase 4 |
| D-7 | Retention, archive, and institution offboarding rules | Pilot |
| D-8 | Are name/email shared across institutions or stored per membership? | Phase 1 schema |
| D-9 | Hosting provider/region, email provider, and budget | Phase 1 deployment |
| D-10 | Are minors in scope? | Before pilot onboarding |
| D-11 | How does Absent affect final score: zero, excluded/reweighted, or manual decision? | Phase 3 grade finalization |
| D-12 | Who owns the product and approves scope changes? | Phase 0 |

### 15.3 Product and technical dependencies

| Capability | Depends on |
| --- | --- |
| AUTH | Tenant context, permissions, notifications/email, audit |
| ADMIN | AUTH; feeds CAL, LMS, TEACH, and RES |
| CAL | ADMIN structure, AUTH, jobs/notifications; supplies availability/appointments and derived-event interface |
| LMS | ADMIN classes/enrollment, AUTH, CAL event interface, files/notifications |
| TEACH | ADMIN allocation/enrollment, LMS scores/submissions, CAL sessions, audit/exports |
| RES | AUTH, ADMIN departments/lecturers, files, CAL availability/appointments, notifications |
| Release | All approved P0 modules, security/privacy review, operations and recovery |

## 16. Success metrics

Targets are proposals to validate with a pilot. The product owner must approve
measurement windows, denominators, and data collection before treating a
metric as a commitment.

| ID | Metric | Proposed target |
| --- | --- | --- |
| SM-1 | Institution creation to first published timetable | <60 minutes |
| SM-2 | Pilot lecturers active in a week | ≥70% by pilot week four |
| SM-3 | Enrolled students opening dashboard/class weekly | ≥75% |
| SM-4 | Published assignments with matching calendar deadline | 100% |
| SM-5 | Hard conflicts discovered after timetable publication | 0 |
| SM-6 | Median deadline-to-published-score time | Establish baseline; improve 25% |
| SM-7 | Invited researchers with project, five references, and bibliography | ≥50% |
| SM-8 | Generated citation values not present in reference records | 0 |
| SM-9 | Median review request-to-feedback time | <7 days |
| SM-10 | Confirmed cross-tenant exposure in tests/production | 0 |
| SM-11 | Monthly availability / 5xx rate | ≥99.5% / <1% |
| SM-12 | Approved P0 requirements accepted | 100% of protected core and all remaining approved P0s |
| SM-13 | Pilot users rating product 4/5 or higher | ≥70% of respondents |

## 17. Assumptions

These assumptions require confirmation; they are not approved requirements.

| ID | Assumption |
| --- | --- |
| A-1 | Delivery capacity is one to two full-stack developers; schedule depends on confirmation |
| A-2 | Research Supervisor is a Lecturer in the same institution; no external supervisors in MVP |
| A-3 | Researcher is a capability held by a Student or Lecturer |
| A-4 | Fees, admissions, hostel, and library circulation are outside MVP |
| A-5 | MVP language is English |
| A-6 | Multi-role user lands on most recently used role view |
| A-7 | Students are adults in tertiary education; no guardian access in MVP |
| A-8 | Account registration is invitation-only in MVP |
| A-9 | Super Administrator is a platform operator, not an institution owner |
| A-10 | Original week labels are not a committed schedule; phases in this document replace the inferred week mapping |

## 18. Glossary

| Term | Meaning |
| --- | --- |
| Institution / tenant | School, college, or university whose data is isolated |
| Membership | A user's link to one institution; carries roles and scoped profile |
| Role | Named set of permissions assigned through a membership |
| Permission | One allowed action from the platform catalog |
| Resource-level access | Additional record relationship such as assigned class or project |
| Academic session | Institution-defined academic year |
| Semester | Term within an academic session |
| Course | Catalog subject within an institution |
| Class | One course offering in a semester/section |
| Enrollment | Student's participation in a class |
| Assessment component | Weighted graded part of a class |
| Derived event | Calendar entry owned by another module/source record |
| Hard/soft conflict | Blocking scheduling conflict / warning requiring confirmation |
| Research project | Restricted workspace for a project team and supervisors |
| Reference | Structured bibliographic record from which citations are formatted |
| Verification state | Whether reference data is Imported, Confirmed, or Unconfirmed |
| CSL | Citation Style Language, format for citation-style definitions |
| RBAC | Role-based access control |
| RLS | PostgreSQL row-level security |
| Modular monolith | One deployable application split into modules with declared interfaces |
| Signed URL | Short-lived object-storage link issued after a permission check |
| Outbox | Database-backed record ensuring a committed change can enqueue a job |
