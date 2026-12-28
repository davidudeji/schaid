# Frontend Technical Specification: Todoist-Inspired Task Management UI

## 1. Overview & Objectives
This document specifies a **frontend-only implementation** of a Todoist-inspired task management application in React and TypeScript. The application must provide polished, responsive, fully interactive demo behavior with no production backend dependency.

### Core Goals
- **Fast Task Capture:** Natural-language parsing for dates, priorities, projects, and labels.
- **Flexible Views:** Seamless switching between List, Kanban Board, Calendar, and Table views.
- **Hierarchical Organization:** Nested projects, sections, and multi-level sub-tasks.
- **Local Productivity State:** Karma, streaks, activity history, undo, filtering, and persistence in the browser.

### Frontend Scope Boundary
This specification excludes authentication services, databases, REST/GraphQL APIs, WebSockets, server-side authorization, file storage, push-notification delivery, and AI provider integrations.

The frontend may use typed mock data, browser storage, and small in-browser adapters to simulate these capabilities. UI copy must make simulated collaboration or AI behavior clear if it is enabled.

### Success Criteria
- Every primary workflow is usable with no backend running.
- All mutations update the UI immediately and remain consistent after refresh.
- Keyboard, pointer, touch, loading, empty, and error states are implemented.
- The app is responsive from 360 px mobile widths through large desktop viewports.

---

## 2. Frontend Tech Stack

| Area | Technology | Rationale |
|---|---|---|
| **Framework** | React 19+ with TypeScript | Typed component and state architecture |
| **Build Tool** | Vite | Fast local development and production builds |
| **Styling** | Existing project CSS/Tailwind or Shadcn patterns | Prefer the repository's established design system |
| **State Management** | Zustand | Small, predictable store for tasks and UI state |
| **Local Persistence** | `localStorage` or IndexedDB/Dexie | Browser refresh and offline demo persistence |
| **Drag & Drop** | `@dnd-kit/core` and `@dnd-kit/sortable` | Accessible pointer and keyboard drag-and-drop |
| **Dates** | `date-fns` plus a small date parser | Recurring dates, grouping, and natural-language quick add |
| **Rich Text** | TipTap or an accessible Markdown editor | Task descriptions and comment composition |
| **Icons** | Lucide React | Consistent, familiar interface icons |

Do not add authentication, API clients, database packages, or sync dependencies unless an existing project module already provides a mock-compatible adapter.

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
  - Add reminders through a local reminder editor with relative or absolute trigger times.
  - Browser-based time reminders may use an in-app notification if permission is unavailable; do not require a push service.
  - Show location-reminder fields as mock UI only unless the app already has a geolocation utility.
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

### 4.4 Assisted Capture & Automation
- **Voice Brain-Dump ("Ramble") (optional):**
  - When browser `SpeechRecognition` is available, transcribe spoken notes and expose an editable review screen.
  - Without speech recognition or AI credentials, provide a text fallback and deterministic demo task generation.
  - Do not call a hosted model or external API by default.
- **Filter Assistant:**
  - Provide a local rule preset or parser that converts supported example prompts into valid filter strings.
  - Clearly distinguish deterministic suggestions from live AI assistance.
- **Task Breakdown:**
  - Offer a predefined sub-task action and allow the user to edit generated sub-tasks before accepting them.
- **Project Templates:**
  - Serialize a project into browser JSON and restore it as a new project with relative dates recalculated from today's date.

### 4.5 Demo Collaboration & Productivity Tracking
- **Mock Collaboration:**
  - Seed sample assignees and comments as local frontend data.
  - Provide display-only role labels for demo users (`Admin`, `Member`, `Guest`).
  - Support comments and attachment metadata in the task editor. File upload can be preview-only and must not claim server storage.
- **Karma & Activity History:**
  - Award Karma points locally for completed tasks, goals, and streaks.
  - Keep an `ActivityLog` array in the Zustand store and preserve it in browser storage for undo and demo history.
  - Reset, seed, or clear demo data through an explicit frontend setting.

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
│   └── assisted/
│       └── RambleModal.tsx       # Optional speech/text capture with editable review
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

## 6. Local State & Persistence
1. **Immediate Updates:** Every task mutation (create, complete, reschedule, reorder) updates the Zustand store synchronously and pushes an inverse action to an undo stack.
2. **Undo/Redo:** Support `Ctrl/Cmd + Z` and a visible toast action for recent mutations. Limit undo history to a sensible client memory bound.
3. **Browser Persistence:** Persist tasks, projects, sections, labels, filters, UI preferences, Karma, and activity history with IndexedDB or `localStorage`.
4. **Deterministic Demo Data:** Ship seed data that represents productive and empty states. A reset action must restore it without deleting unrelated application state.
5. **Storage Recovery:** On malformed or unavailable browser storage, display a non-blocking warning and fall back to in-memory state.
6. **No Sync Claims:** The UI must not imply cross-device synchronization or real-time collaboration unless an existing project adapter is explicitly integrated.

---

## 7. Frontend Implementation Roadmap

### Phase 1: Core Demo (Weeks 1–2)
- Set up React, TypeScript, Vite, styling, and Zustand in the existing frontend.
- Implement local projects, sections, tasks, sub-tasks, seed data, and browser persistence.
- Build Quick Add, Inbox, Today, Upcoming, and the List view.

### Phase 2: Advanced Views & Filtering (Weeks 3–4)
- Implement Kanban, Calendar, and Table views.
- Add labels, priorities, recurrence rules, drag-and-drop, and the local Boolean Filter Engine.
- Add keyboard shortcuts, search, undo/redo, responsive navigation, and loading/empty states.

### Phase 3: Assisted Features & Polish (Weeks 5–6)
- Add mock assignees, comments, attachment previews, templates, and Karma/activity UI.
- Add optional browser speech capture and deterministic text-assisted task review.
- Complete accessibility, responsive QA, persistence recovery, theme polish, and demo reset controls.

## 8. Acceptance Checklist
- [ ] All primary workflows work with the API server disabled and no network credentials configured.
- [ ] Create, edit, complete, restore, delete, reorder, and reschedule actions update immediately.
- [ ] Refresh preserves local projects, tasks, filters, preferences, and activity history.
- [ ] List, Board, Calendar, and Table layouts share one normalized local store.
- [ ] Invalid filters, malformed storage, and unavailable browser APIs fail gracefully.
- [ ] Modals, menus, inputs, drag handles, and controls support keyboard access and visible focus.
- [ ] Mobile navigation, Quick Add, task details, and long task names remain usable at 360 px width.
- [ ] No UI text implies real authentication, server sync, uploads, push delivery, or AI calls unless they exist.
