import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Download,
  Filter,
  LocateFixed,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch, getStoredToken } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatDistance, type GeoLocationTarget } from '../../lib/geolocation';
import CheckInPanel from './CheckInPanel';
import LocationsSettingsPanel from './LocationsSettingsPanel';
import SessionsPanel from './SessionsPanel';
import type {
  AdminClassOption,
  AttendancePolicy,
  AttendanceTab,
  ClassSessionItem,
  CorrectionItem,
  MyStatusResponse,
  OverviewResponse,
  ReportSummaryResponse,
  UnifiedOverviewRow,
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
  const canManageSessions = permissions.includes('teach.manage') || permissions.includes('attendance.manage');
  const canApprove = permissions.includes('attendance.approve') || permissions.includes('teach.override');
  const canManageSettings = permissions.includes('attendance.settings.manage') || roleKeys.includes('school_admin');
  const canViewReports = permissions.includes('attendance.view') || permissions.includes('teach.manage');

  const defaultTab: AttendanceTab = initialTab ?? (canViewOverview ? 'overview' : 'check-in');

  const todayIso = new Date().toISOString().slice(0, 10);
  const fourteenDaysAgo = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);

  const [tab, setTab] = useState<AttendanceTab>(defaultTab);
  const [date, setDate] = useState(todayIso);
  const [scope, setScope] = useState<'all' | 'staff' | 'student'>(initialScope);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [verificationFilter, setVerificationFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [page, setPage] = useState(1);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [myStatus, setMyStatus] = useState<MyStatusResponse | null>(null);
  const [sessions, setSessions] = useState<ClassSessionItem[]>([]);
  const [classes, setClasses] = useState<AdminClassOption[]>([]);
  const [locations, setLocations] = useState<GeoLocationTarget[]>([]);
  const [policy, setPolicy] = useState<AttendancePolicy | null>(null);
  const [corrections, setCorrections] = useState<CorrectionItem[]>([]);
  const [reportFrom, setReportFrom] = useState(fourteenDaysAgo);
  const [reportTo, setReportTo] = useState(todayIso);
  const [report, setReport] = useState<ReportSummaryResponse | null>(null);

  const [selected, setSelected] = useState<UnifiedOverviewRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Inline decision modal (replaces window.prompt)
  const [decisionTarget, setDecisionTarget] = useState<{ item: CorrectionItem; decision: 'approve' | 'reject' } | null>(null);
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
  const [reqReason, setReqReason] = useState('');

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setScope(initialScope);
  }, [initialScope]);

  const loadLocationsAndSettings = useCallback(async () => {
    try {
      const [locRes, setRes] = await Promise.all([
        apiFetch<{ items: GeoLocationTarget[] }>('/attendance/locations?includeInactive=true'),
        apiFetch<{ policy: AttendancePolicy }>('/attendance/settings'),
      ]);
      setLocations(locRes.items);
      setPolicy(setRes.policy);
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
        page: String(page),
        pageSize: '20',
      });
      if (search) params.set('search', search);
      if (statusFilter) params.set('status', statusFilter);
      if (verificationFilter) params.set('verificationStatus', verificationFilter);
      if (locationFilter) params.set('locationId', locationFilter);
      setOverview(await apiFetch<OverviewResponse>(`/attendance/overview?${params}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load unified attendance overview.');
    } finally {
      setLoading(false);
    }
  }, [canViewOverview, date, scope, page, search, statusFilter, verificationFilter, locationFilter]);

  const loadMyStatus = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setMyStatus(await apiFetch<MyStatusResponse>('/attendance/my-status'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your check-in status.');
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
      setError(err instanceof Error ? err.message : 'Unable to load class attendance sessions.');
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

  const loadReport = useCallback(async () => {
    if (!canViewReports) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ from: reportFrom, to: reportTo });
      setReport(await apiFetch<ReportSummaryResponse>(`/attendance/reports/summary?${params}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load report summary.');
    } finally {
      setLoading(false);
    }
  }, [canViewReports, reportFrom, reportTo]);

  useEffect(() => {
    void loadLocationsAndSettings();
  }, [loadLocationsAndSettings]);

  useEffect(() => {
    if (tab === 'overview') void loadOverview();
    else if (tab === 'check-in') void loadMyStatus();
    else if (tab === 'sessions') void loadSessions();
    else if (tab === 'approvals') {
      void loadCorrections();
      void loadSessions();
    } else if (tab === 'reports') void loadReport();
    else if (tab === 'locations') void loadLocationsAndSettings();
  }, [tab, loadOverview, loadMyStatus, loadSessions, loadCorrections, loadReport, loadLocationsAndSettings]);

  async function submitDecision(e: React.FormEvent) {
    e.preventDefault();
    if (!decisionTarget) return;
    if (decisionTarget.decision === 'reject' && !decisionReason.trim()) {
      setError('A reason is required to reject a correction.');
      return;
    }
    setError('');
    setSuccess('');
    try {
      await apiFetch(`/attendance/corrections/${decisionTarget.item.id}/${decisionTarget.decision}`, {
        method: 'POST',
        body: JSON.stringify({ reason: decisionReason.trim() || undefined }),
      });
      setSuccess(`Correction ${decisionTarget.decision === 'approve' ? 'approved and applied' : 'rejected'}.`);
      setDecisionTarget(null);
      setDecisionReason('');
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
      setReqValue('');
      setReqReason('');
      await loadCorrections();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit correction request.');
    }
  }

  async function downloadCsv() {
    setError('');
    try {
      const token = getStoredToken();
      const res = await fetch(
        `${API_BASE}/attendance/reports/export.csv?date=${encodeURIComponent(date)}&subjectType=${encodeURIComponent(scope)}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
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
    { id: 'overview', label: 'Overview', icon: <Users size={14} />, show: canViewOverview },
    { id: 'check-in', label: 'Geo check-in', icon: <LocateFixed size={14} />, show: true },
    { id: 'sessions', label: 'Class sessions', icon: <ClipboardCheck size={14} />, show: canManageSessions || roleKeys.includes('student') },
    { id: 'approvals', label: 'Approvals & excuses', icon: <CheckCircle2 size={14} />, show: true },
    { id: 'reports', label: 'Reports', icon: <BarChart3 size={14} />, show: canViewReports },
    { id: 'locations', label: 'Locations & policy', icon: <Settings size={14} />, show: canManageSettings || canViewOverview },
  ];

  const activeLocationCount = locations.filter((l) => l.active).length;

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div>
          <p>Unified Attendance · Staff &amp; Students · {activeLocationCount} active admin location{activeLocationCount === 1 ? '' : 's'}</p>
          <h1>Attendance Workspace</h1>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {canViewReports && (
            <button type="button" className="foundation-secondary" onClick={() => void downloadCsv()}>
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

      {/* TAB 1: UNIFIED OVERVIEW */}
      {tab === 'overview' && (
        <>
          {overview && (
            <section className="overview-metrics" aria-label="Unified attendance summary">
              {[
                ['Present', overview.kpis.present, `Staff ${overview.staffKpis.present} · Students ${overview.studentKpis.present}`, <CheckCircle2 size={16} />],
                ['Late', overview.kpis.late, `Staff ${overview.staffKpis.late} · Students ${overview.studentKpis.late}`, <Clock3 size={16} />],
                ['Absent', overview.kpis.absent, `Staff ${overview.staffKpis.absent} · Students ${overview.studentKpis.absent}`, <XCircle size={16} />],
                ['Geo-verified', overview.kpis.geoVerified, `${overview.kpis.geoUnverified} outside radius`, <ShieldCheck size={16} />],
                ['Pending corrections', overview.kpis.pendingCorrections, 'Staff & student requests', <UserRound size={16} />],
              ].map(([label, value, detail, icon]) => (
                <article className="overview-metric" key={String(label)}>
                  <div className="overview-metric-heading">
                    <span>{String(label)}</span>
                    <span className="overview-metric-icon">{icon}</span>
                  </div>
                  <strong className="overview-metric-value">{String(value)}</strong>
                  <div className="overview-metric-detail"><span>{String(detail)}</span></div>
                </article>
              ))}
            </section>
          )}

          <section className="foundation-panel" style={{ marginTop: 16, overflow: 'hidden' }}>
            <div className="foundation-toolbar" style={{ display: 'flex', gap: 8, padding: 12, flexWrap: 'wrap' }}>
              <div className="attendance-scope-toggle" role="tablist" aria-label="Attendance audience filter">
                {([
                  ['all', 'All'],
                  ['staff', 'Staff'],
                  ['student', 'Students'],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={scope === value ? 'active' : ''}
                    onClick={() => {
                      setScope(value);
                      setPage(1);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 200, flex: 1 }}>
                <Search size={15} />
                <input
                  className="foundation-input"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name, ID, or course"
                />
              </label>
              <input
                className="foundation-input"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setPage(1);
                }}
                aria-label="Attendance date"
              />
              <select
                className="foundation-input"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Status filter"
              >
                <option value="">All statuses</option>
                <option value="PRESENT">Present</option>
                <option value="LATE">Late</option>
                <option value="ABSENT">Absent</option>
                <option value="ON_LEAVE">On leave</option>
                <option value="EXCUSED">Excused</option>
              </select>
              <select
                className="foundation-input"
                value={verificationFilter}
                onChange={(e) => {
                  setVerificationFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Geolocation verification filter"
              >
                <option value="">All locations</option>
                <option value="VERIFIED">Verified</option>
                <option value="UNVERIFIED">Outside radius</option>
                <option value="UNAVAILABLE">Unavailable</option>
              </select>
              <select
                className="foundation-input"
                value={locationFilter}
                onChange={(e) => {
                  setLocationFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Campus location filter"
              >
                <option value="">All admin zones</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>{loc.name}</option>
                ))}
              </select>
              <button
                type="button"
                className="foundation-secondary"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('');
                  setVerificationFilter('');
                  setLocationFilter('');
                  setScope('all');
                  setPage(1);
                }}
              >
                <RefreshCw size={14} /> Reset
              </button>
              <button type="button" className="foundation-secondary" onClick={() => void loadOverview()} disabled={loading}>
                <Filter size={14} /> Refresh
              </button>
            </div>

            {loading ? (
              <div style={{ padding: 24 }}>Loading unified attendance…</div>
            ) : (
              <>
                <div className="institution-table-head attendance-unified-grid">
                  <span>Member</span>
                  <span>Role / Group</span>
                  <span>Check-in</span>
                  <span>Geolocation</span>
                  <span>Status</span>
                </div>
                {overview?.items.map((row) => (
                  <article
                    className="institution-row attendance-unified-grid"
                    key={row.id}
                    onClick={() => setSelected(row)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="institution-name">
                      <span>{row.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()}</span>
                      <div>
                        <strong>{row.name}</strong>
                        <small>{row.identifier} · {row.locationName}</small>
                      </div>
                    </div>
                    <div>
                      <span className={`status-badge ${row.subjectType === 'STAFF' ? 'attendance-type-staff' : 'attendance-type-student'}`}>
                        {row.subjectType}
                      </span>
                      <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: 3 }}>{row.group}</small>
                    </div>
                    <span>
                      {row.checkInTime ?? '—'}
                      {row.checkOutTime ? ` → ${row.checkOutTime}` : ''}
                    </span>
                    <div>
                      <span className={`status-badge attendance-ver-${row.verificationStatus.toLowerCase()}`}>
                        <MapPin size={11} />
                        {row.verificationStatus}
                      </span>
                      {row.distanceMeters !== null && (
                        <small style={{ display: 'block', color: 'var(--text-muted)', marginTop: 3 }}>
                          {formatDistance(row.distanceMeters)} away
                        </small>
                      )}
                    </div>
                    <span className={`status-badge status-${row.status.toLowerCase()}`}>
                      {row.status === 'PRESENT' ? <CheckCircle2 size={12} /> : row.status === 'ABSENT' ? <XCircle size={12} /> : <Clock3 size={12} />}
                      {row.status.replace('_', ' ')}
                    </span>
                  </article>
                ))}
                {!loading && overview?.items.length === 0 && (
                  <div className="attendance-empty">No staff or student attendance records match these filters for {date}.</div>
                )}
                {overview && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12 }}>
                    <span className="attendance-muted">{overview.pagination.total} records</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="foundation-secondary" type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                      <button className="foundation-secondary" type="button" disabled={page >= overview.pagination.totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}

      {/* TAB 2: SELF-SERVICE GEO CHECK-IN */}
      {tab === 'check-in' && (
        <CheckInPanel
          statusData={myStatus}
          loading={loading}
          onRefresh={loadMyStatus}
          onError={setError}
          onSuccess={setSuccess}
        />
      )}

      {/* TAB 3: STUDENT CLASS SESSIONS */}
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

      {/* TAB 4: UNIFIED APPROVALS & EXCUSES */}
      {tab === 'approvals' && (
        <section className="foundation-panel" style={{ overflow: 'hidden' }}>
          <div className="overview-panel-heading">
            <div>
              <p className="overview-eyebrow">Workflow</p>
              <h2>Corrections &amp; Excuse Requests</h2>
            </div>
            <button type="button" className="foundation-primary" onClick={() => setShowRequestModal(true)}>
              <Plus size={14} /> New request
            </button>
          </div>
          <div className="institution-table-head attendance-corr-grid">
            <span>Member</span>
            <span>Type &amp; Date</span>
            <span>Change</span>
            <span>Reason</span>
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
              <span>{item.originalValue} → {item.requestedValue}</span>
              <span className="attendance-muted">{item.reason}</span>
              <div>
                {item.status === 'PENDING' && canApprove ? (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="foundation-primary"
                      style={{ height: 30, fontSize: 11, padding: '0 8px' }}
                      onClick={() => {
                        setDecisionTarget({ item, decision: 'approve' });
                        setDecisionReason('');
                      }}
                    >
                      <CheckCircle2 size={12} /> Approve
                    </button>
                    <button
                      type="button"
                      className="foundation-secondary"
                      style={{ height: 30, fontSize: 11, padding: '0 8px' }}
                      onClick={() => {
                        setDecisionTarget({ item, decision: 'reject' });
                        setDecisionReason('');
                      }}
                    >
                      <X size={12} /> Reject
                    </button>
                  </div>
                ) : (
                  <span className={`status-badge status-${item.status === 'APPROVED' ? 'present' : item.status === 'REJECTED' ? 'absent' : 'late'}`}>
                    {item.status}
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

      {/* TAB 5: REPORTS */}
      {tab === 'reports' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <section className="foundation-panel" style={{ padding: 14, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <label className="attendance-field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <span>From</span>
              <input className="foundation-input" type="date" value={reportFrom} onChange={(e) => setReportFrom(e.target.value)} />
            </label>
            <label className="attendance-field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <span>To</span>
              <input className="foundation-input" type="date" value={reportTo} onChange={(e) => setReportTo(e.target.value)} />
            </label>
            <button type="button" className="foundation-secondary" onClick={() => void loadReport()} disabled={loading}>
              <RefreshCw size={14} /> Run summary
            </button>
            <button type="button" className="foundation-primary" onClick={() => void downloadCsv()}>
              <Download size={14} /> Download CSV
            </button>
          </section>

          {report && (
            <>
              <section className="attendance-split-grid">
                <article className="foundation-panel" style={{ padding: 20 }}>
                  <p className="overview-eyebrow">Staff Summary ({report.days} day{report.days === 1 ? '' : 's'})</p>
                  <h2 style={{ fontSize: 32, marginTop: 6, color: 'var(--emerald-400)' }}>{report.staff.attendanceRate}%</h2>
                  <div className="attendance-mini-stats" style={{ marginTop: 12 }}>
                    <div><small>Present</small><strong>{report.staff.present}</strong></div>
                    <div><small>Late</small><strong>{report.staff.late}</strong></div>
                    <div><small>Absent</small><strong>{report.staff.absent}</strong></div>
                    <div><small>Geo-verified</small><strong>{report.staff.verified}</strong></div>
                  </div>
                </article>
                <article className="foundation-panel" style={{ padding: 20 }}>
                  <p className="overview-eyebrow">Student Summary ({report.days} day{report.days === 1 ? '' : 's'})</p>
                  <h2 style={{ fontSize: 32, marginTop: 6, color: 'var(--indigo-400)' }}>{report.students.attendanceRate}%</h2>
                  <div className="attendance-mini-stats" style={{ marginTop: 12 }}>
                    <div><small>Present</small><strong>{report.students.present}</strong></div>
                    <div><small>Late</small><strong>{report.students.late}</strong></div>
                    <div><small>Absent</small><strong>{report.students.absent}</strong></div>
                    <div><small>Geo-verified</small><strong>{report.students.verified}</strong></div>
                  </div>
                </article>
              </section>

              <section className="foundation-panel" style={{ overflow: 'hidden' }}>
                <div className="overview-panel-heading">
                  <div>
                    <p className="overview-eyebrow">Usage by Admin Zone</p>
                    <h2>Geolocation Verification Breakdown</h2>
                  </div>
                </div>
                <div className="institution-table-head attendance-report-grid">
                  <span>Location</span>
                  <span>Staff check-ins</span>
                  <span>Student check-ins</span>
                  <span>Verified total</span>
                </div>
                {report.locations.map((loc) => (
                  <article className="institution-row attendance-report-grid" key={loc.id}>
                    <strong>{loc.name}</strong>
                    <span>{loc.staffCheckIns}</span>
                    <span>{loc.studentCheckIns}</span>
                    <span className="status-badge status-present">{loc.verified}</span>
                  </article>
                ))}
              </section>
            </>
          )}
        </div>
      )}

      {/* TAB 6: ADMIN LOCATIONS & POLICY */}
      {tab === 'locations' && (
        <LocationsSettingsPanel
          locations={locations}
          policy={policy}
          canEdit={canManageSettings}
          onRefresh={loadLocationsAndSettings}
          onError={setError}
          onSuccess={setSuccess}
        />
      )}

      {/* Detail Drawer */}
      {selected && (
        <div
          className="hr-detail-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <aside className="hr-detail-drawer" aria-label={`${selected.name} attendance details`}>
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
              <div><small>Status</small><strong>{selected.status.replace('_', ' ')}</strong></div>
              <div><small>Verification</small><strong>{selected.verificationStatus}</strong></div>
              <div><small>Distance</small><strong>{formatDistance(selected.distanceMeters)}</strong></div>
              <div>
                <small>{selected.subjectType === 'STAFF' ? 'Duration' : 'GPS Accuracy'}</small>
                <strong>
                  {selected.subjectType === 'STAFF'
                    ? `${Math.floor(selected.durationMinutes / 60)}h ${selected.durationMinutes % 60}m`
                    : selected.accuracyMeters !== null ? `±${Math.round(selected.accuracyMeters)}m` : '—'}
                </strong>
              </div>
            </div>
            <h3 style={{ marginTop: 20, fontSize: 13 }}>Event &amp; Geolocation Log</h3>
            <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
              {selected.events.map((event) => (
                <div className="foundation-panel" key={event.id} style={{ padding: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <strong>{event.eventType.replace(/_/g, ' ')}</strong>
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
              {selected.events.length === 0 && (
                <div className="attendance-muted">No attendance events recorded for this date.</div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Decision Modal */}
      {decisionTarget && (
        <div
          className="foundation-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDecisionTarget(null);
          }}
        >
          <form className="foundation-modal" onSubmit={(e) => void submitDecision(e)}>
            <header>
              <div>
                <p>{decisionTarget.item.subjectType} Correction</p>
                <h2>{decisionTarget.decision === 'approve' ? 'Approve request' : 'Reject request'}</h2>
              </div>
              <button type="button" onClick={() => setDecisionTarget(null)} aria-label="Close"><X size={16} /></button>
            </header>
            <p className="attendance-muted">
              <strong>{decisionTarget.item.employeeName}</strong>: {decisionTarget.item.originalValue} → {decisionTarget.item.requestedValue} ({decisionTarget.item.reason})
            </p>
            <label>
              <span>{decisionTarget.decision === 'approve' ? 'Approval note (optional)' : 'Rejection reason (required)'}</span>
              <input
                value={decisionReason}
                onChange={(e) => setDecisionReason(e.target.value)}
                required={decisionTarget.decision === 'reject'}
                placeholder="Enter note for the audit log"
              />
            </label>
            <footer>
              <button type="button" className="foundation-secondary" onClick={() => setDecisionTarget(null)}>Cancel</button>
              <button type="submit" className="foundation-primary">
                {decisionTarget.decision === 'approve' ? 'Confirm approval' : 'Confirm rejection'}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Submit Correction / Excuse Modal */}
      {showRequestModal && (
        <div
          className="foundation-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowRequestModal(false);
          }}
        >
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
