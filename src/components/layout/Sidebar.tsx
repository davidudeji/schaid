import { useEffect, useState, type MouseEventHandler, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart2,
  Bell,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  FlaskConical,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Monitor,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  ScrollText,
  Settings,
  UserRoundCheck,
  Users,
  WalletCards,
} from 'lucide-react';
import { useAuth } from '../../lib/auth';
import schaidLogo from '../../assets/schaid.png';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  requiredPermissions?: string[];
  allowedRoles?: string[];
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
    title: 'Teaching & learning',
    items: [
      {
        to: '/app/academic/courses',
        label: 'Courses',
        icon: <BookOpen size={16} />,
        requiredPermissions: ['academic.manage', 'lms.manage', 'lms.learn'],
      },
      {
        to: '/app/academic/registration',
        label: 'Course registration',
        icon: <GraduationCap size={16} />,
        requiredPermissions: ['teach.view_own'],
      },
      {
        to: '/app/academic/learning',
        label: 'Learning workspace',
        icon: <ClipboardCheck size={16} />,
        requiredPermissions: ['academic.manage', 'lms.manage', 'lms.learn'],
      },
      {
        to: '/app/academic/grades',
        label: 'Gradebook',
        icon: <BarChart2 size={16} />,
        requiredPermissions: ['teach.manage', 'teach.view_own', 'teach.override'],
      },
      {
        to: '/app/academic/approvals',
        label: 'Results approval',
        icon: <ShieldCheck size={16} />,
        requiredPermissions: ['academic.manage', 'institution.settings'],
      },
      {
        to: '/app/attendance',
        label: 'Attendance',
        icon: <ScanLine size={16} />,
        requiredPermissions: ['attendance.view', 'attendance.check_in'],
      },
      {
        to: '/app/attendance/manual',
        label: 'Manual attendance',
        icon: <ClipboardCheck size={16} />,
        requiredPermissions: ['attendance.view', 'attendance.manage', 'teach.manage', 'teach.view_own'],
      },
      {
        to: '/app/attendance/check-in',
        label: 'Check in',
        icon: <ClipboardCheck size={16} />,
        requiredPermissions: ['attendance.check_in'],
      },
      {
        to: '/app/attendance/sessions',
        label: 'Class sessions',
        icon: <CalendarDays size={16} />,
        requiredPermissions: ['attendance.view', 'teach.view_own'],
      },
      {
        to: '/app/attendance/approvals',
        label: 'Attendance approvals',
        icon: <UserRoundCheck size={16} />,
        requiredPermissions: ['attendance.approve'],
      },
      {
        to: '/app/attendance/reports',
        label: 'Attendance reports',
        icon: <BarChart2 size={16} />,
        requiredPermissions: ['attendance.view'],
      },
      {
        to: '/app/attendance/locations',
        label: 'Locations & policy',
        icon: <Settings size={16} />,
        requiredPermissions: ['attendance.settings.manage'],
      },
    ],
  },
  {
    title: 'Administration',
    items: [
      {
        to: '/app/academic/structure',
        label: 'Academic structure',
        icon: <GraduationCap size={16} />,
        requiredPermissions: ['academic.manage'],
      },
      {
        to: '/app/admin/users',
        label: 'Users & roles',
        icon: <Users size={16} />,
        requiredPermissions: ['membership.read', 'membership.manage', 'user.invite'],
      },
      {
        to: '/app/admin/admissions',
        label: 'Admissions',
        icon: <UserRoundCheck size={16} />,
        allowedRoles: ['school_admin'],
      },
      {
        to: '/app/admin/hr',
        label: 'Staff',
        icon: <Users size={16} />,
        allowedRoles: ['school_admin', 'department_admin'],
      },
      {
        to: '/app/hr/attendance',
        label: 'Staff attendance',
        icon: <CalendarDays size={16} />,
        allowedRoles: ['school_admin', 'department_admin'],
      },
      {
        to: '/app/finance/fees',
        label: 'Fees & invoices',
        icon: <WalletCards size={16} />,
        allowedRoles: ['school_admin'],
      },
      {
        to: '/app/finance/payments',
        label: 'Payments',
        icon: <ReceiptText size={16} />,
        allowedRoles: ['school_admin'],
      },
      {
        to: '/app/finance/expenses',
        label: 'Expenses',
        icon: <ReceiptText size={16} />,
        allowedRoles: ['school_admin'],
      },
      {
        to: '/app/admin/inventory',
        label: 'Inventory',
        icon: <Landmark size={16} />,
        allowedRoles: ['school_admin'],
      },
    ],
  },
  {
    title: 'Research',
    items: [
      {
        to: '/app/research',
        label: 'Research workspace',
        icon: <FlaskConical size={16} />,
        requiredPermissions: ['research.create', 'research.supervise', 'research.metadata.read'],
      },
    ],
  },
  {
    title: 'Institution',
    items: [
      {
        to: '/app/audit',
        label: 'Audit log',
        icon: <ScrollText size={16} />,
        requiredPermissions: ['audit.read'],
      },
      {
        to: '/app/platform/institutions',
        label: 'Institutions',
        icon: <Landmark size={16} />,
        requiredPermissions: ['institution.manage'],
      },
    ],
  },
  {
    title: 'Portals',
    items: [
      {
        to: '/app/portals/student',
        label: 'Student portal',
        icon: <Monitor size={16} />,
        allowedRoles: ['student', 'class_rep'],
      },
      {
        to: '/app/portals/parent',
        label: 'Parent portal',
        icon: <Monitor size={16} />,
        allowedRoles: ['parent'],
      },
      { to: '/app/portals/notifications', label: 'Notifications', icon: <Bell size={16} /> },
    ],
  },
];

