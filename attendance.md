# Optimax HRMS — Attendance Management Redesign & Integration Specification

**Document Type:** Product & Technical Implementation Specification  
**Product:** Optimax Suites  
**Module:** People → HR → Attendance Management  
**Priority:** High  
**Status:** Audited against the existing implementation; ready for incremental implementation

---

# 0. Repository Audit and Technical Discovery

## 0.1 Current implementation findings

The existing application already contains a unified attendance module. The implementation is in React 19, React Router, Express 5, TypeScript, Zod, TanStack React Query, and Prisma. It is integrated into the authenticated application shell and must be extended in place.

The current implementation includes:

- Unified staff and student attendance UI under `/app/attendance`.
- Dedicated HR routes under `/app/hr/attendance`, including overview, history, approvals, reports, and settings.
- Existing sub-routes for check-in, class sessions, approvals, reports, and location settings.
- Staff clock events, employee attendance profiles, attendance branches, corrections, exceptions, and student attendance sessions in the data model.
- Deterministic staff day calculation in `server/src/domain/attendanceCalc.ts`.
- Server-derived employee/day summaries under `/attendance/overview` and `/attendance/daily`.
- On-demand staff and student event history under `/attendance/events/:membershipId`.
- Exception detection and resolution under `/attendance/exceptions`.
- Correction submission and approval/rejection workflows under `/attendance/corrections`.
- Metadata-rich CSV report export under `/attendance/reports/export.csv`.
- Existing tenant scoping, RBAC, permissions, and audit infrastructure.

## 0.2 Route compatibility requirements

Preserve all existing routes:

- `/app/attendance`
- `/app/attendance/check-in`
- `/app/attendance/sessions`
- `/app/attendance/approvals`
- `/app/attendance/reports`
- `/app/attendance/locations`
- `/app/hr/attendance`
- `/app/hr/attendance/history`
- `/app/hr/attendance/approvals`
- `/app/hr/attendance/reports`
- `/app/hr/attendance/settings`
- `/app/academic/attendance`

Do not move, replace, or namespace these routes without a migration and redirect plan. HR attendance must remain People-oriented while the unified route continues to support staff and academic/student attendance.

## 0.3 Implemented architectural constraints

- A workday summary is currently derived from source events and approved corrections. It is not required to persist a separate summary table unless volume or recalculation performance proves that it is necessary.
- Staff events are retained in `EmployeeClockEvent` and overlaid with approved corrections at calculation time.
- Student attendance is modeled per class session with a unique `[sessionId, studentId]` record.
- The primary status and supplementary flags are separate concepts. Status filters and KPI calculations must respect both fields without double-counting.
- The current `AttendanceCorrectionStatus` lifecycle includes `PENDING`, `INFO_REQUESTED`, `APPROVED`, and `REJECTED`. The lifecycle in this specification must include `INFO_REQUESTED` where the existing implementation provides it.
- The existing `/hr/attendance/daily` and `/attendance/daily` endpoints serve different compatibility scopes. `/attendance/daily` is the unified staff/student endpoint; `/hr/attendance/daily` is the legacy HR staff endpoint.
- The existing API store is the active in-memory application data model. Prisma models document the persistence direction and must not be assumed to be the runtime source of truth unless the implementation is migrated to Prisma-backed repositories.

## 0.4 Reusable components and services

Reuse:

- `UnifiedAttendance`, `OverviewPanel`, `HistoryPanel`, `ExceptionsPanel`, `LocationsSettingsPanel`, `ReportsPanel`, `SessionsPanel`, and `CheckInPanel`.
- Existing `apiFetch`, authentication context, sidebar, header, layout, toast/error patterns, Lucide icons, and CSS design tokens.
- Existing attendance calculation, geolocation, holiday, calendar, employee profile, department, branch, and audit services.

Do not introduce a second chart, table, modal, geolocation, export, or notification implementation where an existing pattern is available.

---

# 1. Project Overview

## 1.1 Objective

Redesign and improve the existing Optimax HRMS Attendance Management module to provide a reliable, employee-centric interface for monitoring, managing, reviewing, and analyzing employee attendance.

The current attendance interface requires improvements to its information architecture, data presentation, administrative workflows, and overall usability.

A key problem is the repeated appearance of employee names resulting from displaying individual attendance transactions as separate primary records.

The redesigned module must distinguish between:

- Employee attendance summaries.
- Individual attendance events.
- Attendance exceptions.
- Attendance correction requests.
- Administrative approval activities.

The implementation must integrate directly into the existing Optimax application without creating a separate attendance application or duplicating existing HRMS functionality.

## 1.2 Product Goals

