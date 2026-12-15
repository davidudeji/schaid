# Schaid Phase 1 Spec: Foundation, Tenancy, Authentication (PRD Weeks 1 and 2)

Build target: a working multi-tenant skeleton where a person can be invited, log in, switch institution and be authorized by role, with every later module able to plug into it.
Source of truth: the Schaid PRD. Requirement IDs below match the PRD. Where this file and the PRD differ, ask; do not guess.

## 0. Standing rules (apply to every phase)

- Stack: Angular (standalone components, Signals, Router, Reactive Forms), Node.js + Express + TypeScript (strict), REST under `/api/v1`, PostgreSQL + Prisma, Zod, Docker, Redis (job queue and rate limiting only), cloud object storage.
- Architecture: modular monolith. Code lives in `apps/api/src/modules/<module>/`. A module exposes a service interface in its `index.ts`; other modules import only that. A lint rule must reject imports of another module's internals. No microservices.
- Tenancy: every tenant-owned table has `institution_id`. All data access goes through the tenant-scoped data layer. Clients never send an institution id for data operations. A record from another institution returns 404, identical to a missing record.
- Authorization: deny by default. Every route declares the permission it needs; a route without a declaration fails a startup check. Resource-level checks (allocated lecturer, enrolled student, project member, assigned supervisor) run in the service layer. Frontend hiding is never the control.
- Validation: Zod on every body, query and param. Same error codes drive Angular form messages.
- Errors: one envelope `{ error: { code, message, details: [{ field, code, message }], requestId } }`. Statuses: 400 validation, 401, 403, 404 (also cross-tenant), 409 version conflict, 422 business rule, 429. No stack traces to clients.
- Lists: paginated, default 25, max 100; cursor pagination for notifications and audit.
- Time: store UTC; institution has an IANA time zone; calendar-day fields are interpreted in it.
- Audit: sensitive changes write an append-only AuditLog row in the same transaction.
- Tests: unit tests for business rules, integration tests against real PostgreSQL in containers, a cross-tenant test for every tenant-scoped endpoint, Playwright E2E for the phase's journeys. Every acceptance criterion below becomes an automated test.
- Do not invent business rules. Anything marked OPEN is implemented as a configurable setting with the stated default and a code comment `// OPEN D-x`.
- Out of scope for the whole MVP: payroll and accounting, real-time co-editing, native mobile apps, billing, plagiarism checks, paper discovery, complex analytics, SMS, SSO.

## 1. Scope of this phase

Build: monorepo and tooling; Docker and CI; API skeleton; tenant request context; tenant-scoped data layer; row-level security spike; auth; memberships and roles; permission catalog; invitations; institution onboarding by a Super Administrator; password reset; sessions; audit log; notification and job skeleton; file service skeleton; Angular shell with guards; user preferences.
Do not build academic structure, calendar, learning, teaching or research.

Requirements: AUTH-001 to AUTH-007, AUTH-009 to AUTH-013; TEN-001 to TEN-005, TEN-006 (conditional), TEN-008, TEN-009, TEN-010; SYS-001 to SYS-003 (skeleton), SYS-004 and SYS-005 (adapter only), SYS-008, SYS-009, SYS-012 to SYS-014, SYS-016.
P1, not now: AUTH-008 configurable role permissions UI, AUTH-014 self-registration, session list UI, email categories, dark theme.

## 2. Repository layout

```
schaid/
  apps/api/src/{modules,platform,main.ts}   # platform = request context, tenant data layer, errors, jobs, files, audit
  apps/api/prisma/{schema.prisma,migrations,seed.ts}
  apps/web/src/app/{core,shared,features}    # features per module, lazy-loaded routes
  packages/contracts/                         # shared Zod schemas, error codes, permission codes
  docker-compose.yml  (api, worker, postgres, redis, object-store emulator, mail catcher, clamav)
  .github/workflows/ci.yml                    # lint, typecheck, unit, integration, e2e
```

Modules created this phase: `auth`, `institutions`, `memberships` (roles and permissions), `audit`, `notifications`, `files` (skeleton), `preferences`.
The API and the worker are the same code base started with different entry points.

