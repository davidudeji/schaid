# Technical Specification: Todoist Clone in React.js

## 1. Overview & Objectives
This document outlines the technical architecture, data models, feature requirements, and implementation plan for building a full-featured task management web application modeled after **Todoist** using **React.js**.

### Core Goals
- **Fast Task Capture:** Instant natural-language input parsing for dates, priorities, projects, and labels.
- **Flexible Views:** Seamless switching between List, Kanban Board, and Calendar views.
- **Hierarchical Organization:** Support for nested projects, sections, and multi-level sub-tasks.
- **Real-Time Collaboration & Productivity Tracking:** Shared workspaces, activity logs, and daily/weekly streak tracking (Karma).

---

## 2. Recommended Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Framework** | React 19+ (TypeScript) | Component-driven UI, strong typing for complex nested state |
| **Build Tool** | Vite | Fast HMR and optimized production bundles |
| **Styling** | Tailwind CSS + Radix UI / Shadcn | Accessible primitives (modals, dropdowns, popovers) with utility styling |
| **State Management** | Zustand + TanStack Query | Lightweight client UI state + optimistic server-state caching |
| **Drag & Drop** | `@dnd-kit/core` & `@dnd-kit/sortable` | Accessible drag-and-drop for Kanban columns, tasks, and sub-task nesting |
| **NLP & Dates** | `chrono-node` + `date-fns` | Natural language date/time parsing and recurring rule calculations |
| **Rich Text & AI** | TipTap + Web Speech API / LLM SDK | Task descriptions/comments + voice-to-task dictation ("Ramble") |
| **Backend / Sync** | Supabase or Firebase (or REST/WebSockets) | Real-time multi-device sync, authentication, and file storage |

---

## 3. Data Models (TypeScript Interfaces)

```typescript
export type Priority = 1 | 2 | 3 | 4; // 1 = Urgent (Red), 4 = Normal (Default)
export type ViewLayout = 'list' | 'board' | 'calendar' | 'table';

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  karmaPoints: number;
  dailyGoal: number;
  weeklyGoal: number;
  streakCount: number;
}

export interface Project {
  id: string;
  ownerId: string;
  parentId: string | null; // Supports nested sub-projects
  name: string;
  color: string;
  viewLayout: ViewLayout;
  isFavorite: boolean;
  isShared: boolean;
  order: number;
}

export interface Section {
  id: string;
  projectId: string;
  name: string;
  order: number;
  isCollapsed: boolean;
}

export interface Label {
  id: string;
  ownerId: string;
  name: string;
  color: string;
  isFavorite: boolean;
}

export interface Task {
  id: string;
  projectId: string;
  sectionId: string | null;
  parentTaskId: string | null; // Supports multi-level sub-tasks
  title: string;
  description?: string; // Rich text / Markdown
  priority: Priority;
  dueDate: string | null; // ISO timestamp
  deadline: string | null; // Final hard deadline
  durationMinutes: number | null; // For time-blocking
  recurrenceRule: string | null; // e.g., "FREQ=WEEKLY;BYDAY=FR"
  labelIds: string[];
  assigneeId: string | null;
  isCompleted: boolean;
  completedAt: string | null;
  order: number;
  createdAt: string;
}

export interface Reminder {
  id: string;
  taskId: string;
  type: 'time' | 'location';
  triggerAt?: string;
  location?: { lat: number; lng: number; radiusMeters: number; label: string };
}

export interface Comment {
  id: string;
  taskId: string;
  authorId: string;
  content: string;
  attachments: { name: string; url: string; type: string }[];
  createdAt: string;
}

export interface CustomFilter {
  id: string;
  ownerId: string;
  name: string;
  query: string; // e.g., "today & @work & p1"
  color: string;
  isFavorite: boolean;
}
```

---

## 4. Feature Specifications

### 4.1 Task Capture & Natural Language Quick Add
- **Global Shortcut:** Pressing `Q` anywhere outside an input opens the Quick Add modal.
- **Inline Token Parser (`QuickAddInput.tsx`):**
  - Parses user input in real time as tokens and highlights them inline:
    - **Dates & Recurrence:** `today`, `tomorrow`, `next friday at 3pm`, `every monday` (via `chrono-node`).
    - **Projects & Sections:** `#ProjectName` or `#ProjectName/SectionName` (triggers autocomplete popover).
    - **Labels:** `@labelName` (triggers multi-select autocomplete).
    - **Priority:** `p1`, `p2`, `p3`, `p4` (updates flag icon color immediately).
    - **Assignee:** `+Username` in shared projects.
- **Reminders & Deadlines:**
  - Time-based notifications via Service Workers / Web Push API.
  - Location-based triggers via browser Geolocation API (for mobile/PWA).
  - Separate `dueDate` (when you plan to work on it) and `deadline` (hard due date).

### 4.2 Organization & Multi-Layout Views
- **System Views:**
  - **Inbox:** Default landing project for uncategorized tasks.
  - **Today:** Tasks due today + overdue tasks (grouped by overdue and today).
  - **Upcoming:** Continuous scrolling agenda/calendar view grouped by day/week.
  - **Filters & Labels:** Directory of all `@labels` and saved boolean filters.