1. Eliminate duplicate employee entries in the primary attendance listing.
2. Provide an employee-centric daily attendance overview.
3. Preserve complete clock-in and clock-out transaction histories.
4. Improve attendance monitoring and reporting.
5. Introduce structured attendance exception management.
6. Provide an auditable attendance correction workflow.
7. Improve filtering, searching, navigation, and responsiveness.
8. Reuse existing Optimax components, authentication, permissions, APIs, and design system wherever possible.

## 1.3 Success Metrics

- One summarized attendance record per employee per workday.
- No loss or duplication of underlying attendance events.
- Accurate attendance statistics based on unique employees.
- Reduced administrative effort when identifying attendance irregularities.
- Consistent experience across desktop, tablet, and mobile.
- No regression in existing employee, leave, payroll, or HR functionality.

---

# 2. Integration With the Existing Optimax Application

## 2.1 Integration Principle

This is an enhancement to the existing Optimax HRMS.

Do not create:
- A standalone attendance dashboard.
- A separate authentication system.
- Duplicate employee records.
- An independent employee database.
- A parallel design system.
- New navigation structures that conflict with existing application navigation.

The implementation must first inspect the existing codebase and identify the current application architecture.

## 2.2 Existing Navigation

Integrate the redesigned module into the existing People / HR navigation.

Expected navigation hierarchy:

People
- Employee Management
- Recruitment
- Organisation Chart
- Attendance Management
- Leave Management
- Payroll

The Attendance Management route must preserve the existing route if one already exists.

Do not introduce unnecessary route changes or break existing bookmarks and internal links.

## 2.3 Technical Discovery Requirements

Before implementation, inspect:

1. Existing project directory and application entry point.
2. Current frontend framework and version.
3. Existing HRMS module structure.
4. Attendance components and routes.
5. Employee data models and identifiers.
6. Existing attendance API endpoints.
7. Authentication and authorization mechanisms.
8. Existing table, modal, dropdown, filter, and pagination components.
9. Current form validation and notification patterns.
10. Existing design tokens and responsive breakpoints.

Produce a short technical discovery report identifying reusable components, existing services, missing functionality, and required changes.

**Important:** Do not assume a particular backend, database, or API architecture. Extend the existing implementation and establish missing contracts only after inspecting the project.

## 2.4 Existing Website Integration

The redesigned interface must:

- Reuse the existing Optimax application shell.
- Preserve the global sidebar and navigation.
- Reuse existing headers and breadcrumbs.
- Follow established page-width and spacing conventions.
- Use existing authentication and session management.
- Respect existing organization and tenant boundaries.
- Reuse existing employee information.
- Preserve existing application routes and permissions.

The public Optimax marketing website and the authenticated HRMS application must not be treated as separate targets for this feature. The attendance functionality belongs inside the existing authenticated HRMS experience.

---

# 3. Attendance Management Information Architecture

The Attendance Management module should contain the following functional areas:

1. Attendance Overview
2. Daily Attendance
3. Attendance History
4. Attendance Exceptions
5. Correction Requests
6. Attendance Reports
7. Attendance Configuration

These areas should be organized within the existing module navigation rather than introducing an unrelated application-level navigation system.

## 3.1 Attendance Overview

The overview provides a high-level view of employee attendance for a selected date or reporting period.

### KPI Cards

Display:

| KPI | Description |
|---|---|
| Total Employees | Active employees included in the attendance scope |
| Present | Employees who meet the configured present criteria |
| Absent | Employees without an attendance record or approved absence |
| Late Arrivals | Employees whose first valid arrival exceeds their scheduled start time |
| On Leave | Employees with approved leave covering the selected date |
| Early Departures | Employees who leave before their configured departure time |

### KPI Requirements

- KPI values must be calculated from unique employees.
- Selecting a KPI should apply the corresponding table filter.
- KPI calculations must respect the selected date, department, and organizational scope.
- Approved leave must not be incorrectly counted as unauthorized absence.
- Employees who are not scheduled to work must be excluded from applicable attendance calculations.
- Provide loading, empty, and error states.

Avoid displaying metrics that the existing backend cannot accurately calculate.

## 3.2 Attendance Distribution

Provide a visual summary of attendance distribution.

Recommended visualizations:

- Present versus absent.
- Late arrivals versus on-time arrivals.
- Department attendance comparison.
- Attendance trends over time.

Use existing charting libraries if available.

Avoid introducing an additional charting dependency when the application already has a suitable solution.

---

# 4. Employee-Centric Daily Attendance

## 4.1 Core Requirement

The primary attendance table must display one employee per selected workday.

Multiple attendance transactions belonging to the same employee must be aggregated into one daily attendance summary.

