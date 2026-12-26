import { useEffect, useState } from 'react';
import { LocateFixed, MapPin, Plus, Save, Star, Trash2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { captureCurrentPosition, type GeoLocationTarget } from '../../lib/geolocation';
import type { AttendancePolicy } from './types';

interface Props {
  locations: GeoLocationTarget[];
  policy: AttendancePolicy | null;
  canEdit: boolean;
  onRefresh: () => Promise<void>;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

export default function LocationsSettingsPanel({
  locations,
  policy,
  canEdit,
  onRefresh,
  onError,
  onSuccess,
}: Props) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radiusMeters, setRadiusMeters] = useState(150);
  const [isDefault, setIsDefault] = useState(false);
  const [locating, setLocating] = useState(false);
  const [savingLoc, setSavingLoc] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyDraft, setPolicyDraft] = useState<AttendancePolicy | null>(policy);

  useEffect(() => {
    setPolicyDraft(policy);
  }, [policy]);

  async function fillCurrentGps() {
    setLocating(true);
    onError('');
    try {
      const pos = await captureCurrentPosition();
      setLatitude(String(pos.latitude));
      setLongitude(String(pos.longitude));
      onSuccess(`Captured current admin coordinates (${pos.latitude}, ${pos.longitude}, ±${Math.round(pos.accuracyMeters)}m).`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to capture device location.');
    } finally {
      setLocating(false);
    }
  }

  async function createLocation(e: React.FormEvent) {
    e.preventDefault();
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      onError('Provide valid numeric latitude and longitude coordinates.');
      return;
    }
    setSavingLoc(true);
    onError('');
    onSuccess('');
    try {
      await apiFetch('/attendance/locations', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          code: code.trim(),
          address: address.trim() || undefined,
          latitude: lat,
          longitude: lng,
          radiusMeters: Number(radiusMeters),
          isDefault,
          active: true,
        }),
      });
      setName('');
      setCode('');
      setAddress('');
      setLatitude('');
      setLongitude('');
      setRadiusMeters(150);
      setIsDefault(false);
      onSuccess('Admin geolocation zone created.');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save location.');
    } finally {
      setSavingLoc(false);
    }
  }

  async function updateLocation(id: string, patch: Record<string, unknown>, message: string) {
    onError('');
    onSuccess('');
    try {
      await apiFetch(`/attendance/locations/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      onSuccess(message);
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update location.');
    }
  }

  async function deleteLocation(id: string) {
    onError('');
    onSuccess('');
    try {
      await apiFetch(`/attendance/locations/${id}`, { method: 'DELETE' });
      onSuccess('Location deleted.');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to delete location.');
    }
  }

  async function savePolicy(e: React.FormEvent) {
    e.preventDefault();
    if (!policyDraft) return;
    setSavingPolicy(true);
    onError('');
    onSuccess('');
    try {
      await apiFetch('/attendance/settings', {
        method: 'PATCH',
        body: JSON.stringify(policyDraft),
      });
      onSuccess('Attendance geofence policy saved.');
      await onRefresh();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to save policy.');
    } finally {
      setSavingPolicy(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {/* Configured Admin Locations */}
      <section className="foundation-panel" style={{ overflow: 'hidden' }}>
        <div className="overview-panel-heading">
          <div>
            <p className="overview-eyebrow">Admin Geofence Zones</p>
            <h2>Configured Campus Locations</h2>
          </div>
        </div>
        <div className="institution-table-head attendance-loc-grid">
          <span>Location</span>
          <span>Coordinates</span>
          <span>Radius</span>
          <span>Status</span>
          <span>Actions</span>
        </div>
        {locations.map((loc) => (
          <article className="institution-row attendance-loc-grid" key={loc.id}>
            <div className="institution-name">
              <span><MapPin size={14} /></span>
              <div>
                <strong>
                  {loc.name}{' '}
                  {loc.isDefault && <span className="status-badge status-present" style={{ marginLeft: 4 }}><Star size={10} /> Default</span>}
                </strong>
                <small>{loc.code}{loc.address ? ` · ${loc.address}` : ''}</small>
              </div>
            </div>
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
              {loc.latitude !== undefined && loc.longitude !== undefined
                ? `${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}`
                : 'Not set'}
            </span>
            <span>{loc.radiusMeters} m</span>
            <span className={`status-badge ${loc.active ? 'status-active' : 'status-absent'}`}>
              {loc.active ? 'Active' : 'Inactive'}
            </span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {canEdit && !loc.isDefault && loc.active && (
                <button
                  type="button"
                  className="foundation-secondary"
                  style={{ height: 30, fontSize: 11, padding: '0 8px' }}
                  onClick={() => void updateLocation(loc.id, { isDefault: true }, `${loc.name} is now the default location.`)}
                >
                  Set default
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  className="foundation-secondary"
                  style={{ height: 30, fontSize: 11, padding: '0 8px' }}
                  onClick={() => void updateLocation(loc.id, { active: !loc.active }, `${loc.name} ${loc.active ? 'deactivated' : 'activated'}.`)}
                >
                  {loc.active ? 'Disable' : 'Enable'}
                </button>
              )}
              {canEdit && (
                <button
                  type="button"
                  className="foundation-secondary"
                  style={{ height: 30, width: 30, padding: 0, justifyContent: 'center' }}
                  title="Delete location"
                  onClick={() => void deleteLocation(loc.id)}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          </article>
        ))}
        {locations.length === 0 && (
          <div className="attendance-empty">No admin geolocation zones configured yet.</div>
        )}
      </section>

      <div className="attendance-split-grid">
        {/* Add Admin Location Form */}
        {canEdit && (
          <form className="foundation-panel" style={{ padding: 20, display: 'grid', gap: 12 }} onSubmit={(e) => void createLocation(e)}>
            <div className="attendance-panel-head">
              <div>
                <p className="overview-eyebrow">Add Zone</p>
                <h2>Register Admin Location</h2>
              </div>
              <button type="button" className="foundation-secondary" disabled={locating} onClick={() => void fillCurrentGps()}>
                <LocateFixed size={14} /> {locating ? 'Locating…' : 'Use my GPS'}
              </button>
            </div>
            <div className="attendance-form-grid">
              <label className="attendance-field">
                <span>Location name</span>
                <input className="foundation-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Engineering Hall" />
              </label>
              <label className="attendance-field">
                <span>Code</span>
                <input className="foundation-input" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="ENG" />
              </label>
              <label className="attendance-field" style={{ gridColumn: '1 / -1' }}>
                <span>Address (optional)</span>
                <input className="foundation-input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street or building description" />
              </label>
              <label className="attendance-field">
                <span>Latitude</span>
                <input className="foundation-input" type="number" step="any" required value={latitude} onChange={(e) => setLatitude(e.target.value)} placeholder="5.6037" />
              </label>
              <label className="attendance-field">
                <span>Longitude</span>
                <input className="foundation-input" type="number" step="any" required value={longitude} onChange={(e) => setLongitude(e.target.value)} placeholder="-0.1870" />
              </label>
              <label className="attendance-field">
                <span>Geofence radius (meters)</span>
                <input className="foundation-input" type="number" min={10} max={5000} required value={radiusMeters} onChange={(e) => setRadiusMeters(Number(e.target.value))} />
              </label>
              <label className="attendance-checkbox" style={{ alignSelf: 'end', paddingBottom: 8 }}>
                <input type="checkbox" checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)} />
                <span>Set as default campus location</span>
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="foundation-primary" disabled={savingLoc}>
                <Plus size={14} /> {savingLoc ? 'Saving…' : 'Add admin location'}
              </button>
            </div>
          </form>
        )}

        {/* Geofence & Grace Policy */}
        {policyDraft && (
          <form className="foundation-panel" style={{ padding: 20, display: 'grid', gap: 12 }} onSubmit={(e) => void savePolicy(e)}>
            <div>
              <p className="overview-eyebrow">Policy</p>
              <h2>Geofence &amp; Grace Rules</h2>
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              <label className="attendance-checkbox">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={policyDraft.enforceGeofenceForStaff}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, enforceGeofenceForStaff: e.target.checked })}
                />
                <span>Block staff clock-in/out when outside admin geofence</span>
              </label>
              <label className="attendance-checkbox">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={policyDraft.enforceGeofenceForStudents}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, enforceGeofenceForStudents: e.target.checked })}
                />
                <span>Block student check-in when outside session geofence</span>
              </label>
              <label className="attendance-checkbox">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={policyDraft.requireHighAccuracy}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, requireHighAccuracy: e.target.checked })}
                />
                <span>Require GPS accuracy within threshold below</span>
              </label>
              <label className="attendance-checkbox">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={policyDraft.allowSelfCorrection}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, allowSelfCorrection: e.target.checked })}
                />
                <span>Allow staff &amp; students to submit correction/excuse requests</span>
              </label>
            </div>

            <div className="attendance-form-grid">
              <label className="attendance-field">
                <span>Max GPS accuracy (m)</span>
                <input
                  className="foundation-input"
                  type="number"
                  min={10}
                  max={1000}
                  disabled={!canEdit}
                  value={policyDraft.maxAccuracyMeters}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, maxAccuracyMeters: Number(e.target.value) })}
                />
              </label>
              <label className="attendance-field">
                <span>Default radius (m)</span>
                <input
                  className="foundation-input"
                  type="number"
                  min={10}
                  max={5000}
                  disabled={!canEdit}
                  value={policyDraft.defaultRadiusMeters}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, defaultRadiusMeters: Number(e.target.value) })}
                />
              </label>
              <label className="attendance-field">
                <span>Staff late grace (min)</span>
                <input
                  className="foundation-input"
                  type="number"
                  min={0}
                  max={180}
                  disabled={!canEdit}
                  value={policyDraft.staffLateGraceMinutes}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, staffLateGraceMinutes: Number(e.target.value) })}
                />
              </label>
              <label className="attendance-field">
                <span>Student late grace (min)</span>
                <input
                  className="foundation-input"
                  type="number"
                  min={0}
                  max={180}
                  disabled={!canEdit}
                  value={policyDraft.studentLateGraceMinutes}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, studentLateGraceMinutes: Number(e.target.value) })}
                />
              </label>
            </div>

            {canEdit && (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="foundation-primary" disabled={savingPolicy}>
                  <Save size={14} /> {savingPolicy ? 'Saving…' : 'Save policy'}
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
