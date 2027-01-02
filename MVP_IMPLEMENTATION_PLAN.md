# Schaid MVP Implementation Plan

Status: Proposed for implementation  
Date: 2027-01-02  
Scope: Reduce the product to a usable, sellable MVP before expanding non-MVP ERP modules.

## 1. Outcome

Deliver a stable MVP for institution administration, academic structure,
teaching and learning, attendance, grades, identity, tenancy, and audit.

The implementation should:

- remove misleading placeholder modules from normal navigation;
- preserve only features backed by working API behavior;
- fix current API and domain-rule regressions;
- reduce navigation and bundle complexity;
- migrate personal tasks to the existing tenant-scoped API;
- improve the dashboard around real operational work;
- add frontend verification for role-based workflows;
- avoid implementation of explicit out-of-MVP features unless separately approved.

## 2. Observed repository findings

### Confirmed value modules

| Module | Current evidence | MVP disposition |
| --- | --- | --- |
| Authentication, institutions, memberships, roles | Express routes, Prisma-style domain seed store, permission middleware | P0 foundation |
| Academic structure | Courses, faculties, departments, programs, classes, enrolment routes | P0 |
| Teaching and learning | Modules, lessons, materials, assignments, submissions, quizzes, announcements | P0 |
| Attendance | Unified session, correction, reporting, geolocation, and manual-import workflows | P0, simplify scope |
| Grades | Assessment components, calculation, submissions, approvals, amendments | P0 after unresolved policy decisions |
| Research | Project, member, milestone, reference, bibliography workflows | P1 or pilot-dependent |
| Personal tasks | Both API and UI exist, but the UI uses browser storage | P1; migrate before promotion |
| Audit and notifications | Existing API/UI surfaces | P0/P1 supporting capabilities |

### Explicit out-of-MVP placeholder modules

The following modules are named outside MVP in `schaid_prd.md` and should not
be promoted to sellable features:

- admissions;
- HR and payroll;
- fees and invoicing;
- payments;
- expenses;
- inventory and assets;
- parent portal;
- the largely empty student portal.

Their current implementations contain static or empty datasets, disabled
actions, or no connected mutation flow.

## 3. Baseline verification

Observed on 2027-01-02:

- `npm run build` passes.
- Vite reports a 682.95 KB main JavaScript bundle and recommends code splitting.
- `npm run test:api` passes 13 of 16 tests and fails 3:
  1. Default-role access to `/api/v1/admin/courses` returns 404 instead of 200.
  2. Seeded HR attendance aggregation returns `LATE` where the test expects `PRESENT`.
  3. Geolocation for the seeded nearby coordinates is 102.1 m rather than the test's approximately 78 m.

Relevant files:

- `server/tests/schaid.test.ts`
- `server/src/routes/admin.ts`
- `server/src/routes/hrAttendance.ts`
- `server/src/domain/attendance.ts`
- `server/src/domain/geolocation.ts`
- `server/src/store.ts`

These are baseline defects. Any implementation work should preserve or improve
the passing tests and resolve these failures.

## 4. Architecture decisions

### AD-1: Keep the existing stack

Use the existing React 19, Vite, React Router, TypeScript, Express, Zod, and
tenant store patterns. Do not introduce a framework or persistence migration
without a separate architecture decision.

### AD-2: Navigation follows product readiness

The sidebar should be generated from role and permission state, but entries
for MVP features must be hidden unless the feature has a complete server-backed
workflow.

### AD-3: Out-of-MVP modules are hidden, not implemented

Do not spend implementation time completing static ERP screens unless a client
has approved an ERP expansion. Hide their routes and navigation for MVP users
or return an explicit unavailable state only if existing links require a
transition period.

### AD-4: Personal tasks use the API

The existing `server/src/routes/personalTasks.ts` route is tenant-scoped and
owner-scoped. The Tasks UI should stop using `localStorage` as its source of
truth and use TanStack Query or the existing API utility consistently.

