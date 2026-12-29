import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, CalendarDays, CheckCircle2, Clock3, Download, LoaderCircle } from 'lucide-react';
import { ApiClientError, apiFetch } from '../../lib/api';

type CourseGroup = 'CARRYOVER' | 'CORE' | 'ELECTIVE' | 'GENERAL';

interface RegistrationItem {
  classId: string;
  section: string;
  capacity: number;
  enrolledCount: number;
  course: {
    id: string;
    code: string;
    title: string;
    credits: number;
    level?: number;
    semester?: string;
    courseType: 'CORE' | 'ELECTIVE' | 'GENERAL';
  };
  timetableSlots: TimetableSlot[];
  group: CourseGroup;
  required: boolean;
  alreadyRegistered: boolean;
  eligible: boolean;
  ineligibilityReasons: string[];
}

interface TimetableSlot {
  dayOfWeek: number;
  startTimeLocal: string;
  endTimeLocal: string;
  room?: string;
  classId?: string;
}

interface RegistrationData {
  academicSession: { name: string };
  semester: { name: string };
  policy: { minCredits: number; maxCredits: number; registrationClosesAt: string | null };
  registeredCredits: number;
  creditLimit: number;
  feeEligible: boolean;
  registrationOpen: boolean;
  registeredSlots: TimetableSlot[];
  items: RegistrationItem[];
}

const groupTitles: Record<CourseGroup, string> = {
  CARRYOVER: 'Carryover courses',
  CORE: 'Core courses',
  GENERAL: 'General courses',
  ELECTIVE: 'Electives',
};

const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function slotClashes(left: TimetableSlot, right: TimetableSlot) {
  return left.dayOfWeek === right.dayOfWeek
    && left.startTimeLocal < right.endTimeLocal
    && right.startTimeLocal < left.endTimeLocal;
}

