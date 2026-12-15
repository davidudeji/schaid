import { Link, useLocation } from 'react-router-dom';
import { Search, Bell, Menu, ChevronDown, Building2 } from 'lucide-react';
import { useState } from 'react';
import type { MouseEventHandler } from 'react';

const routeTitles: Record<string, string> = {
  '/app': 'Dashboard',
  '/app/profile': 'Profile & Preferences',
  '/app/audit': 'Audit log',
  '/app/release': 'Pilot Release Readiness',
  '/app/platform/institutions': 'Institution administration',
  '/app/admin/users': 'User Management & RBAC',
  '/app/admin/admissions': 'Admissions Portal',
  '/app/admin/hr': 'HR & Payroll',
  '/app/admin/inventory': 'Inventory & Assets',
  '/app/academic/courses': 'Course & Curriculum',
  '/app/academic/structure': 'Academic Structure',
  '/app/academic/timetable': 'Timetable & Scheduling',
  '/app/academic/attendance': 'Attendance Management',
  '/app/academic/grades': 'Gradebook & GPA',
  '/app/academic/learning': 'Learning & Assignments',
  '/app/research': 'Research Workspace',
  '/app/finance/fees': 'Fee Collection',
  '/app/finance/payments': 'Payment Gateways',
  '/app/finance/expenses': 'Expense Tracking',
  '/app/portals/student': 'Student Portal',
  '/app/portals/parent': 'Parent Portal',
  '/app/portals/notifications': 'Mass Notifications',
};

export default function Header({ onMenuClick }: { onMenuClick: MouseEventHandler<HTMLButtonElement> }) {
  const { pathname } = useLocation();
  const title = routeTitles[pathname] ?? 'Schaid ERP';
  const [institutionOpen, setInstitutionOpen] = useState(false);

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="topbar-menu-btn" type="button" aria-label="Open navigation menu" onClick={onMenuClick}>
          <Menu size={18} />
        </button>
        <span className="topbar-title">{title}</span>
        <div className="topbar-search">
          <Search size={14} />
          <input type="search" placeholder="Search students, courses, invoices…" id="global-search" />
        </div>
      </div>

      <div className="topbar-right">
        <div className="institution-switcher">
          <button
            type="button"
            className="institution-switcher-trigger"
            aria-expanded={institutionOpen}
            onClick={() => setInstitutionOpen((open) => !open)}
          >
            <span className="institution-logo"><Building2 size={14} /></span>
            <span>
              <small>Institution</small>
              <strong>Accra Technical University</strong>
            </span>
            <ChevronDown size={14} />
          </button>
          {institutionOpen && (
            <div className="institution-menu" role="menu">
              <button type="button" role="menuitem" className="institution-option active">
                <span><Building2 size={14} /></span>
                <div><strong>Accra Technical University</strong><small>Active institution</small></div>
                <i />
              </button>
              <button type="button" role="menuitem" className="institution-option">
                <span><Building2 size={14} /></span>
                <div><strong>Schaid Business School</strong><small>Administrator</small></div>
              </button>
              <Link to="/choose-institution" className="institution-option institution-option-all">
                Manage institutions
              </Link>
            </div>
          )}
        </div>
        <Link className="topbar-icon-btn" to="/app/portals/notifications" id="btn-notifications" title="Notifications" aria-label="Notifications">
          <Bell size={16} />
          <span className="notif-dot" />
        </Link>
      </div>
    </header>
  );
}
