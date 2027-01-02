# Learning Workspace Bug Report

## Critical

### LMS mutations are not durable

- **Location:** [store.ts](/workspaces/schaid/server/src/store.ts), [lmsTeach.ts](/workspaces/schaid/server/src/routes/lmsTeach.ts)
- **Expected:** Created modules, materials, assignments, submissions, quizzes, notes, discussions, announcements, progress, and roadmaps persist across refresh and server restart.
- **Actual:** Changes exist only in the `SchaidStore` process memory.
- **Root cause:** The routes mutate arrays directly; Prisma models are not used by this runtime.
- **Recommended fix:** Reuse and extend existing Prisma models and add repository operations for every LMS entity.

### Assignment files are metadata-only

- **Location:** [Learning.tsx](/workspaces/schaid/src/pages/academic/Learning.tsx), [lmsTeach.ts](/workspaces/schaid/server/src/routes/lmsTeach.ts)
- **Expected:** The uploaded file is stored and authorized download/preview is available.
- **Actual:** The submission API accepts `fileName`, `mimeType`, and `sizeBytes`, but no file bytes or signed resource.
- **Root cause:** No LMS file persistence or signed upload/download model.
- **Recommended fix:** Reuse the shared file infrastructure or add an LMS file relation with tenant/user/resource authorization.

### Quiz attempt lifecycle starts only during submission

- **Location:** [Learning.tsx](/workspaces/schaid/src/pages/academic/Learning.tsx), [lmsTeach.ts](/workspaces/schaid/server/src/routes/lmsTeach.ts)
- **Expected:** Starting a quiz creates a timed attempt and persists answers as the learner progresses.
- **Actual:** `startQuiz` only changes UI state. The attempt is created only when the learner submits, and answers are saved in React state until then.
- **Root cause:** Client lifecycle is disconnected from the server attempt lifecycle.
- **Recommended fix:** Call the attempt endpoint in `startQuiz`, persist answers, restore active attempts, enforce expiry, and prevent duplicate submission.

## High

### Missing edit/delete and lifecycle controls

- **Location:** [Learning.tsx](/workspaces/schaid/src/pages/academic/Learning.tsx)
- **Expected:** Managers can edit/archive/delete relevant LMS entities and learners can edit/delete their own private notes or resubmit where allowed.
- **Actual:** The UI exposes create/add actions but no general edit/delete/archive controls.
- **Root cause:** Route/UI surface is incomplete.
- **Recommended fix:** Add scoped update/delete endpoints and confirmations, preserving existing create behavior.

### Material upload uses browser-side base64

- **Location:** [Learning.tsx](/workspaces/schaid/src/pages/academic/Learning.tsx), [lmsTeach.ts](/workspaces/schaid/server/src/routes/lmsTeach.ts)
- **Expected:** Files upload with progress, size/type limits, MIME validation, and durable storage.
- **Actual:** Files are converted to base64, sent in JSON, and held in memory.
- **Root cause:** No multipart upload or file repository integration.
- **Recommended fix:** Add streamed/multipart upload, limits, malware/type validation, and authorized signed access.

### Partial role-specific UI exposure

- **Location:** [Learning.tsx](/workspaces/schaid/src/pages/academic/Learning.tsx)
- **Expected:** Students should not see management-only create/publish controls.
- **Actual:** Module, material, assignment, and announcement actions are rendered broadly and may rely only on API permission rejection.
- **Root cause:** UI does not consistently derive controls from authenticated permissions/role.
- **Recommended fix:** Centralize capability flags and hide/disable management controls for unauthorized users.

### Partial-loading UX

- **Location:** [Learning.tsx](/workspaces/schaid/src/pages/academic/Learning.tsx)
- **Expected:** Separate loading, success, empty, and error states for each content request.
- **Actual:** Most tab data starts empty, all requests settle together, and one generic rejected request is reported.
- **Root cause:** Promise.allSettled and shared notice state.
- **Recommended fix:** Use per-resource loading/error state and retry controls.

## Medium

### Missing list controls

- **Location:** Tabs for assignments, quizzes, discussions, announcements, notes, and modules
- **Expected:** Pagination, sorting, filtering, search, and date windows for usable course content.
- **Actual:** Entire arrays are mapped locally with no list controls.
- **Root cause:** APIs return unbounded arrays and UI lacks list state.
- **Recommended fix:** Add server pagination/filter parameters and local control surfaces.

### Missing course overview fields

- **Location:** Course Info tab
- **Expected:** Instructor, description, objectives, enrollment, and activity information.
- **Actual:** Displays code, department, credits/semester, and a placeholder instructor.
- **Root cause:** UI types omit course metadata and lecturer allocation details.
- **Recommended fix:** Add canonical course class detail endpoints and reuse course enrollment data.

### Disconnected LMS persistence models

- **Location:** [schema.prisma](/workspaces/schaid/prisma/schema.prisma)
- **Expected:** Runtime entities use their Prisma models and migrations.
- **Actual:** Prisma defines many LMS entities but routes never query Prisma.
- **Root cause:** MVP implementation remains in-memory.
- **Recommended fix:** Migrate in a bounded phase, preserving seed compatibility and avoiding duplicate models.

## Test findings

- `schaid.test.ts` has targeted acceptance coverage for draft lesson visibility and material/discussion behavior.
- No LMS coverage was found for assignment resubmission receipts, quiz expiry/double submission, private-note cross-user isolation, roadmap ownership, announcement permissions, or server restart persistence.
- No browser automation was found for the Learning Workspace control inventory.
