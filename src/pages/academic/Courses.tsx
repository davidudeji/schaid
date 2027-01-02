import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArrowRight, BookOpen, Filter, Plus, Search, X } from 'lucide-react';
import { apiFetch, ApiClientError, getStoredToken } from '../../lib/api';
import { useAuth } from '../../lib/auth';

interface CourseItem {
  id: string;
  code: string;
  title: string;
  department?: string;
  credits: number;
  lecturer?: string;
  enrolledCount?: number;
  semester?: string;
  gradeLevel: string;
  courseType: 'CORE' | 'ELECTIVE' | 'GENERAL';
  prerequisiteCourseId?: string;
  description: string;
  status: 'active' | 'completed' | 'upcoming' | 'archived';
}

export default function Courses() {
  const { permissions } = useAuth();
  const canManageAcademic = permissions.includes('academic.manage');
  const [query, setQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [courseList, setCourseList] = useState<CourseItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [semesters, setSemesters] = useState<Array<{ id: string; name: string; status: string }>>([]);
  const [lecturers, setLecturers] = useState<Array<{ id: string; user: { name: string } | null }>>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!getStoredToken()) {
      setError('Sign in to load the institution course catalog.');
      return;
    }
    let cancelled = false;
    Promise.all([
      apiFetch<{ items: Array<{ id: string; code: string; title: string; credits: number; description?: string; gradeLevel?: string; courseType?: 'CORE' | 'ELECTIVE' | 'GENERAL'; prerequisiteCourseId?: string; archivedAt?: string }> }>('/admin/courses'),
      apiFetch<{ items: Array<{ id: string; name: string; status: string }> }>('/admin/semesters'),
      apiFetch<{ items: Array<{ id: string; user: { name: string } | null }> }>('/admin/memberships?role=lecturer'),
    ])
      .then(([coursesRes, semestersRes, lecturersRes]) => {
        if (cancelled) return;
        setCourseList(
          coursesRes.items.map((item) => ({
            id: item.id,
            code: item.code,
            title: item.title,
            department: undefined,
            credits: item.credits,
            lecturer: undefined,
            enrolledCount: undefined,
            semester: undefined,
            gradeLevel: item.gradeLevel ?? 'Level 300',
            courseType: item.courseType ?? 'CORE',
            prerequisiteCourseId: item.prerequisiteCourseId,
            description: item.description ?? 'Institutional course catalog entry.',
            status: item.archivedAt ? 'archived' : 'active',
          })),
        );
        setSemesters(semestersRes.items);
        setLecturers(lecturersRes.items);
        setError('');
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiClientError ? err.message : 'Unable to load the course catalog.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const departments = Array.from(new Set(courseList.map((c) => c.department).filter((value): value is string => Boolean(value))));
  const gradeLevels = Array.from(new Set(courseList.map((c) => c.gradeLevel)));

  const visible = courseList.filter((course) => {
    const matchesSearch = `${course.code} ${course.title} ${course.department} ${course.description}`
      .toLowerCase()
      .includes(query.toLowerCase());
    const matchesDept = departmentFilter === 'ALL' || course.department === departmentFilter;
    const matchesLevel = levelFilter === 'ALL' || course.gradeLevel === levelFilter;
    const matchesStatus = statusFilter === 'ALL' || course.status === statusFilter;
    return matchesSearch && matchesDept && matchesLevel && matchesStatus;
  });

  async function createCourse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = String(form.get('code') ?? '').trim().toUpperCase();
    const title = String(form.get('title') ?? '').trim();
    const gradeLevel = String(form.get('gradeLevel') ?? 'Level 300');
    const level = Number(gradeLevel.match(/\d+/)?.[0] ?? 300);
    const semester = String(form.get('semester') ?? 'FIRST') as 'FIRST' | 'SECOND';
    const courseType = String(form.get('courseType') ?? 'CORE') as CourseItem['courseType'];
    const prerequisiteCourseId = String(form.get('prerequisiteCourseId') ?? '') || undefined;
    const description = String(form.get('description') ?? '').trim();
    const credits = Number(form.get('credits') ?? 3);

    if (courseList.some((course) => course.code.toUpperCase() === code)) {
      setError('This course code already exists in this institution.');
      return;
    }

    if (!getStoredToken()) {
      setError('Sign in to create a course.');
      return;
    }

    try {
      const res = await apiFetch<{ course: { id: string; code: string; title: string; credits: number; description?: string; gradeLevel?: string } }>(
        '/admin/courses',
        {
          method: 'POST',
          body: JSON.stringify({ code, title, credits, description, gradeLevel, level, semester, courseType, prerequisiteCourseId }),
        },
      );
      setCourseList((list) => [
        ...list,
        {
          id: res.course.id,
          code: res.course.code,
          title: res.course.title,
          credits: res.course.credits,
          gradeLevel: res.course.gradeLevel ?? gradeLevel,
          courseType,
          prerequisiteCourseId,
          description: res.course.description ?? description,
          status: 'active',
        },
      ]);
      setError('');
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to create course.');
    }
  }

  async function deleteCourse(id: string) {
    try {
      await apiFetch(`/admin/courses/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setCourseList((list) => list.filter((course) => course.id !== id));
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to delete course.');
    }
  }

  async function createClass(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const courseId = String(form.get('courseId') ?? '');
    const semesterId = String(form.get('semesterId') ?? '');
    const section = String(form.get('section') ?? '').trim();
    const capacity = Number(form.get('capacity') ?? 40);
    const lecturerId = String(form.get('lecturerId') ?? '');
    if (!courseId || !semesterId || !section) return;
    try {
      const result = await apiFetch<{ classOffering: { id: string; courseId: string; semesterId: string; section: string; capacity: number } }>(
        '/admin/classes',
        { method: 'POST', body: JSON.stringify({ courseId, semesterId, section, capacity }) },
      );
      if (lecturerId) {
        await apiFetch(`/admin/classes/${result.classOffering.id}/allocate`, {
          method: 'POST',
          body: JSON.stringify({ membershipId: lecturerId }),
        });
      }
      setClassModalOpen(false);
      setError('');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to create class.');
    }
  }

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div>
          <p>Academic administration</p>
          <h1>Courses & curriculum</h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {canManageAcademic && (
            <button
              className="foundation-secondary"
              type="button"
              onClick={() => {
                setError('');
                setClassModalOpen(true);
              }}
            >
              <Plus size={15} /> Create class
            </button>
          )}
          {canManageAcademic && (
            <button
              className="foundation-primary"
              type="button"
              onClick={() => {
                setError('');
                setModalOpen(true);
              }}
            >
              <Plus size={15} /> Create course
            </button>
          )}
        </div>
      </header>

      {error && <div className="auth-notice" role="alert">{error}</div>}

      <section className="foundation-toolbar" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="foundation-search" style={{ flex: '1 1 260px' }}>
          <Search size={15} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search code, title, department, or description"
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Filter size={14} style={{ color: 'var(--text-muted)' }} />
          <select
            aria-label="Filter by department"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            style={{ height: 36, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 10px', fontSize: 12 }}
          >
            <option value="ALL">All departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            aria-label="Filter by grade level"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            style={{ height: 36, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 10px', fontSize: 12 }}
          >
            <option value="ALL">All grade levels</option>
            {gradeLevels.map((lvl) => (
              <option key={lvl} value={lvl}>{lvl}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ height: 36, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 10px', fontSize: 12 }}
          >
            <option value="ALL">All statuses</option>
            <option value="active">Active</option>
            <option value="upcoming">Upcoming</option>
            <option value="archived">Archived</option>
          </select>
        </div>
      </section>

      <section className="foundation-panel" style={{ overflow: 'hidden' }}>
        <div className="institution-table-head" style={{ gridTemplateColumns: '2.2fr 1.2fr 100px 80px 90px 100px 140px' }}>
          <span>Course</span>
          <span>Department</span>
          <span>Level</span>
          <span>Credits</span>
          <span>Students</span>
          <span>Status</span>
          <span>Actions</span>
        </div>
        {visible.map((course) => (
          <article className="institution-row" key={course.id} style={{ gridTemplateColumns: '2.2fr 1.2fr 100px 80px 90px 100px 140px' }}>
            <div className="institution-name">
              <span><BookOpen size={16} /></span>
              <div>
                <strong>{course.code} · {course.title}</strong>
                <small>{course.lecturer ?? 'Lecturer not assigned'}</small>
              </div>
            </div>
            <span>{course.department ?? '—'}</span>
            <span>{course.gradeLevel}</span>
            <span>{course.credits}</span>
            <span>{course.enrolledCount ?? '—'}</span>
            <span className={`status-badge status-${course.status === 'active' ? 'active' : 'pending'}`}>
              {course.status}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Link
                to={`/app/academic/learning?course=${encodeURIComponent(course.code)}`}
                className="overview-inline-link"
                style={{ fontSize: 12 }}
              >
                Open <ArrowRight size={13} />
              </Link>
              <button
                type="button"
                title="Delete course"
                aria-label={`Archive ${course.code}`}
                onClick={() => void deleteCourse(course.id)}
              >
                <Archive size={15} />
              </button>
            </div>
          </article>
        ))}
        {visible.length === 0 && (
          <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
            {courseList.length === 0 ? 'No courses available yet.' : 'No courses match your current filters.'}
          </div>
        )}
      </section>

      {classModalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setClassModalOpen(false)}>
          <form className="foundation-modal" onSubmit={createClass} onMouseDown={(event) => event.stopPropagation()}>
            <header>
              <div>
                <p>Class offering</p>
                <h2>Create class</h2>
              </div>
              <button type="button" onClick={() => setClassModalOpen(false)} aria-label="Close">
                <X size={18} />
              </button>
            </header>
            {error && <div className="auth-notice" role="alert">{error}</div>}
            <label>
              <span>Course</span>
              <select name="courseId" required defaultValue="">
                <option value="" disabled>Select a course</option>
                {courseList.filter((course) => course.status !== 'archived').map((course) => (
                  <option key={course.id} value={course.id}>{course.code} · {course.title}</option>
                ))}
              </select>
            </label>
            <div className="modal-fields">
              <label>
                <span>Semester</span>
                <select name="semesterId" required defaultValue="">
                  <option value="" disabled>Select a semester</option>
                  {semesters.map((semester) => (
                    <option key={semester.id} value={semester.id}>{semester.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Section</span>
                <input name="section" required maxLength={12} placeholder="A" defaultValue="A" />
              </label>
              <label>
                <span>Capacity</span>
                <input name="capacity" type="number" min="1" max="1000" defaultValue="40" required />
              </label>
              <label>
                <span>Lecturer</span>
                <select name="lecturerId" defaultValue="">
                  <option value="">Allocate later</option>
                  {lecturers.map((lecturer) => (
                    <option key={lecturer.id} value={lecturer.id}>{lecturer.user?.name ?? lecturer.id}</option>
                  ))}
                </select>
              </label>
            </div>
            <footer>
              <button type="button" className="foundation-secondary" onClick={() => setClassModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="foundation-primary">
                Create class
              </button>
            </footer>
          </form>
        </div>
      )}

      {modalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setModalOpen(false)}>
          <form className="foundation-modal" onSubmit={createCourse} onMouseDown={(event) => event.stopPropagation()}>
            <header>
              <div>
                <p>Institution course catalog</p>
                <h2>Create course</h2>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close">
                <X size={18} />
              </button>
            </header>
            {error && <div className="auth-notice" role="alert">{error}</div>}
            <div className="modal-fields">
              <label>
                <span>Course code</span>
                <input name="code" required maxLength={12} placeholder="CS301" />
              </label>
              <label>
                <span>Credits</span>
                <input name="credits" type="number" min="1" max="6" defaultValue="3" required />
              </label>
            </div>
            <label>
              <span>Course title</span>
              <input name="title" required maxLength={120} placeholder="Course title" />
            </label>
            <div className="modal-fields">
              <label>
                <span>Grade / Level</span>
                <select name="gradeLevel" defaultValue="Level 300">
                  <option>Level 100</option>
                  <option>Level 200</option>
                  <option>Level 300</option>
                  <option>Level 400</option>
                  <option>Level 500</option>
                  <option>Level 600</option>
                  <option>Level 700</option>
                  <option>Level 800</option>
                  <option>Level 900</option>
                </select>
              </label>
              <label>
                <span>Semester</span>
                <select name="semester" defaultValue="FIRST">
                  <option value="FIRST">First semester</option>
                  <option value="SECOND">Second semester</option>
                </select>
              </label>
              <label>
                <span>Course type</span>
                <select name="courseType" defaultValue="CORE">
                  <option value="CORE">Core</option>
                  <option value="ELECTIVE">Elective</option>
                  <option value="GENERAL">General</option>
                </select>
              </label>
              <label>
                <span>Prerequisite</span>
                <select name="prerequisiteCourseId" defaultValue="">
                  <option value="">None</option>
                  {courseList.filter((course) => course.status !== 'archived').map((course) => (
                    <option key={course.id} value={course.id}>{course.code} · {course.title}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              <span>Description</span>
              <textarea
                name="description"
                placeholder="Course objectives, prerequisites, and syllabus overview"
                style={{
                  minHeight: 84,
                  resize: 'vertical',
                  padding: 10,
                  border: '1px solid var(--border-medium)',
                  borderRadius: 10,
                  background: 'var(--bg-elevated)',
                  color: 'var(--text-primary)',
                }}
              />
            </label>
            <footer>
              <button type="button" className="foundation-secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="foundation-primary">
                Create course
              </button>
            </footer>
          </form>
        </div>
      )}
    </main>
  );
}
