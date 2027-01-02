import type { Priority, Task, TaskState } from './types';

export const STORAGE_KEY = 'schaid-todoist-v1';
const LEGACY_SEEDED_TASK_IDS = new Set(['task-1', 'task-2', 'task-3', 'task-4', 'task-5', 'task-6']);
const CURRENT_STORAGE_KEY = 'schaid-todoist-v2';

export function isoDate(offset = 0) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return date.toISOString();
}

export function dateKey(value: string | null) {
  if (!value) return '';
  return new Date(value).toISOString().slice(0, 10);
}

export function emptyState(): TaskState {
  return {
    tasks: [],
    projects: [
      { id: 'inbox', name: 'Inbox', color: '#818CF8', isFavorite: false, isShared: false },
      { id: 'tasks', name: 'Tasks', color: '#38BDF8', isFavorite: true, isShared: false },
    ],
    sections: [
      { id: 'tasks-todo', projectId: 'tasks', name: 'To do', isCollapsed: false },
      { id: 'tasks-progress', projectId: 'tasks', name: 'In progress', isCollapsed: false },
      { id: 'tasks-done', projectId: 'tasks', name: 'Done', isCollapsed: false },
    ],
    labels: [],
  };
}

export function loadState(): TaskState {
  try {
    const stored = localStorage.getItem(CURRENT_STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as TaskState;
      if (Array.isArray(parsed.tasks) && Array.isArray(parsed.projects) && Array.isArray(parsed.sections)) return parsed;
    }

    const base = emptyState();
    const legacy = localStorage.getItem(STORAGE_KEY);
    if (!legacy) return base;
    const parsed = JSON.parse(legacy) as TaskState;
    if (!Array.isArray(parsed.tasks)) return base;

    const projectIds = new Set(base.projects.map((project) => project.id));
    const sectionIds = new Set(base.sections.map((section) => section.id));
    base.tasks = parsed.tasks
      .filter((task) => !LEGACY_SEEDED_TASK_IDS.has(task.id))
      .map((task) => ({
        ...task,
        projectId: projectIds.has(task.projectId) ? task.projectId : 'tasks',
        sectionId: sectionIds.has(task.sectionId || '') ? task.sectionId : null,
        labelIds: [],
      }));
    localStorage.setItem(CURRENT_STORAGE_KEY, JSON.stringify(base));
    localStorage.removeItem(STORAGE_KEY);
    return base;
  } catch {
    return emptyState();
  }
}

export function saveState(state: TaskState) {
  try {
    localStorage.setItem(CURRENT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The UI remains usable in memory when storage is unavailable.
  }
}

export function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface ApiTask {
  id: string;
  title: string;
  description?: string;
  priority?: Priority;
  dueDate?: string;
  isCompleted: boolean;
  status: 'todo' | 'in_progress' | 'done' | 'unstaged';
  order: number;
  createdAt: string;
  updatedAt: string;
}

export function mapApiTask(task: ApiTask): Task {
  const sectionId = task.status === 'in_progress'
    ? 'tasks-progress'
    : task.status === 'done'
      ? 'tasks-done'
      : 'tasks-todo';
  return {
    id: task.id,
    projectId: 'tasks',
    sectionId,
    parentTaskId: null,
    title: task.title,
    description: task.description ?? '',
    priority: task.priority ?? 4,
    dueDate: task.dueDate ?? null,
    deadline: null,
    durationMinutes: null,
    recurrenceRule: null,
    labelIds: [],
    isCompleted: task.isCompleted,
    completedAt: task.isCompleted ? task.updatedAt : null,
    order: task.order,
    createdAt: task.createdAt,
    comments: [],
  };
}
