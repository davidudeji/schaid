import { useEffect, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { apiFetch, ApiClientError, getStoredToken } from '../../lib/api';

interface PersonalTask {
  id: string;
  title: string;
  description?: string;
  priority: 1 | 2 | 3 | 4;
  dueDate?: string;
  isCompleted: boolean;
  status: 'todo' | 'in_progress' | 'done' | 'unstaged';
  completedAt?: string;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export default function Tasks() {
  const [tasks, setTasks] = useState<PersonalTask[]>([]);
  const [view, setView] = useState<'all' | 'open' | 'completed'>('open');
  const [stage, setStage] = useState<'all' | PersonalTask['status']>('all');
  const [notice, setNotice] = useState('');
  const [title, setTitle] = useState('');

  const stageLabels: Record<PersonalTask['status'], string> = {
    todo: 'To do',
    in_progress: 'In progress',
    done: 'Done',
    unstaged: 'Unstaged',
  };

  async function loadTasks() {
    if (!getStoredToken()) return;
    try {
      const filters = [
        view === 'open' ? 'completed=false' : view === 'completed' ? 'completed=true' : '',
        stage !== 'all' ? `status=${stage}` : '',
      ].filter(Boolean).join('&');
      const result = await apiFetch<{ items: PersonalTask[] }>(
        `/tasks${filters ? `?${filters}` : ''}`,
      );
      setTasks(result.items);
    } catch (error) {
      if (error instanceof ApiClientError) setNotice(error.message);
    }
  }

  useEffect(() => {
    void loadTasks();
  }, [view, stage]);

  async function createTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    try {
      await apiFetch<{ task: PersonalTask }>('/tasks', {
        method: 'POST',
        body: JSON.stringify({ title: cleanTitle, priority: 4 }),
      });
      setTitle('');
      setNotice('Task created.');
      await loadTasks();
    } catch (error) {
      if (error instanceof ApiClientError) setNotice(error.message);
    }
  }

  async function completeTask(task: PersonalTask) {
    const isCompleted = !task.isCompleted;
    try {
      await apiFetch<{ task: PersonalTask }>(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          isCompleted,
          status: isCompleted ? 'done' : 'todo',
        }),
      });
      await loadTasks();
    } catch (error) {
      if (error instanceof ApiClientError) setNotice(error.message);
    }
  }

  async function changeStage(task: PersonalTask, status: PersonalTask['status']) {
    try {
      await apiFetch<{ task: PersonalTask }>(`/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadTasks();
    } catch (error) {
      if (error instanceof ApiClientError) setNotice(error.message);
    }
  }

  async function deleteTask(task: PersonalTask) {
    try {
      await apiFetch<{ deleted: boolean }>(`/tasks/${task.id}`, { method: 'DELETE' });
      await loadTasks();
    } catch (error) {
      if (error instanceof ApiClientError) setNotice(error.message);
    }
  }

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Personal workspace</p><h1>My tasks</h1></div>
      </header>

      <nav className="foundation-toolbar" aria-label="Task views">
        {([
          ['open', 'Inbox'],
          ['all', 'All tasks'],
          ['completed', 'Completed'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={view === id ? 'foundation-primary' : 'foundation-secondary'}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
        <label style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
          Stage
          <select
            value={stage}
            onChange={(event) => setStage(event.target.value as 'all' | PersonalTask['status'])}
            aria-label="Filter tasks by stage"
            style={{
              height: 34,
              borderRadius: 8,
              border: '1px solid var(--border-medium)',
              background: 'var(--bg-surface)',
              color: 'var(--text)',
              padding: '0 8px',
            }}
          >
            <option value="all">All stages</option>
            {(Object.keys(stageLabels) as PersonalTask['status'][]).map((status) => (
              <option key={status} value={status}>{stageLabels[status]}</option>
            ))}
          </select>
        </label>
      </nav>

      <section className="foundation-panel" aria-label="Personal task list">
        <form onSubmit={createTask} style={{ display: 'flex', gap: 8, padding: 16, borderBottom: '1px solid var(--border)' }}>
          <label className="foundation-search" style={{ flex: 1 }}>
            <Plus size={14} />
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Add a task"
              aria-label="Task title"
            />
          </label>
          <button className="foundation-primary" type="submit">Add task</button>
        </form>

        <div style={{ padding: 8 }}>
          {tasks.map((task) => (
            <article
              key={task.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '32px minmax(0, 1fr) 140px auto',
                alignItems: 'center',
                gap: 8,
                minHeight: 54,
                padding: '8px',
                borderBottom: '1px solid var(--border)',
              }}
            >
              <button
                type="button"
                onClick={() => void completeTask(task)}
                aria-label={task.isCompleted ? 'Reopen task' : 'Complete task'}
                style={{
                  width: 22,
                  height: 22,
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: 6,
                  border: `1px solid ${task.isCompleted ? 'var(--emerald-400)' : 'var(--border-medium)'}`,
                  background: task.isCompleted ? 'var(--emerald-glow)' : 'transparent',
                  color: 'var(--emerald-400)',
                }}
              >
                {task.isCompleted && <Check size={14} />}
              </button>
              <div>
                <strong style={{ display: 'block', fontSize: 13, textDecoration: task.isCompleted ? 'line-through' : 'none' }}>
                  {task.title}
                </strong>
                {task.description && <small style={{ color: 'var(--text-muted)' }}>{task.description}</small>}
              </div>
              <select
                value={task.status ?? (task.isCompleted ? 'done' : 'todo')}
                onChange={(event) => void changeStage(task, event.target.value as PersonalTask['status'])}
                aria-label={`Stage for ${task.title}`}
                style={{
                  height: 34,
                  borderRadius: 8,
                  border: '1px solid var(--border-medium)',
                  background: 'var(--bg-surface)',
                  color: 'var(--text)',
                  padding: '0 8px',
                }}
              >
                {(Object.keys(stageLabels) as PersonalTask['status'][]).map((status) => (
                  <option key={status} value={status}>{stageLabels[status]}</option>
                ))}
              </select>
              <button
                type="button"
                className="topbar-icon-btn"
                onClick={() => void deleteTask(task)}
                aria-label={`Delete ${task.title}`}
              >
                <Trash2 size={14} />
              </button>
            </article>
          ))}
          {tasks.length === 0 && (
            <p style={{ padding: 16, color: 'var(--text-muted)', fontSize: 12 }}>No tasks in this view.</p>
          )}
        </div>
      </section>
      {notice && <p style={{ marginTop: 12, color: 'var(--text-secondary)', fontSize: 12 }}>{notice}</p>}
    </main>
  );
}
