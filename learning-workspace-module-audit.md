# Learning Workspace Module Audit

## Scope

Target: Learning Workspace at `/app/academic/learning`.

Primary specification: [learning_module.md](/workspaces/schaid/learning_module.md)

Inspected:
- [Learning.tsx](/workspaces/schaid/src/pages/academic/Learning.tsx)
- [lmsTeach.ts](/workspaces/schaid/server/src/routes/lmsTeach.ts)
- [store.ts](/workspaces/schaid/server/src/store.ts)
- [schema.prisma](/workspaces/schaid/prisma/schema.prisma)
- [App.tsx](/workspaces/schaid/src/App.tsx)
- [Sidebar.tsx](/workspaces/schaid/src/components/layout/Sidebar.tsx)
- [api.ts](/workspaces/schaid/src/lib/api.ts)
- [schaid.test.ts](/workspaces/schaid/server/tests/schaid.test.ts)

## Architecture map

- React route: `/app/academic/learning`
- Shared layout/navigation: sidebar and permission-aware workspace navigation
- UI: eight local tabs for course information, syllabus/materials, study plan, assessments, quizzes, private notes, announcements, and discussions
- API: `/api/v1/lms/*`
- Shared teaching APIs: `/api/v1/teach/*`
- Shared server state: `SchaidStore.modules`, `lessons`, `materials`, `assignments`, `submissions`, `quizzes`, `quizAttempts`, `studentNotes`, `announcements`, `discussions`, and `cognitiveRoadmaps`
- Course discovery: `/admin/classes` and the existing class allocation/enrollment relationships
- Read-aloud implementation: browser text extraction plus `ReadAloudReader`
- Study scheduling: server-side pace engine and FSRS service

## Reusable implementations

- Existing JWT auth, tenant context, Zod validation, and standardized API errors
- Existing `assertClassAccess` helper for tenant, allocation, enrollment, and admin scope
- Existing in-memory route patterns for modules, lessons, materials, assignments, quizzes, notes, announcements, discussions, and roadmaps
- Existing Prisma LMS models for modules, lessons, progress, assignments, submissions, quizzes, attempts, notes, and announcements
- Existing foundation panels, tables, modals, badges, tabs, file inputs, notice state, and shared API client
- Existing `ReadAloudReader`, pace engine, FSRS engine, text extractor, and notification infrastructure

## Persistence findings

| Entity | Current storage | Restart persistence | Database model |
|---|---|---|---|
| Modules and lessons | `SchaidStore.modules/lessons` | No | `ClassModule`, `Lesson` exist |
| Learning materials | `SchaidStore.materials` with extracted text | No | Missing LMS material model |
| Material/lesson progress | `SchaidStore.materialProgress/lessonProgress` | No | `LessonProgress` exists; material model missing |
| Study roadmaps and cards | `SchaidStore.cognitiveRoadmaps` | No | Missing model |
| Discussions | `SchaidStore.discussions` | No | Missing model |
| Assignments/submissions | `SchaidStore.assignments/submissions` | No | `Assignment`, `Submission` exist |
| Quizzes/questions/attempts | `SchaidStore.quizzes/quizAttempts` | No | `Quiz`, `QuizQuestion`, `QuizAttempt` exist |
| Private notes | `SchaidStore.studentNotes` | No | `StudentNote` exists |
| Announcements | `SchaidStore.announcements` | No | `Announcement` exists |

The runtime API is a seeded in-memory store: `createApp()` defaults to `createSeededStore()`. Mutations and uploaded material state disappear after a server restart. Prisma models exist only as a migration target and are not used by the LMS routes.

## Authorization findings

- LMS routes require authentication and tenant context.
- `assertClassAccess` checks the institution, then lecturer allocation or enrolled membership; school/department admins receive scoped access.
- Lecturer-only mutation routes require `lms.manage`.
- Learner mutations require `lms.learn`.
- Private notes filter by institution, class, and `ownerUserId`.
- Assignment submission routes verify class enrollment and hide draft assignments.
- Quiz routes verify published status, class access, attempt ownership, and attempt limits.
- Material and discussion routes verify class access before reading or creating.
- Cross-tenant class and entity IDs are filtered by institution in the relevant routes.

## Risks and architectural problems

1. Critical: all LMS state is volatile in process memory.
2. Critical: uploaded material content, roadmaps, discussions, submissions, attempts, and private notes have no durable storage.
3. High: the LMS UI is role-aware mainly by permission-gated API behavior, not consistently by hidden controls.
4. High: the route inventory includes no edit/delete operations for modules, materials, assignments, announcements, discussions, notes, or quiz records, despite the LMS PRD requiring management workflows.
5. High: assignment submission stores only metadata for files; it does not store or authorize download of file bytes.
6. High: quiz starting is a working control, but timer expiration and final submission behavior need browser/server concurrency tests.
7. Medium: Promise.allSettled hides partial load failures but only reports the first rejected request.
8. Medium: module, assignment, quiz, announcement, discussion, and note lists have no pagination, sorting, filtering, or date-window controls.
9. Medium: no course description/objectives, instructor metadata, course activity timeline, or course listing/search is implemented inside this workspace.
10. Medium: no browser automation covers responsive behavior, console/network failures, or the full control inventory.

## Validation baseline

- Targeted API tests cover LMS material upload/progress, discussion, and draft lesson visibility.
- Existing API acceptance tests include selected LMS behaviors.
- No focused browser test suite currently exists for the Learning Workspace.