### AD-5: Route-level code splitting

Lazy-load route modules to reduce initial JavaScript. Keep shared layout and
authentication code outside lazy route boundaries.

### AD-6: Domain decisions require product approval

Do not silently resolve grade Absent behavior or select a citation style.
Implementation remains blocked on the unresolved decisions identified in
`schaid_prd.md`, particularly D-5, D-6, D-11, D-12, and other blocking decisions.

## 5. Implementation phases

## Phase 0: Baseline and scope control

### Objective

Make the MVP state observable and eliminate misleading navigation.

### Implementation ownership

- **Orchestrator:** integration and final scope.
- **Backend/API:** route and regression defects.
- **UI:** navigation and unavailable-module treatment.
- **Tester:** baseline test execution and frontend test setup.
- **Docs:** implementation status and route documentation.

### Changes

1. Fix `/api/v1/admin/courses` default-user behavior.
2. Diagnose and repair the HR attendance aggregation expectation.
3. Confirm whether the geolocation test coordinate expectation or implementation
   formula is incorrect; keep WGS-84 Haversine behavior and repair only the
   defect proven by a corrected fixture or requirement.
4. Remove out-of-MVP entries from the primary sidebar.
5. Keep direct routes guarded or redirect to a clear unavailable/workspace
   state until those modules are product-approved.
6. Add route-based lazy loading with a loading state.

### Acceptance criteria

- `npm run test:api` passes.
- `npm run build` passes.
- The navigation contains no action for a module that has no real mutation/API
  workflow.
- Direct requests to hidden placeholder routes do not present them as usable
  paid capabilities.
- Initial route bundle is smaller; verify the production bundle output.

### Primary files

- `src/App.tsx`
- `src/components/layout/Sidebar.tsx`
- `server/src/routes/admin.ts`
- `server/src/routes/hrAttendance.ts`
- `server/src/domain/attendance.ts`
- `server/src/domain/geolocation.ts`
- `server/src/store.ts`
- `server/tests/schaid.test.ts`

## Phase 1: Protect core MVP workflows

### Objective

Complete the institution-to-class-to-learning-to-attendance-to-grade journey.

### Implementation ownership

- **Database/Backend:** only persistence or domain defects found during tracing.
- **API:** route contracts and validation.
- **UI:** role-specific workflows and states.
- **Tester:** acceptance coverage.
- **Security:** authorization and tenant isolation.

### Workstreams

#### Identity and institution setup

Validate:

- invitation and account setup;
- membership and institution switching;
- role and permission visibility;
- active institution context;
- server-side permission and tenant checks.

Relevant files:

- `server/src/routes/auth.ts`
- `server/src/context.ts`
- `src/lib/auth.tsx`
- `src/pages/FoundationAuth.tsx`
- `src/pages/PlatformInstitutions.tsx`

#### Academic structure and courses

Validate:

- institution, faculty, department, program, and course setup;
- class creation and lecturer allocation;
- enrollment and prerequisite behavior;
- timetable conflict handling;
- course deletion and dependent-record protection.

Relevant files:

- `src/pages/academic/AcademicStructure.tsx`
- `src/pages/academic/Courses.tsx`
- `src/pages/academic/CourseRegistration.tsx`
- `server/src/routes/admin.ts`
- `server/src/routes/academic.ts`

#### Learning

Validate:

- modules and lesson navigation;
- materials and file access;
- assignments and submissions;
- quizzes;
- announcements;
- progress;
- lecturer versus student visibility.

Relevant files:

- `src/pages/academic/Learning.tsx`
- `server/src/routes/lmsTeach.ts`
- `server/src/domain/textExtractor.ts`

#### Attendance

Keep the unified attendance workflow, but separate staff and student products
only in presentation and permission behavior. Do not maintain parallel
implementations where the core data and rules are shared.