- **Project Layouts:**
  - **List View:** Collapsible sections, expandable sub-task trees, drag-and-drop reordering.
  - **Kanban Board View:** Sections rendered as horizontal columns; drag tasks between columns or reorder columns using `@dnd-kit`.
  - **Calendar View:** Weekly and monthly grid displaying tasks by `dueDate` and `durationMinutes`; supports dragging unscheduled tasks onto time slots for time-blocking.
  - **Table View:** Spreadsheet-style grid with sortable columns (Priority, Due Date, Assignee, Duration, Labels).

### 4.3 Custom Filter Query Engine
- Implement a lightweight lexer/parser (`filterParser.ts`) that converts boolean filter strings into Abstract Syntax Trees (AST) to filter the local task store:
  - **Supported Operators:** `&` (AND), `|` (OR), `!` (NOT), `( )` (grouping).
  - **Supported Keywords:** `today`, `overdue`, `no date`, `p1`–`p4`, `@label`, `#project`, `##project` (includes sub-projects), `assigned to: me`.
  - **Example:** `(today | overdue) & #Work & !@waiting`

### 4.4 AI & Automation Features
- **Voice Brain-Dump ("Ramble"):**
  - Uses browser `SpeechRecognition` (or Whisper API) to transcribe spoken notes, then sends the transcript to an LLM endpoint returning structured JSON tasks (`title`, `dueDate`, `priority`, `projectId`).
- **AI Filter & Task Assistant:**
  - Converts plain English prompts (e.g., *"Show me urgent work tasks due this week"*) into valid filter query strings.
  - Breaks complex tasks into actionable sub-tasks with one click.
- **Project Templates:**
  - Serialize any project (sections, tasks, sub-tasks, relative due dates) into a reusable JSON template for one-click instantiation.

### 4.5 Collaboration & Productivity Tracking
- **Shared Workspaces:**
  - Role-based access control (`Admin`, `Member`, `Guest`).
  - Task-level comment threads supporting Markdown, file uploads, and audio voice notes.
- **Karma & Activity History:**
  - Award Karma points for completing tasks on time, hitting daily/weekly goals, and maintaining streaks.
  - Immutable `ActivityLog` table tracking task creation, updates, completions, and comments for undo/audit history.

---

## 5. Component Architecture

```text
src/
├── components/
│   ├── layout/
│   │   ├── AppShell.tsx          # Responsive sidebar + main viewport
│   │   ├── Sidebar.tsx           # Inbox, Today, Upcoming, Favorites, Projects tree
│   │   └── TopBar.tsx            # View switcher (List/Board/Calendar), search, Karma badge
│   ├── tasks/
│   │   ├── QuickAddModal.tsx     # Global task creator with NLP token highlighting
│   │   ├── TaskItem.tsx          # Checkbox, title, metadata pills, hover actions
│   │   ├── TaskDetailModal.tsx   # Full editor: description, sub-tasks, comments, sidebar meta
│   │   └── SubtaskTree.tsx       # Recursive sub-task renderer
│   ├── views/
│   │   ├── ListView.tsx          # Sectioned vertical list with DnD
│   │   ├── BoardView.tsx         # Kanban columns with horizontal/vertical DnD
│   │   ├── CalendarView.tsx      # Day/Week/Month time-blocking grid
│   │   └── TableView.tsx         # Tabular multi-column task view
│   └── ai/
│       └── VoiceRambleModal.tsx  # Speech-to-structured-tasks interface
├── lib/
│   ├── nlpParser.ts              # Quick-add string tokenizer (dates, #, @, p1-p4)
│   ├── filterEngine.ts           # Boolean query parser & evaluator
│   └── recurrence.ts             # RRULE generator & next-occurrence calculator
├── store/
│   └── useTaskStore.ts           # Zustand store with optimistic UI & undo stack
└── hooks/
    └── useKeyboardShortcuts.ts   # Global hotkeys (Q, /, Ctrl+Z, navigation)
```

---

## 6. State Management & Sync Strategy
1. **Optimistic Updates:** All task mutations (create, complete, reschedule, reorder) update the Zustand store immediately and push an inverse action onto an **Undo Stack** (accessible via `Ctrl/Cmd + Z` or toast notification).
2. **Offline-First Persistence:** Cache tasks, projects, and labels in `IndexedDB` (via Dexie.js or TanStack Query persister) so the app loads instantaneously and works offline.
3. **Conflict Resolution:** Use server-assigned monotonic sync tokens or last-write-wins timestamps per field when reconciling offline edits across multiple devices.

---

## 7. Phased Implementation Roadmap

### Phase 1: Core MVP (Weeks 1–2)
- Project setup (React, TypeScript, Tailwind, Zustand).
- Authentication & basic CRUD for Projects, Sections, Tasks, and Sub-tasks.
- Natural Language Quick Add (`nlpParser.ts`) + Inbox, Today, and List views.

### Phase 2: Advanced Views & Filtering (Weeks 3–4)
- Drag-and-drop Kanban Board view and Calendar time-blocking view.
- Labels, Priorities (`p1`–`p4`), Recurring tasks, and the Boolean Filter Engine.
- Keyboard shortcuts and Undo/Redo stack.

### Phase 3: Collaboration, AI & Polish (Weeks 5–6)
- Shared projects, task assignments, and rich-text comment threads.
- Voice-to-task ("Ramble") and AI sub-task breakdown.
- Karma streak dashboard, browser push notifications, and PWA offline support.
