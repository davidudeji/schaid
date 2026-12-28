export type Priority = 1 | 2 | 3 | 4;
export type ViewMode = 'list' | 'board' | 'calendar' | 'table';
export type SystemView = 'inbox' | 'today' | 'upcoming' | 'completed' | 'filters';

export interface Project {
  id: string;
  name: string;
  color: string;
  isFavorite: boolean;
  isShared: boolean;
}

export interface Section {
  id: string;
  projectId: string;
  name: string;
  isCollapsed: boolean;
}

export interface Label {
  id: string;
  name: string;
  color: string;
}

export interface TaskComment {
  id: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface Task {
  id: string;
  projectId: string;
  sectionId: string | null;
  parentTaskId: string | null;
  title: string;
  description: string;
  priority: Priority;
  dueDate: string | null;
  deadline: string | null;
  durationMinutes: number | null;
  recurrenceRule: string | null;
  labelIds: string[];
  assignee: string | null;
  isCompleted: boolean;
  completedAt: string | null;
  order: number;
  createdAt: string;
  comments: TaskComment[];
}

export interface TaskState {
  tasks: Task[];
  projects: Project[];
  sections: Section[];
  labels: Label[];
  karma: number;
  streak: number;
}