Relevant files:

- `src/pages/attendance/UnifiedAttendance.tsx`
- `src/pages/attendance/*.tsx`
- `server/src/routes/attendance.ts`
- `server/src/routes/manualAttendance.ts`
- `server/src/routes/hrAttendance.ts`
- `server/src/domain/attendanceCalc.ts`
- `server/src/domain/geolocation.ts`

#### Grades

Do not enable complete grade finalization until D-5 and D-11 have approved
values for grade scale, pass mark, rounding, and Absent treatment.

Relevant files:

- `src/pages/academic/Grades.tsx`
- `src/pages/academic/GradeApprovals.tsx`
- `server/src/routes/academic.ts`
- `server/src/domain/rules.ts`

### Acceptance criteria

- A school admin can establish a usable institution and academic structure.
- A lecturer can manage an allocated class and publish learning activity.
- A student can view or submit approved learning work.
- Attendance supports the smallest approved student and staff workflows.
- Grade results remain blocked or unresolved under the configured policy.
- Cross-tenant and cross-role access is denied by server middleware and resource checks.
- Loading, empty, permission-denied, success, and error states are present.

## Phase 2: Operational dashboard and tasks

### Objective

Give each role a useful start page and maintain tasks across sessions.

### UI work

Replace broad role descriptions with role-specific operational sections:

- school admin: pending approvals, enrolment needs, attendance exceptions,
  semester setup;
- department admin: allocated department activity and approvals;
- lecturer: course deadlines, submissions, grade submissions, attendance;
- student: assignments, sessions, attendance, results;
- research role: project milestones and follow-ups.

### Tasks API migration

- `src/pages/tasks/Tasks.tsx`
- `src/pages/tasks/taskStore.ts`
- `src/pages/tasks/types.ts`
- `server/src/routes/personalTasks.ts`

Requirements:

- remove `localStorage` as the source of truth;
- preserve optimistic UI only if server failures are rolled back visibly;
- maintain tenant and owner scoping;
- prevent duplicate task creation during submission;
- preserve search, filters, boards, and detail editing;
- add empty and failure states.

### Acceptance criteria

- Tasks persist across devices and sessions for the same user and tenant.
- The dashboard contains real links and counts or explicit unavailable states.
- Every card action resolves to an implemented route.
- Mobile navigation preserves the highest-value workflows.

## Phase 3: Verification and hardening

### Automated verification

Minimum existing commands:

```bash
npm run build
npm run build:api
npm run test:api
```

Add a frontend test runner only after agreeing whether this is part of MVP scope.
Prefer React Testing Library or Playwright already installed elsewhere in the
team; do not add a framework solely to satisfy a documentation plan.

Required test groups:

1. Authentication and institution switching.
2. Role navigation and permission visibility.
3. Cross-tenant resource denial.
4. Lecturer course and learning workflows.
5. Student course and submission workflows.
6. Attendance session and correction workflows.
7. Grade calculation and unresolved-Absent behavior.
8. Task CRUD and tenant/owner isolation.
9. Mobile navigation and keyboard access.

### Security review

Review:

- authentication and refresh-token handling;
- route authorization;
- tenant ownership checks;
- resource relationship checks;
- file download authorization;
- signed URL expiry;
- CSV formula neutralization;
- geolocation trust and accuracy;
- audit coverage for sensitive overrides;
- secrets and error payload exposure.

### Code review

Review:

- diff scope;
- duplicate routes;
- shared data contracts;
- loading/error/race conditions;
- inaccessible interactions;
- bundle split behavior;
- API pagination and validation;
- migration and rollback needs.

## Phase 4: Pilot readiness

Before release:

- confirm a pilot institution;
- confirm product owner and scope approver;
- resolve blocking product decisions;
- document environment variables using safe placeholders;
- verify migration and rollback process;
- define support ownership;
- define monitoring and audit review;
- run a full MVP smoke test with all seed roles;
- obtain explicit approval for any production migration or deployment.

