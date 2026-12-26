import { Link, useLocation } from 'react-router-dom';
import { Search, Bell, Menu, ChevronDown, Building2 } from 'lucide-react';
import { useState } from 'react';
import type { MouseEventHandler } from 'react';
import { useAuth } from '../../lib/auth';

const routeTitles: Record<string, string> = {
  '/app': 'Dashboard',
  '/app/profile': 'Profile & Preferences',
  '/app/audit': 'Audit log',
  '/app/release': 'Pilot Release Readiness',
  '/app/platform/institutions': 'Institution administration',
  '/app/admin/users': 'User Management & RBAC',
  '/app/academic/courses': 'Course & Curriculum',
  '/app/academic/structure': 'Academic Structure',
  '/app/academic/timetable': 'Timetable & Scheduling',
  '/app/academic/attendance': 'Class Attendance',
  '/app/attendance': 'Unified Attendance',
  '/app/attendance/check-in': 'Geo Check-In',
  '/app/attendance/sessions': 'Class Attendance Sessions',
  '/app/attendance/approvals': 'Attendance Approvals',
  '/app/attendance/reports': 'Attendance Reports',
  '/app/attendance/locations': 'Locations & Geofence Policy',
  '/app/hr/attendance': 'Staff Attendance',
  '/app/academic/grades': 'Gradebook & Assessment',
  '/app/academic/learning': 'Learning workspace',
  '/app/research': 'Research Workspace',
  '/app/portals/student': 'Student Portal',
  '/app/portals/notifications': 'Notifications',
};

export default function Header({ onMenuClick }: { onMenuClick: MouseEventHandler<HTMLButtonElement> }) {
  const { pathname } = useLocation();
  const title = routeTitles[pathname] ?? 'Schaid';
  const [institutionOpen, setInstitutionOpen] = useState(false);
  const { memberships, activeInstitutionId, switchInstitution } = useAuth();

  const activeMembership = memberships.find((m) => m.institutionId === activeInstitutionId);
  const activeName = activeMembership?.institution?.name ?? 'Accra Technical University';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="topbar-menu-btn" type="button" aria-label="Open navigation menu" onClick={onMenuClick}>
          <Menu size={18} />
        </button>
        <span className="topbar-title">{title}</span>
        <div className="topbar-search">
          <Search size={14} />
          <input type="search" placeholder="Search courses, people, research…" id="global-search" />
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
              <strong>{activeName}</strong>
            </span>
            <ChevronDown size={14} />
          </button>
          {institutionOpen && (
            <div className="institution-menu" role="menu">
              {memberships.map((m) => (
                <button
                  key={m.institutionId}
                  type="button"
                  role="menuitem"
                  className={`institution-option${m.institutionId === activeInstitutionId ? ' active' : ''}`}
                  onClick={async () => {
                    await switchInstitution(m.institutionId);
                    setInstitutionOpen(false);
                  }}
                >
                  <span><Building2 size={14} /></span>
                  <div>
                    <strong>{m.institution?.name ?? m.institutionId}</strong>
                    <small>{m.roleKeys.join(', ')}</small>
                  </div>
                  {m.institutionId === activeInstitutionId && <i />}
                </button>
              ))}
              <Link to="/choose-institution" className="institution-option institution-option-all" onClick={() => setInstitutionOpen(false)}>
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
