import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout';
import LandingPage from './pages/LandingPage';
import ResourcesPage from './pages/ResourcesPage';
import GuidePage from './pages/GuidePage';
import {
  AcceptInvitation,
  ChooseInstitution,
  ConfirmPasswordReset,
  Login,
  Profile,
  RequestPasswordReset,
} from './pages/FoundationAuth';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Users = lazy(() => import('./pages/admin/Users'));
const Courses = lazy(() => import('./pages/academic/Courses'));
const AcademicStructure = lazy(() => import('./pages/academic/AcademicStructure'));
const Grades = lazy(() => import('./pages/academic/Grades'));
const Learning = lazy(() => import('./pages/academic/Learning'));
const CourseRegistration = lazy(() => import('./pages/academic/CourseRegistration'));
const GradeApprovals = lazy(() => import('./pages/academic/GradeApprovals'));
const Research = lazy(() => import('./pages/research/Research'));
const AuditLog = lazy(() => import('./pages/AuditLog'));
const PlatformInstitutions = lazy(() => import('./pages/PlatformInstitutions'));
const UnifiedAttendance = lazy(() => import('./pages/attendance/UnifiedAttendance'));
const Tasks = lazy(() => import('./pages/tasks/Tasks'));
const ManualAttendance = lazy(() => import('./pages/attendance/ManualAttendance'));
const Notifications = lazy(() => import('./pages/portals/Notifications'));

function RouteLoading() {
  return <main className="foundation-page" aria-busy="true"><p>Loading workspace...</p></main>;
}

function RouteUnavailable() {
  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div>
          <p className="overview-eyebrow">MVP scope</p>
          <h1>This module is not currently available</h1>
          <span className="dashboard-intro">It requires separate product approval before release.</span>
        </div>
      </header>
    </main>
  );
}

function lazyRoute(element: ReactNode) {
  return <Suspense fallback={<RouteLoading />}>{element}</Suspense>;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/guides/:slug" element={<GuidePage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/accept-invitation" element={<AcceptInvitation />} />
        <Route path="/reset-password" element={<RequestPasswordReset />} />
        <Route path="/reset-password/confirm" element={<ConfirmPasswordReset />} />
        <Route path="/choose-institution" element={<ChooseInstitution />} />

        <Route path="/app" element={<Layout />}>
          <Route index element={lazyRoute(<Dashboard />)} />
          <Route path="profile" element={<Profile />} />
          <Route path="audit" element={lazyRoute(<AuditLog />)} />
          <Route path="platform/institutions" element={lazyRoute(<PlatformInstitutions />)} />

          <Route path="admin/users" element={lazyRoute(<Users />)} />
          <Route path="admin/admissions" element={<RouteUnavailable />} />
          <Route path="admin/hr" element={<RouteUnavailable />} />
          <Route path="admin/inventory" element={<RouteUnavailable />} />

          <Route path="academic/structure" element={lazyRoute(<AcademicStructure />)} />
          <Route path="academic/courses" element={lazyRoute(<Courses />)} />
          <Route path="academic/registration" element={lazyRoute(<CourseRegistration />)} />
          <Route path="academic/attendance" element={lazyRoute(<UnifiedAttendance initialTab="sessions" initialScope="student" />)} />
          <Route path="attendance" element={lazyRoute(<UnifiedAttendance initialTab="overview" />)} />
          <Route path="attendance/check-in" element={lazyRoute(<UnifiedAttendance initialTab="check-in" />)} />
          <Route path="attendance/sessions" element={lazyRoute(<UnifiedAttendance initialTab="sessions" initialScope="student" />)} />
          <Route path="attendance/approvals" element={lazyRoute(<UnifiedAttendance initialTab="approvals" />)} />
          <Route path="attendance/reports" element={lazyRoute(<UnifiedAttendance initialTab="reports" />)} />
          <Route path="attendance/locations" element={lazyRoute(<UnifiedAttendance initialTab="locations" />)} />
          <Route path="attendance/manual" element={lazyRoute(<ManualAttendance />)} />
          <Route path="academic/grades" element={lazyRoute(<Grades />)} />
          <Route path="academic/approvals" element={lazyRoute(<GradeApprovals />)} />
          <Route path="academic/learning" element={lazyRoute(<Learning />)} />

          <Route path="hr/attendance" element={<RouteUnavailable />} />
          <Route path="hr/attendance/history" element={<RouteUnavailable />} />
          <Route path="hr/attendance/approvals" element={<RouteUnavailable />} />
          <Route path="hr/attendance/reports" element={<RouteUnavailable />} />
          <Route path="hr/attendance/settings" element={<RouteUnavailable />} />

          <Route path="research" element={lazyRoute(<Research />)} />
          <Route path="tasks" element={lazyRoute(<Tasks />)} />

          <Route path="finance/fees" element={<RouteUnavailable />} />
          <Route path="finance/payments" element={<RouteUnavailable />} />
          <Route path="finance/expenses" element={<RouteUnavailable />} />

          <Route path="portals/student" element={<RouteUnavailable />} />
          <Route path="portals/parent" element={<RouteUnavailable />} />
          <Route path="portals/notifications" element={lazyRoute(<Notifications />)} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
