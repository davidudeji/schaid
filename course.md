# Course Module Design & Implementation Specification (`course.md`)

**System Context:** Tertiary Institution ERP (Universities, Polytechnics, Colleges of Education)  
**Target Roles:** Student & Lecturer  
**Core Pillars:** Curriculum Catalog, Course Registration & Timetabling, LMS & Assessment Integration  

---

## 1. Architecture & Role Overview

The Course Module acts as the academic engine of the tertiary ERP, linking **Admissions**, **Bursary (Fee Clearance)**, **Timetabling**, and **Examinations/Transcripts**.

| Feature Pillar | Lecturer Capabilities | Student Capabilities |
| :--- | :--- | :--- |
| **Curriculum & Catalog** | View assigned courses, manage syllabus, upload reading lists, define grading rubrics. | Browse department catalog, inspect prerequisites, credit units, and course outlines. |
| **Registration & Timetable** | View class rosters, approve/decline late add/drop requests, inspect personal lecture schedule. | Register/drop semester courses within credit limits, check timetable clashes, download exam/lecture timetable. |
| **LMS & Assessments** | Upload lecture notes, create assignments/CA tests, record CA & exam scores, submit results for Senate/Board approval. | Access course materials, submit assignments, track attendance, view Continuous Assessment (CA) and approved final grades. |

---

## 2. Database Schema (Core Entities)

```sql
-- 1. Course Catalog Definition
CREATE TABLE courses (
    id UUID PRIMARY KEY,
    course_code VARCHAR(15) UNIQUE NOT NULL, -- e.g., CSC 301
    title VARCHAR(150) NOT NULL,
    credit_units INT NOT NULL CHECK (credit_units BETWEEN 1 AND 6),
    level INT NOT NULL, -- e.g., 100, 200, 300, 400
    semester VARCHAR(10) NOT NULL, -- FIRST, SECOND
    course_type VARCHAR(15) NOT NULL, -- CORE, ELECTIVE, GENERAL
    department_id UUID NOT NULL,
    prerequisite_course_id UUID REFERENCES courses(id),
    is_active BOOLEAN DEFAULT TRUE
);

-- 2. Semester Course Allocation (Lecturer Assignment)
CREATE TABLE course_allocations (
    id UUID PRIMARY KEY,
    course_id UUID REFERENCES courses(id),
    lecturer_id UUID NOT NULL,
    academic_session VARCHAR(15) NOT NULL, -- e.g., 2026/2027
    semester VARCHAR(10) NOT NULL,
    is_coordinator BOOLEAN DEFAULT FALSE,
    max_capacity INT DEFAULT 150
);

-- 3. Student Course Registration
CREATE TABLE course_registrations (
    id UUID PRIMARY KEY,
    student_id UUID NOT NULL,
    course_allocation_id UUID REFERENCES course_allocations(id),
    academic_session VARCHAR(15) NOT NULL,
    semester VARCHAR(10) NOT NULL,
    status VARCHAR(20) DEFAULT 'REGISTERED', -- REGISTERED, DROPPED, PENDING_APPROVAL
    registered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, course_allocation_id)
);

-- 4. Lecture Timetable Slots
CREATE TABLE timetable_slots (
    id UUID PRIMARY KEY,
    course_allocation_id UUID REFERENCES course_allocations(id),
    day_of_week VARCHAR(10) NOT NULL, -- MON, TUE, WED, THU, FRI
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    venue VARCHAR(100) NOT NULL
);

-- 5. LMS Materials & Assignments
CREATE TABLE course_materials (
    id UUID PRIMARY KEY,
    course_allocation_id UUID REFERENCES course_allocations(id),
    title VARCHAR(150) NOT NULL,
    material_type VARCHAR(20) NOT NULL, -- LECTURE_NOTE, SYLLABUS, ASSIGNMENT
    file_url TEXT NOT NULL,
    due_date TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Assessment & Grading (CA + Exam)
CREATE TABLE course_grades (
    id UUID PRIMARY KEY,
    registration_id UUID UNIQUE REFERENCES course_registrations(id),
    ca_score DECIMAL(5,2) DEFAULT 0.00 CHECK (ca_score BETWEEN 0 AND 40),
    exam_score DECIMAL(5,2) DEFAULT 0.00 CHECK (exam_score BETWEEN 0 AND 60),
    total_score DECIMAL(5,2) GENERATED ALWAYS AS (ca_score + exam_score) STORED,
    grade CHAR(2), -- A, B, C, D, E, F
    grade_point INT, -- 5, 4, 3, 2, 1, 0
    workflow_status VARCHAR(20) DEFAULT 'DRAFT' -- DRAFT, SUBMITTED, HOD_APPROVED, SENATE_APPROVED
);
```

---

## 3. Business Logic & Validation Rules

### A. Student Registration Guards
1. **Bursary / Fee Clearance Gate:** Student must have `fee_status == 'CLEARED'` (or minimum installment threshold met) for the active session before `POST /api/student/courses/register` is permitted.
2. **Credit Unit Load Enforcement:** Total registered units per semester must satisfy `MIN_UNITS <= total_units <= MAX_UNITS` (typically `15` to `24` units; overloads require Dean/HOD waiver flag).
3. **Prerequisite Verification:** If `prerequisite_course_id` is set, verify student has a passing grade (`grade != 'F'`) in that prerequisite from a prior session.
4. **Carryover Priority:** Failed core courses (`grade == 'F'`) from lower levels must be auto-populated or prioritized before higher-level electives.
5. **Timetable Clash Detection:** Compare `timetable_slots` of newly selected courses against existing registered courses; block or flag overlapping `(day_of_week, start_time, end_time)`.