The employee identifier and work date should define the logical attendance grouping.

Conceptual grouping:

employee_id + attendance_date

The grouping must account for the organization's timezone and work schedule.

## 4.2 Daily Attendance Table

The existing unified row contract distinguishes `subjectType: STAFF | STUDENT` and uses membership-level identifiers. Student rows represent one student in one class session, while staff rows represent one employee on one workday.

Recommended columns:

| Column | Description |
|---|---|
| Employee | Employee name, avatar and employee ID |
| Department | Employee department |
| First Check-in | First valid check-in |
| Last Check-out | Last valid check-out |
| Work Duration | Calculated working duration |
| Break Duration | Total recorded break duration |
| Late Duration | Time beyond the configured grace period |
| Status | Attendance classification |
| Actions | View details and permitted administrative actions |

### Table Behaviour

- Display one row per employee per date for staff scope.
- Display one row per student per class session for student scope.
- For combined scope, use `subjectType` and a stable row key such as `staff_{membershipId}_{date}` or `student_{sessionId}_{membershipId}`.
- Never use the employee or student name as the stable identity key.
- Support pagination.
- Support column sorting.
- Support employee search.
- Support filtering by department.
- Support filtering by attendance status.
- Support date selection.
- Preserve selected filters during pagination.
- Provide a clear indication of active filters.
- Support empty, loading, and error states.

### Employee Identification

Each employee should display:

- Employee full name.
- Employee ID.
- Profile image or initials.
- Department or designation where appropriate.

Employee ID must be used as the stable identifier, not the employee's name.

Two employees may share the same name.

## 4.3 Attendance Statuses

Support the following classifications where applicable:

| Status | Meaning |
|---|---|
| Present | Employee satisfies the configured attendance criteria |
| Late | First valid arrival exceeds the permitted start time |
| Absent | Employee has no qualifying attendance or approved absence |
| Half Day | Employee satisfies the organization's half-day classification |
| On Leave | Employee has approved leave |
| Early Departure | Employee departs before the expected time |
| Incomplete | Expected attendance events are missing |
| Holiday | Date is an applicable organizational holiday |
| Rest Day | Employee is not scheduled to work |

Status classifications must follow configurable attendance policies.

Do not classify an employee as absent merely because their attendance event has not yet arrived while the workday is still in progress.

An employee or student may have multiple conditions. For example, an employee can be present and late.

The implementation must distinguish:

- `primaryStatus`: the dominant row status used for the main status label.
- `status`: the backward-compatible status field retained in existing API rows.
- `flags`: supplementary conditions such flags as `LATE`, `EARLY_DEPARTURE`, `OUTSIDE_LOCATION`, `CORRECTED`, or `DUPLICATE_EVENT`.

KPI and report counters must use mutually exclusive counting rules. For example, `present` may include an employee that is also late, but late must be reported as a separate metric. The UI must not imply that these categories sum to a row count if a row can belong to more than one category.

---

# 5. Expandable Attendance History

## 5.1 Objective

Preserve individual attendance transactions without displaying each transaction as a separate primary table row.

Each employee's daily attendance row should support expansion or a detail drawer.

## 5.2 Expanded Details

Display:

### Attendance Events

| Event | Time | Location | Source |
|---|---|---|---|
| Clock In | 08:02 AM | Office | Web |
| Break Start | 12:30 PM | Office | Web |
| Break End | 01:15 PM | Office | Web |
| Clock Out | 05:04 PM | Office | Web |

The values above are illustrative.

### Additional Information

- Event timestamp.
- Event type.
- GPS coordinates where available.
- Location name.
- Device or source information where available.
- IP address where permitted by existing privacy policies.
- Event verification status.
- Administrative modification history.

### GPS Presentation

Do not display lengthy GPS addresses directly in the primary table.

Instead:

- Display a concise location label.
- Reveal the full address in the expanded details.
- Display coordinates when available.
- Provide a map preview only where the existing application supports mapping.

Location data must not be fabricated when unavailable.

## 5.3 Missing Events

Identify incomplete attendance sequences.

Examples:

- Clock-in exists but clock-out is missing.
- Break start exists but break end is missing.
- Duplicate clock-in events.
- Invalid event ordering.

These should be flagged for administrative review rather than silently discarded.

---

# 6. Attendance Exceptions Management

Create an exception-monitoring workflow for administrators.

## 6.1 Exception Categories

- Late arrival.
- Early departure.
- Missing clock-in.
- Missing clock-out.
- Incomplete attendance.
- Duplicate attendance event.
- Attendance outside approved location.
- Unusually long break.
- Attendance requiring manual verification.