## 3. Data model (conceptual; write the Prisma schema)

| Entity | Tenant | Fields and constraints |
| --- | --- | --- |
| User | no | id, email (lowercase, unique, max 254), passwordHash, fullName, phone?, avatarFileId?, status (Active, Disabled), isPlatformAdmin (bool, the Super Administrator), timeZone?, dateFormat?, createdAt |
| Institution | no | id, name, shortCode (unique, immutable, 3 to 12 letters or digits), timeZone (IANA), country, logoFileId?, status (Pending, Active, Suspended, Archived), settings (JSON, validated by Zod) |
| Membership | yes | id, userId, institutionId, status (Invited, Active, Inactive, Expired). Unique (userId, institutionId) |
| Role | yes | id, institutionId, key (SCHOOL_ADMIN, DEPARTMENT_ADMIN, LECTURER, STUDENT, RESEARCH_SUPERVISOR, RESEARCHER), name, isSystem. Created per institution from templates at onboarding |
| Permission | no | code (unique), description. Seeded from `packages/contracts` |
| RolePermission | yes | roleId, permissionCode. Unique pair |
| MembershipRole | yes | membershipId, roleId, scopeDepartmentId? (used from Phase 2). Unique (membershipId, roleId, scopeDepartmentId) |
| Invitation | yes | id, institutionId, email, roleKeys[], tokenHash, expiresAt (7 days), usedAt?, invitedBy |
| RefreshToken | no | id, userId, familyId, tokenHash, expiresAt, revokedAt?, institutionId (active), userAgent, ip |
| PasswordResetToken | no | id, userId, tokenHash, expiresAt (30 min), usedAt? |
| AuditLog | yes | id, institutionId?, actorUserId, action, entityType, entityId, before (JSON), after (JSON), requestId, ip, createdAt. Append-only: no update or delete grants for the app role |
| Notification | yes | id, institutionId, recipientMembershipId, type, title, body, link, readAt?, createdAt |
| OutboxJob | yes | id, institutionId, type, payload (JSON, includes institutionId and actorUserId), runAt, attempts, status, lastError |
| File | yes | id, institutionId, ownerType, ownerId, storageKey (starts `tenants/<institutionId>/`), originalName, contentType, size, checksum, status (Uploaded, Scanning, Available, Rejected, Deleted), version |

Composite foreign keys: child tables reference parents by (id, institutionId) so a row cannot point across tenants.

## 4. Permission catalog (seed now; later phases add codes)

Seed these codes in `packages/contracts` and map them to roles with a seed function used at institution onboarding. Later phases add their own codes and mappings in their migrations.

| Role | Default permissions this phase |
| --- | --- |
| SCHOOL_ADMIN | `institution.settings.manage`, `user.invite`, `membership.read`, `membership.manage`, `role.assign`, `audit.read` |
| DEPARTMENT_ADMIN | `membership.read` (own departments from Phase 2) |
| LECTURER, STUDENT, RESEARCH_SUPERVISOR, RESEARCHER | `profile.manage.own` |
| Platform admin (flag on User, not a Role) | `platform.institution.create`, `platform.institution.suspend`, `platform.institution.read`. No access to tenant content |

Effective permissions = union over all roles of the active Membership (AUTH-006). Cache nothing longer than the access-token lifetime.

## 5. API (all under /api/v1)

