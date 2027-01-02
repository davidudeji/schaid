# Learning Workspace Implementation Plan

This plan starts after the audit gate and is not implemented feature completion.

## P0 — Security and persistence

1. Add a Prisma-backed LMS repository and migrate existing module, lesson, assignment, submission, quiz, attempt, note, and announcement mutations.
2. Add missing LMS models only where no existing model is suitable: course materials, material progress, study roadmaps, roadmap nodes/cards, discussions, and perhaps uploaded resources.
3. Reuse and extend existing file infrastructure for material and assignment files; never store raw credentials or file secrets in the client.
4. Add institution ownership and cascade constraints to every LMS child entity.
5. Add uniqueness constraints for lesson membership progress, material progress, submission versions, and quiz attempt ownership.
6. Add restart-persistence and cross-tenant integration tests before exposing production management workflows.

## P1 — Repair existing workflows

1. Add canonical course detail and lecturer metadata to the Course Info tab.
2. Centralize permission capabilities and hide or disable management controls for learners/viewers.
3. Add loading, submitting, success, empty, validation, retry, and error states to each resource.
4. Fix quiz lifecycle: start a server attempt, save answers incrementally, restore active attempts, enforce expiry, and prevent duplicate submit.
5. Add assignment file storage, signed/authorized access, resubmission receipts, and late-deadline handling.
6. Reload canonical resource lists after mutations rather than relying only on optimistic UI state.

## P2 — Existing data management

1. Add update/delete/archive endpoints for modules, lessons, materials, assignments, quizzes, announcements, and discussions.
2. Add private-note edit/delete and expected-version conflict handling.
3. Add destructive-action confirmation and appropriate role checks.
4. Add module ordering and lesson ordering controls.
5. Add material replacement/version support.
6. Add assignment status and deadline edit controls.

## P3 — List and navigation completeness

1. Add server pagination, sorting, search, and filtering to LMS lists.
2. Add course search and filtering; preserve selected course and active tab in route state.
3. Add course activity timeline and instructor/contact information.
4. Add announcement pin ordering and discussion replies/threading.
5. Add assignment submission grading/review views for lecturers.

## P4 — Study and assessment completeness

1. Complete roadmap regeneration and node/section editing.
2. Add quiz create/edit/publish/close workflows and question builder.
3. Add quiz attempt history, time remaining, auto-submit, and score review.
4. Add assignment rubric and grading state.
5. Add material and lesson progress rollups to the course overview.

## P5 — Quality and browser validation

1. Add API tests for every LMS mutation and role matrix.
2. Test institution/department/admin/lecturer/student/viewer/cross-tenant permissions.
3. Test duplicate submissions, quiz concurrency, late submissions, expired attempts, optimistic conflicts, network failures, and server restart.
4. Add browser tests for every inventoried control.
5. Test loading, empty, validation, confirmation, cancellation, responsive, keyboard, and console/network states.
6. Run targeted API tests, API build, web build, migrations, and relevant test suites.
7. Document remaining limitations in the implementation report.
