import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Download,
  Filter,
  LayoutDashboard,
  LocateFixed,
  MapPin,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch, getStoredToken } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatDistance, type GeoLocationTarget } from '../../lib/geolocation';
import CheckInPanel from './CheckInPanel';
import ExceptionsPanel from './ExceptionsPanel';
import HistoryPanel from './HistoryPanel';
import LocationsSettingsPanel from './LocationsSettingsPanel';
import OverviewPanel from './OverviewPanel';
import ReportsPanel from './ReportsPanel';
import SessionsPanel from './SessionsPanel';
import {
  formatMinutes,
  type AdminClassOption,
  type AttendancePolicy,
  type AttendanceTab,
  type ClassSessionItem,
  type CorrectionItem,
  type DepartmentOption,
  type HolidayItem,
  type MyStatusResponse,
  type OnDemandEventsResponse,
  type OverviewResponse,
  type UnifiedOverviewRow,
} from './types';

const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api/v1';

interface Props {
  initialTab?: AttendanceTab;
  initialScope?: 'all' | 'staff' | 'student';
}

export default function UnifiedAttendance({
  initialTab,
  initialScope = 'all',
}: Props) {
  const { permissions, roleKeys } = useAuth();
  const canViewOverview = permissions.includes('attendance.view') || permissions.includes('teach.manage');
  const canViewStaff = permissions.includes('attendance.view');
  const canManageSessions = permissions.includes('teach.manage') || permissions.includes('attendance.manage');
  const canApprove = permissions.includes('attendance.approve') || permissions.includes('teach.override');
  const canManageSettings = permissions.includes('attendance.settings.manage') || roleKeys.includes('school_admin');
  const canViewReports = permissions.includes('attendance.view') || permissions.includes('teach.manage');

  const todayIso = new Date().toISOString().slice(0, 10);
  const weekAgoIso = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
  const monthAgoIso = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);

  const defaultTab: AttendanceTab = initialTab ?? (canViewOverview ? 'overview' : 'check-in');

  const [tab, setTab] = useState<AttendanceTab>(defaultTab);
  const [date, setDate] = useState(todayIso);
  const [scope, setScope] = useState<'all' | 'staff' | 'student'>(initialScope);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [verificationFilter, setVerificationFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [myStatus, setMyStatus] = useState<MyStatusResponse | null>(null);
  const [sessions, setSessions] = useState<ClassSessionItem[]>([]);
  const [classes, setClasses] = useState<AdminClassOption[]>([]);
  const [locations, setLocations] = useState<GeoLocationTarget[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [policy, setPolicy] = useState<AttendancePolicy | null>(null);
  const [corrections, setCorrections] = useState<CorrectionItem[]>([]);

  // On-demand row expansion cache (avoids N+1 initial payloads)
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [eventsCache, setEventsCache] = useState<Record<string, OnDemandEventsResponse>>({});
  const [loadingEventsId, setLoadingEventsId] = useState<string | null>(null);
  const [selected, setSelected] = useState<UnifiedOverviewRow | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Decision modal (Approve / Reject / Request Info)
  const [decisionTarget, setDecisionTarget] = useState<{
    item: CorrectionItem;
    action: 'APPROVE' | 'REJECT' | 'REQUEST_INFO';
  } | null>(null);
  const [decisionReason, setDecisionReason] = useState('');

  // Submit correction / excuse modal
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [reqSubjectType, setReqSubjectType] = useState<'STAFF' | 'STUDENT'>(
    roleKeys.includes('student') && !roleKeys.includes('lecturer') && !roleKeys.includes('school_admin') ? 'STUDENT' : 'STAFF',
  );
  const [reqSessionId, setReqSessionId] = useState('');
  const [reqType, setReqType] = useState<'CLOCK_IN' | 'CLOCK_OUT' | 'STATUS'>('CLOCK_IN');
  const [reqDate, setReqDate] = useState(todayIso);
  const [reqOriginal, setReqOriginal] = useState('');
  const [reqValue, setReqValue] = useState(
    roleKeys.includes('student') && !roleKeys.includes('lecturer') && !roleKeys.includes('school_admin') ? 'EXCUSED' : '',
  );
  const [reqAttachment, setReqAttachment] = useState('');
  const [reqReason, setReqReason] = useState('');

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setScope(initialScope);
  }, [initialScope]);

  useEffect(() => {
    if (!selected) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [selected]);

  const loadMeta = useCallback(async () => {
    try {
      const [locRes, setRes, holRes] = await Promise.all([
        apiFetch<{ items: GeoLocationTarget[] }>('/attendance/locations?includeInactive=true'),
        apiFetch<{ policy: AttendancePolicy; departments: DepartmentOption[] }>('/attendance/settings'),
        apiFetch<{ items: HolidayItem[] }>('/attendance/holidays'),
      ]);
      setLocations(locRes.items);
      setPolicy(setRes.policy);
      setDepartments(setRes.departments ?? []);
      setHolidays(holRes.items);
    } catch {
      // ignore if user lacks tenant context yet
    }
  }, []);

  const loadOverview = useCallback(async () => {
    if (!canViewOverview) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        date,
        subjectType: scope,
        sort,
        page: String(page),
        pageSize: '20',
      });
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      if (verificationFilter) params.set('verificationStatus', verificationFilter);
      if (locationFilter) params.set('locationId', locationFilter);
      if (departmentFilter) params.set('departmentId', departmentFilter);
      setOverview(await apiFetch<OverviewResponse>(`/attendance/overview?${params}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attendance.');
    } finally {
      setLoading(false);
    }
  }, [canViewOverview, date, scope, sort, page, search, statusFilter, verificationFilter, locationFilter, departmentFilter]);

  const loadMyStatus = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setMyStatus(await apiFetch<MyStatusResponse>('/attendance/my-status'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load check-in status.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sessionRes, classRes] = await Promise.all([
        apiFetch<{ items: ClassSessionItem[] }>('/attendance/sessions'),
        canManageSessions
          ? apiFetch<{ items: AdminClassOption[] }>('/admin/classes')
          : Promise.resolve({ items: [] }),
      ]);
      setSessions(sessionRes.items);
      setClasses(classRes.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load class sessions.');
    } finally {
      setLoading(false);
    }
  }, [canManageSessions]);

  const loadCorrections = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ items: CorrectionItem[] }>('/attendance/corrections');
      setCorrections(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load corrections.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    if (tab === 'overview' || tab === 'daily' || tab === 'history') void loadOverview();
    else if (tab === 'check-in') void loadMyStatus();
    else if (tab === 'sessions') void loadSessions();
    else if (tab === 'approvals') {
      void loadCorrections();
      void loadSessions();
    } else if (tab === 'locations') void loadMeta();
  }, [tab, loadOverview, loadMyStatus, loadSessions, loadCorrections, loadMeta]);

  async function fetchRowEvents(row: UnifiedOverviewRow) {
    const cacheKey = `${row.id}:${date}`;
    if (eventsCache[cacheKey]) return eventsCache[cacheKey];
    setLoadingEventsId(row.id);
    try {
      const params = new URLSearchParams({ date, subjectType: row.subjectType });
      if (row.sessionId) params.set('sessionId', row.sessionId);
      const data = await apiFetch<OnDemandEventsResponse>(`/attendance/events/${row.membershipId}?${params}`);
      setEventsCache((prev) => ({ ...prev, [cacheKey]: data }));
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attendance event history.');
      return null;
    } finally {
      setLoadingEventsId(null);
    }
  }

  async function toggleExpand(row: UnifiedOverviewRow) {
    if (expandedRowId === row.id) {
      setExpandedRowId(null);
      return;
    }
    setExpandedRowId(row.id);
    await fetchRowEvents(row);
  }

  async function openDrawer(row: UnifiedOverviewRow) {
    setSelected(row);
    await fetchRowEvents(row);
  }

  async function submitDecision(e: React.FormEvent) {
    e.preventDefault();
    if (!decisionTarget) return;
    if ((decisionTarget.action === 'REJECT' || decisionTarget.action === 'REQUEST_INFO') && !decisionReason.trim()) {
      setError('A reason or clarification prompt is required.');
      return;
    }
    setError('');
    setSuccess('');
    try {
      await apiFetch(`/attendance/corrections/${decisionTarget.item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          action: decisionTarget.action,
          reason: decisionReason.trim() || undefined,
        }),
      });
      const verb =
        decisionTarget.action === 'APPROVE'
          ? 'approved (original event preserved immutably)'
          : decisionTarget.action === 'REJECT'
            ? 'rejected'
            : 'returned for additional information';
      setSuccess(`Correction ${verb}.`);
      setDecisionTarget(null);
      setDecisionReason('');
      setEventsCache({});
      await Promise.all([loadCorrections(), loadOverview()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process correction.');
    }
  }

  async function submitCorrectionRequest(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await apiFetch('/attendance/corrections', {
        method: 'POST',
        body: JSON.stringify({
          subjectType: reqSubjectType,
          sessionId: reqSubjectType === 'STUDENT' && reqSessionId ? reqSessionId : undefined,
          attachmentRef: reqAttachment.trim() || undefined,
          requestDate: reqDate,
          correctionType: reqSubjectType === 'STUDENT' ? 'STATUS' : reqType,
          originalValue: reqOriginal.trim() || '—',
          requestedValue: (reqSubjectType === 'STUDENT' ? (reqValue || 'EXCUSED') : reqValue).trim(),
          reason: reqReason.trim(),
        }),
      });
      setSuccess('Attendance correction / excuse request submitted.');
      setShowRequestModal(false);
      setReqOriginal('');
      setReqValue(reqSubjectType === 'STUDENT' ? 'EXCUSED' : '');
      setReqAttachment('');
      setReqReason('');
      await loadCorrections();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit correction request.');
    }
  }

  async function quickExportCsv() {
    setError('');
    try {
      const token = getStoredToken();
      const params = new URLSearchParams({ date, subjectType: scope });
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      if (verificationFilter) params.set('verificationStatus', verificationFilter);
      if (locationFilter) params.set('locationId', locationFilter);
      if (departmentFilter) params.set('departmentId', departmentFilter);
      const res = await fetch(
        `${API_BASE}/attendance/reports/export.csv?${params}`,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} },
      );
      if (!res.ok) throw new Error('Unable to export CSV report.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance-${date}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setSuccess(`Exported attendance-${date}.csv.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed.');
    }
  }

  const tabs: Array<{ id: AttendanceTab; label: string; icon: React.ReactNode; show: boolean }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard size={14} />, show: canViewOverview },
    { id: 'daily', label: 'Daily attendance', icon: <Users size={14} />, show: canViewOverview },
    { id: 'history', label: 'History', icon: <CalendarDays size={14} />, show: canViewStaff },
    { id: 'check-in', label: 'Geo check-in', icon: <LocateFixed size={14} />, show: true },
    { id: 'sessions', label: 'Class sessions', icon: <ClipboardCheck size={14} />, show: canManageSessions || roleKeys.includes('student') },
    { id: 'exceptions', label: 'Exceptions', icon: <AlertTriangle size={14} />, show: canViewStaff },
    { id: 'approvals', label: 'Corrections', icon: <CheckCircle2 size={14} />, show: true },
    { id: 'reports', label: 'Reports', icon: <BarChart3 size={14} />, show: canViewReports },
    { id: 'locations', label: 'Settings', icon: <Settings size={14} />, show: canManageSettings || canViewOverview },
  ];

  const activeFilters = [
    scope !== 'all' ? `Scope: ${scope}` : '',
    departmentFilter ? `Dept: ${departments.find((d) => d.id === departmentFilter)?.name ?? departmentFilter}` : '',
    statusFilter ? `Status: ${statusFilter.replace(/_/g, ' ')}` : '',
    verificationFilter ? `Geo: ${verificationFilter}` : '',
    locationFilter ? `Zone: ${locations.find((l) => l.id === locationFilter)?.name ?? locationFilter}` : '',
    search ? `Search: "${search}"` : '',
  ].filter(Boolean);

  const staffOptions = (overview?.items ?? [])
    .filter((r) => r.subjectType === 'STAFF')
    .map((r) => ({ membershipId: r.membershipId, identifier: r.identifier, name: r.name }));

  const activeLocationCount = locations.filter((l) => l.active).length;
  const selectedEvents = selected ? eventsCache[`${selected.id}:${date}`] : undefined;

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div>
          <p>People &amp; Academic Operations · Attendance Management · {activeLocationCount} active geofence zone{activeLocationCount === 1 ? '' : 's'}</p>
          <h1>Attendance Workspace</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canViewReports && (
            <button type="button" className="foundation-secondary" onClick={() => void quickExportCsv()}>
              <Download size={14} /> Export CSV
            </button>
          )}
          <button type="button" className="foundation-primary" onClick={() => setTab('check-in')}>
            <LocateFixed size={14} /> Mark attendance
          </button>
        </div>
      </header>

      <nav className="course-tabs" aria-label="Attendance workspace sections">
        {tabs.filter((t) => t.show).map((item) => (
          <button
            key={item.id}
            type="button"
            className={`course-tab ${tab === item.id ? 'course-tab-active' : ''}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={() => {
              setTab(item.id);
              setError('');
              setSuccess('');
            }}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>

      {error && (
        <div className="auth-notice" style={{ marginBottom: 14, borderColor: 'var(--rose-500)', color: 'var(--rose-400)' }}>
          <XCircle size={15} /> {error}
        </div>
      )}
      {success && (
        <div className="auth-notice" style={{ marginBottom: 14 }}>
          <CheckCircle2 size={15} /> {success}
        </div>
      )}

      {/* TAB 1: OVERVIEW (KPIs + Distribution + Trend + Dept Comparison) */}
      {tab === 'overview' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="foundation-panel" style={{ padding: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="attendance-scope-toggle" role="tablist" aria-label="Attendance scope">
              {([['all', 'All'], ['staff', 'Staff'], ['student', 'Students']] as const).map(([v, l]) => (
                <button key={v} type="button" className={scope === v ? 'active' : ''} onClick={() => { setScope(v); setPage(1); }}>{l}</button>
              ))}
            </div>
            <input className="foundation-input" type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1); setEventsCache({}); }} aria-label="Overview date" />
            <select className="foundation-input" value={departmentFilter} onChange={(e) => { setDepartmentFilter(e.target.value); setPage(1); }} aria-label="Department filter">
              <option value="">All departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <button type="button" className="foundation-secondary" onClick={() => void loadOverview()} disabled={loading}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
          <OverviewPanel
            overview={overview}
            loading={loading}
            onFilterDaily={(filter) => {
              setStatusFilter(filter);
              setPage(1);
              setTab('daily');
            }}
          />
        </div>
      )}

      {/* TAB 2: EMPLOYEE-CENTRIC DAILY ATTENDANCE (1 row per member per date + expandable history) */}
      {tab === 'daily' && (
        <section className="foundation-panel" style={{ overflow: 'hidden' }}>
          <div className="foundation-toolbar" style={{ display: 'flex', gap: 8, padding: 12, flexWrap: 'wrap' }}>
            <div className="attendance-scope-toggle" role="tablist" aria-label="Attendance audience filter">
              {([['all', 'All'], ['staff', 'Staff'], ['student', 'Students']] as const).map(([value, label]) => (
                <button key={value} type="button" className={scope === value ? 'active' : ''} onClick={() => { setScope(value); setPage(1); }}>{label}</button>
              ))}
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 190, flex: 1 }}>
              <Search size={15} />
              <input className="foundation-input" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name, ID, or course" />
            </label>
            <input className="foundation-input" type="date" value={date} onChange={(e) => { setDate(e.target.value); setPage(1); setEventsCache({}); setExpandedRowId(null); }} aria-label="Attendance date" />
            <select className="foundation-input" value={departmentFilter} onChange={(e) => { setDepartmentFilter(e.target.value); setPage(1); }} aria-label="Department">
              <option value="">All departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select className="foundation-input" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} aria-label="Status filter">
              <option value="">All statuses</option>
              <option value="PRESENT">Present</option>
              <option value="LATE">Late</option>
              <option value="ABSENT">Absent</option>
              <option value="EARLY_DEPARTURE">Early departure</option>
              <option value="HALF_DAY">Half day</option>
              <option value="INCOMPLETE">Incomplete</option>
              <option value="ON_LEAVE">On leave</option>
              <option value="EXCUSED">Excused</option>
              <option value="HOLIDAY">Holiday</option>
              <option value="REST_DAY">Rest day</option>
              <option value="IN_PROGRESS">In progress</option>
            </select>
            <select className="foundation-input" value={verificationFilter} onChange={(e) => { setVerificationFilter(e.target.value); setPage(1); }} aria-label="Geolocation verification">
              <option value="">All geo states</option>
              <option value="VERIFIED">Verified</option>
              <option value="UNVERIFIED">Outside radius</option>
              <option value="UNAVAILABLE">Unavailable</option>
            </select>
            <select className="foundation-input" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">
              <option value="name">Sort: Name (A-Z)</option>
              <option value="name_desc">Sort: Name (Z-A)</option>
              <option value="identifier">Sort: ID / Course</option>
              <option value="duration">Sort: Work duration</option>
              <option value="late">Sort: Late duration</option>
              <option value="status">Sort: Status</option>
            </select>
            <button
              type="button"
              className="foundation-secondary"
              onClick={() => {
                setSearch('');
                setStatusFilter('');
                setVerificationFilter('');
                setLocationFilter('');
                setDepartmentFilter('');
                setScope('all');
                setSort('name');
                setPage(1);
              }}
            >
              <RefreshCw size={14} /> Reset
            </button>
            <button type="button" className="foundation-secondary" onClick={() => void loadOverview()} disabled={loading}>
              <Filter size={14} /> Refresh
            </button>
          </div>

          {activeFilters.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', padding: '0 12px 10px' }}>
              {activeFilters.map((f) => (
                <span key={f} className="status-badge attendance-type-student">{f}</span>
              ))}
            </div>
          )}

          {loading ? (
            <div style={{ padding: 24 }}>Loading daily summaries…</div>
          ) : (
            <>
              <div className="institution-table-head attendance-daily-grid">
                <span>Member</span>
                <span>In / Out</span>
                <span>Work / Break</span>
                <span>Late</span>
                <span>Geo</span>
                <span>Status &amp; flags</span>
                <span>Actions</span>
              </div>
              {overview?.items.map((row) => {
                const isExpanded = expandedRowId === row.id;
                const rowData = eventsCache[`${row.id}:${date}`];
                return (
                  <div key={row.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <article className="institution-row attendance-daily-grid" style={{ borderBottom: 0 }}>
                      <div className="institution-name">
                        <button
                          type="button"
                          className="attendance-expand-btn"
                          aria-expanded={isExpanded}
                          aria-controls={`attendance-events-${row.id}`}
                          aria-label={`${isExpanded ? 'Collapse' : 'Expand'} attendance events for ${row.name}`}
                          onClick={() => void toggleExpand(row)}
                        >
                          {isExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </button>
                        <span>{row.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()}</span>
                        <div>
                          <strong>{row.name}</strong>
                          <small>{row.identifier} · {row.group} · {row.subjectType}</small>
                        </div>
                      </div>
                      <span>
                        {row.checkInTime ?? '—'} → {row.checkOutTime ?? '—'}
                      </span>
                      <span>
                        {formatMinutes(row.workDurationMinutes)}
                        <small style={{ display: 'block', color: 'var(--text-muted)' }}>
                          Break: {formatMinutes(row.breakDurationMinutes)}
                        </small>
                      </span>
                      <span>
                        {row.lateDurationMinutes > 0 ? `${row.lateDurationMinutes}m` : '—'}
                      </span>
                      <div>
                        <span className={`status-badge attendance-ver-${row.verificationStatus.toLowerCase()}`}>
                          <MapPin size={11} />
                          {row.verificationStatus}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        <span className={`status-badge status-${row.primaryStatus.toLowerCase()}`}>
                          {row.primaryStatus.replace(/_/g, ' ')}
                        </span>
                        {row.flags.filter((f) => f !== row.primaryStatus).slice(0, 2).map((flag) => (
                          <span key={flag} className="status-badge attendance-flag-pill">
                            {flag.replace(/_/g, ' ')}
                          </span>
                        ))}
                      </div>
                      <div>
                        <button
                          type="button"
                          className="foundation-secondary"
                          style={{ height: 30, fontSize: 11, padding: '0 8px' }}
                          onClick={() => void openDrawer(row)}
                        >
                          Details ({row.eventCount})
                        </button>
                      </div>
                    </article>

                    {/* Lazy-loaded expandable transaction history */}
                    {isExpanded && (
                      <div id={`attendance-events-${row.id}`} className="attendance-expanded-panel">
                        {loadingEventsId === row.id && !rowData ? (
                          <div className="attendance-muted">Loading attendance events…</div>
                        ) : rowData && rowData.events.length > 0 ? (
                          <div style={{ display: 'grid', gap: 8 }}>
                            <div className="attendance-muted" style={{ fontWeight: 700, fontSize: 11, textTransform: 'uppercase' }}>
                              Underlying Events ({rowData.events.length}) · Original timestamps preserved immutably
                            </div>
                            <div className="attendance-events-grid">
                              {rowData.events.map((ev) => (
                                <div className="attendance-timeline-item" key={ev.id}>
                                  <div>
                                    <strong>
                                      {ev.eventType.replace(/_/g, ' ')}{' '}
                                      {ev.isCorrected && <span className="status-badge status-excused">Corrected</span>}
                                      {ev.isDuplicate && <span className="status-badge status-late">Duplicate</span>}
                                    </strong>
                                    <small>
                                      {ev.locationName ?? ev.address ?? 'Unassigned'}
                                      {ev.source ? ` · ${ev.source}` : ''}
                                      {ev.originalOccurredAt ? ` · Orig ${new Date(ev.originalOccurredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                                    </small>
                                  </div>
                                  <div style={{ textAlign: 'right' }}>
                                    <strong>{new Date(ev.occurredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</strong>
                                    <div style={{ marginTop: 2 }}>
                                      <span className={`status-badge attendance-ver-${ev.verificationStatus.toLowerCase()}`}>
                                        {ev.verificationStatus}
                                        {ev.distanceMeters !== undefined ? ` · ${formatDistance(ev.distanceMeters)}` : ''}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="attendance-muted">No individual clock events recorded for this date.</div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {!loading && overview?.items.length === 0 && (
                <div className="attendance-empty">No attendance records match the selected filters for {date}.</div>
              )}
              {overview && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12 }}>
                  <span className="attendance-muted">{overview.pagination.total} unique member{overview.pagination.total === 1 ? '' : 's'}</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button className="foundation-secondary" type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                    <button className="foundation-secondary" type="button" disabled={page >= overview.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* TAB 3: HISTORICAL SEARCH */}
      {tab === 'history' && (
        <HistoryPanel
          employees={staffOptions}
          defaultFrom={weekAgoIso}
          defaultTo={todayIso}
          onError={setError}
        />
      )}

      {/* TAB 4: SELF-SERVICE GEO CHECK-IN */}
      {tab === 'check-in' && (
        <CheckInPanel
          statusData={myStatus}
          loading={loading}
          onRefresh={loadMyStatus}
          onError={setError}
          onSuccess={setSuccess}
        />
      )}

      {/* TAB 5: CLASS SESSIONS */}
      {tab === 'sessions' && (
        <SessionsPanel
          sessions={sessions}
          classes={classes}
          locations={locations.filter((l) => l.active)}
          loading={loading}
          canManageSessions={canManageSessions}
          onRefresh={loadSessions}
          onError={setError}
          onSuccess={setSuccess}
        />
      )}

      {/* TAB 6: EXCEPTIONS MANAGEMENT */}
      {tab === 'exceptions' && (
        <ExceptionsPanel
          defaultFrom={weekAgoIso}
          defaultTo={todayIso}
          canResolve={canApprove}
          onError={setError}
          onSuccess={setSuccess}
        />
      )}

      {/* TAB 7: CORRECTIONS & EXCUSES */}
      {tab === 'approvals' && (
        <section className="foundation-panel" style={{ overflow: 'hidden' }}>
          <div className="overview-panel-heading">
            <div>
              <p className="overview-eyebrow">Auditable Workflow</p>
              <h2>Correction &amp; Excuse Requests</h2>
            </div>
            <button type="button" className="foundation-primary" onClick={() => setShowRequestModal(true)}>
              <Plus size={14} /> New request
            </button>
          </div>
          <div className="institution-table-head attendance-corr-grid">
            <span>Member</span>
            <span>Type &amp; Date</span>
            <span>Original → Proposed</span>
            <span>Reason / Reviewer</span>
            <span>Status / Actions</span>
          </div>
          {corrections.map((item) => (
            <article className="institution-row attendance-corr-grid" key={item.id}>
              <div className="institution-name">
                <span>{item.employeeName[0]}</span>
                <div>
                  <strong>{item.employeeName}</strong>
                  <small>{item.subjectType} · {item.contextLabel}</small>
                </div>
              </div>
              <div>
                <strong>{item.correctionType.replace('_', ' ')}</strong>
                <small style={{ display: 'block', color: 'var(--text-muted)' }}>{item.requestDate}</small>
              </div>
              <span>{item.originalValue} → <strong>{item.requestedValue}</strong></span>
              <div className="attendance-muted">
                <div>{item.reason}</div>
                {item.attachmentRef && <small>Attachment: {item.attachmentRef}</small>}
                {item.reviewerName && (
                  <small style={{ display: 'block', marginTop: 2 }}>
                    Reviewed by {item.reviewerName}{item.decisionReason ? ` — "${item.decisionReason}"` : ''}
                  </small>
                )}
              </div>
              <div>
                {(item.status === 'PENDING' || item.status === 'INFO_REQUESTED') && canApprove ? (
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    <button type="button" className="foundation-primary" style={{ height: 28, fontSize: 11, padding: '0 8px' }} onClick={() => { setDecisionTarget({ item, action: 'APPROVE' }); setDecisionReason(''); }}>
                      <CheckCircle2 size={11} /> Approve
                    </button>
                    <button type="button" className="foundation-secondary" style={{ height: 28, fontSize: 11, padding: '0 8px' }} onClick={() => { setDecisionTarget({ item, action: 'REQUEST_INFO' }); setDecisionReason(''); }}>
                      <MessageSquare size={11} /> Info
                    </button>
                    <button type="button" className="foundation-secondary" style={{ height: 28, fontSize: 11, padding: '0 8px' }} onClick={() => { setDecisionTarget({ item, action: 'REJECT' }); setDecisionReason(''); }}>
                      <X size={11} /> Reject
                    </button>
                  </div>
                ) : (
                  <span className={`status-badge status-${item.status === 'APPROVED' ? 'present' : item.status === 'REJECTED' ? 'absent' : 'late'}`}>
                    {item.status.replace('_', ' ')}
                  </span>
                )}
              </div>
            </article>
          ))}
          {corrections.length === 0 && (
            <div className="attendance-empty">No attendance correction or excuse requests found.</div>
          )}
        </section>
      )}

      {/* TAB 8: ALL 10 REPORTS */}
      {tab === 'reports' && (
        <ReportsPanel
          departments={departments}
          defaultFrom={monthAgoIso}
          defaultTo={todayIso}
          onError={setError}
          onSuccess={setSuccess}
        />
      )}

      {/* TAB 9: SETTINGS, GEOFENCE ZONES & SHARED HOLIDAYS */}
      {tab === 'locations' && (
        <LocationsSettingsPanel
          locations={locations}
          policy={policy}
          holidays={holidays}
          canEdit={canManageSettings}
          onRefresh={loadMeta}
          onError={setError}
          onSuccess={setSuccess}
        />
      )}

      {/* Detail Drawer */}
      {selected && (
        <div className="hr-detail-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
          <aside className="hr-detail-drawer" role="dialog" aria-modal="true" aria-label={`${selected.name} attendance details`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
              <div>
                <p>{selected.subjectType} · {selected.identifier} · {selected.group}</p>
                <h2>{selected.name}</h2>
              </div>
              <button className="foundation-secondary" type="button" onClick={() => setSelected(null)} aria-label="Close detail">
                <X size={15} />
              </button>
            </div>
            <div className="attendance-mini-stats" style={{ marginTop: 16, gridTemplateColumns: 'repeat(2, 1fr)' }}>
              <div><small>Primary Status</small><strong>{selected.primaryStatus.replace(/_/g, ' ')}</strong></div>
              <div><small>Verification</small><strong>{selected.verificationStatus}</strong></div>
              <div><small>Work / Break</small><strong>{formatMinutes(selected.workDurationMinutes)} / {formatMinutes(selected.breakDurationMinutes)}</strong></div>
              <div><small>Distance</small><strong>{formatDistance(selected.distanceMeters)}</strong></div>
            </div>
            {selected.flags.length > 0 && (
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 12 }}>
                {selected.flags.map((f) => <span key={f} className="status-badge attendance-flag-pill">{f.replace(/_/g, ' ')}</span>)}
              </div>
            )}
            <h3 style={{ marginTop: 20, fontSize: 13 }}>Event &amp; Geolocation Log</h3>
            <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
              {selectedEvents?.events.map((event) => (
                <div className="foundation-panel" key={event.id} style={{ padding: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>
                      {event.eventType.replace(/_/g, ' ')}
                      {event.isCorrected && <span className="status-badge status-excused" style={{ marginLeft: 6 }}>Corrected</span>}
                    </strong>
                    <span>{new Date(event.occurredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  {(event.locationName || event.address) && (
                    <div className="attendance-muted" style={{ marginTop: 4 }}>
                      <MapPin size={12} style={{ verticalAlign: -2 }} /> {event.locationName ?? event.address}
                    </div>
                  )}
                  {event.latitude !== undefined && event.longitude !== undefined && (
                    <div className="attendance-muted" style={{ marginTop: 2, fontSize: 11 }}>
                      {event.latitude.toFixed(5)}, {event.longitude.toFixed(5)}
                      {event.distanceMeters !== undefined ? ` · ${formatDistance(event.distanceMeters)}` : ''}
                      {event.accuracyMeters !== undefined ? ` · ±${Math.round(event.accuracyMeters)}m` : ''}
                    </div>
                  )}
                </div>
              ))}
              {loadingEventsId === selected.id && !selectedEvents && (
                <div className="attendance-muted">Loading event history…</div>
              )}
              {selectedEvents && selectedEvents.events.length === 0 && (
                <div className="attendance-muted">No attendance events recorded for this date.</div>
              )}
            </div>
            {selectedEvents?.auditHistory && selectedEvents.auditHistory.length > 0 && (
              <>
                <h3 style={{ marginTop: 20, fontSize: 13 }}>Audit History</h3>
                <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
                  {selectedEvents.auditHistory.map((a) => (
                    <div className="attendance-timeline-item" key={a.id}>
                      <div>
                        <strong>{a.action.replace(/_/g, ' ')}</strong>
                        {a.reason && <small>{a.reason}</small>}
                      </div>
                      <small>{new Date(a.createdAt).toLocaleDateString()}</small>
                    </div>
                  ))}
                </div>
              </>
            )}
          </aside>
        </div>
      )}

      {/* Decision Confirmation Modal */}
      {decisionTarget && (
        <div className="foundation-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setDecisionTarget(null); }}>
          <form className="foundation-modal" onSubmit={(e) => void submitDecision(e)}>
            <header>
              <div>
                <p>{decisionTarget.item.subjectType} Correction</p>
                <h2>
                  {decisionTarget.action === 'APPROVE' ? 'Confirm approval' : decisionTarget.action === 'REJECT' ? 'Confirm rejection' : 'Request clarification'}
                </h2>
              </div>
              <button type="button" onClick={() => setDecisionTarget(null)} aria-label="Close"><X size={16} /></button>
            </header>
            <p className="attendance-muted">
              <strong>{decisionTarget.item.employeeName}</strong>: {decisionTarget.item.originalValue} → {decisionTarget.item.requestedValue} ({decisionTarget.item.reason})
            </p>
            <label>
              <span>{decisionTarget.action === 'APPROVE' ? 'Reviewer note (optional)' : decisionTarget.action === 'REJECT' ? 'Rejection reason (required)' : 'Clarification question (required)'}</span>
              <input
                value={decisionReason}
                onChange={(e) => setDecisionReason(e.target.value)}
                required={decisionTarget.action !== 'APPROVE'}
                placeholder="Recorded in the immutable audit trail"
              />
            </label>
            <footer>
              <button type="button" className="foundation-secondary" onClick={() => setDecisionTarget(null)}>Cancel</button>
              <button type="submit" className="foundation-primary">
                <Clock3 size={13} /> Confirm
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Submit Correction / Excuse Modal */}
      {showRequestModal && (
        <div className="foundation-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowRequestModal(false); }}>
          <form className="foundation-modal" onSubmit={(e) => void submitCorrectionRequest(e)}>
            <header>
              <div>
                <p>Self-Service</p>
                <h2>Request Correction / Excuse</h2>
              </div>
              <button type="button" onClick={() => setShowRequestModal(false)} aria-label="Close"><X size={16} /></button>
            </header>
            <div className="modal-fields">
              <label>
                <span>Category</span>
                <select
                  value={reqSubjectType}
                  onChange={(e) => {
                    const nextType = e.target.value as 'STAFF' | 'STUDENT';
                    setReqSubjectType(nextType);
                    setReqValue(nextType === 'STUDENT' ? 'EXCUSED' : '');
                  }}
                >
                  <option value="STAFF">Staff clock correction</option>
                  <option value="STUDENT">Student class excuse</option>
                </select>
              </label>
              <label>
                <span>Date</span>
                <input type="date" required value={reqDate} onChange={(e) => setReqDate(e.target.value)} />
              </label>
            </div>
            {reqSubjectType === 'STAFF' ? (
              <div className="modal-fields">
                <label>
                  <span>Correction type</span>
                  <select value={reqType} onChange={(e) => setReqType(e.target.value as 'CLOCK_IN' | 'CLOCK_OUT' | 'STATUS')}>
                    <option value="CLOCK_IN">Clock in time</option>
                    <option value="CLOCK_OUT">Clock out time</option>
                    <option value="STATUS">Status (e.g. ON_LEAVE)</option>
                  </select>
                </label>
                <label>
                  <span>Requested value</span>
                  <input required value={reqValue} onChange={(e) => setReqValue(e.target.value)} placeholder={reqType === 'STATUS' ? 'ON_LEAVE' : '08:05'} />
                </label>
              </div>
            ) : (
              <div className="modal-fields">
                <label>
                  <span>Class session</span>
                  <select value={reqSessionId} onChange={(e) => setReqSessionId(e.target.value)}>
                    <option value="">Select session</option>
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>{s.courseCode} · {s.title ?? s.sessionDate.slice(0, 10)}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Requested status</span>
                  <select value={reqValue || 'EXCUSED'} onChange={(e) => setReqValue(e.target.value)}>
                    <option value="EXCUSED">EXCUSED</option>
                    <option value="PRESENT">PRESENT</option>
                    <option value="LATE">LATE</option>
                  </select>
                </label>
              </div>
            )}
            <label>
              <span>Original value (optional)</span>
              <input value={reqOriginal} onChange={(e) => setReqOriginal(e.target.value)} placeholder="e.g. 08:22 or ABSENT" />
            </label>
            <label>
              <span>Supporting reference / attachment URL (optional)</span>
              <input value={reqAttachment} onChange={(e) => setReqAttachment(e.target.value)} placeholder="e.g. medical-note.pdf or document reference" />
            </label>
            <label>
              <span>Reason</span>
              <input required minLength={3} value={reqReason} onChange={(e) => setReqReason(e.target.value)} placeholder="Explain why this adjustment is needed" />
            </label>
            <footer>
              <button type="button" className="foundation-secondary" onClick={() => setShowRequestModal(false)}>Cancel</button>
              <button type="submit" className="foundation-primary">Submit request</button>
            </footer>
          </form>
        </div>
      )}
    </main>
  );
}
