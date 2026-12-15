import { useState } from 'react';
import { Bell, BookOpen, CheckCircle2, FileText, Plus, Send, X } from 'lucide-react';

export default function Learning() {
  const [tab, setTab] = useState<'modules' | 'assignments' | 'announcements'>('modules');
  const [modalOpen, setModalOpen] = useState(false);
  const [published, setPublished] = useState(false);

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Teaching · CS301</p><h1>Learning & assignments</h1></div>
        <button className="foundation-primary" type="button" onClick={() => setModalOpen(true)}><Plus size={15} /> Add content</button>
      </header>

      <nav className="foundation-toolbar" aria-label="Learning views">
        {(['modules', 'assignments', 'announcements'] as const).map((item) => (
          <button key={item} type="button" className={tab === item ? 'foundation-primary' : 'foundation-secondary'} onClick={() => setTab(item)}>
            {item === 'modules' ? 'Modules & lessons' : item === 'assignments' ? 'Assignments' : 'Announcements'}
          </button>
        ))}
      </nav>

      {published && <div className="auth-notice"><CheckCircle2 size={15} /> Draft content published. Enrolled students can now see it.</div>}

      {tab === 'modules' && (
        <section className="foundation-panel" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12, padding: 16 }}>
          {[
            ['Module 1', 'Introduction to data structures', 'Published'],
            ['Module 2', 'Trees and heaps', 'Published'],
            ['Module 3', 'Graph algorithms', 'Draft'],
          ].map(([module, title, status]) => (
            <article key={module} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 16 }}>
              <span className={`status-badge status-${status === 'Published' ? 'active' : 'pending'}`}>{status}</span>
              <p style={{ marginTop: 12, color: 'var(--indigo-400)', fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>{module}</p>
              <h2 style={{ margin: '5px 0 12px', fontSize: 16, color: 'var(--text-primary)' }}>{title}</h2>
              <p style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--text-muted)', fontSize: 12 }}><FileText size={13} />2 lessons · 4 materials</p>
            </article>
          ))}
        </section>
      )}

      {tab === 'assignments' && (
        <section className="foundation-panel" style={{ overflow: 'hidden' }}>
          <div className="institution-table-head" style={{ gridTemplateColumns: '2fr 1fr 1fr 100px' }}><span>Assignment</span><span>Deadline</span><span>Submissions</span><span>Late work</span></div>
          {[
            ['Binary Search Tree Implementation', '10 Sep, 23:59', '6 of 84', 'Not allowed'],
            ['Heap Sort Analysis', '18 Sep, 23:59', '2 of 84', 'Accepted · late'],
          ].map(([title, deadline, submissions, late]) => (
            <article className="institution-row" key={title} style={{ gridTemplateColumns: '2fr 1fr 1fr 100px' }}>
              <div className="institution-name"><span><BookOpen size={16} /></span><div><strong>{title}</strong><small>Published</small></div></div>
              <span>{deadline}</span><span>{submissions}</span><span>{late}</span>
            </article>
          ))}
        </section>
      )}

      {tab === 'announcements' && (
        <section className="foundation-panel" style={{ display: 'grid', gap: 12, padding: 16 }}>
          {[
            ['Graph algorithms review', 'The review session is in Lecture Hall A1 on Thursday.', 'Pinned'],
            ['Lab submission deadline', 'Submit the traversal report before Friday 23:59.', 'Standard'],
          ].map(([title, message, state]) => (
            <article key={title} style={{ display: 'flex', gap: 12, border: '1px solid var(--border)', borderRadius: 10, padding: 14 }}>
              <span style={{ width: 34, height: 34, display: 'grid', placeItems: 'center', borderRadius: 8, background: 'var(--indigo-glow)', color: 'var(--indigo-400)' }}><Bell size={15} /></span>
              <div style={{ flex: 1 }}><strong style={{ color: 'var(--text-primary)' }}>{title}</strong><p style={{ color: 'var(--text-muted)', fontSize: 12 }}>{message}</p></div>
              <span className="status-badge status-pending">{state}</span>
            </article>
          ))}
        </section>
      )}

      {modalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setModalOpen(false)}>
          <form className="foundation-modal" onSubmit={(event) => { event.preventDefault(); setPublished(true); setModalOpen(false); }} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Class publication</p><h2>Add learning content</h2></div><button type="button" onClick={() => setModalOpen(false)} aria-label="Close"><X size={18} /></button></header>
            <label><span>Content type</span><select><option>Lesson</option><option>Assignment</option><option>Announcement</option><option>Quiz</option></select></label>
            <label><span>Title</span><input required placeholder="Content title" /></label>
            <label><span>Instructions</span><textarea required placeholder="Instructions for enrolled students" style={{ minHeight: 100, resize: 'vertical', padding: 10, border: '1px solid var(--border-medium)', borderRadius: 10, background: 'var(--bg-elevated)', color: 'var(--text-primary)' }} /></label>
            <footer><button type="button" className="foundation-secondary" onClick={() => setModalOpen(false)}>Save draft</button><button type="submit" className="foundation-primary"><Send size={14} />Publish</button></footer>
          </form>
        </div>
      )}
    </main>
  );
}