Only implement exception categories supported by the existing data and organizational policies.

## 6.2 Exception Table

Recommended fields:

- Employee.
- Employee ID.
- Department.
- Date.
- Exception type.
- Recorded time.
- Expected time.
- Severity.
- Resolution status.
- Actions.

### Resolution Statuses

- Open.
- Under Review.
- Resolved.
- Dismissed.

### Administrative Actions

Authorized administrators should be able to:

- View exception details.
- Add an internal comment.
- Request employee clarification.
- Resolve an exception.
- Dismiss an incorrect exception.
- Review its resolution history.

All resolution activities must be recorded in an audit trail.

---

# 7. Attendance Correction Requests

## 7.1 Objective

Provide a controlled process for employees and authorized administrators to correct inaccurate or incomplete attendance records.

The workflow must preserve the original attendance event and record the correction separately.

## 7.2 Employee Correction Request

An authorized employee should be able to submit a request containing:

- Attendance date.
- Affected attendance event.
- Existing recorded time.
- Requested corrected time.
- Reason for correction.
- Supporting attachment where supported.

## 7.3 Approval Workflow

Correction request lifecycle:

Submitted → `PENDING` → `APPROVED` / `REJECTED`

A request may transition to `INFO_REQUESTED` while awaiting clarification. It may later return to `PENDING` or conclude with `APPROVED` or `REJECTED` through an auditable administrator action.

Approved corrections must update the effective attendance calculation without destroying the original event.

Rejected requests must preserve the rejection reason.

## 7.4 Administrative Interface

Correction processing must support the existing statuses:

- `PENDING` — submitted and awaiting review.
- `INFO_REQUESTED` — reviewer requests clarification or evidence; the request remains unresolved.
- `APPROVED` — effective calculation must overlay the correction without mutating the source event.
- `REJECTED` — original record remains unchanged.

Create a correction requests view with:

- Employee information.
- Attendance date.
- Requested change.
- Original value.
- Proposed value.
- Employee explanation.
- Submission timestamp.
- Approval status.
- Reviewer information.

### Available Actions

- Approve.
- Reject.
- Request additional information.
- View original attendance history.

Require confirmation before approving or rejecting requests.

Record the acting administrator, timestamp, decision, and reason.

---

# 8. Attendance History and Reporting

## 8.1 Attendance History

Provide historical attendance search using:

- Employee.
- Employee ID.
- Department.
- Date range.
- Attendance status.
- Exception status.

Users must be able to inspect an employee's historical attendance records without navigating through individual daily transactions manually.

## 8.2 Attendance Reports

Provide the following reports where supported by the existing reporting infrastructure:

1. Daily Attendance Report.
2. Weekly Attendance Report.
3. Monthly Attendance Report.
4. Employee Attendance Summary.
5. Department Attendance Summary.
6. Late Arrival Report.
7. Absence Report.
8. Early Departure Report.
9. Attendance Exception Report.
10. Correction Request Report.

## 8.3 Export

Support:

- CSV.
- Excel, if the existing application supports it.
- PDF, if the existing reporting infrastructure supports it.

Exports must respect the active filters and permissions.

Include:
- Organization name.
- Reporting period.
- Department where applicable.
- Generation timestamp.
- Report summary.
- Employee attendance details.

Do not export information outside the requesting user's authorized organizational scope.

---

# 9. Attendance Configuration

Provide a configuration area for authorized HR administrators.

The configuration must integrate with existing HR settings instead of creating duplicate policy management.

## 9.1 Working Schedules

Support:

- Standard working days.
- Expected start time.
- Expected end time.
- Break duration.
- Grace period.
- Half-day threshold.
- Overtime threshold.
- Shift assignments where supported.

## 9.2 Attendance Policies

Support configurable rules for:

- Late arrival.
- Early departure.
- Absence classification.
- Missing attendance events.
- Minimum working duration.
- Break limits.
- Location-based attendance verification.

Policy changes should not silently rewrite historical attendance calculations.

Where historical recalculation is necessary, it must be explicit, controlled, and auditable.

## 9.3 Holidays and Rest Days

Integrate with the existing organizational calendar or holiday management module.

Do not create a second holiday calendar if one already exists.

---

# 10. Data Model and Backend Requirements

## 10.1 Data Integrity Principle

Separate the attendance summary from the underlying attendance events.

The attendance summary is a derived representation of employee attendance for a workday.

The attendance events remain the historical source of individual check-in, check-out, and break transactions.

## 10.2 Conceptual Entities

### Employee

Reuse the existing employee entity.

Required references:

- employee_id
- organization_id
- department_id
- employment_status

Do not duplicate employee profile information inside the attendance module.