### B. Lecturer Grading & Assessment Guards
1. **Score Weighting Split:** Enforce `CA (30% or 40%) + Exam (70% or 60%) = 100%` based on institutional policy.
2. **Locking After Submission:** Once a lecturer sets `workflow_status = 'SUBMITTED'`, direct edits are locked. Any grade modification requires an auditable **Result Amendment Request** approved by the HOD/Exams Officer.
3. **Bulk CSV Upload Validation:** Validate Matriculation Number matches enrolled `course_registrations` before importing scores.

---

## 4. API Endpoints Specification

### Student Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/student/courses/available` | Fetch eligible core, carryover, and elective courses for active semester. |
| `POST` | `/api/v1/student/courses/register` | Submit course selection; runs fee, credit load, prerequisite, and clash checks. |
| `PATCH` | `/api/v1/student/courses/add-drop` | Add or drop courses within the official add/drop window. |
| `GET` | `/api/v1/student/courses/timetable` | Return personalized weekly lecture schedule and venues. |
| `GET` | `/api/v1/student/courses/{allocationId}/materials` | List syllabi, lecture notes, and active assignments. |
| `POST` | `/api/v1/student/assignments/{materialId}/submit` | Upload assignment submission file/link before `due_date`. |
| `GET` | `/api/v1/student/results` | Fetch CA scores and `SENATE_APPROVED` final grades + GPA/CGPA calculation. |

### Lecturer Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/lecturer/courses` | List all courses allocated to the lecturer for the current session. |
| `GET` | `/api/v1/lecturer/courses/{allocationId}/roster` | Retrieve registered student list (Matric No, Name, Level, Attendance %). |
| `POST` | `/api/v1/lecturer/courses/{allocationId}/materials` | Publish lecture slides, reading lists, or timed assignments. |
| `POST` | `/api/v1/lecturer/courses/{allocationId}/attendance` | Record lecture attendance (manual check-in or QR/OTP session code). |
| `PUT` | `/api/v1/lecturer/courses/{allocationId}/grades` | Save draft CA/Exam scores individually or via bulk CSV import. |
| `POST` | `/api/v1/lecturer/courses/{allocationId}/grades/submit` | Lock and submit final grade sheet to HOD/Departmental Board. |

---

## 5. UI / UX Screen Flows

### Student Portal Flow
1. **Registration Dashboard:**
   * Displays **Fee Status Badge**, **Min/Max Credit Meter** (e.g., `18 / 24 Units`), and **Registration Deadline Countdown**.
   * Interactive course table grouped by *Carryover*, *Core*, and *Electives* with real-time clash warnings.
   * Action button: **Generate Course Form (PDF)** for departmental adviser signing.
2. **My Courses Workspace:**
   * Card grid of active semester courses showing course code, title, lecturer name, and next lecture time/venue.
   * Clicking a card opens tabs: **Overview & Syllabus**, **Lecture Materials**, **Assignments**, and **CA Scores**.

### Lecturer Portal Flow
1. **Assigned Courses Overview:**
   * Summary cards showing enrolled student count, next scheduled class, and grading status (`Draft`, `Submitted`, `Approved`).
2. **Course Management Workspace:**
   * **Roster Tab:** Searchable student list with export to Excel/PDF for exam attendance sheets.
   * **Materials & Assignments Tab:** Drag-and-drop uploader for PDFs/slides and grading view for student assignment submissions.
   * **Score Sheet Tab:** Spreadsheet-style inline editor with automatic total calculation, grade mapping (`A–F`), distribution chart, and **Submit Results** lock button.

---

## 6. Role-Based Access Control (RBAC) Matrix

| Permission | Student | Lecturer (Assigned) | Course Coordinator | HOD / Admin |
| :--- | :---: | :---: | :---: | :---: |
| View Course Catalog | Yes | Yes | Yes | Yes |
| Register / Drop Courses | Own (Window) | No | No | Override |
| Upload Lecture Materials | No | Yes | Yes | Yes |
| Submit Assignments | Yes | No | No | No |
| Enter / Edit Draft Grades | No | Yes | Yes | Yes |
| Submit Final Grades | No | Yes | Yes | Approve |
| View Unapproved Exam Scores | No | Yes | Yes | Yes |
| View Approved Final Results | Own | Assigned | Assigned | All |

---

## 7. Institution Academic Policy Settings

The policy choices that affect registration and result release are administered
by an authorized institution administrator from **Profile & preferences →
Academic policies**. The UI saves the institution policy through
`GET/PATCH /api/v1/institution/academic-settings`; these are institution-level
settings, not personal preferences.

Administrators can configure:

* Fee clearance: disabled, full clearance, minimum paid percentage, or minimum
  paid amount. The registration guard uses the student's fee account for the
  active academic session.
* Minimum and maximum semester credits, overload waiver enablement, and the
  carryover policy (disabled, prioritized, or automatically registered).
* Registration and add/drop opening and closing dates. Both dates are required
  for a window; an unset window is closed.
* Continuous assessment weight (30% or 40%), grade labels/thresholds/points,
  and whether HOD and Senate/Board approval are required before release.

Settings are validated as a complete policy and changes are audited. Course
registration, result calculation, and result publication must use the active
institution's saved policy; clients must not infer policy from UI defaults.
