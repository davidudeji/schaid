import { useState } from 'react';
import { CheckCircle2, Clock, RefreshCw, Save, Users, XCircle } from 'lucide-react';
import { attendanceRecords } from '../../types/mockData';

type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

export default function Attendance() {
  const [records, setRecords] = useState(attendanceRecords.map((record) => ({
    ...record,
    status: record.status as AttendanceStatus,
  })));
  const [saved, setSaved] = useState(false);

  const present = records.filter((record) => record.status === 'present').length;
  const late = records.filter((record) => record.status === 'late').length;
  const absent = records.filter((record) => record.status === 'absent').length;
  const excused = records.filter((record) => record.status === 'excused').length;
  const rate = Math.round(((present + late + excused) / records.length) * 100);

  function updateStatus(studentId: string, status: AttendanceStatus) {
    setSaved(false);
    setRecords((list) => list.map((record) => record.studentId === studentId ? { ...record, status } : record));
  }

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Teaching · CS301</p><h1>Attendance</h1></div>
        <button className="foundation-primary" type="button" onClick={() => setSaved(true)}><Save size={15} /> Save attendance</button>
      </header>

      {saved && <div className="auth-notice"><CheckCircle2 size={15} /> Attendance saved and recorded for audit.</div>}

      <section className="overview-metrics" aria-label="Attendance summary">
        {[
          ['Attendance rate', `${rate}%`, 'Present, late, or excused'],
          ['Present', present.toString(), 'Recorded present'],
          ['Late', late.toString(), 'Recorded late'],
          ['Absent', absent.toString(), 'Needs follow-up'],
        ].map(([label, value, detail]) => (
          <article className="overview-metric" key={label}>
            <div className="overview-metric-heading"><span>{label}</span><Users size={17} /></div>
            <strong className="overview-metric-value">{value}</strong>
            <div className="overview-metric-detail"><span>{detail}</span></div>
          </article>
        ))}
      </section>

      <section className="foundation-panel" style={{ marginTop: 16, overflow: 'hidden' }}>
        <div className="institution-table-head" style={{ gridTemplateColumns: '2fr 1fr 220px' }}>
          <span>Student</span><span>Matric number</span><span>Status</span>
        </div>
        {records.map((record) => (
          <article className="institution-row" key={record.studentId} style={{ gridTemplateColumns: '2fr 1fr 220px' }}>
            <div className="institution-name"><span>{record.avatarInitials}</span><div><strong>{record.studentName}</strong><small>Class roster</small></div></div>
            <span>{record.matricNo}</span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {([
                ['present', 'Present', <CheckCircle2 size={12} />],
                ['late', 'Late', <Clock size={12} />],
                ['absent', 'Absent', <XCircle size={12} />],
                ['excused', 'Excused', <RefreshCw size={12} />],
              ] as const).map(([status, label, icon]) => (
                <button
                  key={status}
                  type="button"
                  className={`status-badge ${record.status === status ? 'status-active' : ''}`}
                  style={{ border: '1px solid var(--border)', background: record.status === status ? 'var(--emerald-glow)' : 'var(--bg-elevated)', cursor: 'pointer' }}
                  onClick={() => updateStatus(record.studentId, status)}
                >
                  {icon}{label}
                </button>
              ))}
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
