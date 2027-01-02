import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays, Check, Columns3, Filter, Inbox, LayoutGrid,
  List as ListIcon, MoreHorizontal, Plus, Search, Table2, Undo2, X,
} from 'lucide-react';
import { DndContext, PointerSensor, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { addDays, format, isBefore, isToday, startOfDay } from 'date-fns';
import { apiFetch } from '../../lib/api';
import { dateKey, emptyState, makeId, mapApiTask, type ApiTask } from './taskStore';
import type { Priority, Project, SystemView, Task, TaskState, ViewMode } from './types';
import './tasks.css';

function parseQuickAdd(input: string, projects: Project[], defaultProjectId: string) {
  let title = input.trim();
  let priority: Priority = 4;
  let projectId = defaultProjectId;
  let dueDate: string | null = null;

  const priorityMatch = title.match(/\bp([1-4])\b/i);
  if (priorityMatch) {
    priority = Number(priorityMatch[1]) as Priority;
    title = title.replace(priorityMatch[0], '').trim();
  }

  const projectMatch = title.match(/#([\w-]+)/);
  if (projectMatch) {
    const name = projectMatch[1].toLowerCase();
    const project = projects.find((item) => item.name.toLowerCase().replace(/\s+/g, '-') === name);
    if (project) projectId = project.id;
    title = title.replace(projectMatch[0], '').trim();
  }

  title = title.replace(/\s+/g, ' ').trim();

  if (/\btoday\b/i.test(title)) { dueDate = new Date().toISOString(); title = title.replace(/\btoday\b/i, '').trim(); }
  if (/\btomorrow\b/i.test(title)) { dueDate = addDays(startOfDay(new Date()), 1).toISOString(); title = title.replace(/\btomorrow\b/i, '').trim(); }
  if (/\bnext week\b/i.test(title)) { dueDate = addDays(startOfDay(new Date()), 7).toISOString(); title = title.replace(/\bnext week\b/i, '').trim(); }

  return { title, priority, projectId, dueDate };
}

function TaskCheck({ task, onToggle }: { task: Task; onToggle: (id: string) => void }) {
  return (
    <button
      type="button"
      className={`todo-check priority-${task.priority}${task.isCompleted ? ' completed' : ''}`}
      onClick={(event) => { event.stopPropagation(); onToggle(task.id); }}
      aria-label={task.isCompleted ? `Reopen ${task.title}` : `Complete ${task.title}`}
    >
      {task.isCompleted && <Check size={12} />}
    </button>
  );
}

function TaskRow({ task, projects, labels, onToggle, onOpen, onDelete }: {
  task: Task; projects: Project[]; labels: TaskState['labels']; onToggle: (id: string) => void;
  onOpen: (task: Task) => void; onDelete: (id: string) => void;
}) {
  const sortable = useSortable({ id: task.id });
  const project = projects.find((item) => item.id === task.projectId);
  return (
    <article
      ref={sortable.setNodeRef}
      style={{ transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition }}
      className={`todo-task-row${sortable.isDragging ? ' dragging' : ''}`}
      onClick={() => onOpen(task)}
    >
      <button type="button" className="todo-drag" aria-label="Drag task" {...sortable.attributes} {...sortable.listeners}><MoreHorizontal size={14} /></button>
      <TaskCheck task={task} onToggle={onToggle} />
      <div className="todo-task-copy">
        <strong>{task.title}</strong>
        {task.description && <span>{task.description}</span>}
        <div className="todo-task-meta">
          {task.dueDate && <span className={isBefore(new Date(task.dueDate), startOfDay(new Date())) && !task.isCompleted ? 'overdue' : ''}>{format(new Date(task.dueDate), 'MMM d')}</span>}
          {project && <span><i style={{ background: project.color }} />{project.name}</span>}
          {task.labelIds.map((labelId) => {
            const label = labels.find((item) => item.id === labelId);
            return label ? <span key={label.id} style={{ color: label.color }}>@{label.name}</span> : null;
          })}
        </div>
      </div>
      <button type="button" className="todo-row-menu" onClick={(event) => { event.stopPropagation(); onDelete(task.id); }} aria-label={`Delete ${task.title}`}><X size={14} /></button>
    </article>
  );
}

function BoardColumn({ id, name, tasks, projects, labels, onToggle, onOpen, onDelete, onAdd }: {
  id: string; name: string; tasks: Task[]; projects: Project[]; labels: TaskState['labels'];
  onToggle: (id: string) => void; onOpen: (task: Task) => void; onDelete: (id: string) => void; onAdd: () => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <SortableContext items={tasks.map((task) => task.id)} strategy={verticalListSortingStrategy}>
      <section ref={setNodeRef} className={`todo-board-column${isOver ? ' drop-target' : ''}`}>
        <header><strong>{name}</strong><span>{tasks.length}</span></header>
        <div className="todo-board-cards">
          {tasks.map((task) => <TaskRow key={task.id} task={task} projects={projects} labels={labels} onToggle={onToggle} onOpen={onOpen} onDelete={onDelete} />)}
        </div>
        <button type="button" onClick={onAdd}><Plus size={14} />Add task</button>
      </section>
    </SortableContext>
  );
}

export default function Tasks() {
  const [state, setState] = useState<TaskState>(() => emptyState());
  const [tasksLoading, setTasksLoading] = useState(true);
  const [systemView, setSystemView] = useState<SystemView>('filters');
  const [layout, setLayout] = useState<ViewMode>('board');
  const [selectedProject, setSelectedProject] = useState('tasks');
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTarget, setQuickTarget] = useState<{ projectId: string; sectionId: string | null }>({ projectId: 'tasks', sectionId: 'tasks-todo' });
  const [stageOpen, setStageOpen] = useState(false);
  const [stageName, setStageName] = useState('');
  const [detailTask, setDetailTask] = useState<Task | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('#tasks');
  const [notice, setNotice] = useState('');
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  useEffect(() => {
    let active = true;
    apiFetch<{ items: ApiTask[] }>('/tasks')
      .then(({ items }) => {
        if (!active) return;
        setState((current) => ({ ...current, tasks: items.map(mapApiTask) }));
      })
      .catch((error) => {
        if (!active) return;
        setNotice(error instanceof Error ? error.message : 'Could not load tasks.');
      })
      .finally(() => {
        if (active) setTasksLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement)?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (!typing && event.key.toLowerCase() === 'q') { event.preventDefault(); setQuickOpen(true); }
      if (!typing && event.key === '/') { event.preventDefault(); document.querySelector<HTMLInputElement>('.todo-search input')?.focus(); }
      if (!typing && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); undo(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  });

  function openQuickAdd(projectId = selectedProject, sectionId?: string | null) {
    const fallbackSection = layout === 'board' && projectId !== 'inbox'
      ? state.sections.find((section) => section.projectId === projectId)?.id || null
      : null;
    setQuickTarget({ projectId, sectionId: sectionId === undefined ? fallbackSection : sectionId });
    setQuickTitle('');
    setQuickOpen(true);
  }

  function undo() {
    void apiFetch<{ items: ApiTask[] }>('/tasks')
      .then(({ items }) => {
        setState((current) => ({ ...current, tasks: items.map(mapApiTask) }));
        setNotice('Synced the latest server tasks');
      })
      .catch((error) => {
        setNotice(error instanceof Error ? error.message : 'Could not refresh tasks.');
      });
  }

  function addTask(event: React.FormEvent) {
    event.preventDefault();
    const parsed = parseQuickAdd(quickTitle, state.projects, quickTarget.projectId);
    if (!parsed.title) return;
    const status: ApiTask['status'] = quickTarget.sectionId === 'tasks-progress'
      ? 'in_progress'
      : quickTarget.sectionId === 'tasks-done'
        ? 'done'
        : 'todo';
    void apiFetch<{ task: ApiTask }>('/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: parsed.title,
        priority: parsed.priority,
        dueDate: parsed.dueDate,
        status,
      }),
    }).then(({ task }) => {
      setState((current) => ({ ...current, tasks: [...current.tasks, mapApiTask(task)] }));
      setQuickTitle('');
      setQuickOpen(false);
      setNotice(`Added “${task.title}”`);
    }).catch((error) => {
      setNotice(error instanceof Error ? error.message : 'Could not add task.');
    });
  }

  function toggleTask(id: string) {
    const target = state.tasks.find((task) => task.id === id);
    if (!target) return;
    const isCompleted = !target.isCompleted;
    void apiFetch<{ task: ApiTask }>(`/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isCompleted }),
    }).then(({ task }) => {
      setState((current) => ({ ...current, tasks: current.tasks.map((item) => item.id === id ? mapApiTask(task) : item) }));
      if (detailTask?.id === id) setDetailTask(mapApiTask(task));
    }).catch((error) => {
      setNotice(error instanceof Error ? error.message : 'Could not update task.');
    });
  }

  function updateTask(patch: Partial<Task>) {
    if (!detailTask) return;
    const status: ApiTask['status'] | undefined =
      patch.sectionId === 'tasks-progress'
        ? 'in_progress'
        : patch.sectionId === 'tasks-done'
          ? 'done'
          : patch.sectionId === null
            ? 'todo'
            : undefined;
    const apiPatch: Record<string, unknown> = {};
    if (patch.title !== undefined) apiPatch.title = patch.title;
    if (patch.description !== undefined) apiPatch.description = patch.description;
    if (patch.priority !== undefined) apiPatch.priority = patch.priority;
    if (patch.dueDate !== undefined) apiPatch.dueDate = patch.dueDate;
    if (patch.isCompleted !== undefined) apiPatch.isCompleted = patch.isCompleted;
    if (status !== undefined) apiPatch.status = status;
    void apiFetch<{ task: ApiTask }>(`/tasks/${detailTask.id}`, {
      method: 'PATCH',
      body: JSON.stringify(apiPatch),
    }).then(({ task }) => {
      const mapped = mapApiTask(task);
      setState((current) => ({ ...current, tasks: current.tasks.map((item) => item.id === detailTask.id ? mapped : item) }));
      setDetailTask(mapped);
    }).catch((error) => {
      setNotice(error instanceof Error ? error.message : 'Could not update task.');
    });
  }

  function deleteTask(id: string) {
    void apiFetch<{ deleted: boolean }>(`/tasks/${id}`, { method: 'DELETE' })
      .then(() => {
        setState((current) => ({ ...current, tasks: current.tasks.filter((task) => task.id !== id) }));
        setDetailTask(null);
        setNotice('Task deleted');
      })
      .catch((error) => {
        setNotice(error instanceof Error ? error.message : 'Could not delete task.');
      });
  }

  function addComment(content: string) {
    if (!detailTask || !content.trim()) return;
    const comment = { id: makeId('comment'), author: 'You', content: content.trim(), createdAt: new Date().toISOString() };
    setState((current) => ({ ...current, tasks: current.tasks.map((task) => task.id === detailTask.id ? { ...task, comments: [...task.comments, comment] } : task) }));
    setDetailTask((current) => current ? { ...current, comments: [...current.comments, comment] } : current);
  }

  function addStage(event: React.FormEvent) {
    event.preventDefault();
    const name = stageName.trim();
    if (!name) return;
    const projectId = selectedProject === 'inbox' ? 'tasks' : selectedProject;
    setState((current) => ({
      ...current,
      sections: [...current.sections, { id: makeId('stage'), projectId, name, isCollapsed: false }],
    }));
    setStageName('');
    setStageOpen(false);
  }

  const visibleTasks = useMemo(() => {
    let tasks = state.tasks.filter((task) => !task.parentTaskId);
    if (systemView === 'today') tasks = tasks.filter((task) => task.dueDate && (isToday(new Date(task.dueDate)) || isBefore(new Date(task.dueDate), startOfDay(new Date()))));
    if (systemView === 'upcoming') tasks = tasks.filter((task) => task.dueDate && !isBefore(new Date(task.dueDate), startOfDay(new Date())));
    if (systemView === 'completed') tasks = tasks.filter((task) => task.isCompleted);
    if (systemView === 'inbox') tasks = tasks.filter((task) => task.projectId === 'inbox');
    if (systemView === 'filters') tasks = tasks.filter((task) => {
      if (filter.includes('today') && task.dueDate && !isToday(new Date(task.dueDate))) return false;
      if (filter.includes('overdue') && (!task.dueDate || !isBefore(new Date(task.dueDate), startOfDay(new Date())))) return false;
      if (filter.includes('p1') && task.priority !== 1) return false;
      if (filter.startsWith('#')) {
        const projectName = filter.slice(1).trim().replace(/-/g, ' ');
        const project = state.projects.find((item) => item.name.toLowerCase() === projectName);
        if (project && task.projectId !== project.id) return false;
      }
      return true;
    });
    if (search.trim()) {
      const needle = search.toLowerCase();
      tasks = tasks.filter((task) => `${task.title} ${task.description}`.toLowerCase().includes(needle));
    }
    return tasks.sort((a, b) => a.order - b.order);
  }, [state, systemView, filter, search]);

  function openProject(project: Project) {
    setSelectedProject(project.id);
    setSystemView(project.id === 'inbox' ? 'inbox' : 'filters');
    setFilter(project.id === 'inbox' ? '' : `#${project.name.toLowerCase().replace(/\s+/g, '-')}`);
    setMobileSidebar(false);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    setState((current) => {
      const activeTask = current.tasks.find((task) => task.id === active.id);
      const overTask = current.tasks.find((task) => task.id === over.id);
      if (activeTask && (over.id === 'todo-unsectioned' || current.sections.some((section) => section.id === over.id))) {
        const sectionId = over.id === 'todo-unsectioned' ? null : String(over.id);
        const status: ApiTask['status'] = sectionId === 'tasks-progress' ? 'in_progress' : sectionId === 'tasks-done' ? 'done' : 'todo';
        void apiFetch<{ task: ApiTask }>(`/tasks/${active.id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
          .then(({ task }) => setState((latest) => ({ ...latest, tasks: latest.tasks.map((item) => item.id === active.id ? mapApiTask(task) : item) })))
          .catch((error) => setNotice(error instanceof Error ? error.message : 'Could not move task.'));
        return { ...current, tasks: current.tasks.map((task) => task.id === active.id ? { ...task, sectionId } : task) };
      }
      if (activeTask && overTask && activeTask.id !== overTask.id && activeTask.sectionId !== overTask.sectionId) {
        return { ...current, tasks: current.tasks.map((task) => task.id === active.id ? { ...task, sectionId: overTask.sectionId } : task) };
      }
      const oldIndex = current.tasks.findIndex((task) => task.id === active.id);
      const newIndex = current.tasks.findIndex((task) => task.id === over.id);
      if (oldIndex < 0) return current;
      const tasks = [...current.tasks];
      if (newIndex >= 0) {
        const [moved] = tasks.splice(oldIndex, 1);
        tasks.splice(newIndex, 0, moved);
        return { ...current, tasks: tasks.map((task, index) => ({ ...task, order: index + 1 })) };
      }
      if (current.sections.some((section) => section.id === over.id)) {
        return { ...current, tasks: current.tasks.map((task) => task.id === active.id ? { ...task, sectionId: String(over.id) } : task) };
      }
      return current;
    });
  }

  const detailProject = detailTask ? state.projects.find((project) => project.id === detailTask.projectId) : undefined;

  return (
    <main className="todo-workspace" aria-busy={tasksLoading}>
      <aside className={`todo-sidebar${mobileSidebar ? ' mobile-open' : ''}`}>
        <div className="todo-account"><span>S</span><div><strong>Server workspace</strong><small>Saved with your institution</small></div></div>
        <button className="todo-add" type="button" onClick={() => openQuickAdd()}><Plus size={16} /> Add task <kbd>Q</kbd></button>
        <nav className="todo-nav" aria-label="Task navigation">
          <button type="button" className={systemView === 'inbox' ? 'active' : ''} onClick={() => { setSystemView('inbox'); setSelectedProject('inbox'); setFilter(''); }}><Inbox size={16} /> Inbox <b>{state.tasks.filter((task) => task.projectId === 'inbox' && !task.isCompleted).length}</b></button>
          <button type="button" className={systemView === 'today' ? 'active' : ''} onClick={() => setSystemView('today')}><CalendarDays size={16} /> Today <b>{state.tasks.filter((task) => task.dueDate && isToday(new Date(task.dueDate)) && !task.isCompleted).length}</b></button>
          <button type="button" className={systemView === 'upcoming' ? 'active' : ''} onClick={() => setSystemView('upcoming')}><Columns3 size={16} /> Upcoming</button>
          <button type="button" className={systemView === 'filters' ? 'active' : ''} onClick={() => setSystemView('filters')}><Filter size={16} /> Filters & labels</button>
        </nav>
        <div className="todo-project-heading"><span>Projects</span><button type="button" aria-label="Add stage" title="Add stage" onClick={() => setStageOpen(true)}><Plus size={14} /></button></div>
        <nav className="todo-projects" aria-label="Projects">
          {state.projects.filter((project) => project.id !== 'inbox').map((project) => (
            <button type="button" key={project.id} className={selectedProject === project.id ? 'active' : ''} onClick={() => openProject(project)}><i style={{ background: project.color }} /><span>{project.name}</span></button>
          ))}
        </nav>
      </aside>
      {mobileSidebar && <button className="todo-sidebar-backdrop" type="button" aria-label="Close sidebar" onClick={() => setMobileSidebar(false)} />}

      <section className="todo-main">
        <header className="todo-header">
          <button className="todo-mobile-menu" type="button" onClick={() => setMobileSidebar(true)}><ListIcon size={18} /></button>
          <div><p>Personal workspace</p><h1>{systemView === 'filters' ? state.projects.find((project) => project.id === selectedProject)?.name || 'Filters & labels' : systemView[0].toUpperCase() + systemView.slice(1)}</h1></div>
          <div className="todo-header-actions">
            <label className="todo-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks" /></label>
            <button type="button" className="todo-icon-btn" onClick={undo} aria-label="Refresh tasks"><Undo2 size={16} /></button>
            <button type="button" className="todo-icon-btn" onClick={() => openQuickAdd()} aria-label="Add task"><Plus size={17} /></button>
          </div>
        </header>

          {systemView === 'filters' && <div className="todo-filter-bar"><Filter size={14} /><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Try today, overdue, or p1" /><button type="button" onClick={() => setFilter('today')}>Today</button><button type="button" onClick={() => setFilter('overdue')}>Overdue</button></div>}

        <nav className="todo-viewbar" aria-label="View layout">
          <div>{(['list', 'board', 'calendar', 'table'] as ViewMode[]).map((mode) => { const Icon = mode === 'list' ? ListIcon : mode === 'board' ? LayoutGrid : mode === 'calendar' ? CalendarDays : Table2; return <button type="button" key={mode} className={layout === mode ? 'active' : ''} onClick={() => setLayout(mode)}><Icon size={14} />{mode}</button>; })}</div>
          <span>{visibleTasks.filter((task) => !task.isCompleted).length} open</span>
        </nav>

        {layout === 'list' && <DndContext sensors={sensors} onDragEnd={handleDragEnd}><SortableContext items={visibleTasks.map((task) => task.id)} strategy={verticalListSortingStrategy}><section className="todo-list" aria-label="Task list">{visibleTasks.map((task) => <TaskRow key={task.id} task={task} projects={state.projects} labels={state.labels} onToggle={toggleTask} onOpen={setDetailTask} onDelete={deleteTask} />)}{visibleTasks.length === 0 && <div className="todo-empty"><Check size={20} /><strong>All clear</strong><span>No tasks match this view.</span></div>}<button type="button" className="todo-inline-add" onClick={() => openQuickAdd()}><Plus size={15} /> Add task</button></section></SortableContext></DndContext>}

        {layout === 'board' && <DndContext sensors={sensors} onDragEnd={handleDragEnd}><div className="todo-board">{state.sections.filter((section) => section.projectId === selectedProject).map((section) => <BoardColumn key={section.id} id={section.id} name={section.name} tasks={visibleTasks.filter((task) => task.sectionId === section.id)} projects={state.projects} labels={state.labels} onToggle={toggleTask} onOpen={setDetailTask} onDelete={deleteTask} onAdd={() => openQuickAdd(section.projectId, section.id)} />)}<BoardColumn id="todo-unsectioned" name="No stage" tasks={visibleTasks.filter((task) => !task.sectionId)} projects={state.projects} labels={state.labels} onToggle={toggleTask} onOpen={setDetailTask} onDelete={deleteTask} onAdd={() => openQuickAdd(selectedProject, null)} />{state.sections.filter((section) => section.projectId === selectedProject).length === 0 && visibleTasks.length === 0 && <div className="todo-empty"><LayoutGrid size={20} /><strong>No stages yet</strong><span>Add a stage to start organizing cards.</span></div>}</div></DndContext>}

        {layout === 'calendar' && <section className="todo-calendar" aria-label="Calendar view">{Array.from({ length: 14 }, (_, index) => { const day = addDays(startOfDay(new Date()), index - 3); const tasks = visibleTasks.filter((task) => task.dueDate && dateKey(task.dueDate) === format(day, 'yyyy-MM-dd')); return <article key={index} className={isToday(day) ? 'today' : ''}><header><span>{format(day, 'EEE')}</span><strong>{format(day, 'd')}</strong></header>{tasks.map((task) => <button type="button" key={task.id} onClick={() => setDetailTask(task)}><i className={`priority-dot priority-${task.priority}`} />{task.title}</button>)}</article>; })}</section>}

        {layout === 'table' && <section className="todo-table" aria-label="Table view"><div className="todo-table-head"><span>Task</span><span>Project</span><span>Stage</span><span>Due</span><span>Priority</span></div>{visibleTasks.map((task) => <div className="todo-table-row" key={task.id}><span><TaskCheck task={task} onToggle={toggleTask} /><button type="button" className="todo-table-title" onClick={() => setDetailTask(task)}>{task.title}</button></span><span>{state.projects.find((project) => project.id === task.projectId)?.name}</span><span>{state.sections.find((section) => section.id === task.sectionId)?.name || 'Unassigned'}</span><span>{task.dueDate ? format(new Date(task.dueDate), 'MMM d') : 'No date'}</span><span>P{task.priority}</span></div>)}</section>}
      </section>

      {quickOpen && <div className="todo-modal-backdrop" role="presentation" onMouseDown={() => setQuickOpen(false)}><form className="todo-quick-modal" onSubmit={addTask} onMouseDown={(event) => event.stopPropagation()}><label className="todo-quick-context">{state.projects.find((project) => project.id === quickTarget.projectId)?.name}{quickTarget.sectionId ? ` / ${state.sections.find((section) => section.id === quickTarget.sectionId)?.name || ''}` : ''}</label><input autoFocus value={quickTitle} onChange={(event) => setQuickTitle(event.target.value)} placeholder="Task name" aria-label="Task name" /><div className="todo-token-preview"><span>Due date and priority tokens supported</span><code>today p1</code></div><footer><button type="button" className="foundation-secondary" onClick={() => setQuickOpen(false)}>Cancel</button><button type="submit" className="foundation-primary">Add task</button></footer></form></div>}

      {stageOpen && <div className="todo-modal-backdrop" role="presentation" onMouseDown={() => setStageOpen(false)}><form className="todo-quick-modal" onSubmit={addStage} onMouseDown={(event) => event.stopPropagation()}><label className="todo-quick-context">Add a stage to {state.projects.find((project) => project.id === (selectedProject === 'inbox' ? 'tasks' : selectedProject))?.name}</label><input autoFocus value={stageName} onChange={(event) => setStageName(event.target.value)} placeholder="Stage name" aria-label="Stage name" /><footer><button type="button" className="foundation-secondary" onClick={() => setStageOpen(false)}>Cancel</button><button type="submit" className="foundation-primary">Add stage</button></footer></form></div>}

      {detailTask && <div className="todo-modal-backdrop" role="presentation" onMouseDown={() => setDetailTask(null)}><article className="todo-detail" role="dialog" aria-modal="true" aria-label="Task details" onMouseDown={(event) => event.stopPropagation()}><header><div><span>{detailProject?.name || 'Task'}</span><h2>{detailTask.title}</h2></div><button type="button" onClick={() => setDetailTask(null)} aria-label="Close task"><X size={18} /></button></header><div className="todo-detail-grid"><div className="todo-detail-body"><label><span>Description</span><textarea key={detailTask.id} defaultValue={detailTask.description} onChange={(event) => setDetailTask((current) => current ? { ...current, description: event.target.value } : current)} onBlur={(event) => { if (event.currentTarget.value !== state.tasks.find((task) => task.id === detailTask.id)?.description) updateTask({ description: event.currentTarget.value }); }} placeholder="Add a description" /></label><div className="todo-comment-heading"><strong>Activity</strong><span>{detailTask.comments.length}</span></div><div className="todo-comments">{detailTask.comments.map((item) => <article key={item.id}><span>{item.author.slice(0, 1)}</span><div><strong>{item.author}</strong><p>{item.content}</p><time>{format(new Date(item.createdAt), 'MMM d, h:mm a')}</time></div></article>)}</div><CommentForm onSubmit={addComment} /></div><aside><label><span>Project</span><select value={detailTask.projectId} onChange={(event) => updateTask({ projectId: event.target.value })}>{state.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label><label><span>Stage</span><select value={detailTask.sectionId || ''} onChange={(event) => updateTask({ sectionId: event.target.value || null })}><option value="">No stage</option>{state.sections.filter((section) => section.projectId === detailTask.projectId).map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}</select></label><label><span>Due date</span><input type="date" value={detailTask.dueDate ? dateKey(detailTask.dueDate) : ''} onChange={(event) => updateTask({ dueDate: event.target.value ? new Date(`${event.target.value}T12:00:00`).toISOString() : null })} /></label><label><span>Priority</span><select value={detailTask.priority} onChange={(event) => updateTask({ priority: Number(event.target.value) as Priority })}><option value="1">P1 · Urgent</option><option value="2">P2 · High</option><option value="3">P3 · Medium</option><option value="4">P4 · Normal</option></select></label><button type="button" className="todo-delete-action" onClick={() => deleteTask(detailTask.id)}>Delete task</button></aside></div></article></div>}

      {notice && <button type="button" className="todo-toast" onClick={() => setNotice('')}><Check size={14} />{notice}<X size={13} /></button>}
    </main>
  );
}

function CommentForm({ onSubmit }: { onSubmit: (content: string) => void }) {
  const [comment, setComment] = useState('');
  return <form className="todo-comment-form" onSubmit={(event) => { event.preventDefault(); onSubmit(comment); setComment(''); }}><input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Write a comment" /><button type="submit" className="foundation-primary">Send</button></form>;
}