## 6. Specialist task briefs

### Brief 1: Fix baseline API failures

**Agent:** Backend/API  
**In scope:** exact route/domain/test files listed in Phase 0.  
**Out of scope:** unrelated product modules or architecture changes.  
**Acceptance:** all baseline API tests pass and no existing passing test fails.  
**Verification:** `npm run test:api`

### Brief 2: Reduce navigation and implement route splitting

**Agent:** UI  
**In scope:** `src/App.tsx`, `src/components/layout/Sidebar.tsx`, and route
entry imports.  
**Out of scope:** implementing out-of-MVP ERP screens.  
**Acceptance:** only implemented and approved MVP routes are primary
navigation destinations. Direct placeholders are unavailable or removed.

### Brief 3: Move tasks to server-backed state

**Agent:** API + UI with a shared contract  
**In scope:** personal tasks route/client/store/UI.  
**Out of scope:** replacing the task product with a third-party implementation.  
**Acceptance:** task CRUD persists through the API and respects tenant/owner scope.

### Brief 4: Replace dashboard shortcuts

**Agent:** UI  
**In scope:** `src/pages/Dashboard.tsx`, supporting API counts, and exact
components used by role workflows.  
**Out of scope:** new analytics or unrelated reporting services.  
**Acceptance:** each role sees real operational actions and no dead action.

### Brief 5: Add core frontend verification

**Agent:** Tester  
**In scope:** a minimal test setup and core role workflows.  
**Out of scope:** visual snapshot coverage for every page.  
**Acceptance:** critical login, navigation, task, attendance, and course journeys
pass.

## 7. File ownership summary

| Area | Owner | Exact files/directories |
| --- | --- | --- |
| Auth and tenancy | API/Backend | `server/src/routes/auth.ts`, `server/src/context.ts`, `src/lib/auth.tsx` |
| Academic/admin | API/Backend/UI | `server/src/routes/admin.ts`, `server/src/routes/academic.ts`, `src/pages/academic/` |
| LMS | API/Backend/UI | `server/src/routes/lmsTeach.ts`, `src/pages/academic/Learning.tsx` |
| Attendance | Backend/API/UI | `server/src/routes/attendance.ts`, `server/src/routes/manualAttendance.ts`, `src/pages/attendance/` |
| Tasks | API/UI | `server/src/routes/personalTasks.ts`, `src/pages/tasks/` |
| Navigation | UI | `src/App.tsx`, `src/components/layout/` |
| Tests | Tester | `server/tests/schaid.test.ts` and future frontend test directories |
| Documentation | Docs | this document and relevant user/developer docs |

## 8. Risks and approvals

### Blocking approvals

- Product owner and MVP scope approval.
- Grade scale, pass mark, rounding, and Absent rule.
- Citation style decision if research is included.
- Student age/privacy and data-retention requirements.
- Pilot institution and hosting region.

### Technical risks

- The Prisma schema and actual runtime store may represent different maturity
  levels; persistence behavior must be confirmed before migration work.
- Large route modules can hide contract and authorization defects.
- Local-storage tasks may be used by existing users; migration requires a
  backward-compatible one-time import or explicit reset policy.
- Attendance and geolocation rules need fixture validation and legal/policy
  review.
- Hiding routes can break bookmarked URLs; add redirects or unavailable states
  temporarily if needed.

## 9. Definition of done

The MVP implementation is complete when:

- the baseline test failures are fixed;
- out-of-MVP modules are hidden or clearly unavailable;
- the core role journeys pass;
- tenant and authorization checks pass independent review;
- the API build and client build pass;
- relevant tests pass;
- no unresolved critical or high security findings remain;
- the dashboard and navigation reflect implemented capabilities;
- tasks persist through the API;
- product decisions remain explicit and gated;
- no production migration or deployment occurs without approval.