| Method and path | Permission | Notes |
| --- | --- | --- |
| POST /auth/login | public, rate limited | Returns access token (15 min) and the user's Memberships; sets refresh cookie (HttpOnly, Secure, SameSite). 5 failures in 15 minutes lock login for 15 minutes with a generic message |
| POST /auth/select-institution | authenticated | Body `{ institutionId }`. Validates an Active Membership; returns a new access token carrying the active institution |
| POST /auth/refresh | cookie | Rotates the refresh token. Reuse of a rotated token revokes the whole family |
| POST /auth/logout | authenticated | Revokes the current refresh token |
| POST /auth/invitations/accept | public | Body `{ token, fullName, password }`. Creates the account or links the existing one; creates an Active Membership with the invited roles |
| POST /auth/password-reset/request | public, rate limited | Always responds identically |
| POST /auth/password-reset/confirm | public | Single-use token; ends all other sessions |
| GET, PATCH /me | authenticated | Profile: fullName, phone, avatar, preferred name, timeZone, dateFormat. Email change is P1 |
| GET /me/memberships | authenticated | The user's institutions and roles |
| POST /platform/institutions | platform.institution.create | Creates Pending institution, seeds roles and permissions, invites the first SCHOOL_ADMIN. TEN-001 |
| POST /platform/institutions/:id/suspend, /reactivate | platform.institution.suspend | AUTH-010 |
| GET /platform/institutions | platform.institution.read | Metadata only |
| POST /invitations | user.invite | Body `{ email, roleKeys[] }` |
| GET /memberships; PATCH /memberships/:id | membership.read, membership.manage | Roles, status. Version field for conflict detection (409) |
| PUT /memberships/:id/roles | role.assign | Replace roles |
| GET /audit-logs | audit.read | Cursor pagination, filters by actor, entity, action, date |
| GET /notifications; POST /notifications/:id/read | authenticated | Own only |
| GET /health, /ready | public | |

Validation rules: email valid, max 254, lowercase; password at least 12 characters and not in a common-password list; fullName 1 to 100; invitation token single-use and bound to one email and one institution; shortCode 3 to 12 letters or digits, unique across the platform.

## 6. Business rules to implement

- One account per email; at most one Membership per user per institution (BR-01).
- Roles belong to Memberships; effective permissions are the union (BR-02).
- Check order on every request: tenant, Membership active, role permission, resource relationship (BR-03).
- An institution always has at least one active SCHOOL_ADMIN; deactivating or de-roling the last one is refused with 422 (BR-04).
- Deactivating a Membership revokes its refresh tokens for that institution (AUTH-009).
- Inviting an email that already has an account links it; no second account.
- Institution lifecycle: Pending becomes Active when the first admin accepts; Active and Suspended switch both ways; suspended institutions refuse all logins and API calls with a clear message.
- The Super Administrator cannot read tenant academic data. OPEN D-3 (support access), D-4 (meaning of Super Administrator): implement the platform flag as assumed in A-9.
- OPEN D-1 (self-registration) default: invitation only. OPEN D-8 (names shared across institutions): store name on User for now.

## 7. Platform pieces to build

1. Request context in async local storage: user id, institution id, membership id, permissions, request id. Data access without it throws.
2. Tenant-scoped data layer as a Prisma client extension: adds `institutionId` to every read, update and delete, sets it on create, rejects raw SQL outside one reviewed module.
3. RLS spike (TEN-006): enable row-level security on a sample table using a per-transaction setting for the institution, connect as a non-owner role, and prove it works with Prisma and the connection pool. Write the result in `docs/decisions/rls.md`. If it works, apply to all tenant tables as they are created. If not, keep application scoping and the cross-tenant test matrix as the control.
4. Cross-tenant test harness: seed two institutions, then a generic suite that calls every registered tenant route with a token from institution B against ids from A and expects 404 or 403 with no data. New routes register automatically; CI fails if a route is not covered.
5. Permission guard and route declaration registry.
6. Error handler and Zod middleware implementing the envelope; pagination helper.
7. Outbox plus worker: jobs carry institutionId and actorUserId; the worker restores context and rejects jobs without them; 3 retries with exponential backoff; failures logged.
8. Email through a provider interface with an SMTP implementation and a mail catcher in development. Templates: invitation, password reset.
9. File service skeleton: storage adapter (S3-compatible), key builder that always prefixes `tenants/<institutionId>/`, signed URL issuer (5 minutes) behind a permission check. The upload, scan and download flow is completed in Phase 2.
10. Audit service called by modules; log auth events, role and membership changes, institution lifecycle changes.
11. Notification service: create in-app notifications, list and mark read; used by later phases.
12. Preferences: per-user time zone, date format, default institution; language is English only.

## 8. Frontend (Angular)