### Attendance Event

Represents an individual attendance transaction.

Suggested fields:

- id
- employee_id
- organization_id
- event_type
- event_timestamp
- timezone
- latitude
- longitude
- location_description
- source
- verification_status
- created_at
- created_by

### Daily Attendance Summary

Represents an employee's attendance for a workday.

Suggested fields:

- id
- employee_id
- organization_id
- attendance_date
- first_check_in
- last_check_out
- total_work_duration
- total_break_duration
- late_duration
- early_departure_duration
- primary_status
- exception_flags
- calculation_status
- calculated_at

Logical uniqueness:

employee_id + organization_id + attendance_date

Where multiple schedules or shifts are supported, extend the grouping key to include the applicable schedule or shift identifier.

### Attendance Correction

Suggested fields:

- id
- employee_id
- attendance_date
- attendance_event_id
- original_value
- requested_value
- reason
- attachment_reference
- status
- reviewed_by
- reviewed_at
- reviewer_comment
- created_at

### Attendance Audit Log

Suggested fields:

- id
- organization_id
- employee_id
- attendance_record_id
- action_type
- previous_value
- new_value
- reason
- performed_by
- performed_at

These are conceptual contracts. Adapt them to the existing ORM, database conventions, and established backend models.

## 10.3 Calculation Logic

Attendance calculations must consider:

1. Employee work schedule.
2. Organization timezone.
3. Approved leave.
4. Holidays.
5. Rest days.
6. Valid attendance events.
7. Approved corrections.
8. Configured grace periods.
9. Break durations.
10. Shift boundaries.

### Important Calculation Rules

- Use the first valid check-in as the arrival time.
- Use the last valid check-out as the departure time.
- Exclude break time from net working duration.
- Do not count unapproved corrections as effective attendance events.
- Do not count duplicate events twice.
- Support overnight shifts where the existing HRMS supports them.
- Keep original event timestamps immutable.
- Handle incomplete event sequences explicitly.

Attendance calculations must be deterministic and testable.

---

# 11. API Integration Requirements

Inspect the existing API before introducing new endpoints.

Where equivalent endpoints already exist, extend or reuse them.

The following are proposed logical endpoint contracts, not assumptions about the current backend.

| Method | Proposed endpoint | Purpose |
|---|---|---|
| GET | /attendance/overview | Retrieve attendance KPIs |
| GET | /attendance/daily | Retrieve daily employee summaries |
| GET | /attendance/employees/:id/history | Retrieve employee attendance history |
| GET | /attendance/:id/events | Retrieve attendance events |
| GET | /attendance/exceptions | Retrieve attendance exceptions |
| PATCH | /attendance/exceptions/:id | Update exception resolution |
| GET | /attendance/corrections | Retrieve correction requests |
| POST | /attendance/corrections | Submit a correction request |
| PATCH | /attendance/corrections/:id | Process a correction request |
| GET | /attendance/reports | Retrieve attendance report data |
| GET | /attendance/settings | Retrieve attendance policies |
| PATCH | /attendance/settings | Update attendance policies |

### API Requirements

- Validate all request parameters.
- Apply tenant and organization scoping.
- Enforce server-side authorization.
- Implement pagination.
- Support date-range filtering.
- Return consistent error structures.
- Prevent unauthorized attendance modifications.
- Maintain transaction integrity during approved corrections.
- Avoid exposing sensitive employee information unnecessarily.

### Example Daily Attendance Response

```json
{
  "date": "2026-12-26",
  "summary": {
    "totalEmployees": 248,
    "present": 216,
    "absent": 18,
    "late": 14
  },
  "records": [
    {
      "employeeId": "EMP-001",
      "employeeName": "John Doe",
      "department": "Engineering",
      "firstCheckIn": "08:02:00",
      "lastCheckOut": "17:04:00",
      "workDuration": 477,
      "breakDuration": 45,
      "status": "PRESENT",
      "exceptions": []
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 248
  }
}
```

The sample is illustrative. Use the existing API response conventions if they already exist.

---

# 12. Frontend Architecture and Component Organization

Follow the existing framework, folder conventions, and architectural patterns.

Do not migrate frameworks or introduce an unnecessary state-management library.

Suggested logical component boundaries:

```text
attendance/
├── pages/
│   ├── attendance-overview
│   ├── daily-attendance
│   ├── attendance-history
│   ├── attendance-exceptions
│   ├── correction-requests
│   └── attendance-settings
│
├── components/
│   ├── attendance-kpi-cards
│   ├── attendance-distribution
│   ├── attendance-table
│   ├── attendance-table-filters
│   ├── attendance-status
│   ├── employee-attendance-row
│   ├── attendance-event-timeline
│   ├── attendance-detail-drawer
│   ├── attendance-exception-table
│   └── correction-request-dialog
│
├── services/
│   └── attendance-service
│
├── models/
│   ├── attendance-event
│   ├── attendance-summary
│   ├── attendance-exception
│   └── attendance-correction
│
└── utils/
    ├── attendance-calculations
    └── attendance-formatters
```

This is a logical organization. Map it to the actual project structure rather than copying it blindly.

### Frontend Requirements

- Keep API communication inside existing service/data-access patterns.
- Keep attendance calculation rules out of presentation components.
- Reuse existing employee selectors and profile components.
- Reuse global table and pagination components.
- Keep filters synchronized with the current route/query parameter conventions where appropriate.
- Use existing loading and notification mechanisms.
- Avoid unnecessary component duplication.
- Ensure that expanded event histories do not trigger unnecessary requests or repeated rendering.

---

# 13. UI/UX Design Requirements

## 13.1 Design Direction

Follow the existing Optimax enterprise design language.

### Brand Tokens

| Token | Value |
|---|---|
| Primary Navy | #0B1B33 |
| Primary Teal | #00A6A6 |
| White | #FFFFFF |
| Page Background | #F4F7FA |
| Primary Text | #0B1B33 |
| Secondary Text | #526174 |
| Border | #DCE5ED |
| Warning | #F59E0B |

Use the existing project's actual design tokens where they differ.

### Design Principles

- Clear information hierarchy.
- High information density without visual clutter.
- Consistent spacing.
- Readable typography.
- Restrained use of colors.
- Minimal decorative elements.
- Consistent interaction patterns.
- Accessible contrast and keyboard navigation.

Do not introduce gradients, unnecessary cards, excessive icons, or unrelated visual styling.

## 13.2 Responsive Behaviour

Desktop:
- Full attendance data table.
- Expandable employee rows.
- Filters arranged in a compact toolbar.

Tablet:
- Responsive table layout.
- Preserve essential employee and attendance information.

Mobile:
- Employee-centric attendance cards.
- Essential attendance status and timestamps visible.
- Expanded transaction details on demand.
- Filters accessible without overwhelming the page.
- No unnecessary horizontal scrolling.

## 13.3 Interaction Requirements

- Row expansion must be keyboard accessible.
- Filters must provide clear selected states.
- Destructive or consequential actions require confirmation.
- Status indicators must include readable text, not color alone.
- Empty states should provide useful guidance.
- Loading states should preserve layout stability.
- Toast notifications must follow existing application conventions.

---

# 14. Roles and Permissions

Integrate with existing RBAC.

Suggested permission matrix:

| Capability | HR Admin | Manager | Employee |
|---|---|---|---|
| View organization attendance | Yes | Scoped | No |
| View department attendance | Yes | Yes | No |
| View personal attendance | Yes | Yes | Yes |
| View attendance event details | Yes | Scoped | Own |
| Resolve exceptions | Yes | Scoped | No |
| Submit correction request | Yes | Yes | Own |
| Approve correction requests | Yes | Scoped | No |
| Configure attendance policies | Yes | No | No |
| Export attendance reports | Yes | Scoped | No |

Actual access must follow Optimax's existing permission model.

Managers must not gain access to other departments or organizations unless explicitly authorized.

---

# 15. Security, Privacy and Auditability

- Reuse existing authentication.
- Enforce authorization on the backend.
- Apply tenant isolation to all attendance queries.
- Protect sensitive employee and location information.
- Validate uploaded correction attachments.
- Prevent unauthorized changes to historical records.
- Maintain immutable audit history for administrative corrections.
- Record who performed each sensitive action.
- Avoid exposing GPS coordinates to unauthorized users.
- Follow the existing data retention and privacy policies.

---

# 16. Testing and Quality Assurance

## 16.1 Functional Tests

Verify:

- One employee produces one daily summary.
- Multiple attendance events aggregate correctly.
- Employees with identical names remain distinct.
- Attendance statuses are calculated correctly.
- Approved leave is reflected accurately.
- Missing clock-out events are flagged.
- Approved corrections affect the effective summary.
- Rejected corrections do not alter attendance.
- Filters return the correct employees.
- Pagination returns consistent results.
- Exports respect applied filters.

## 16.2 Edge Cases

Test:

1. Employee with no attendance events.
2. Employee with multiple clock-ins.
3. Employee with multiple clock-outs.
4. Employee with missing clock-out.
5. Employee with duplicate transactions.
6. Employee on approved leave.
7. Employee working on a holiday.
8. Employee assigned to a night shift.
9. Employee with a pending correction.
10. Employee with an approved correction.
11. Employee transferred between departments.
12. Employees with identical names.
13. Attendance events around midnight.
14. Employees with different working schedules.

