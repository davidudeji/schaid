# Module Audit and Implementation Specification

## Module Selection

Set the target module before starting the audit:

```yaml
module_name: "attendance"
module_slug: "attendance"
module_route: "/app/attendance"
primary_spec: "attendance.md and manual attendance.md"
```



The values in `Module Selection` replace the placeholders below and determine the audit filenames:

- `learning workspace` — human-readable module name
- `module_slug` — filename and route-identifier prefix
- `module_route` — exact route or routes to audit
- `primary_spec` — optional path to the module PRD or implementation specification


## Purpose

Use this specification to audit an existing Schaid module before making feature changes. Set `module_name`, `module_slug`, `module_route`, and `primary_spec` at the top before discovery.

Example modules include Research Management, Learning Workspace, Courses, Attendance, Grades, Administration, Tasks, Finance, and Human Resources.

**Do not begin implementation before the audit, findings, and implementation plan are reviewed.**

## Inputs

- Primary PRD or module specification: `<MODULE_SPEC_PATH>`
- Target module name: `<MODULE_NAME>`
- Target route(s): `<MODULE_ROUTE>`
- Relevant repository instructions: root `AGENTS.md`, nested instruction files, and package scripts

## Mandatory Discovery

1. Inspect the project structure and module architecture.
2. Inspect every existing page, component, tab, modal, form, route, service, API endpoint, store, and database model for the selected module.
3. Inspect shared authentication, authorization, tenant, navigation, design-system, upload, notification, and state-management implementations.
4. Identify reusable components and services that already implement the required behavior.
5. Identify duplicated models, routes, components, and domain logic.
6. Verify whether module data is in memory, persisted, cached, or dependent on external services.
7. Verify institution/tenant isolation, role permissions, owner permissions, and private data boundaries.

## Interactive Control Audit

Inventory every visible control, including:

- Buttons
- Links
- Tabs
- Dropdowns
- Selects
- Inputs
- Textareas
- Checkboxes
- Radio controls
- Menus
- Modals
- Table actions
- Pagination
- Sort and filter controls
- Search fields
- Upload controls
- Destructive actions

For every control, record:

| Field | Required detail |
|---|---|
| Page | Exact page or view |
| Component | Component name and file |
| Control | Visible label or accessible name |
| Expected action | Complete intended behavior |
| Actual behaviour | Observed behavior, including failures |
| Root cause | Missing handler, broken state, API mismatch, permission issue, or persistence defect |
| Backend dependency | API, store, database, or external service |
| Status | Working, partial, broken, missing, or not applicable |
| Priority | Critical, high, medium, or low |
| Recommended fix | Scoped repair or implementation step |

Do not mark a control as working because it responds visually. It is working only when the intended action completes, persists the correct state, and presents correct loading, success, empty, and error states.

## Required Tests

Test the module as representative roles, including:

- Institution administrator
- Department administrator
- Lecturer or supervisor
- Student or learner
- Researcher or collaborator
- Viewer or low-privilege user
- Cross-tenant or unrelated user

Test:

- Successful actions
- Validation failures
- Missing and inaccessible records
- Permission failures
- Duplicate submissions
- Pagination, sorting, search, and filtering
- Loading and empty states
- Confirmation and cancellation of destructive actions
- Persistence after refresh and server restart where applicable
- Concurrent edits and optimistic conflict handling
- API/network failures
- Browser console and network errors
- Responsive behavior

## Authorization and Security Checks

- Every route must validate authentication and tenant context.
- Every mutation must verify ownership or the required role/permission.
- Private records must not leak through lists or detail endpoints.
- Cross-tenant IDs must not resolve data from another institution.
- Secrets, credentials, and tokens must remain server-side.
- Uploaded files and signed URLs must enforce institution, user, and resource permissions.
- Destructive operations must require confirmation and appropriate authorization.
- Existing audit logging must capture relevant administrative and mutation actions.

## Persistence and Data Audit

For each module entity, document:

- Entity name
- Current storage mechanism
- Database model or missing model
- Tenant ownership
- Create, read, update, and delete support
- Required indexes and uniqueness constraints
- Restart persistence
- Migration or backward-compatibility needs
- External synchronization or provenance fields

Do not introduce duplicate database models or incompatible schemas. Reuse and extend existing models where appropriate.

## Required Audit Deliverables

Create or update these documents:

1. `<MODULE_SLUG>-module-audit.md`
   - Architecture map
   - Reusable components/services
   - Persistence findings
   - Authorization findings
   - Risks and architectural problems

2. `<MODULE_SLUG>-module-button-inventory.md`
   - Complete interactive control inventory
   - Status and priority for every control

3. `<MODULE_SLUG>-module-bug-report.md`
   - Broken behavior grouped by severity
   - Location
   - Expected behavior
   - Actual behavior
   - Root cause
   - Recommended fix

4. `<MODULE_SLUG>-module-implementation-plan.md`
   - Prioritized implementation phases
   - Dependencies
   - Existing functionality to preserve
   - Database/API/UI changes
   - Test strategy

## Prioritization

Prioritize work in this order:

1. Security and tenant isolation
2. Broken critical workflows
3. Data durability and persistence
4. Existing broken buttons and forms
5. Missing module foundation features
6. Advanced features from the PRD
7. AI, synchronization, and external integrations

Do not report a broken control as working, and do not replace working functionality without evidence of a defect.

## Implementation Gate

After the audit:

- Present the four audit documents.
- Present a prioritized implementation plan.
- Stop.
- Wait for the user to review and approve implementation.

## Implementation Rules

Use existing project conventions. Reuse authentication, authorization, UI components, API helpers, stores, and design-system styles.

For approved implementation:

- Implement only scoped module changes.
- Preserve existing behavior.
- Add validation and loading, success, empty, and error states.
- Persist intended state rather than producing UI-only updates.
- Add or update focused automated tests.
- Run targeted tests, then relevant build and type-check commands.
- Test browser interactions for each inventoried control.
- Do not claim completion until remaining limitations are explicit.

## Final Report

After approved implementation, produce:

- `<MODULE_SLUG>-module-implementation-report.md`

Include:

- Features implemented
- Existing defects repaired
- Components reused
- Components created
- Database changes
- API endpoints created or updated
- Dependencies added
- Controls tested
- Automated test results
- Known limitations
- Outstanding issues
