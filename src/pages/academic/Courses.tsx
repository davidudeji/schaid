import { useState } from 'react';
import { Archive, BookOpen, Plus, Search, X } from 'lucide-react';
import { courses as seedCourses } from '../../types/mockData';

type Course = (typeof seedCourses)[number];

export default function Courses() {
  const [query, setQuery] = useState('');
  const [courseList, setCourseList] = useState<Course[]>(seedCourses);
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');

  const visible = courseList.filter((course) =>
    `${course.code} ${course.title} ${course.department}`.toLowerCase().includes(query.toLowerCase()),
  );

  function createCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = String(form.get('code') ?? '').trim().toUpperCase();
    if (courseList.some((course) => course.code.toUpperCase() === code)) {
      setError('This course code already exists in this institution.');
      return;
    }
    setCourseList((list) => [...list, {
      id: `c-${Date.now()}`,
      code,
      title: String(form.get('title')),
      department: String(form.get('department')),
      credits: Number(form.get('credits')),
      lecturer: 'TBA',
      enrolledCount: 0,
      semester: '2026/2027 Sem 1',
      status: 'upcoming',
    }]);
    setError('');
    setModalOpen(false);
  }

  function archiveCourse(id: string) {
    setCourseList((list) => list.map((course) =>
      course.id === id ? { ...course, status: 'active' } : course,
    ));
  }

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Academic administration</p><h1>Courses & curriculum</h1></div>
        <button className="foundation-primary" type="button" onClick={() => { setError(''); setModalOpen(true); }}><Plus size={15} /> Create course</button>
      </header>

      <section className="foundation-toolbar">
        <div className="foundation-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search code, title, or department" /></div>
      </section>

      <section className="foundation-panel" style={{ overflow: 'hidden' }}>
        <div className="institution-table-head" style={{ gridTemplateColumns: '2fr 1.4fr 90px 100px 120px 40px' }}>
          <span>Course</span><span>Department</span><span>Credits</span><span>Students</span><span>Status</span><span />
        </div>
        {visible.map((course) => (
          <article className="institution-row" key={course.id} style={{ gridTemplateColumns: '2fr 1.4fr 90px 100px 120px 40px' }}>
            <div className="institution-name"><span><BookOpen size={16} /></span><div><strong>{course.code} · {course.title}</strong><small>{course.lecturer}</small></div></div>
            <span>{course.department}</span><span>{course.credits}</span><span>{course.enrolledCount}</span>
            <span className={`status-badge status-${course.status === 'active' ? 'active' : 'pending'}`}>{course.status}</span>
            <button type="button" title="Archive course" aria-label={`Archive ${course.code}`} onClick={() => archiveCourse(course.id)}><Archive size={16} /></button>
          </article>
        ))}
      </section>

      {modalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setModalOpen(false)}>
          <form className="foundation-modal" onSubmit={createCourse} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Institution course catalog</p><h2>Create course</h2></div><button type="button" onClick={() => setModalOpen(false)} aria-label="Close"><X size={18} /></button></header>
            {error && <div className="auth-notice" role="alert">{error}</div>}
            <div className="modal-fields">
              <label><span>Course code</span><input name="code" required maxLength={12} placeholder="CS301" /></label>
              <label><span>Credits</span><input name="credits" type="number" min="1" max="12" defaultValue="3" required /></label>
            </div>
            <label><span>Course title</span><input name="title" required maxLength={120} placeholder="Course title" /></label>
            <label><span>Department</span><select name="department"><option>Computer Science</option><option>Engineering</option><option>Business</option><option>Law</option><option>Mathematics</option></select></label>
            <footer><button type="button" className="foundation-secondary" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" className="foundation-primary">Create course</button></footer>
          </form>
        </div>
      )}
    </main>
  );
}