## 16.3 Integration Regression Tests

Confirm that the redesign does not break:

- Employee Management.
- Leave Management.
- Payroll.
- Organisation Chart.
- Existing attendance event capture.
- Existing authentication.
- Existing navigation.
- Existing notification mechanisms.

## 16.4 Performance

- Use server-side pagination for large datasets.
- Avoid retrieving every attendance event in the initial page request.
- Load expanded attendance histories on demand.
- Optimize date and employee filtering.
- Avoid unnecessary repeated API requests.
- Ensure KPI calculations do not require downloading the entire employee attendance dataset.

---

# 17. Implementation Roadmap

## Phase 1: Technical Discovery

- Inspect the existing Optimax application.
- Identify current attendance functionality.
- Document existing data models and endpoints.
- Identify reusable UI components.
- Document existing permissions.
- Identify gaps between current and proposed functionality.

**Deliverable:** Technical discovery report and implementation plan.

## Phase 2: Data and Backend Foundation

- Establish attendance summary grouping.
- Implement or extend daily aggregation.
- Validate attendance calculation rules.
- Extend attendance history retrieval.
- Implement exception identification.
- Establish correction request data contracts.
- Enforce tenant isolation and authorization.

**Deliverable:** Working backend integration and tested API contracts.

## Phase 3: Attendance Dashboard

- Redesign attendance overview.
- Implement KPI cards.
- Implement daily attendance filters.
- Build employee-centric attendance table.
- Add expandable attendance history.
- Implement responsive states.

**Deliverable:** Functional daily attendance experience.

## Phase 4: Exceptions and Corrections

- Implement exception management.
- Add correction request listing.
- Implement approval and rejection workflows.
- Add audit history.
- Integrate existing notification functionality.

**Deliverable:** Complete attendance administration workflow.

## Phase 5: Reports and Configuration

- Implement historical attendance search.
- Add attendance reports.
- Implement export functionality.
- Integrate existing work schedules and holiday settings.
- Add policy configuration where necessary.

**Deliverable:** Reporting and administrative configuration.

## Phase 6: QA and Deployment

- Execute functional tests.
- Execute regression tests.
- Validate responsive layouts.
- Validate performance.
- Verify RBAC and tenant isolation.
- Conduct user acceptance testing.
- Deploy using the existing Optimax release process.

**Deliverable:** Production-ready attendance module.

---

# 18. Jira Breakdown

## EPIC: HRMS Attendance Management Redesign

### OPT-ATT-01: Technical Discovery and Existing Module Audit
- Inspect existing attendance implementation.
- Document current API and data models.
- Identify reusable components.
- Document integration dependencies.

### OPT-ATT-02: Daily Attendance Aggregation
- Implement employee/date grouping.
- Calculate first check-in and last check-out.
- Calculate work and break durations.
- Support schedule-aware attendance classification.
- Prevent duplicate employee summaries.

### OPT-ATT-03: Attendance Overview Dashboard
- Implement KPI cards.
- Implement attendance distribution.
- Add date and department filters.
- Connect metrics to the daily attendance table.

### OPT-ATT-04: Employee-Centric Attendance Table
- Implement employee identification.
- Display attendance summaries.
- Add sorting, searching and pagination.
- Add status indicators.
- Implement responsive behaviour.

### OPT-ATT-05: Attendance Event History
- Implement expandable employee rows.
- Display clock-in and clock-out history.
- Display break information.
- Display GPS and source information.
- Flag incomplete attendance sequences.

### OPT-ATT-06: Attendance Exception Management
- Implement exception classification.
- Implement exception listing.
- Add review and resolution actions.
- Maintain exception audit history.

### OPT-ATT-07: Attendance Correction Workflow
- Implement correction request submission.
- Implement correction request listing.
- Implement approval and rejection.
- Preserve original attendance events.
- Maintain approval audit history.

### OPT-ATT-08: Attendance Reports and Exports
- Implement historical attendance search.
- Implement reporting filters.
- Implement CSV and supported export formats.
- Enforce export permissions.

### OPT-ATT-09: Attendance Configuration
- Integrate existing work schedules.
- Integrate holidays and rest days.
- Implement configurable grace periods.
- Support applicable attendance policies.

### OPT-ATT-10: QA, Accessibility and Deployment
- Functional testing.
- Regression testing.
- Responsive testing.
- Performance testing.
- Authorization testing.
- Production deployment.

---

# 19. Definition of Done

The project is considered complete when:

