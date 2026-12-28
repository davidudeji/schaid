import type { Task, TaskState } from './types';

export const STORAGE_KEY = 'schaid-todoist-v1';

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

export function seedState(): TaskState {
  const projects = [
    { id: 'inbox', name: 'Inbox', color: '#818CF8', isFavorite: false, isShared: false },
    { id: 'work', name: 'Work', color: '#38BDF8', isFavorite: true, isShared: true },
    { id: 'personal', name: 'Personal', color: '#34D399', isFavorite: true, isShared: false },
    { id: 'research', name: 'Research', color: '#A78BFA', isFavorite: false, isShared: true },
  ];
  const sections = [
    { id: 'work-backlog', projectId: 'work', name: 'Backlog', isCollapsed: false },
    { id: 'work-progress', projectId: 'work', name: 'In progress', isCollapsed: false },
    { id: 'work-done', projectId: 'work', name: 'Completed', isCollapsed: false },
    { id: 'personal-today', projectId: 'personal', name: 'This week', isCollapsed: false },
  ];
  const labels = [
    { id: 'label-urgent', name: 'urgent', color: '#FB7185' },
    { id: 'label-work', name: 'work', color: '#38BDF8' },
    { id: 'label-home', name: 'home', color: '#34D399' },
  ];

  const tasks: Task[] = [
    {
      id: 'task-1', projectId: 'work', sectionId: 'work-progress', parentTaskId: null,
      title: 'Prepare quarterly strategy review', description: 'Compile key outcomes, open risks, and proposed priorities for the leadership review.',
      priority: 1, dueDate: isoDate(0), deadline: isoDate(2), durationMinutes: 90,
      recurrenceRule: null, labelIds: ['label-urgent', 'label-work'], assignee: 'Amara',
      isCompleted: false, completedAt: null, order: 1, createdAt: isoDate(-12), comments: [
        { id: 'comment-1', author: 'M. Chen', content: 'Please include the adoption trend from last quarter.', createdAt: isoDate(-1) },
      ],
    },
    {
      id: 'task-2', projectId: 'work', sectionId: 'work-backlog', parentTaskId: null,
      title: 'Review product feedback themes', description: 'Cluster recent feedback and identify the strongest product opportunities.',
      priority: 2, dueDate: isoDate(1), deadline: null, durationMinutes: 45,
      recurrenceRule: null, labelIds: ['label-work'], assignee: 'Jordan',
      isCompleted: false, completedAt: null, order: 2, createdAt: isoDate(-8), comments: [],
    },
    {
      id: 'task-3', projectId: 'personal', sectionId: 'personal-today', parentTaskId: null,
      title: 'Book annual health appointment', description: 'Check available morning appointments for the next two weeks.',
      priority: 3, dueDate: isoDate(3), deadline: null, durationMinutes: 20,
      recurrenceRule: null, labelIds: ['label-home'], assignee: null,
      isCompleted: false, completedAt: null, order: 3, createdAt: isoDate(-5), comments: [],
    },
    {
      id: 'task-4', projectId: 'research', sectionId: null, parentTaskId: null,
      title: 'Summarize three reference studies', description: 'Capture methodology, sample size, limitations, and relevant findings.',
      priority: 2, dueDate: isoDate(-1), deadline: isoDate(5), durationMinutes: 60,
      recurrenceRule: null, labelIds: ['label-work'], assignee: 'Amara',
      isCompleted: false, completedAt: null, order: 4, createdAt: isoDate(-20), comments: [],
    },
    {
      id: 'task-5', projectId: 'inbox', sectionId: null, parentTaskId: null,
      title: 'Confirm workshop attendees', description: 'Send the final roster to the event coordinator.',
      priority: 4, dueDate: null, deadline: null, durationMinutes: null,
      recurrenceRule: null, labelIds: [], assignee: null,
      isCompleted: false, completedAt: null, order: 5, createdAt: isoDate(-2), comments: [],
    },
    {
      id: 'task-6', projectId: 'personal', sectionId: 'personal-today', parentTaskId: null,
      title: 'Plan weekend groceries', description: 'Build a short list for dinner and breakfast supplies.',
      priority: 4, dueDate: isoDate(-2), deadline: null, durationMinutes: 15,
      recurrenceRule: 'FREQ=WEEKLY;BYDAY=FR', labelIds: ['label-home'], assignee: null,
      isCompleted: true, completedAt: isoDate(-2), order: 6, createdAt: isoDate(-9), comments: [],
    },
  ];

  return { tasks, projects, sections, labels, karma: 284, streak: 6 };
}

export function loadState(): TaskState {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return seedState();
    const parsed = JSON.parse(stored) as TaskState;
    if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.projects)) return seedState();
    return parsed;
  } catch {
    return seedState();
  }
}

export function saveState(state: TaskState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The UI remains usable in memory when storage is unavailable.
  }
}

export function makeId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
