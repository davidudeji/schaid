import { useMemo, useState } from 'react';
import { AlertTriangle, BarChart2, Download, Printer, Star } from 'lucide-react';
import type { Course, CourseGrade } from '../../types';

const courses: Course[] = [];

const gradeColor = (grade: string) => {
  if (['A+', 'A', 'A-'].includes(grade)) return 'var(--emerald-400)';
  if (['B+', 'B', 'B-'].includes(grade)) return 'var(--sky-400)';
  if (['C+', 'C'].includes(grade)) return 'var(--amber-400)';
  return 'var(--rose-400)';
};

function computeLetterAndGpa(percent: number): { grade: string; gpa: number } {
  if (percent >= 90) return { grade: 'A+', gpa: 4.0 };
  if (percent >= 80) return { grade: 'A', gpa: 4.0 };
  if (percent >= 75) return { grade: 'A-', gpa: 3.7 };
  if (percent >= 70) return { grade: 'B+', gpa: 3.5 };
  if (percent >= 65) return { grade: 'B', gpa: 3.0 };
  if (percent >= 60) return { grade: 'C+', gpa: 2.5 };
  if (percent >= 55) return { grade: 'C', gpa: 2.0 };
  if (percent >= 50) return { grade: 'D', gpa: 1.5 };
  return { grade: 'F', gpa: 0.0 };
}

