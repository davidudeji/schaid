import React, { useState } from 'react';
import { AlertTriangle, CalendarDays, MapPin, Plus, User, FlaskConical, BookOpen, MonitorPlay, GraduationCap, X } from 'lucide-react';
import { timetable } from '../../types/mockData';
import type { TimetableEntry } from '../../types';

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const typeConfig: Record<TimetableEntry['type'], { badge: string; icon: React.ReactNode }> = {
  lecture:  { badge: 'badge-indigo', icon: <BookOpen size={11} /> },
  lab:      { badge: 'badge-violet', icon: <FlaskConical size={11} /> },
  exam:     { badge: 'badge-rose',   icon: <GraduationCap size={11} /> },
  seminar:  { badge: 'badge-sky',    icon: <MonitorPlay size={11} /> },
};

export default function Timetable() {
  const [modalOpen, setModalOpen] = useState(false);
  const [conflict, setConflict] = useState('');
  const [slots, setSlots] = useState(timetable);

  function saveSlot(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const day = String(form.get('day'));
    const start = String(form.get('start'));
    const end = String(form.get('end'));
    const venue = String(form.get('venue'));
    const lecturer = String(form.get('lecturer'));
    const code = String(form.get('code')).toUpperCase();

    if (end <= start) {
      setConflict('End time must be later than start time.');
      return;
    }

    const hardConflict = slots.find((slot) =>
      slot.day === day &&
      start < slot.endTime &&
      end > slot.startTime &&
      (slot.venue === venue || slot.lecturer === lecturer),
    );
    if (hardConflict) {
      setConflict(`Hard conflict with ${hardConflict.courseCode} in ${hardConflict.venue}, ${hardConflict.startTime}-${hardConflict.endTime}.`);
      return;
    }

    setSlots((list) => [...list, {
      id: `tt-${Date.now()}`,
      courseCode: code,
      courseTitle: String(form.get('title')),
      lecturer,
      day,
      startTime: start,
      endTime: end,
      venue,
      type: String(form.get('type')) as TimetableEntry['type'],
    }]);
    setConflict('');
    setModalOpen(false);
  }

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Academic calendar</p><h1>Timetable & scheduling</h1></div>
        <button className="foundation-primary" type="button" onClick={() => { setConflict(''); setModalOpen(true); }}>
          <Plus size={15} /> Add time slot
        </button>
      </header>

      {/* Weekly grid */}
      <div className="card">
        <div className="card-header">
          <span className="card-title"><CalendarDays size={15} />Weekly Schedule — Semester 1, 2026/2027</span>
          <div className="flex gap-2">
            {Object.entries(typeConfig).map(([type, cfg]) => (
              <span key={type} className={`badge ${cfg.badge}`}>{cfg.icon}{type}</span>
            ))}
          </div>
        </div>
        <div className="card-body" style={{ overflowX: 'auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: `80px repeat(${days.length}, 1fr)`, gap: 8, minWidth: 700 }}>
            {/* Header */}
            <div />
            {days.map(day => (
              <div key={day} style={{ fontWeight: 600, fontSize: 12, color: 'var(--text-secondary)', textAlign: 'center', padding: '4px 0', borderBottom: '1px solid var(--border)' }}>
                {day}
              </div>
            ))}

            {/* Time rows */}
            {['08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00'].map(hour => (
              <React.Fragment key={hour}>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', paddingTop: 4, textAlign: 'right', paddingRight: 8 }}>{hour}</div>
                {days.map(day => {
                  const slot = slots.find(t => t.day === day && t.startTime === hour);
                  return (
                    <div key={`${day}-${hour}`} style={{ minHeight: 52, position: 'relative' }}>
                      {slot && (
                        <div style={{
                          background: 'var(--indigo-glow)',
                          border: '1px solid rgba(99,102,241,0.3)',
                          borderRadius: 6,
                          padding: '6px 8px',
                          fontSize: 11,
                          cursor: 'pointer',
                        }}>
                          <div style={{ fontWeight: 700, color: 'var(--indigo-400)', marginBottom: 2 }}>{slot.courseCode}</div>
                          <div style={{ color: 'var(--text-secondary)', marginBottom: 3 }}>{slot.courseTitle.length > 16 ? slot.courseTitle.slice(0,16)+'…' : slot.courseTitle}</div>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            <span className={`badge ${typeConfig[slot.type].badge}`} style={{ fontSize: 9 }}>
                              {typeConfig[slot.type].icon}{slot.type}
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: 6, marginTop: 4, fontSize: 10, color: 'var(--text-muted)' }}>
                            <span style={{ display:'flex', alignItems:'center', gap:2 }}><MapPin size={9} />{slot.venue}</span>
                            <span style={{ display:'flex', alignItems:'center', gap:2 }}><User size={9} />{slot.lecturer.split(' ').pop()}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* List view */}
      <div className="card">
        <div className="card-header">
          <span className="card-title"><CalendarDays size={15} />All Scheduled Sessions</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Course</th>
                <th>Day</th>
                <th>Time</th>
                <th>Venue</th>
                <th>Lecturer</th>
                <th>Type</th>
              </tr>
            </thead>
            <tbody>
              {slots.map(t => (
                <tr key={t.id}>
                  <td>
                    <div>
                      <strong>{t.courseTitle}</strong>
                      <div className="text-muted mt-1">{t.courseCode}</div>
                    </div>
                  </td>
                  <td><span className="badge badge-muted">{t.day}</span></td>
                  <td>{t.startTime} – {t.endTime}</td>
                  <td>
                    <div className="flex items-center gap-1">
                      <MapPin size={12} style={{ color: 'var(--text-muted)' }} />
                      {t.venue}
                    </div>
                  </td>
                  <td>{t.lecturer}</td>
                  <td><span className={`badge ${typeConfig[t.type].badge}`}>{typeConfig[t.type].icon}{t.type}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setModalOpen(false)}>
          <form className="foundation-modal" onSubmit={saveSlot} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Conflict-aware scheduling</p><h2>Add time slot</h2></div><button type="button" onClick={() => setModalOpen(false)} aria-label="Close"><X size={18} /></button></header>
            {conflict && <div className="auth-notice" role="alert" style={{ borderColor: 'rgba(244,63,94,.25)', background: 'var(--rose-glow)', color: 'var(--rose-400)' }}><AlertTriangle size={15} />{conflict}</div>}
            <div className="modal-fields">
              <label><span>Course code</span><input name="code" required placeholder="CS301" /></label>
              <label><span>Course title</span><input name="title" required placeholder="Data Structures" /></label>
            </div>
            <div className="modal-fields">
              <label><span>Day</span><select name="day">{days.map((day) => <option key={day}>{day}</option>)}</select></label>
              <label><span>Session type</span><select name="type"><option value="lecture">Lecture</option><option value="lab">Lab</option><option value="seminar">Seminar</option><option value="exam">Exam</option></select></label>
            </div>
            <div className="modal-fields">
              <label><span>Start</span><input name="start" type="time" defaultValue="10:00" required /></label>
              <label><span>End</span><input name="end" type="time" defaultValue="12:00" required /></label>
            </div>
            <div className="modal-fields">
              <label><span>Venue</span><input name="venue" required defaultValue="LH-A1" /></label>
              <label><span>Lecturer</span><input name="lecturer" required defaultValue="Prof. Mensah" /></label>
            </div>
            <footer><button type="button" className="foundation-secondary" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" className="foundation-primary">Check & save</button></footer>
          </form>
        </div>
      )}
    </main>
  );
}