export default function CourseRegistration() {
  const [data, setData] = useState<RegistrationData | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const result = await apiFetch<RegistrationData>('/student/courses/available');
      setData(result);
      setSelectedIds(result.items.filter((item) => item.required && item.eligible).map((item) => item.classId));
    } catch (requestError) {
      setError(requestError instanceof ApiClientError ? requestError.message : 'Unable to load course options.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const selectedItems = useMemo(
    () => data?.items.filter((item) => selectedIds.includes(item.classId)) ?? [],
    [data, selectedIds],
  );
  const creditTotal = (data?.registeredCredits ?? 0) + selectedItems.reduce((sum, item) => sum + item.course.credits, 0);
  const creditLimit = data?.creditLimit ?? data?.policy.maxCredits ?? 0;
  const creditsOverLimit = creditTotal > creditLimit;
  const clashes = useMemo(() => {
    if (!data) return [];
    const candidateSlots = [
      ...data.registeredSlots,
      ...selectedItems.flatMap((item) => item.timetableSlots.map((slot) => ({ ...slot, classId: item.classId }))),
    ];
    const pairs: string[] = [];
    for (let i = 0; i < candidateSlots.length; i += 1) {
      for (let j = i + 1; j < candidateSlots.length; j += 1) {
        const left = candidateSlots[i];
        const right = candidateSlots[j];
        if (left.classId !== right.classId && slotClashes(left, right)) {
          pairs.push(`${weekDays[left.dayOfWeek - 1]} ${left.startTimeLocal}–${left.endTimeLocal}`);
        }
      }
    }
    return Array.from(new Set(pairs));
  }, [data, selectedItems]);

  function toggleCourse(item: RegistrationItem) {
    if (!item.eligible || item.required) return;
    setSelectedIds((ids) => ids.includes(item.classId)
      ? ids.filter((id) => id !== item.classId)
      : [...ids, item.classId]);
  }

  async function register() {
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      const result = await apiFetch<{ registrations: Array<{ id: string }> }>('/student/courses/register', {
        method: 'POST',
        body: JSON.stringify({ classIds: selectedIds }),
      });
      setNotice(`${result.registrations.length} course${result.registrations.length === 1 ? '' : 's'} registered.`);
      await load();
    } catch (requestError) {
      setError(requestError instanceof ApiClientError ? requestError.message : 'Unable to register selected courses.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div>
          <p>Student services · {data?.academicSession.name ?? 'Course registration'}</p>
          <h1>Course registration</h1>
          <p>{data?.semester.name ?? 'Choose eligible courses for the active semester.'}</p>
        </div>
        <button className="foundation-secondary" type="button" onClick={() => window.print()} disabled={!data}>
          <Download size={15} /> Generate course form
        </button>
      </header>

      {error && <div className="auth-notice" role="alert">{error}</div>}
      {notice && <div className="auth-notice" role="status">{notice}</div>}
      {loading && <div className="foundation-panel" role="status" style={{ padding: 20 }}><LoaderCircle size={16} /> Loading registration options…</div>}
      {!loading && data && (
        <>
          <section className="grid-4" style={{ marginBottom: 16 }}>
            <div className="stat-card">
              <div className="stat-label">Fee clearance</div>
              <div className="stat-value" style={{ color: data.feeEligible ? 'var(--emerald-400)' : 'var(--rose-400)' }}>
                {data.feeEligible ? 'Cleared' : 'Action required'}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{data.feeEligible ? 'Eligible to register' : 'Institution threshold not met'}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Credit load</div>
              <div className="stat-value">{creditTotal} / {creditLimit}</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Minimum {data.policy.minCredits} credits</div>
              <div className="progress-bar"><div className="progress-fill" style={{ width: `${Math.min(100, creditLimit > 0 ? creditTotal / creditLimit * 100 : 0)}%`, background: creditsOverLimit ? 'var(--rose-500)' : 'var(--indigo-500)' }} /></div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Registration window</div>
              <div className="stat-value" style={{ color: data.registrationOpen ? 'var(--emerald-400)' : 'var(--rose-400)' }}>
                {data.registrationOpen ? 'Open' : 'Closed'}
              </div>
              {data.policy.registrationClosesAt && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Closes {new Date(data.policy.registrationClosesAt).toLocaleDateString()}
                {' · '}{Math.max(0, Math.ceil((Date.parse(data.policy.registrationClosesAt) - Date.now()) / 86_400_000))} days left
              </div>}
            </div>
            <div className="stat-card">
              <div className="stat-label">Currently registered</div>
              <div className="stat-value">{data.registeredCredits} credits</div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Active semester load</div>
            </div>
          </section>

          {!data.feeEligible && <div className="auth-notice" role="alert"><AlertTriangle size={15} /> Your fee account does not meet the institution's registration policy.</div>}
          {!data.registrationOpen && <div className="auth-notice" role="alert"><Clock3 size={15} /> Course registration is outside the configured registration window.</div>}
          {clashes.length > 0 && <div className="auth-notice" role="alert"><AlertTriangle size={15} /> Timetable clash detected: {clashes.join(', ')}.</div>}

          {(['CARRYOVER', 'CORE', 'GENERAL', 'ELECTIVE'] as CourseGroup[]).map((group) => {
            const items = data.items.filter((item) => item.group === group);
            if (items.length === 0) return null;
            return (
              <section key={group} className="foundation-panel" style={{ marginBottom: 16, overflow: 'hidden' }}>
                <div className="card-header"><span className="card-title"><BookOpen size={15} />{groupTitles[group]}</span></div>
                {items.map((item) => {
                  const checked = selectedIds.includes(item.classId) || item.alreadyRegistered;
                  return (
                    <label key={item.classId} className="institution-row" style={{ cursor: item.eligible && !item.required ? 'pointer' : 'default', opacity: item.eligible || item.alreadyRegistered ? 1 : .65 }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!item.eligible || item.required || item.alreadyRegistered}
                        onChange={() => toggleCourse(item)}
                        aria-label={`Select ${item.course.code}`}
                      />
                      <div className="institution-name">
                        <span><BookOpen size={16} /></span>
                        <div><strong>{item.course.code} · {item.course.title}</strong><small>Section {item.section} · Level {item.course.level ?? '—'}</small></div>
                      </div>
                      <span>{item.course.credits} credits</span>
                      <span>{item.enrolledCount}/{item.capacity}</span>
                      <span>{item.timetableSlots.map((slot) => `${weekDays[slot.dayOfWeek - 1]} ${slot.startTimeLocal}–${slot.endTimeLocal} · ${slot.room}`).join(', ') || 'Schedule pending'}</span>
                      <span>{item.alreadyRegistered ? <><CheckCircle2 size={13} /> Registered</> : item.required ? 'Required carryover' : item.ineligibilityReasons.join(', ')}</span>
                    </label>
                  );
                })}
              </section>
            );
          })}

          {data.items.length === 0 && <div className="foundation-panel" style={{ padding: 24, color: 'var(--text-muted)' }}>No courses are available for this semester.</div>}

          <footer style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, alignItems: 'center', padding: '12px 0' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: 13 }}><CalendarDays size={14} /> {selectedIds.length} selected · {creditTotal} total credits</span>
            <button
              className="foundation-primary"
              type="button"
              disabled={submitting || selectedIds.length === 0 || !data.feeEligible || !data.registrationOpen || clashes.length > 0 || creditsOverLimit || creditTotal < data.policy.minCredits}
              onClick={() => void register()}
            >
              {submitting ? 'Registering…' : 'Register selected courses'}
            </button>
          </footer>
        </>
      )}
    </main>
  );
}
