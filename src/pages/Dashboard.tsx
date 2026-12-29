import type { ReactNode } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  FlaskConical,
  GraduationCap,
  Landmark,
  ScanLine,
  Users,
  WalletCards,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';

interface WorkspaceAction {
  title: string;
  description: string;
  to: string;
  icon: ReactNode;
}

export default function Dashboard() {
  const { user, roleKeys, activeInstitutionId, memberships } = useAuth();
  const activeMembership = memberships.find((membership) => membership.institutionId === activeInstitutionId);
  const institutionName = activeMembership?.institution?.name;
  const firstName = user?.preferredName || user?.name?.trim().split(/\s+/)[0];
  const hasRole = (...roles: string[]) => roles.some((role) => roleKeys.includes(role));
  const isPlatformAdmin = user?.isPlatformAdmin || hasRole('super_admin');
  const isSchoolAdmin = hasRole('school_admin');
  const isDepartmentAdmin = hasRole('department_admin');
  const isLecturer = hasRole('lecturer');
  const isStudent = hasRole('student');
  const isSupervisor = hasRole('research_supervisor');
  const isResearcher = hasRole('researcher');
  const isParent = hasRole('parent');
  const isClassRep = hasRole('class_rep');
  const roleLabel = isPlatformAdmin
    ? 'Platform administrator'
    : isSchoolAdmin
      ? 'School administrator'
      : isDepartmentAdmin
        ? 'Department administrator'
        : isLecturer
          ? 'Lecturer'
          : isStudent
            ? 'Student'
            : isSupervisor
              ? 'Research supervisor'
              : isResearcher
                ? 'Researcher'
                : isParent
                  ? 'Parent'
                  : isClassRep
                    ? 'Class representative'
                    : 'Workspace member';

  const actions: WorkspaceAction[] = [];

  if (isPlatformAdmin) {
    actions.push({
      title: 'Manage institutions',
      description: 'Review institution setup and platform administration.',
      to: '/app/platform/institutions',
      icon: <Landmark size={18} />,
    });
  }

  if (isSchoolAdmin || isDepartmentAdmin) {
    actions.push({
      title: 'Academic structure',
      description: 'Manage the academic organization and course setup.',
      to: '/app/academic/structure',
      icon: <GraduationCap size={18} />,
    });
    actions.push({
      title: 'People & admissions',
      description: 'Continue institution administration and applicant review.',
      to: isSchoolAdmin ? '/app/admin/admissions' : '/app/admin/users',
      icon: <Users size={18} />,
    });
    actions.push({
      title: 'Attendance operations',
      description: 'Review sessions, exceptions, and attendance records.',
      to: '/app/attendance',
      icon: <ScanLine size={18} />,
    });
    if (isSchoolAdmin) {
      actions.push({
        title: 'Finance',
        description: 'Open fee, payment, and expense workflows.',
        to: '/app/finance/fees',
        icon: <WalletCards size={18} />,
      });
    }
  }

  if (isLecturer) {
    actions.push(
      {
        title: 'My courses',
        description: 'Open course materials and teaching workspaces.',
        to: '/app/academic/courses',
        icon: <BookOpen size={18} />,
      },
      {
        title: 'Gradebook',
        description: 'Review assessment and grading workflows.',
        to: '/app/academic/grades',
        icon: <BarChart3 size={18} />,
      },
      {
        title: 'Attendance',
        description: 'Open class attendance and check-in tools.',
        to: '/app/attendance',
        icon: <ClipboardCheck size={18} />,
      },
    );
  }

  if (isStudent || isClassRep) {
    actions.push(
      {
        title: 'Learning workspace',
        description: 'Continue to course materials and learning activity.',
        to: '/app/academic/learning',
        icon: <BookOpen size={18} />,
      },
      {
        title: 'My attendance',
        description: 'View attendance and check-in options.',
        to: '/app/attendance',
        icon: <CalendarDays size={18} />,
      },
      {
        title: 'Student portal',
        description: 'Open your student workspace.',
        to: '/app/portals/student',
        icon: <GraduationCap size={18} />,
      },
    );
  }

  if (isSupervisor || isResearcher) {
    actions.push({
      title: 'Research workspace',
      description: isSupervisor
        ? 'Continue to assigned research and supervision work.'
        : 'Continue to your projects, references, and research tasks.',
      to: '/app/research',
      icon: <FlaskConical size={18} />,
    });
  }

  if (isParent) {
    actions.push({
      title: 'Parent portal',
      description: 'Open the family and student information workspace.',
      to: '/app/portals/parent',
      icon: <Users size={18} />,
    });
  }

  if (actions.length === 0) {
    actions.push({
      title: 'My tasks',
      description: 'Review the work and follow-ups available in your workspace.',
      to: '/app/tasks',
      icon: <CheckSquare size={18} />,
    });
  }

  const uniqueActions = actions.filter((action, index) =>
    actions.findIndex((candidate) => candidate.to === action.to) === index
  );
  const firstAction = uniqueActions[0];
  const greeting = firstName ? `Welcome back, ${firstName}` : 'Your Schaid workspace';

  return (
    <main className="foundation-page dashboard-page">
      <header className="foundation-header dashboard-header">
        <div>
          <p className="dashboard-context">
            <span>{institutionName ?? 'Schaid workspace'}</span>
            <span aria-hidden="true">/</span>
            <span>{roleLabel}</span>
          </p>
          <h1>{greeting}</h1>
          <span className="dashboard-intro">Pick up your work from the areas relevant to your role.</span>
        </div>
        {firstAction && (
          <Link className="foundation-primary" to={firstAction.to}>
            {firstAction.title} <ArrowRight size={15} />
          </Link>
        )}
      </header>

      <section className="dashboard-section" aria-labelledby="dashboard-shortcuts-title">
        <div className="dashboard-section-heading">
          <div>
            <p className="overview-eyebrow">Your workspace</p>
            <h2 id="dashboard-shortcuts-title">Quick access</h2>
          </div>
          <Link className="dashboard-all-tasks" to="/app/tasks">
            View my tasks <ArrowRight size={14} />
          </Link>
        </div>
        <div className="dashboard-action-grid">
          {uniqueActions.map((action) => (
            <Link className="dashboard-action-card" key={action.to} to={action.to}>
              <span className="dashboard-action-icon" aria-hidden="true">{action.icon}</span>
              <span className="dashboard-action-copy">
                <strong>{action.title}</strong>
                <span>{action.description}</span>
              </span>
              <ArrowRight className="dashboard-action-arrow" size={16} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="dashboard-note" aria-label="Workspace guidance">
        <div className="dashboard-note-icon" aria-hidden="true"><CheckSquare size={18} /></div>
        <div>
          <strong>Start with your next task</strong>
          <p>Use the navigation to move between your courses, records, and institution tools. Available actions depend on your assigned role.</p>
        </div>
        <Link to="/app/tasks" aria-label="Open my tasks"><ArrowRight size={17} /></Link>
      </section>
    </main>
  );
}
