import { useEffect, useState, type MouseEventHandler } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Bell, Building2, ChevronDown, Menu } from 'lucide-react';
import { useAuth } from '../../lib/auth';

const routeTitles: Record<string, string> = {
  '/app': 'Dashboard',
  '/app/profile': 'Profile & preferences',
  '/app/audit': 'Audit log',
  '/app/platform/institutions': 'Institution administration',
  '/app/admin/users': 'Users & roles',
  '/app/admin/admissions': 'Admissions',
  '/app/admin/hr': 'Staff',
  '/app/admin/inventory': 'Inventory',
  '/app/academic/courses': 'Courses',
  '/app/academic/structure': 'Academic structure',
  '/app/academic/attendance': 'Class attendance',
  '/app/academic/grades': 'Gradebook',
  '/app/academic/learning': 'Learning workspace',
  '/app/attendance': 'Attendance',
  '/app/attendance/check-in': 'Check in',
  '/app/attendance/sessions': 'Class sessions',
  '/app/attendance/approvals': 'Attendance approvals',
  '/app/attendance/reports': 'Attendance reports',
  '/app/attendance/locations': 'Locations & policy',
  '/app/hr/attendance': 'Staff attendance',
  '/app/hr/attendance/history': 'Staff attendance history',
  '/app/hr/attendance/approvals': 'Staff attendance approvals',
  '/app/hr/attendance/reports': 'Staff attendance reports',
  '/app/hr/attendance/settings': 'Staff attendance settings',
  '/app/research': 'Research workspace',
  '/app/tasks': 'My tasks',
  '/app/finance/fees': 'Fees & invoices',
  '/app/finance/payments': 'Payments',
  '/app/finance/expenses': 'Expenses',
  '/app/portals/student': 'Student portal',
  '/app/portals/parent': 'Parent portal',
  '/app/portals/notifications': 'Notifications',
};

interface HeaderProps {
  onMenuClick: MouseEventHandler<HTMLButtonElement>;
  menuExpanded: boolean;
}

export default function Header({ onMenuClick, menuExpanded }: HeaderProps) {
  const { pathname } = useLocation();
  const title = routeTitles[pathname] ?? 'Schaid';
  const [institutionOpen, setInstitutionOpen] = useState(false);
  const [switchingInstitutionId, setSwitchingInstitutionId] = useState<string | null>(null);
  const [switchError, setSwitchError] = useState('');
  const { memberships, activeInstitutionId, switchInstitution } = useAuth();
  const queryClient = useQueryClient();
  const activeMembership = memberships.find((membership) => membership.institutionId === activeInstitutionId);
  const activeName = activeMembership?.institution?.name;
  const canSwitchInstitution = memberships.length > 1;

  useEffect(() => {
    document.title = `${title} | Schaid`;
  }, [title]);

  useEffect(() => {
    if (!institutionOpen) return;
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setInstitutionOpen(false);
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [institutionOpen]);

  async function handleInstitutionSwitch(institutionId: string) {
    if (institutionId === activeInstitutionId) {
      setInstitutionOpen(false);
      return;
    }

    setSwitchError('');
    setSwitchingInstitutionId(institutionId);
    try {
      await switchInstitution(institutionId);
      setInstitutionOpen(false);
      queryClient.clear();
      window.location.reload();
    } catch (error) {
      setSwitchError(error instanceof Error ? error.message : 'Institution switch failed. Please try again.');
    } finally {
      setSwitchingInstitutionId(null);
    }
  }

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          className="topbar-menu-btn"
          type="button"
          aria-label={menuExpanded ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuExpanded}
          onClick={onMenuClick}
        >
          <Menu size={18} />
        </button>
        <nav className="topbar-breadcrumbs" aria-label="Breadcrumb">
          <Link to="/app">Workspace</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>
      </div>

      <div className="topbar-right">
        {activeName && (
          canSwitchInstitution ? (
            <div className="institution-switcher">
              <button
                type="button"
                className="institution-switcher-trigger"
                aria-expanded={institutionOpen}
                aria-controls="institution-switcher-menu"
                onClick={() => {
                  setSwitchError('');
                  setInstitutionOpen((open) => !open);
                }}
              >
                <span className="institution-logo"><Building2 size={14} /></span>
                <span>
                  <small>Institution</small>
                  <strong>{activeName}</strong>
                </span>
                <ChevronDown size={14} />
              </button>
              <div
                className="institution-menu"
                id="institution-switcher-menu"
                role="group"
                aria-label="Switch institution"
                hidden={!institutionOpen}
              >
                  {memberships.map((membership) => (
                    <button
                      key={membership.institutionId}
                      type="button"
                      className={`institution-option${membership.institutionId === activeInstitutionId ? ' active' : ''}`}
                      disabled={switchingInstitutionId !== null}
                      onClick={() => void handleInstitutionSwitch(membership.institutionId)}
                    >
                      <span><Building2 size={14} /></span>
                      <span className="institution-option-copy">
                        <strong>{membership.institution?.name ?? membership.institutionId}</strong>
                        <small>{membership.roleKeys.map((role) => role.replace(/_/g, ' ')).join(', ')}</small>
                      </span>
                      {switchingInstitutionId === membership.institutionId
                        ? <span className="institution-switching">Switching…</span>
                        : membership.institutionId === activeInstitutionId && <i aria-label="Current institution" />}
                    </button>
                  ))}
                  <Link
                    to="/choose-institution"
                    className="institution-option institution-option-all"
                    onClick={() => setInstitutionOpen(false)}
                  >
                    Manage institutions
                  </Link>
                  {switchError && <p className="institution-switch-error" role="alert">{switchError}</p>}
              </div>
            </div>
          ) : (
            <div className="institution-context" aria-label={`Institution: ${activeName}`}>
              <span className="institution-logo"><Building2 size={14} /></span>
              <span><small>Institution</small><strong>{activeName}</strong></span>
            </div>
          )
        )}
        <Link
          className="topbar-icon-btn"
          to="/app/portals/notifications"
          id="btn-notifications"
          title="Notifications"
          aria-label="Notifications"
        >
          <Bell size={16} />
        </Link>
      </div>
    </header>
  );
}