- Shell: sidebar (bottom bar on phones), top bar with institution switcher (only with two or more Memberships), notification bell, profile menu, breadcrumbs. Active institution name and logo always visible.
- Core services: auth store with Signals, token handling and silent refresh, HTTP interceptor mapping the error envelope to field errors, route guards by permission, institution switch that clears cached tenant state.
- Screens: login, accept invitation, request and confirm password reset, choose institution, profile and preferences, People (list memberships, invite, edit roles, deactivate; School Admin), Audit log (School Admin), Platform institutions (Super Administrator: create, suspend), notifications list.
- Role-aware navigation per the PRD section 10.3; empty, loading, error and confirmation states on every screen; WCAG 2.1 AA basics (labels, focus, keyboard, contrast).
- Dashboards in this phase are placeholders per role; real widgets arrive with each module.

## 9. Ordered task list

1. Monorepo, Docker Compose, CI, lint rules (module boundaries), strict TypeScript.
2. Prisma schema for section 3, migrations, seed (permissions, role templates, two test tenants, one platform admin).
3. Request context, data layer, error envelope, Zod middleware, pagination, health endpoints.
4. RLS spike and decision record.
5. Auth: password hashing (Argon2id), login, lockout, tokens, refresh rotation, logout.
6. Outbox, worker, email, invitation and reset flows.
7. Institutions and platform endpoints; membership and role endpoints; last-admin rule.
8. Audit and notification services and endpoints.
9. Cross-tenant harness wired into CI.
10. Angular shell, auth screens, People, Audit, Platform screens.
11. E2E: invite to login to switch institution; role refusal.
12. Gate review.

## 10. Acceptance criteria (each becomes a test)

| ID | Given | When | Then |
| --- | --- | --- | --- |
| AC-AUTH-001 | A valid unexpired invitation for a new email | Invitee submits a valid name and 12-character password | Account and Active Membership exist, token consumed, invitee logged in |
| AC-AUTH-002 | An invitation older than 7 days or used | Link opened | "Link no longer valid"; nothing created |
| AC-AUTH-003 | An 11-character password | Submitted at registration or reset | Rejected with a field error naming the 12-character minimum |
| AC-AUTH-004 | 5 failed logins in 15 minutes | Sixth attempt with the correct password within the lock period | Refused with a generic message |
| AC-AUTH-005 | A reset request for a missing and for an existing email | Both submitted | Identical responses |
| AC-AUTH-006 | A used reset link | Used again | Refused; first reset ended other sessions |
| AC-AUTH-007 | Memberships in institutions A and B | Log in, switch to B | Only B data; an A record returns 404 |
| AC-AUTH-008 | A user with two roles | Opens the app | Union of features; an API call needing neither role returns 403 |
| AC-AUTH-009 | A deactivated Membership with open sessions | Deactivated | Refresh tokens revoked; next request returns 401 or 403 within the token lifetime |
| AC-AUTH-010 | One active School Administrator | Someone deactivates them or removes the role | Refused with the rule named |
| AC-AUTH-011 | A Student token | Calls an admin-only endpoint with a valid id | 403, nothing changes |
| AC-TEN-001 | Records in A, token from B | B reads, edits or deletes A records on every tenant endpoint | 404 and no A data in any response or error |
| AC-TEN-002 | A create body containing another institution's id | Submitted | Id ignored or rejected; created in caller's institution |
| AC-TEN-004 | A job with no institution id | Worker receives it | Rejected and logged; no data touched |
| AC-TEN-005 | A suspended institution | Any of its users calls the API | Refused with a suspension message; data unchanged |
| AC-SYS-001 | Email provider down | A user is invited | Invitation saved, success shown, job retried 3 times, failure visible to operators |
| AC-SYS-005 | Any invalid request | Sent | Standard error envelope with request id and field details; no stack trace |

## 11. Exit gate

Two test tenants cannot read each other's data through the data layer, API or worker; RLS decision recorded; a person can be invited, log in, switch institution and be refused by role; a Super Administrator can onboard an institution; CI is green including the cross-tenant harness. Handoff: list of exported service interfaces and permission codes for Phase 2.
