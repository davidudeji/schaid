import { useState } from 'react';
import {
  CheckCircle2,
  Clock3,
  Lock,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  Users,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatDistance, type GeoLocationTarget } from '../../lib/geolocation';
import type { AdminClassOption, ClassSessionItem } from './types';

interface Props {
  sessions: ClassSessionItem[];
  classes: AdminClassOption[];
  locations: GeoLocationTarget[];
  loading: boolean;
  canManageSessions: boolean;
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

type MarkStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';

export default function SessionsPanel({
  sessions,
  classes,
  locations,
  loading,
  canManageSessions,
  onRefresh,
  onError,
  onSuccess,
}: Props) {
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [showCreate, setShowCreate] = useState(false);
  const [classId, setClassId] = useState(classes[0]?.id ?? '');
  const [title, setTitle] = useState('');
  const [locationId, setLocationId] = useState(locations.find((l) => l.isDefault)?.id ?? locations[0]?.id ?? '');
  const [lateGraceMinutes, setLateGraceMinutes] = useState(15);
  const [radiusOverride, setRadiusOverride] = useState('');
  const [creating, setCreating] = useState(false);
  const [draftStatuses, setDraftStatuses] = useState<Record<string, Record<string, MarkStatus>>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const activeSession = sessions.find((s) => s.id === selectedSessionId) ?? sessions[0] ?? null;

  async function createSession(e: React.FormEvent) {
    e.preventDefault();
    const targetClassId = classId || classes[0]?.id;
    if (!targetClassId) {
      onError('Select a class before opening an attendance session.');
      return;
    }
    setCreating(true);
    onError('');
    onSuccess('');
    try {
      const res = await apiFetch<{ session: ClassSessionItem }>('/attendance/sessions', {
        method: 'POST',
        body: JSON.stringify({
          classId: targetClassId,
          title: title.trim() || undefined,
          locationId: locationId || undefined,
          lateGraceMinutes: Number(lateGraceMinutes) || 15,
          radiusOverrideMeters: radiusOverride ? Number(radiusOverride) : undefined,
        }),
      });
      setTitle('');
      setRadiusOverride('');
      setShowCreate(false);
      setSelectedSessionId(res.session.id);
      onSuccess(`Opened geo-fenced session "${res.session.title ?? res.session.courseCode}".`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to open attendance session.');
    } finally {
      setCreating(false);
    }
  }

  async function closeSession(sessionId: string) {
    setSavingId(sessionId);
    onError('');
    onSuccess('');
    try {
      await apiFetch(`/attendance/sessions/${sessionId}/close`, {
        method: 'PATCH',
        body: JSON.stringify({ markUnrecordedAbsent: true }),
      });
      onSuccess('Session closed. Unrecorded students were marked Absent.');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to close session.');
    } finally {
      setSavingId(null);
    }
  }

  function setStudentDraft(sessionId: string, studentId: string, status: MarkStatus) {
    setDraftStatuses((prev) => ({
      ...prev,
      [sessionId]: {
        ...(prev[sessionId] ?? {}),
        [studentId]: status,
      },
    }));
  }

  async function saveRoster(session: ClassSessionItem) {
    const roster = session.roster ?? [];
    const edits = draftStatuses[session.id] ?? {};
    const records = roster.map((student) => {
      const existing = session.records.find((r) => r.studentId === student.membershipId);
      return {
        studentId: student.membershipId,
        status: edits[student.membershipId] ?? existing?.status ?? 'ABSENT',
      };
    });
    setSavingId(session.id);
    onError('');
    onSuccess('');
    try {
      await apiFetch(`/attendance/sessions/${session.id}/records`, {
        method: 'PATCH',
        body: JSON.stringify({ records }),
      });
      onSuccess('Class attendance roster saved.');
      setDraftStatuses((prev) => {
        const next = { ...prev };
        delete next[session.id];
        return next;
      });
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save roster.');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {canManageSessions && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <p className="attendance-muted">
            Open geo-fenced class sessions bound to an admin campus location, monitor verified check-ins, or manually override the roster.
          </p>
          <button
            type="button"
            className="foundation-primary"
            onClick={() => setShowCreate((v) => !v)}
          >
            <Plus size={15} />
            Open class session
          </button>
        </div>
      )}

      {showCreate && canManageSessions && (
        <form className="foundation-panel" style={{ padding: 20, display: 'grid', gap: 12 }} onSubmit={(e) => void createSession(e)}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: 15, color: 'var(--text-primary)' }}>New Geo-Fenced Class Session</h3>
            <button type="button" className="foundation-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
          </div>
          <div className="attendance-form-grid">
            <label className="attendance-field">
              <span>Class</span>
              <select
                className="foundation-input"
                value={classId || classes[0]?.id || ''}
                onChange={(e) => setClassId(e.target.value)}
                required
              >
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.course?.code ?? cls.id} · {cls.course?.title ?? 'Class'} (Sec {cls.section})
                  </option>
                ))}
              </select>
            </label>
            <label className="attendance-field">
              <span>Session title</span>
              <input
                className="foundation-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Week 4 Lecture"
              />
            </label>
            <label className="attendance-field">
              <span>Admin location</span>
              <select
                className="foundation-input"
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
              >
                <option value="">Institution default</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name} ({loc.radiusMeters}m)
                  </option>
                ))}
              </select>
            </label>
            <label className="attendance-field">
              <span>Late grace (minutes)</span>
              <input
                className="foundation-input"
                type="number"
                min={0}
                max={180}
                value={lateGraceMinutes}
                onChange={(e) => setLateGraceMinutes(Number(e.target.value))}
              />
            </label>
            <label className="attendance-field">
              <span>Radius override (m, optional)</span>
              <input
                className="foundation-input"
                type="number"
                min={10}
                max={5000}
                value={radiusOverride}
                onChange={(e) => setRadiusOverride(e.target.value)}
                placeholder="Uses location default"
              />
            </label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="foundation-primary" disabled={creating}>
              {creating ? 'Opening…' : 'Open session'}
            </button>
          </div>
        </form>
      )}

      {loading && sessions.length === 0 ? (
        <div className="foundation-panel" style={{ padding: 24 }}>Loading class sessions…</div>
      ) : (
        <div className="attendance-sessions-layout">
          <section className="foundation-panel" style={{ overflow: 'hidden' }}>
            <div className="overview-panel-heading">
              <div>
                <p className="overview-eyebrow">Sessions</p>
                <h2>{sessions.length} recorded</h2>
              </div>
            </div>
            <div style={{ display: 'grid' }}>
              {sessions.map((session) => (
                <button
                  type="button"
                  key={session.id}
                  className={`attendance-session-row ${activeSession?.id === session.id ? 'active' : ''}`}
                  onClick={() => setSelectedSessionId(session.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ color: 'var(--text-primary)', fontSize: 13 }}>
                      {session.courseCode} · Sec {session.section}
                    </strong>
                    <span className={`status-badge ${session.status === 'OPEN' ? 'status-present' : ''}`}>
                      {session.status}
                    </span>
                  </div>
                  <small style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
                    {session.title ?? session.courseTitle}
                  </small>
                  <small style={{ color: 'var(--text-muted)', marginTop: 4 }}>
                    <MapPin size={11} style={{ verticalAlign: -1 }} /> {session.location?.name ?? 'Default location'} ·{' '}
                    <Users size={11} style={{ verticalAlign: -1 }} /> {session.summary.present + session.summary.late + session.summary.excused}/{session.enrolledCount}
                  </small>
                </button>
              ))}
              {sessions.length === 0 && (
                <div className="attendance-empty">No attendance sessions yet.</div>
              )}
            </div>
          </section>

          <section className="foundation-panel" style={{ padding: 20 }}>
            {activeSession ? (
              <>
                <div className="attendance-panel-head" style={{ flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <p className="overview-eyebrow">{activeSession.courseCode} · {new Date(activeSession.sessionDate).toLocaleDateString()}</p>
                    <h2>{activeSession.title ?? activeSession.courseTitle}</h2>
                    <p className="attendance-muted" style={{ marginTop: 4 }}>
                      <MapPin size={12} style={{ verticalAlign: -2 }} />{' '}
                      {activeSession.location
                        ? `${activeSession.location.name} · Geofence ${activeSession.location.radiusMeters}m`
                        : 'No geofence location assigned'}
                      {' · '}Verified: {activeSession.summary.verified}
                    </p>
                  </div>
                  {canManageSessions && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {activeSession.status === 'OPEN' && (
                        <button
                          type="button"
                          className="foundation-secondary"
                          disabled={savingId === activeSession.id}
                          onClick={() => void closeSession(activeSession.id)}
                        >
                          <Lock size={14} /> Close session
                        </button>
                      )}
                      {activeSession.roster && (
                        <button
                          type="button"
                          className="foundation-primary"
                          disabled={savingId === activeSession.id}
                          onClick={() => void saveRoster(activeSession)}
                        >
                          <Save size={14} /> Save roster
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="attendance-mini-stats" style={{ marginTop: 14 }}>
                  <div><small>Present</small><strong>{activeSession.summary.present}</strong></div>
                  <div><small>Late</small><strong>{activeSession.summary.late}</strong></div>
                  <div><small>Absent</small><strong>{activeSession.summary.absent}</strong></div>
                  <div><small>Excused</small><strong>{activeSession.summary.excused}</strong></div>
                </div>

                {activeSession.roster ? (
                  <div style={{ marginTop: 16, border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden' }}>
                    <div className="institution-table-head attendance-roster-grid">
                      <span>Student</span>
                      <span>Verification</span>
                      <span>Mark status</span>
                    </div>
                    {activeSession.roster.map((student) => {
                      const rec = activeSession.records.find((r) => r.studentId === student.membershipId);
                      const currentStatus: MarkStatus =
                        draftStatuses[activeSession.id]?.[student.membershipId] ?? rec?.status ?? 'ABSENT';
                      return (
                        <article className="institution-row attendance-roster-grid" key={student.membershipId}>
                          <div className="institution-name">
                            <span>{student.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()}</span>
                            <div>
                              <strong>{student.name}</strong>
                              <small>{student.email}</small>
                            </div>
                          </div>
                          <div>
                            {rec?.verificationStatus ? (
                              <span className={`status-badge attendance-ver-${rec.verificationStatus.toLowerCase()}`}>
                                {rec.verificationStatus}
                                {rec.distanceMeters !== undefined ? ` · ${formatDistance(rec.distanceMeters)}` : ''}
                              </span>
                            ) : (
                              <span className="attendance-muted">Unrecorded</span>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {([
                              ['PRESENT', 'Present', <CheckCircle2 size={11} />],
                              ['LATE', 'Late', <Clock3 size={11} />],
                              ['ABSENT', 'Absent', <XCircle size={11} />],
                              ['EXCUSED', 'Excused', <RefreshCw size={11} />],
                            ] as const).map(([value, label, icon]) => (
                              <button
                                key={value}
                                type="button"
                                disabled={!canManageSessions}
                                className={`status-badge ${currentStatus === value ? `status-${value.toLowerCase()}` : ''}`}
                                style={{
                                  border: '1px solid var(--border)',
                                  cursor: canManageSessions ? 'pointer' : 'default',
                                }}
                                onClick={() => setStudentDraft(activeSession.id, student.membershipId, value)}
                              >
                                {icon} {label}
                              </button>
                            ))}
                          </div>
                        </article>
                      );
                    })}
                    {activeSession.roster.length === 0 && (
                      <div className="attendance-empty">No enrolled students in this class yet.</div>
                    )}
                  </div>
                ) : (
                  <div className="attendance-empty" style={{ marginTop: 16 }}>
                    {activeSession.records[0]
                      ? `Your status: ${activeSession.records[0].status} (${activeSession.records[0].verificationStatus ?? 'UNAVAILABLE'})`
                      : 'You have not checked in for this session yet.'}
                  </div>
                )}
              </>
            ) : (
              <div className="attendance-empty">Select a class session to inspect its roster and geolocation verifications.</div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