export default function Sidebar({ onNavigate }: { onNavigate?: MouseEventHandler<HTMLAnchorElement> }) {
  const { user, roleKeys, permissions, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const displayName = user?.preferredName || user?.name || 'Schaid user';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
  const allowedItems = navSections.map((section) => ({
    ...section,
    items: section.items.filter((item) =>
      !item.requiredPermissions && !item.allowedRoles
      || item.requiredPermissions?.some((permission) => permissions.includes(permission))
      || item.allowedRoles?.some((role) => roleKeys.includes(role))
    ),
  })).filter((section) => section.items.length > 0);

  const primaryItems = [
    { to: '/app', label: 'Home', icon: <LayoutDashboard size={18} /> },
    { to: '/app/academic/courses', label: 'Courses', icon: <BookOpen size={18} /> },
    { to: '/app/attendance', label: 'Attendance', icon: <ScanLine size={18} /> },
    { to: '/app/tasks', label: 'Tasks', icon: <CheckSquare size={18} /> },
  ].filter((item) => allowedItems.some((section) => section.items.some((allowed) => allowed.to === item.to)));

  useEffect(() => {
    if (!mobileMoreOpen) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileMoreOpen(false);
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [mobileMoreOpen]);

  return (
    <>
      <aside className="sidebar">
        <div className="sidebar-logo">
          <img src={schaidLogo} alt="Schaid" className="schaid-logo-img" />
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          {allowedItems.map((section) => (
            <div className="sidebar-section" key={section.title}>
              <h2 className="sidebar-section-label">{section.title}</h2>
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
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-user">
          <div className="avatar avatar-sm sidebar-user-avatar" aria-hidden="true">{initials}</div>
          <div className="sidebar-user-info">
            <strong>{displayName}</strong>
            <span>{roleKeys[0]?.replace(/_/g, ' ') ?? 'Member'}</span>
          </div>
          <Link className="topbar-icon-btn" to="/app/profile" title="Profile & preferences" aria-label="Profile and preferences">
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

      <nav className="mobile-primary-nav" aria-label="Primary mobile navigation">
        {primaryItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/app'}
            onClick={() => setMobileMoreOpen(false)}
            className={({ isActive }) => `mobile-primary-link${isActive ? ' active' : ''}`}
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          className={`mobile-primary-link${mobileMoreOpen ? ' active' : ''}`}
          aria-expanded={mobileMoreOpen}
          aria-controls="mobile-more-navigation"
          onClick={() => setMobileMoreOpen((open) => !open)}
        >
          <MoreHorizontal size={18} aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      <div className="mobile-more-panel" id="mobile-more-navigation" hidden={!mobileMoreOpen}>
        <nav aria-label="More destinations">
          {allowedItems
            .filter((section) => section.items.some((item) =>
              !primaryItems.some((primary) => primary.to === item.to)
            ))
            .map((section) => (
              <div className="mobile-more-section" key={section.title}>
                <h2>{section.title}</h2>
                {section.items
                  .filter((item) => !primaryItems.some((primary) => primary.to === item.to))
                  .map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMoreOpen(false)}
                      className={({ isActive }) => `mobile-more-link${isActive ? ' active' : ''}`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
              </div>
            ))}
        </nav>
        <Link className="mobile-more-profile" to="/app/profile" onClick={() => setMobileMoreOpen(false)}>
          <Settings size={16} /> Profile & preferences
        </Link>
      </div>
    </>
  );
}