export default function Grades() {
  const [selectedCourse, setSelectedCourse] = useState<string | null>(null);
  const [weights, setWeights] = useState([30, 30, 40]);
  const [rows, setRows] = useState<CourseGrade[]>([]);
  const course = courses.find((c) => c.id === selectedCourse);

  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);

  const computedRows = useMemo(() => {
    const [wCa, wMid, wExam] = weights;
    const norm = weightTotal > 0 ? 100 / weightTotal : 0;

    return rows.map((row) => {
      const caPct = ((row.ca1 + row.ca2) / 40) * 100;
      const midPct = (row.midterm / 30) * 100;
      const examPct = (row.exam / 80) * 100;
      const weighted = Math.round(((caPct * (wCa / 100)) + (midPct * (wMid / 100)) + (examPct * (wExam / 100))) * norm * 10) / 10;
      const { grade, gpa } = computeLetterAndGpa(weighted);
      return { ...row, total: weighted, grade, gpa };
    });
  }, [rows, weights, weightTotal]);

  const avgTotal = computedRows.length > 0
    ? computedRows.reduce((s, g) => s + g.total, 0) / computedRows.length
    : 0;
  const avgGPA = computedRows.length > 0
    ? computedRows.reduce((s, g) => s + g.gpa, 0) / computedRows.length
    : 0;
  const passRate = computedRows.length > 0
    ? Math.round((computedRows.filter((g) => g.total >= 50).length / computedRows.length) * 100)
    : 0;

  function updateMark(studentId: string, field: 'ca1' | 'ca2' | 'midterm' | 'exam', raw: string, max: number) {
    const val = Math.max(0, Math.min(max, Number(raw) || 0));
    setRows((current) =>
      current.map((r) => (r.studentId === studentId ? { ...r, [field]: val } : r)),
    );
  }

  function exportCsv() {
    if (!course || computedRows.length === 0) return;
    const header = ['Student', 'Matric No', 'CA 1 (/20)', 'CA 2 (/20)', 'Midterm (/30)', 'Exam (/80)', 'Cumulative %', 'Grade', 'GPA'];
    const lines = [
      header.join(','),
      ...computedRows.map((r) =>
        [r.studentName, r.matricNo, r.ca1, r.ca2, r.midterm, r.exam, r.total, r.grade, r.gpa.toFixed(1)].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${course.code}-gradebook.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div>
          <p>Teaching{course ? ` · ${course.code}` : ''}</p>
          <h1>Gradebook & GPA</h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="foundation-secondary" type="button" id="btn-print-grades" onClick={() => window.print()} disabled={computedRows.length === 0}>
            <Printer size={15} />Print cards
          </button>
          <button className="foundation-primary" type="button" id="btn-export-grades" onClick={exportCsv} disabled={computedRows.length === 0}>
            <Download size={15} />Export CSV
          </button>
        </div>
      </header>

      {weightTotal !== 100 && (
        <div className="auth-notice" role="alert" style={{ borderColor: 'rgba(245,158,11,.25)', background: 'var(--amber-glow)', color: 'var(--amber-400)' }}>
          <AlertTriangle size={15} />Assessment weights must total 100% before grades can be finalised (currently {weightTotal}%).
        </div>
      )}

      {/* Course selector */}
      <div className="card">
        <div className="card-body" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: 13, color: 'var(--text-muted)', fontWeight: 600 }}>Course:</span>
          {courses.filter((c) => c.status === 'active').map((c) => (
            <button
              key={c.id}
              className={`btn btn-sm ${selectedCourse === c.id ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSelectedCourse(c.id)}
              id={`btn-course-${c.id}`}
            >
              {c.code}
            </button>
          ))}
          {courses.length === 0 && <span className="text-muted">No courses available yet.</span>}
        </div>
      </div>

      <div className="foundation-panel" style={{ marginBottom: 16, padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
          <div>
            <p className="overview-eyebrow">Assessment policy</p>
            <h2 style={{ color: 'var(--text-primary)', fontSize: 15 }}>Custom Component Weights (%)</h2>
          </div>
          <strong style={{ color: weightTotal === 100 ? 'var(--emerald-400)' : 'var(--amber-400)', fontSize: 13 }}>
            {weightTotal} / 100%
          </strong>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
          {['Homework / CA (CA1+CA2)', 'Midterm', 'Final exam'].map((label, index) => (
            <label key={label} style={{ display: 'grid', gap: 7, color: 'var(--text-secondary)', fontSize: 12 }}>
              <span>{label}</span>
              <input
                type="number"
                min="0"
                max="100"
                value={weights[index]}
                onChange={(event) =>
                  setWeights((current) =>
                    current.map((weight, weightIndex) =>
                      weightIndex === index ? Number(event.target.value) : weight,
                    ),
                  )
                }
                style={{ height: 40, border: '1px solid var(--border-medium)', borderRadius: 8, background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 10px' }}
              />
            </label>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="grid-4">
        <div className="stat-card">
          <div className="stat-card-top">
            <div><div className="stat-label">Course</div><div style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>{course?.code ?? '—'}</div></div>
            <div className="stat-icon" style={{ background: 'var(--indigo-glow)' }}><BarChart2 size={20} style={{ color: 'var(--indigo-400)' }} /></div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <div><div className="stat-label">Class Average</div><div className="stat-value">{avgTotal.toFixed(1)}%</div></div>
            <div className="stat-icon" style={{ background: 'var(--sky-glow)' }}><Star size={20} style={{ color: 'var(--sky-400)' }} /></div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <div><div className="stat-label">Avg GPA</div><div className="stat-value">{avgGPA.toFixed(2)}</div></div>
            <div className="stat-icon" style={{ background: 'var(--emerald-glow)' }}><Star size={20} style={{ color: 'var(--emerald-400)' }} /></div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <div><div className="stat-label">Pass Rate</div><div className="stat-value">{passRate}%</div></div>
            <div className="stat-icon" style={{ background: 'var(--amber-glow)' }}><BarChart2 size={20} style={{ color: 'var(--amber-400)' }} /></div>
          </div>
        </div>
      </div>

      {/* Interactive Grade Matrix Spreadsheet */}
      <div className="card">
        <div className="card-header">
          <span className="card-title"><BarChart2 size={15} />Grade Matrix{course ? ` — ${course.code}: ${course.title}` : ''}</span>
          <span className="badge badge-muted">{computedRows.length} students · Click cells to edit marks</span>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Matric No.</th>
                <th style={{ textAlign: 'center' }}>CA 1 <span style={{ fontWeight: 400 }}>/20</span></th>
                <th style={{ textAlign: 'center' }}>CA 2 <span style={{ fontWeight: 400 }}>/20</span></th>
                <th style={{ textAlign: 'center' }}>Midterm <span style={{ fontWeight: 400 }}>/30</span></th>
                <th style={{ textAlign: 'center' }}>Exam <span style={{ fontWeight: 400 }}>/80</span></th>
                <th style={{ textAlign: 'center' }}>Cumulative <span style={{ fontWeight: 400 }}>%</span></th>
                <th style={{ textAlign: 'center' }}>Grade</th>
                <th style={{ textAlign: 'center' }}>GPA</th>
              </tr>
            </thead>
            <tbody>
              {computedRows.length === 0 ? (
                <tr><td colSpan={9} className="text-muted" style={{ textAlign: 'center', padding: 24 }}>No grade records available yet.</td></tr>
              ) : computedRows.map((g) => (
                <tr key={g.studentId}>
                  <td><strong>{g.studentName}</strong></td>
                  <td className="text-sm">{g.matricNo}</td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      aria-label={`${g.studentName} CA 1`}
                      value={g.ca1}
                      onChange={(e) => updateMark(g.studentId, 'ca1', e.target.value, 20)}
                      style={{ width: 54, textAlign: 'center', height: 30, borderRadius: 6, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="number"
                      min={0}
                      max={20}
                      aria-label={`${g.studentName} CA 2`}
                      value={g.ca2}
                      onChange={(e) => updateMark(g.studentId, 'ca2', e.target.value, 20)}
                      style={{ width: 54, textAlign: 'center', height: 30, borderRadius: 6, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      aria-label={`${g.studentName} Midterm`}
                      value={g.midterm}
                      onChange={(e) => updateMark(g.studentId, 'midterm', e.target.value, 30)}
                      style={{ width: 54, textAlign: 'center', height: 30, borderRadius: 6, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="number"
                      min={0}
                      max={80}
                      aria-label={`${g.studentName} Exam`}
                      value={g.exam}
                      onChange={(e) => updateMark(g.studentId, 'exam', e.target.value, 80)}
                      style={{ width: 58, textAlign: 'center', height: 30, borderRadius: 6, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                      <strong style={{ color: gradeColor(g.grade) }}>{g.total.toFixed(1)}%</strong>
                      <div className="progress-bar" style={{ width: 60 }}>
                        <div className="progress-fill" style={{ width: `${Math.min(100, g.total)}%`, background: gradeColor(g.grade) }} />
                      </div>
                    </div>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span style={{ fontWeight: 800, fontSize: 14, color: gradeColor(g.grade) }}>{g.grade}</span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className={`badge ${g.gpa >= 3.5 ? 'badge-emerald' : g.gpa >= 3.0 ? 'badge-sky' : g.gpa >= 2.0 ? 'badge-amber' : 'badge-rose'}`}>
                      {g.gpa.toFixed(1)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
