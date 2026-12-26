import { useState } from 'react';
import {
  CheckCircle2,
  Clock3,
  Coffee,
  LocateFixed,
  LogIn,
  LogOut,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import {
  captureCurrentPosition,
  formatDistance,
  getNearestLocationPreview,
  type BrowserGeoPosition,
} from '../../lib/geolocation';
import type { MyStatusResponse } from './types';

interface Props {
  statusData: MyStatusResponse | null;
  loading: boolean;
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

export default function CheckInPanel({ statusData, loading, onRefresh, onError, onSuccess }: Props) {
  const [position, setPosition] = useState<BrowserGeoPosition | null>(null);
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [selectedLocationId, setSelectedLocationId] = useState('');

  async function detectLocation(): Promise<BrowserGeoPosition | null> {
    setLocating(true);
    onError('');
    try {
      const pos = await captureCurrentPosition();
      setPosition(pos);
      return pos;
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to capture GPS location.');
      return null;
    } finally {
      setLocating(false);
    }
  }

  async function handleStaffClock(eventType: 'CLOCK_IN' | 'CLOCK_OUT' | 'BREAK_START' | 'BREAK_END') {
    setSubmitting(eventType);
    onError('');
    onSuccess('');
    try {
      let coords = position;
      if (!coords) {
        coords = await detectLocation();
        if (!coords && statusData?.policy.enforceGeofenceForStaff) {
          setSubmitting(null);
          return;
        }
      }

      const result = await apiFetch<{
        verification: { status: string; reason: string; distanceMeters: number | null };
      }>('/attendance/staff/clock', {
        method: 'POST',
        body: JSON.stringify({
          eventType,
          latitude: coords?.latitude,
          longitude: coords?.longitude,
          accuracyMeters: coords?.accuracyMeters,
          locationId: selectedLocationId || undefined,
        }),
      });
      onSuccess(`${eventType.replace('_', ' ')} recorded (${result.verification.status}). ${result.verification.reason}`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Clock action failed.');
    } finally {
      setSubmitting(null);
    }
  }

  async function handleStudentCheckIn(sessionId: string) {
    setSubmitting(sessionId);
    onError('');
    onSuccess('');
    try {
      let coords = position;
      if (!coords) {
        coords = await detectLocation();
        if (!coords && statusData?.policy.enforceGeofenceForStudents) {
          setSubmitting(null);
          return;
        }
      }

      const result = await apiFetch<{
        record: { status: string };
        verification: { status: string; reason: string };
      }>('/attendance/student/check-in', {
        method: 'POST',
        body: JSON.stringify({
          sessionId,
          latitude: coords?.latitude,
          longitude: coords?.longitude,
          accuracyMeters: coords?.accuracyMeters,
        }),
      });
      onSuccess(`Checked in as ${result.record.status} (${result.verification.status}). ${result.verification.reason}`);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Student check-in failed.');
    } finally {
      setSubmitting(null);
    }
  }

  if (loading && !statusData) {
    return <div className="foundation-panel" style={{ padding: 24 }}>Loading check-in workspace…</div>;
  }

  if (!statusData) {
    return <div className="foundation-panel" style={{ padding: 24, color: 'var(--text-muted)' }}>No attendance check-in data available.</div>;
  }

  const preview = getNearestLocationPreview(
    position,
    statusData.locations,
    selectedLocationId || undefined,
  );
  const clockState = statusData.staff.clockState;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* Live Geolocation Sensor Banner */}
      <section className="foundation-panel attendance-geo-banner">
        <div className="attendance-geo-banner-main">
          <div className={`attendance-geo-orb ${preview ? (preview.withinRadius ? 'ok' : 'warn') : ''}`}>
            <LocateFixed size={20} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong>Admin Location Geofence</strong>
              {preview ? (
                <span className={`status-badge ${preview.withinRadius ? 'status-present' : 'status-late'}`}>
                  {preview.withinRadius ? <ShieldCheck size={12} /> : <ShieldAlert size={12} />}
                  {preview.withinRadius ? 'Inside geofence' : 'Outside geofence'}
                </span>
              ) : (
                <span className="status-badge">GPS not captured yet</span>
              )}
            </div>
            <p className="attendance-muted" style={{ marginTop: 4 }}>
              {position ? (
                <>
                  {position.latitude.toFixed(5)}, {position.longitude.toFixed(5)} · Accuracy ±{Math.round(position.accuracyMeters)}m
                  {preview && (
                    <> · <strong>{formatDistance(preview.distanceMeters)}</strong> from {preview.location.name} (radius {preview.location.radiusMeters}m)</>
                  )}
                </>
              ) : (
                'Capture your device coordinates to verify your presence against the institution’s admin location before marking attendance.'
              )}
            </p>
            {preview && (
              <div className="attendance-distance-track" aria-label="Distance relative to allowed radius">
                <div
                  className={`attendance-distance-fill ${preview.withinRadius ? 'ok' : 'warn'}`}
                  style={{ width: `${Math.min(100, (preview.distanceMeters / preview.location.radiusMeters) * 100)}%` }}
                />
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="foundation-secondary"
              onClick={() => void detectLocation()}
              disabled={locating}
            >
              <LocateFixed size={15} />
              {locating ? 'Locating…' : position ? 'Refresh GPS' : 'Capture location'}
            </button>
          </div>
        </div>
        {statusData.locations.length > 0 && (
          <div className="attendance-location-chips">
            {statusData.locations.map((loc) => {
              const target = position
                ? getNearestLocationPreview(position, statusData.locations, loc.id)
                : null;
              return (
                <button
                  type="button"
                  key={loc.id}
                  className={`attendance-location-chip ${selectedLocationId === loc.id ? 'active' : ''}`}
                  onClick={() => setSelectedLocationId((prev) => (prev === loc.id ? '' : loc.id))}
                >
                  <MapPin size={12} />
                  <span>{loc.name}</span>
                  <small>{loc.radiusMeters}m{loc.isDefault ? ' · Default' : ''}{target ? ` · ${formatDistance(target.distanceMeters)}` : ''}</small>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="attendance-split-grid">
        {/* Staff Self Clocking */}
        {statusData.staff.enrolled && statusData.staff.summary && (
          <section className="foundation-panel" style={{ padding: 20 }}>
            <div className="attendance-panel-head">
              <div>
                <p className="overview-eyebrow">Staff Operation</p>
                <h2>Daily Clock-In / Out</h2>
              </div>
              <span className={`status-badge status-${statusData.staff.summary.status.toLowerCase()}`}>
                {statusData.staff.summary.status.replace('_', ' ')}
              </span>
            </div>

            <p className="attendance-muted" style={{ marginTop: 4 }}>
              {statusData.staff.summary.employeeId} · {statusData.staff.summary.department} · Schedule {statusData.staff.summary.schedule}
              {statusData.policy.enforceGeofenceForStaff ? ' · Geofence required' : ' · Geofence monitored'}
            </p>

            <div className="attendance-mini-stats">
              <div>
                <small>State</small>
                <strong>{clockState === 'CLOCKED_IN' ? 'Clocked in' : clockState === 'ON_BREAK' ? 'On break' : 'Clocked out'}</strong>
              </div>
              <div>
                <small>First in</small>
                <strong>{statusData.staff.summary.firstClockIn ?? '—'}</strong>
              </div>
              <div>
                <small>Last out</small>
                <strong>{statusData.staff.summary.lastClockOut ?? '—'}</strong>
              </div>
              <div>
                <small>Worked</small>
                <strong>{Math.floor(statusData.staff.summary.durationMinutes / 60)}h {statusData.staff.summary.durationMinutes % 60}m</strong>
              </div>
            </div>

            <div className="attendance-action-row">
              <button
                type="button"
                className="foundation-primary"
                disabled={submitting !== null || clockState !== 'OUT'}
                onClick={() => void handleStaffClock('CLOCK_IN')}
              >
                <LogIn size={15} />
                {submitting === 'CLOCK_IN' ? 'Verifying…' : 'Clock in'}
              </button>
              <button
                type="button"
                className="foundation-secondary"
                disabled={submitting !== null || clockState !== 'CLOCKED_IN'}
                onClick={() => void handleStaffClock('BREAK_START')}
              >
                <Coffee size={15} />
                Start break
              </button>
              <button
                type="button"
                className="foundation-secondary"
                disabled={submitting !== null || clockState !== 'ON_BREAK'}
                onClick={() => void handleStaffClock('BREAK_END')}
              >
                <Clock3 size={15} />
                End break
              </button>
              <button
                type="button"
                className="foundation-secondary"
                disabled={submitting !== null || clockState === 'OUT'}
                onClick={() => void handleStaffClock('CLOCK_OUT')}
              >
                <LogOut size={15} />
                {submitting === 'CLOCK_OUT' ? 'Verifying…' : 'Clock out'}
              </button>
            </div>

            {statusData.staff.summary.events.length > 0 && (
              <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
                <small style={{ color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', fontSize: 10 }}>Today’s Activity</small>
                {statusData.staff.summary.events.map((ev) => (
                  <div className="attendance-timeline-item" key={ev.id}>
                    <div>
                      <strong>{ev.eventType.replace('_', ' ')}</strong>
                      <small>{ev.locationName ?? ev.address ?? 'Unassigned'}</small>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span>{new Date(ev.occurredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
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
            )}
          </section>
        )}

        {/* Student Class Session Check-In */}
        <section className="foundation-panel" style={{ padding: 20 }}>
          <div className="attendance-panel-head">
            <div>
              <p className="overview-eyebrow">Student Operation</p>
              <h2>Class Session Check-In</h2>
            </div>
            <span className="status-badge">
              {statusData.policy.enforceGeofenceForStudents ? 'Geofence required' : 'Geofence monitored'}
            </span>
          </div>

          <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
            {statusData.student.sessions.map((session) => {
              const myRecord = session.records[0];
              const targetPreview = position && session.location
                ? getNearestLocationPreview(position, statusData.locations, session.location.id)
                : null;
              return (
                <article className="attendance-session-card" key={session.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'start' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="badge badge-indigo">{session.courseCode}</span>
                        <span className={`status-badge ${session.status === 'OPEN' ? 'status-present' : ''}`}>
                          {session.status}
                        </span>
                      </div>
                      <h3 style={{ marginTop: 6, fontSize: 14, color: 'var(--text-primary)' }}>
                        {session.title ?? session.courseTitle}
                      </h3>
                      <p className="attendance-muted" style={{ marginTop: 4 }}>
                        <MapPin size={12} style={{ verticalAlign: -2 }} />{' '}
                        {session.location ? `${session.location.name} (${session.location.radiusMeters}m)` : 'No admin location assigned'}
                        {targetPreview ? ` · You are ${formatDistance(targetPreview.distanceMeters)} away` : ''}
                      </p>
                    </div>
                    {myRecord ? (
                      <div style={{ textAlign: 'right' }}>
                        <span className={`status-badge status-${myRecord.status.toLowerCase()}`}>
                          {myRecord.status === 'PRESENT' ? <CheckCircle2 size={12} /> : myRecord.status === 'ABSENT' ? <XCircle size={12} /> : <Clock3 size={12} />}
                          {myRecord.status}
                        </span>
                        {myRecord.verificationStatus && (
                          <div style={{ marginTop: 4 }}>
                            <span className={`status-badge attendance-ver-${myRecord.verificationStatus.toLowerCase()}`}>
                              {myRecord.verificationStatus}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : session.status === 'OPEN' ? (
                      <button
                        type="button"
                        className="foundation-primary"
                        disabled={submitting !== null}
                        onClick={() => void handleStudentCheckIn(session.id)}
                      >
                        <LocateFixed size={14} />
                        {submitting === session.id ? 'Checking in…' : 'Check in'}
                      </button>
                    ) : (
                      <span className="status-badge">Missed / Closed</span>
                    )}
                  </div>
                </article>
              );
            })}
            {statusData.student.sessions.length === 0 && (
              <div className="attendance-empty">
                No enrolled class attendance sessions are currently scheduled for your account.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
