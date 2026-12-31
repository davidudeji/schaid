import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout';
import LandingPage from './pages/LandingPage';
import ResourcesPage from './pages/ResourcesPage';
import GuidePage from './pages/GuidePage';

// Pages
import Dashboard from './pages/Dashboard';

// Admin
import Users from './pages/admin/Users';
import Admissions from './pages/admin/Admissions';
import HR from './pages/admin/HR';
import Inventory from './pages/admin/Inventory';

// Academic
import Courses from './pages/academic/Courses';
import AcademicStructure from './pages/academic/AcademicStructure';
import Attendance from './pages/academic/Attendance';
import Grades from './pages/academic/Grades';
import Learning from './pages/academic/Learning';
import CourseRegistration from './pages/academic/CourseRegistration';
import GradeApprovals from './pages/academic/GradeApprovals';
import Research from './pages/research/Research';

// Finance
import Fees from './pages/finance/Fees';
import Payments from './pages/finance/Payments';
import Expenses from './pages/finance/Expenses';

// Portals
import StudentPortal from './pages/portals/StudentPortal';
import ParentPortal from './pages/portals/ParentPortal';
import Notifications from './pages/portals/Notifications';
import {
  AcceptInvitation,
  ChooseInstitution,
  ConfirmPasswordReset,
  Login,
  Profile,
  RequestPasswordReset,
} from './pages/FoundationAuth';
import AuditLog from './pages/AuditLog';
import PlatformInstitutions from './pages/PlatformInstitutions';
import HrAttendance from './pages/hr/Attendance';
import UnifiedAttendance from './pages/attendance/UnifiedAttendance';
import Tasks from './pages/tasks/Tasks';
import ManualAttendance from './pages/attendance/ManualAttendance';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Landing page at root */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/guides/:slug" element={<GuidePage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/accept-invitation" element={<AcceptInvitation />} />
        <Route path="/reset-password" element={<RequestPasswordReset />} />
        <Route path="/reset-password/confirm" element={<ConfirmPasswordReset />} />
        <Route path="/choose-institution" element={<ChooseInstitution />} />

        {/* App shell — all ERP pages under /app */}
        <Route path="/app" element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="profile" element={<Profile />} />
          <Route path="audit" element={<AuditLog />} />
          <Route path="platform/institutions" element={<PlatformInstitutions />} />

          {/* Administration */}
          <Route path="admin/users"      element={<Users />} />
          <Route path="admin/admissions" element={<Admissions />} />
          <Route path="admin/hr"         element={<HR />} />
          <Route path="admin/inventory"  element={<Inventory />} />

          {/* Academic */}
          <Route path="academic/structure" element={<AcademicStructure />} />
          <Route path="academic/courses"    element={<Courses />} />
          <Route path="academic/registration" element={<CourseRegistration />} />
          <Route path="academic/attendance" element={<Attendance />} />
          <Route path="attendance" element={<UnifiedAttendance />} />
          <Route path="attendance/check-in" element={<UnifiedAttendance initialTab="check-in" />} />
          <Route path="attendance/sessions" element={<UnifiedAttendance initialTab="sessions" initialScope="student" />} />
          <Route path="attendance/approvals" element={<UnifiedAttendance initialTab="approvals" />} />
          <Route path="attendance/reports" element={<UnifiedAttendance initialTab="reports" />} />
          <Route path="attendance/locations" element={<UnifiedAttendance initialTab="locations" />} />
          <Route path="attendance/manual" element={<ManualAttendance />} />
          <Route path="academic/grades"     element={<Grades />} />
          <Route path="academic/approvals" element={<GradeApprovals />} />
          <Route path="academic/learning"     element={<Learning />} />
          <Route path="hr/attendance" element={<HrAttendance mode="overview" />} />
          <Route path="hr/attendance/history" element={<HrAttendance mode="history" />} />
          <Route path="hr/attendance/approvals" element={<HrAttendance mode="approvals" />} />
          <Route path="hr/attendance/reports" element={<HrAttendance mode="reports" />} />
          <Route path="hr/attendance/settings" element={<HrAttendance mode="settings" />} />

          {/* Research */}
          <Route path="research" element={<Research />} />
          <Route path="tasks" element={<Tasks />} />

          {/* Finance */}
          <Route path="finance/fees"      element={<Fees />} />
          <Route path="finance/payments"  element={<Payments />} />
          <Route path="finance/expenses"  element={<Expenses />} />

          {/* Portals */}
          <Route path="portals/student"       element={<StudentPortal />} />
          <Route path="portals/parent"        element={<ParentPortal />} />
          <Route path="portals/notifications" element={<Notifications />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