- [ ] Attendance Management remains accessible through the existing Optimax HR navigation.
- [ ] Existing routes and application functionality remain intact.
- [ ] Duplicate employee rows are eliminated from the daily attendance view.
- [ ] Individual attendance events remain available.
- [ ] Attendance calculations are schedule-aware and timezone-aware.
- [ ] KPI values reflect unique employees.
- [ ] Filters and pagination work correctly.
- [ ] Attendance exceptions can be reviewed and resolved.
- [ ] Correction requests support approval and rejection.
- [ ] Original attendance events remain auditable.
- [ ] Historical reports are available.
- [ ] Existing RBAC and tenant boundaries are enforced.
- [ ] Desktop, tablet and mobile layouts work correctly.
- [ ] Existing HRMS functionality passes regression testing.
- [ ] No unnecessary dependencies or duplicate application infrastructure have been introduced.

---

# 20. Repository-Specific Implementation Backlog

## 20.1 Incremental implementation order

1. Keep the existing unified UI and HR compatibility routes; do not create duplicate modules.
2. Add narrow gap fixes first: server-side tests for aggregation and corrections, row expansion accessibility, filter/query stability, and missing loading/error states.
3. Consolidate duplicated HR and unified daily-summary presentation only when it shares the same data contract.
4. Add any missing report data as server-side calculations. Do not fetch complete datasets to format exports in the browser.
5. Introduce a persisted `DailyAttendanceSummary` only if measured scale requires it. Until then, keep summaries derived and preserve source-event immutability.
6. Migrate or add Prisma-backed repositories incrementally only if the active runtime moves away from the in-memory store.

## 20.2 API compatibility rules

- Add fields without changing existing response property names unless a versioned migration is implemented.
- Preserve `/hr/attendance/daily`, `/hr/attendance/employees/:membershipId`, and `/hr/attendance/corrections/*`.
- Treat `/attendance/daily` and `/attendance/overview` as the unified staff/student contracts.
- Preserve `/attendance/events/:membershipId` as the on-demand detail contract.
- Return `{ items, pagination }` for paginated lists and preserve total counts independent of the selected page.
- `INFO_REQUESTED` must remain a valid correction status in all filters and state rendering.

## 20.3 Validation additions

Add tests for:

- Staff one-row-per-membership-per-date aggregation.
- Student one-row-per-enrollment-per-session aggregation.
- Staff and student combined scope totals.
- Department and class scope filters.
- `primaryStatus` and `flags` counter rules.
- Duplicate, missing, out-of-order, overnight, and break event handling.
- Approved correction overlay and rejected correction non-effect.
- `INFO_REQUESTED` correction transitions.
- Exception resolution comments and audit events.
- Tenant isolation for staff profiles, student sessions, corrections, and exports.
- Department and lecturer scope restrictions.
- CSV export with active filters and the organization/reporting metadata.
- Existing HR, academic, employee, leave, payroll, notification, and navigation regression behavior.

## 20.4 Definition of done additions

The project is complete only when:

- [ ] Existing HR and unified attendance routes remain bookmarked and navigable.
- [ ] Staff and student scope behavior is explicitly tested and separate from academic-only attendance.
- [ ] The primary row key never uses a name or display label.
- [ ] Event history loads on demand and is not included in every initial row payload.
- [ ] Primary status, flags, and KPI counters have documented mutually exclusive rules.
- [ ] Corrections can be submitted, information-requested, approved, or rejected without mutating source events.
- [ ] Derived summaries remain deterministic for a selected timezone and schedule.
- [ ] Existing Prisma models are used consistently or the runtime data-source migration is explicitly documented.
- [ ] CSV/other exports return only tenant- and permission-authorized data.
- [ ] The implementation passes repository API tests and a focused responsive browser validation.

---

# 21. Final Engineering Instructions

This specification is an enhancement of the existing Optimax HRMS, not a greenfield application.

Before writing code:

1. Explore the existing project.
2. Understand its architecture and current attendance implementation.
3. Identify existing services, models, components and endpoints.
4. Map every proposed feature to existing functionality.
5. Identify what can be reused, what needs modification, and what genuinely needs to be created.
6. Implement incrementally without disrupting existing features.

Do not replace working functionality merely to match the proposed component structure.

Do not create mock API integrations as a substitute for existing production services.

Use mock data only for isolated development and visual testing, clearly separated from production data flows.

Prioritize data correctness, backward compatibility, maintainability, security, and consistency with the existing Optimax application.

**Expected outcome:** A unified, scalable, employee-centric attendance management experience that integrates naturally into Optimax HRMS and provides administrators with accurate, actionable visibility into workforce attendance.