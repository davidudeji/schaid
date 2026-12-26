import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, BookOpen, CalendarDays, ScanLine, BarChart2,
  Monitor, Bell, LogOut, Settings, ScrollText, Landmark, GraduationCap,
  ClipboardCheck, FlaskConical, Rocket, UserRoundCheck, WalletCards, ReceiptText, CheckSquare
} from 'lucide-react';
import type { MouseEventHandler } from 'react';
import { useAuth } from '../../lib/auth';
import schaidLogo from '../../assets/schaid.png';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    title: 'Overview',
    items: [
      { to: '/app', label: 'Dashboard', icon: <LayoutDashboard size={16} /> },
      { to: '/app/tasks', label: 'My tasks', icon: <CheckSquare size={16} /> },
    ],
  },
  {
    title: 'Foundation',
    items: [
      { to: '/app/audit', label: 'Audit log', icon: <ScrollText size={16} /> },
      { to: '/app/platform/institutions', label: 'Institutions', icon: <Landmark size={16} /> },
      { to: '/app/release', label: 'Release readiness', icon: <Rocket size={16} /> },
    ],
  },
  {
    title: 'Administration',
    items: [
      { to: '/app/admin/users', label: 'Users & RBAC', icon: <Users size={16} /> },
      { to: '/app/admin/admissions', label: 'Admissions', icon: <UserRoundCheck size={16} /> },
    ],
  },
  {
    title: 'Finance',
    items: [
      { to: '/app/finance/fees', label: 'Fees & invoices', icon: <WalletCards size={16} /> },
      { to: '/app/finance/payments', label: 'Payments', icon: <ReceiptText size={16} /> },
    ],
  },
  {
    title: 'Academic',
    items: [
      { to: '/app/academic/structure', label: 'Academic structure', icon: <GraduationCap size={16} /> },
      { to: '/app/academic/courses', label: 'My Courses', icon: <BookOpen size={16} /> },
      { to: '/app/academic/learning', label: 'Learning workspace', icon: <ClipboardCheck size={16} /> },
      { to: '/app/academic/timetable', label: 'Timetable', icon: <CalendarDays size={16} /> },
      { to: '/app/academic/grades', label: 'Gradebook', icon: <BarChart2 size={16} /> },
    ],
  },
  {
    title: 'Attendance',
    items: [
      { to: '/app/attendance', label: 'Unified overview', icon: <ScanLine size={16} /> },
      { to: '/app/attendance/check-in', label: 'Geo check-in', icon: <ClipboardCheck size={16} /> },
      { to: '/app/attendance/sessions', label: 'Class sessions', icon: <CalendarDays size={16} /> },
      { to: '/app/attendance/approvals', label: 'Approvals & excuses', icon: <UserRoundCheck size={16} /> },
      { to: '/app/attendance/reports', label: 'Reports', icon: <BarChart2 size={16} /> },
      { to: '/app/attendance/locations', label: 'Locations & policy', icon: <Settings size={16} /> },
    ],
  },
  {
    title: 'Research',
    items: [
      { to: '/app/research', label: 'Projects & bibliography', icon: <FlaskConical size={16} /> },
    ],
  },
  {
    title: 'Portals',
    items: [
      { to: '/app/portals/student', label: 'Student Portal', icon: <Monitor size={16} /> },
      { to: '/app/portals/notifications', label: 'Notifications', icon: <Bell size={16} /> },
    ],
  },
];

export default function Sidebar({ onNavigate }: { onNavigate?: MouseEventHandler<HTMLAnchorElement> }) {
  const { user, roleKeys, logout } = useAuth();
  const navigate = useNavigate();
  const displayName = user?.name ?? 'Dr. Amara Osei';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <img src={schaidLogo} alt="" className="schaid-logo-img" />
        <div className="sidebar-logo-text">
          <strong>Schaid</strong>
          <span>ERP Platform</span>
        </div>
      </div>

      <nav className="sidebar-nav">
        {navSections.map((section) => (
          <div key={section.title}>
            <div className="sidebar-section-label">{section.title}</div>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/app'}
                onClick={onNavigate}
                className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className="sidebar-badge">{item.badge}</span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-user">
        <div className="avatar avatar-sm sidebar-user-avatar">
          {initials}
        </div>
        <div className="sidebar-user-info">
          <strong>{displayName}</strong>
          <span>{roleKeys[0]?.replace('_', ' ') ?? 'Member'}</span>
        </div>
        <Link className="topbar-icon-btn" to="/app/profile" title="Settings" aria-label="Settings">
          <Settings size={14} />
        </Link>
        <button
          className="topbar-icon-btn"
          title="Log out"
          aria-label="Log out"
          type="button"
          onClick={async () => {
            await logout();
            navigate('/login');
          }}
        >
          <LogOut size={14} />
        </button>
      </div>
    </aside>
  );
}
