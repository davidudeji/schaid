import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  FileText,
  Megaphone,
  MessageSquare,
  Paperclip,
  Plus,
  Send,
  StickyNote,
  Trophy,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import ReadAloudReader, { type ReaderMaterial } from '../../components/ReadAloudReader';
import { apiFetch, ApiClientError, getStoredToken } from '../../lib/api';
import { courses as seedCourses } from '../../types/mockData';

interface SyllabusModule {
  id: string;
  title: string;
  weekNumber: number;
  topics: string[];
  status: 'PUBLISHED' | 'DRAFT';
}

interface CourseMaterialItem extends ReaderMaterial {
  moduleId: string;
  sizeBytes?: number;
  createdAt: string;
}

interface AssignmentItem {
  id: string;
  title: string;
  instructions: string;
  maxScore: number;
  deadlineAt: string;
  allowLateWork: boolean;
  status: 'PUBLISHED' | 'DRAFT' | 'CLOSED';
  submissionCount: number;
  mySubmission?: {
    version: number;
    submittedAt: string;
    fileName?: string;
    textContent: string;
  };
}

interface DiscussionItem {
  id: string;
  authorName: string;
  authorRole: string;
  title: string;
  body: string;
  moduleId?: string;
  createdAt: string;
}

interface NoteItem {
  id: string;
  title: string;
  content: string;
  lessonId?: string;
  updatedAt: string;
}

interface QuizItem {
  id: string;
  title: string;
  timeLimitMin: number;
  maxAttempts: number;
  opensAt: string;
  closesAt: string;
  status: 'PUBLISHED' | 'DRAFT' | 'CLOSED';
  questions: Array<{
    id: string;
    questionType: 'single_choice' | 'multiple_choice' | 'true_false';
    prompt: string;
    options: string[];
    points: number;
  }>;
}

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  createdAt: string;
}

const initialModules: SyllabusModule[] = [
  {
    id: 'mod_1',
    title: 'Introduction to Data Structures & Tenancy',
    weekNumber: 1,
    topics: ['Arrays & Linked Lists', 'Composite Keys', 'Row-Level Isolation'],
    status: 'PUBLISHED',
  },
  {
    id: 'mod_2',
    title: 'Trees, Heaps & Priority Queues',
    weekNumber: 2,
    topics: ['Binary Search Trees', 'AVL Balancing', 'Binary Heaps'],
    status: 'PUBLISHED',
  },
  {
    id: 'mod_3',
    title: 'Graph Algorithms & Traversal',
    weekNumber: 3,
    topics: ['BFS & DFS', 'Shortest Paths', 'Topological Sort'],
    status: 'DRAFT',
  },
];

const initialMaterials: CourseMaterialItem[] = [
  {
    id: 'mat_1',
    moduleId: 'mod_1',
    title: 'Tenancy & Data Isolation Lecture Notes',
    fileName: 'tenancy-isolation-notes.txt',
    mimeType: 'text/plain',
    wordCount: 58,
    completed: false,
    createdAt: '2026-09-06T09:00:00.000Z',
    extractedText:
      'Multi-tenant school ERP systems isolate institutional records at every layer of the stack.\n\nFirst, every domain entity carries an institution identifier that is verified on the server from the active session rather than trusted from client input.\n\nSecond, cross-tenant resource lookups return a 404 Not Found response so unauthorized users cannot infer whether an identifier exists in another school.',
  },
  {
    id: 'mat_2',
    moduleId: 'mod_2',
    title: 'Binary Heaps & Priority Queues Guide',
    fileName: 'binary-heaps-guide.pdf',
    mimeType: 'application/pdf',
    wordCount: 54,
    completed: true,
    createdAt: '2026-09-10T11:30:00.000Z',
    extractedText:
      'A binary heap is a complete binary tree that satisfies the heap property.\n\nIn a max-heap, every parent node is greater than or equal to its children, allowing constant-time access to the maximum element.\n\nInsertion and extraction both run in logarithmic time, making heaps ideal for priority queues and scheduling engines.',
  },
];

const initialAssignments: AssignmentItem[] = [
  {
    id: 'asg_1',
    title: 'Binary Search Tree Implementation',
    instructions: 'Implement insertion, deletion, and in-order traversal with unit tests.',
    maxScore: 20,
    deadlineAt: '2026-12-20T23:59:00.000Z',
    allowLateWork: false,
    status: 'PUBLISHED',
    submissionCount: 6,
  },
  {
    id: 'asg_2',
    title: 'Heap Sort Complexity Analysis',
    instructions: 'Analyze best, average, and worst-case time and space complexity in 800 words.',
    maxScore: 30,
    deadlineAt: '2026-12-28T23:59:00.000Z',
    allowLateWork: true,
    status: 'PUBLISHED',
    submissionCount: 2,
  },
];

const initialDiscussions: DiscussionItem[] = [
  {
    id: 'disc_1',
    authorName: 'Zara Ibrahim',
    authorRole: 'student',
    title: 'Why return 404 instead of 403 for cross-tenant lookups?',
    body: 'In the Module 1 lecture notes, it mentions returning 404 Not Found. Is that to prevent ID enumeration across institutions?',
    moduleId: 'mod_1',
    createdAt: '2026-09-07T14:20:00.000Z',
  },
];

const initialNotes: NoteItem[] = [
  {
    id: 'note_1',
    title: 'Tenant isolation reminder',
    content: 'Verify tenant ownership on the server and use 404 for cross-tenant lookups.',
    lessonId: 'mod_1',
    updatedAt: '2026-12-10T10:30:00.000Z',
  },
];

const initialQuizzes: QuizItem[] = [
  {
    id: 'qz_1',
    title: 'Week 1 Tenancy Check',
    timeLimitMin: 15,
    maxAttempts: 2,
    opensAt: '2026-12-01T00:00:00.000Z',
    closesAt: '2027-01-30T23:59:00.000Z',
    status: 'PUBLISHED',
    questions: [
      {
        id: 'q1',
        questionType: 'single_choice',
        prompt: 'Which HTTP status should a cross-tenant resource lookup return?',
        options: ['200', '404', '500'],
        points: 10,
      },
    ],
  },
];

const initialAnnouncements: AnnouncementItem[] = [
  {
    id: 'ann_1',
    title: 'Welcome to CS-301',
    body: 'Please review Module 1 before Friday.',
    pinned: true,
    createdAt: '2026-12-10T08:00:00.000Z',
  },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export default function Learning() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCode = searchParams.get('course') ?? seedCourses[0].code;
  const [selectedCourseCode, setSelectedCourseCode] = useState(initialCode);
  const [tab, setTab] = useState<'info' | 'syllabus' | 'assessments' | 'quizzes' | 'notes' | 'announcements' | 'discussions'>('syllabus');

  const [modules, setModules] = useState<SyllabusModule[]>(initialModules);
  const [materials, setMaterials] = useState<CourseMaterialItem[]>(initialMaterials);
  const [assignments, setAssignments] = useState<AssignmentItem[]>(initialAssignments);
  const [discussions, setDiscussions] = useState<DiscussionItem[]>(initialDiscussions);
  const [notes, setNotes] = useState<NoteItem[]>(initialNotes);
  const [quizzes, setQuizzes] = useState<QuizItem[]>(initialQuizzes);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(initialAnnouncements);
  const [activeQuiz, setActiveQuiz] = useState<QuizItem | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string[]>>({});
  const [quizScore, setQuizScore] = useState<number | null>(null);

  const [readerMaterial, setReaderMaterial] = useState<ReaderMaterial | null>(null);
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadModuleId, setUploadModuleId] = useState<string>('mod_1');
  const [assignmentModalOpen, setAssignmentModalOpen] = useState(false);
  const [submitTarget, setSubmitTarget] = useState<AssignmentItem | null>(null);
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState(false);

  // Sync with backend when authenticated on default class cls_cs301_a
  useEffect(() => {
    if (!getStoredToken()) return;
    let cancelled = false;
    Promise.allSettled([
      apiFetch<{ items: Array<{ id: string; title: string; weekNumber?: number; topics?: string[]; status: 'PUBLISHED' | 'DRAFT' }> }>('/lms/classes/cls_cs301_a/modules'),
      apiFetch<{ items: CourseMaterialItem[] }>('/lms/classes/cls_cs301_a/materials'),
      apiFetch<{ items: AssignmentItem[] }>('/lms/classes/cls_cs301_a/assignments'),
      apiFetch<{ items: DiscussionItem[] }>('/lms/classes/cls_cs301_a/discussions'),
      apiFetch<{ items: NoteItem[] }>('/lms/classes/cls_cs301_a/notes'),
      apiFetch<{ items: QuizItem[] }>('/lms/classes/cls_cs301_a/quizzes'),
      apiFetch<{ items: AnnouncementItem[] }>('/lms/classes/cls_cs301_a/announcements'),
    ]).then(([modsRes, matsRes, asgRes, discRes, notesRes, quizzesRes, announcementsRes]) => {
      if (cancelled) return;
      if (modsRes.status === 'fulfilled' && modsRes.value.items.length > 0) {
        setModules(
          modsRes.value.items.map((m, i) => ({
            id: m.id,
            title: m.title,
            weekNumber: m.weekNumber ?? i + 1,
            topics: m.topics ?? [],
            status: m.status,
          })),
        );
      }
      if (matsRes.status === 'fulfilled' && matsRes.value.items.length > 0) {
        setMaterials(matsRes.value.items);
      }
      if (asgRes.status === 'fulfilled' && asgRes.value.items.length > 0) {
        setAssignments(
          asgRes.value.items.map((a) => ({
            ...a,
            submissionCount: a.submissionCount ?? 0,
          })),
        );
      }
      if (discRes.status === 'fulfilled' && discRes.value.items.length > 0) {
        setDiscussions(discRes.value.items);
      }
      if (notesRes.status === 'fulfilled' && notesRes.value.items.length > 0) {
        setNotes(notesRes.value.items);
      }
      if (quizzesRes.status === 'fulfilled' && quizzesRes.value.items.length > 0) {
        setQuizzes(quizzesRes.value.items);
      }
      if (announcementsRes.status === 'fulfilled' && announcementsRes.value.items.length > 0) {
        setAnnouncements(announcementsRes.value.items);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const currentCourse = useMemo(
    () => seedCourses.find((c) => c.code.toUpperCase() === selectedCourseCode.toUpperCase()) ?? seedCourses[0],
    [selectedCourseCode],
  );

  const studiedCount = materials.filter((m) => m.completed).length;
  const progressPercent = materials.length > 0 ? Math.round((studiedCount / materials.length) * 100) : 0;

  async function toggleMaterialProgress(materialId: string, completed: boolean) {
    setMaterials((list) => list.map((m) => (m.id === materialId ? { ...m, completed } : m)));
    if (readerMaterial?.id === materialId) {
      setReaderMaterial((prev) => (prev ? { ...prev, completed } : null));
    }
    if (getStoredToken()) {
      try {
        await apiFetch(`/lms/materials/${materialId}/progress`, {
          method: 'POST',
          body: JSON.stringify({ completed }),
        });
      } catch {
        // local state already updated
      }
    }
  }

  async function handleAddModule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const weekNumber = Number(form.get('weekNumber') ?? modules.length + 1);
    const topics = String(form.get('topics') ?? '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const status = (String(form.get('status') ?? 'PUBLISHED') === 'DRAFT' ? 'DRAFT' : 'PUBLISHED') as 'DRAFT' | 'PUBLISHED';

    if (getStoredToken()) {
      try {
        const res = await apiFetch<{ module: { id: string; title: string; weekNumber?: number; topics?: string[]; status: 'PUBLISHED' | 'DRAFT' } }>(
          '/lms/classes/cls_cs301_a/modules',
          {
            method: 'POST',
            body: JSON.stringify({ title, weekNumber, topics, status }),
          },
        );
        setModules((list) => [
          ...list,
          {
            id: res.module.id,
            title: res.module.title,
            weekNumber: res.module.weekNumber ?? weekNumber,
            topics: res.module.topics ?? topics,
            status: res.module.status,
          },
        ]);
        setNotice(`Module "${title}" added to syllabus.`);
        setModuleModalOpen(false);
        return;
      } catch (err) {
        if (err instanceof ApiClientError) {
          setNotice(err.message);
        }
      }
    }

    setModules((list) => [
      ...list,
      { id: `mod_${Date.now()}`, title, weekNumber, topics, status },
    ]);
    setNotice(`Module "${title}" added to syllabus.`);
    setModuleModalOpen(false);
  }

  async function handleUploadMaterial(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const moduleId = String(form.get('moduleId') ?? uploadModuleId);
    const fileInput = form.get('file') as File | null;
    const pastedText = String(form.get('plainText') ?? '').trim();

    if ((!fileInput || fileInput.size === 0) && !pastedText) {
      setNotice('Please select a PDF, DOCX, or TXT file, or enter text content.');
      return;
    }

    setUploading(true);
    try {
      const fileName = fileInput && fileInput.size > 0 ? fileInput.name : `${title.toLowerCase().replace(/\s+/g, '-')}.txt`;
      const mimeType = fileInput && fileInput.size > 0 ? (fileInput.type || 'application/octet-stream') : 'text/plain';

      if (getStoredToken()) {
        const payload = fileInput && fileInput.size > 0
          ? { title, fileName, mimeType, contentBase64: await fileToBase64(fileInput) }
          : { title, fileName, mimeType, plainText: pastedText };
        const res = await apiFetch<{ material: CourseMaterialItem }>(`/lms/modules/${moduleId}/materials`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setMaterials((list) => [...list, { ...res.material, completed: false }]);
        setNotice(`Uploaded "${res.material.title}" and extracted ${res.material.wordCount ?? 0} words for Read Aloud.`);
        setUploadModalOpen(false);
        return;
      }

      // Offline/demo extraction for TXT or fallback preview
      let extractedText = pastedText;
      if (fileInput && fileInput.size > 0) {
        if (fileInput.name.toLowerCase().endsWith('.txt') || fileInput.type.startsWith('text/')) {
          extractedText = await fileInput.text();
        } else {
          extractedText =
            pastedText ||
            `${title} (${fileInput.name})\n\nDocument uploaded in offline demo mode. Sign in to run server-side PDF/DOCX text extraction with pdf-parse and mammoth.`;
        }
      }
      const wordCount = extractedText.trim() ? extractedText.trim().split(/\s+/).length : 0;
      const newMat: CourseMaterialItem = {
        id: `mat_${Date.now()}`,
        moduleId,
        title,
        fileName,
        mimeType,
        sizeBytes: fileInput?.size ?? extractedText.length,
        extractedText,
        wordCount,
        completed: false,
        createdAt: new Date().toISOString(),
      };
      setMaterials((list) => [...list, newMat]);
      setNotice(`Uploaded "${title}" (${wordCount} words ready for Read Aloud).`);
      setUploadModalOpen(false);
    } finally {
      setUploading(false);
    }
  }

  async function handleCreateAssignment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const instructions = String(form.get('instructions') ?? '').trim();
    const maxScore = Number(form.get('maxScore') ?? 20);
    const deadlineLocal = String(form.get('deadlineAt') ?? '2026-12-30T23:59');
    const deadlineAt = new Date(deadlineLocal).toISOString();
    const allowLateWork = form.get('allowLateWork') === 'on';

    if (getStoredToken()) {
      try {
        const res = await apiFetch<{ assignment: AssignmentItem }>('/lms/classes/cls_cs301_a/assignments', {
          method: 'POST',
          body: JSON.stringify({ title, instructions, maxScore, deadlineAt, allowLateWork, status: 'PUBLISHED' }),
        });
        setAssignments((list) => [...list, { ...res.assignment, submissionCount: 0 }]);
        setNotice(`Assignment "${title}" published.`);
        setAssignmentModalOpen(false);
        return;
      } catch (err) {
        if (err instanceof ApiClientError) setNotice(err.message);
      }
    }

    setAssignments((list) => [
      ...list,
      {
        id: `asg_${Date.now()}`,
        title,
        instructions,
        maxScore,
        deadlineAt,
        allowLateWork,
        status: 'PUBLISHED',
        submissionCount: 0,
      },
    ]);
    setNotice(`Assignment "${title}" published.`);
    setAssignmentModalOpen(false);
  }

  async function handleSubmitAssignment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!submitTarget) return;
    const form = new FormData(event.currentTarget);
    const textContent = String(form.get('textContent') ?? '').trim();
    const fileInput = form.get('file') as File | null;
    const fileName = fileInput && fileInput.size > 0 ? fileInput.name : undefined;
    const mimeType = fileInput && fileInput.size > 0 ? fileInput.type : undefined;
    const sizeBytes = fileInput && fileInput.size > 0 ? fileInput.size : undefined;

    if (getStoredToken()) {
      try {
        await apiFetch(`/lms/assignments/${submitTarget.id}/submissions`, {
          method: 'POST',
          body: JSON.stringify({ textContent, fileName, mimeType, sizeBytes }),
        });
      } catch (err) {
        if (err instanceof ApiClientError) {
          setNotice(err.message);
          return;
        }
      }
    }

    setAssignments((list) =>
      list.map((a) =>
        a.id === submitTarget.id
          ? {
              ...a,
              submissionCount: a.submissionCount + 1,
              mySubmission: {
                version: (a.mySubmission?.version ?? 0) + 1,
                submittedAt: new Date().toISOString(),
                fileName,
                textContent,
              },
            }
          : a,
      ),
    );
    setNotice(`Submission recorded for "${submitTarget.title}".`);
    setSubmitTarget(null);
  }

  async function handlePostDiscussion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const form = new FormData(formEl);
    const title = String(form.get('title') ?? '').trim();
    const body = String(form.get('body') ?? '').trim();
    const moduleId = String(form.get('moduleId') ?? '') || undefined;

    if (getStoredToken()) {
      try {
        const res = await apiFetch<{ discussion: DiscussionItem }>('/lms/classes/cls_cs301_a/discussions', {
          method: 'POST',
          body: JSON.stringify({ title, body, moduleId }),
        });
        setDiscussions((list) => [res.discussion, ...list]);
        formEl.reset();
        return;
      } catch {
        // fall through to local append
      }
    }

    setDiscussions((list) => [
      {
        id: `disc_${Date.now()}`,
        authorName: 'Current User',
        authorRole: 'student',
        title,
        body,
        moduleId,
        createdAt: new Date().toISOString(),
      },
      ...list,
    ]);
    formEl.reset();
  }

  async function handleSaveNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const content = String(form.get('content') ?? '').trim();
    if (!title || !content) return;

    if (getStoredToken()) {
      try {
        const res = await apiFetch<{ note: NoteItem }>('/lms/classes/cls_cs301_a/notes', {
          method: 'POST',
          body: JSON.stringify({ title, content }),
        });
        setNotes((list) => [res.note, ...list]);
        setNotice('Private note saved.');
        event.currentTarget.reset();
        return;
      } catch (err) {
        if (err instanceof ApiClientError) setNotice(err.message);
        return;
      }
    }

    setNotes((list) => [
      { id: `note_${Date.now()}`, title, content, updatedAt: new Date().toISOString() },
      ...list,
    ]);
    setNotice('Private note saved.');
    event.currentTarget.reset();
  }

  async function startQuiz(quiz: QuizItem) {
    setQuizScore(null);
    setQuizAnswers({});
    setActiveQuiz(quiz);
  }

  async function submitQuiz() {
    if (!activeQuiz) return;
    if (getStoredToken()) {
      try {
        const started = await apiFetch<{ attempt: { id: string } }>(`/lms/quizzes/${activeQuiz.id}/attempts`, {
          method: 'POST',
        });
        await apiFetch(`/lms/attempts/${started.attempt.id}/answers`, {
          method: 'PUT',
          body: JSON.stringify({ answers: quizAnswers }),
        });
        const submitted = await apiFetch<{ attempt: { score: number } }>(`/lms/attempts/${started.attempt.id}/submit`, {
          method: 'POST',
        });
        setQuizScore(submitted.attempt.score);
        setNotice(`Quiz submitted. Score: ${submitted.attempt.score}`);
        return;
      } catch (err) {
        if (err instanceof ApiClientError) setNotice(err.message);
        return;
      }
    }

    let score = 0;
    for (const question of activeQuiz.questions) {
      const given = [...(quizAnswers[question.id] ?? [])].sort();
      const correct = question.options.filter((option) => option === '404');
      if (given.length === correct.length && given.every((value, index) => value === correct[index])) {
        score += question.points;
      }
    }
    setQuizScore(score);
  }

  async function handlePostAnnouncement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const body = String(form.get('body') ?? '').trim();
    if (!title || !body) return;

    if (getStoredToken()) {
      try {
        const res = await apiFetch<{ announcement: AnnouncementItem }>('/lms/classes/cls_cs301_a/announcements', {
          method: 'POST',
          body: JSON.stringify({ title, body, pinned: form.get('pinned') === 'on' }),
        });
        setAnnouncements((list) => [res.announcement, ...list]);
        setNotice('Course announcement published.');
        event.currentTarget.reset();
        return;
      } catch (err) {
        if (err instanceof ApiClientError) setNotice(err.message);
        return;
      }
    }

    setAnnouncements((list) => [
      { id: `ann_${Date.now()}`, title, body, pinned: form.get('pinned') === 'on', createdAt: new Date().toISOString() },
      ...list,
    ]);
    setNotice('Course announcement published.');
    event.currentTarget.reset();
  }

  return (
    <main className="foundation-page course-workspace">
      <header className="course-hero">
        <div className="course-hero-copy">
          <div className="course-hero-kicker">
            <span>{currentCourse.code}</span>
            <span>{currentCourse.department}</span>
            <span>{currentCourse.semester}</span>
          </div>
          <h1>{currentCourse.title}</h1>
          <p>Structured modules, course materials, assessments, and progress for {currentCourse.code}.</p>
        </div>

        <div className="course-hero-side">
          <div className="course-progress-ring" style={{ '--course-progress': `${progressPercent * 3.6}deg` } as React.CSSProperties}>
            <div>
              <strong>{progressPercent}%</strong>
              <span>studied</span>
            </div>
          </div>
          <div className="course-hero-actions">
            <select
              aria-label="Select course"
              value={currentCourse.code}
              onChange={(e) => {
                setSelectedCourseCode(e.target.value);
                setSearchParams({ course: e.target.value });
              }}
            >
              {seedCourses.map((c) => (
                <option key={c.id} value={c.code}>
                  {c.code} · {c.title}
                </option>
              ))}
            </select>
            <button
              className="foundation-secondary"
              type="button"
              onClick={() => {
                setUploadModuleId(modules[0]?.id ?? 'mod_1');
                setUploadModalOpen(true);
              }}
            >
              <Upload size={15} /> Upload material
            </button>
            <button className="foundation-primary" type="button" onClick={() => setModuleModalOpen(true)}>
              <Plus size={15} /> Add module
            </button>
          </div>
        </div>
      </header>

      <nav className="course-tabs" aria-label="Course workspace sections">
        {([
          ['info', 'Course Info'],
          ['syllabus', 'Syllabus & Materials'],
          ['assessments', 'Assessments'],
          ['quizzes', 'Quizzes'],
          ['notes', 'Private Notes'],
          ['announcements', 'Announcements'],
          ['discussions', `Discussion (${discussions.length})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'course-tab course-tab-active' : 'course-tab'}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>

      {notice && (
        <div className="auth-notice" role="status" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span><CheckCircle2 size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />{notice}</span>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss notice" style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Tab 1: Course Info */}
      {tab === 'info' && (
        <section className="foundation-panel" style={{ padding: 20, display: 'grid', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
              <small style={{ color: 'var(--text-muted)' }}>Course Code</small>
              <strong style={{ display: 'block', fontSize: 18, marginTop: 4 }}>{currentCourse.code}</strong>
            </div>
            <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
              <small style={{ color: 'var(--text-muted)' }}>Department</small>
              <strong style={{ display: 'block', fontSize: 16, marginTop: 4 }}>{currentCourse.department}</strong>
            </div>
            <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
              <small style={{ color: 'var(--text-muted)' }}>Credits & Semester</small>
              <strong style={{ display: 'block', fontSize: 16, marginTop: 4 }}>{currentCourse.credits} Credits · {currentCourse.semester}</strong>
            </div>
            <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
              <small style={{ color: 'var(--text-muted)' }}>Instructor</small>
              <strong style={{ display: 'block', fontSize: 16, marginTop: 4 }}>{currentCourse.lecturer}</strong>
            </div>
          </div>

          <div style={{ padding: 16, borderRadius: 12, border: '1px solid var(--border)' }}>
            <h2 style={{ margin: '0 0 8px', fontSize: 15, color: 'var(--text-primary)' }}>Study Progress</h2>
            <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text-muted)' }}>
              {studiedCount} of {materials.length} course materials marked as studied ({progressPercent}%)
            </p>
            <div style={{ height: 10, borderRadius: 999, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
              <div style={{ width: `${progressPercent}%`, height: '100%', background: 'var(--indigo-400)', transition: 'width 0.25s ease' }} />
            </div>
          </div>
        </section>
      )}

      {/* Tab 2: Syllabus Materials + Read Aloud Vault */}
      {tab === 'syllabus' && (
        <section style={{ display: 'grid', gap: 14 }}>
          <div className="foundation-panel" style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              <strong>Study Progress:</strong> {studiedCount}/{materials.length} materials studied ({progressPercent}%)
            </div>
            <div style={{ width: 200, height: 8, borderRadius: 999, background: 'var(--bg-elevated)', overflow: 'hidden' }}>
              <div style={{ width: `${progressPercent}%`, height: '100%', background: 'var(--emerald-400)' }} />
            </div>
          </div>

          {modules.map((mod) => {
            const modMaterials = materials.filter((m) => m.moduleId === mod.id);
            return (
              <article key={mod.id} className="foundation-panel" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span className="badge badge-indigo">Week {mod.weekNumber}</span>
                      <span className={`status-badge status-${mod.status === 'PUBLISHED' ? 'active' : 'pending'}`}>
                        {mod.status}
                      </span>
                    </div>
                    <h2 style={{ margin: 0, fontSize: 17, color: 'var(--text-primary)' }}>{mod.title}</h2>
                    {mod.topics.length > 0 && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                        {mod.topics.map((topic) => (
                          <span key={topic} className="badge badge-muted" style={{ fontSize: 11 }}>{topic}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    className="foundation-secondary"
                    onClick={() => {
                      setUploadModuleId(mod.id);
                      setUploadModalOpen(true);
                    }}
                  >
                    <Upload size={14} /> Add material
                  </button>
                </div>

                {modMaterials.length === 0 ? (
                  <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>
                    No materials uploaded to this module yet. Upload a PDF, DOCX, or TXT file to enable Read Aloud.
                  </p>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {modMaterials.map((mat) => (
                      <div
                        key={mat.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          flexWrap: 'wrap',
                          padding: '10px 14px',
                          borderRadius: 10,
                          border: '1px solid var(--border)',
                          background: 'var(--bg-elevated)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                          <FileText size={16} style={{ color: 'var(--indigo-400)', flexShrink: 0 }} />
                          <div>
                            <strong style={{ display: 'block', fontSize: 14, color: 'var(--text-primary)' }}>{mat.title}</strong>
                            <small style={{ color: 'var(--text-muted)' }}>
                              {mat.fileName} {mat.wordCount ? `· ${mat.wordCount} words` : ''}
                            </small>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <button
                            type="button"
                            className="foundation-secondary"
                            onClick={() => toggleMaterialProgress(mat.id, !mat.completed)}
                          >
                            {mat.completed ? <CheckCircle2 size={14} style={{ color: 'var(--emerald-400)' }} /> : <Circle size={14} />}
                            {mat.completed ? 'Studied' : 'Mark studied'}
                          </button>
                          <button
                            type="button"
                            className="foundation-primary"
                            onClick={() => setReaderMaterial(mat)}
                          >
                            <Volume2 size={14} /> Read Aloud
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* Tab 3: Assessments (Assignments + File Upload) */}
      {tab === 'assessments' && (
        <section className="foundation-panel" style={{ overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
            <strong style={{ fontSize: 14 }}>Course Assignments</strong>
            <button type="button" className="foundation-primary" onClick={() => setAssignmentModalOpen(true)}>
              <Plus size={14} /> Create assignment
            </button>
          </div>
          <div className="institution-table-head" style={{ gridTemplateColumns: '2fr 1fr 90px 110px 140px' }}>
            <span>Assignment</span>
            <span>Due Date</span>
            <span>Max Marks</span>
            <span>Late Work</span>
            <span>Action</span>
          </div>
          {assignments.map((asg) => (
            <article className="institution-row" key={asg.id} style={{ gridTemplateColumns: '2fr 1fr 90px 110px 140px' }}>
              <div className="institution-name">
                <span><BookOpen size={16} /></span>
                <div>
                  <strong>{asg.title}</strong>
                  <small>
                    {asg.mySubmission
                      ? `Submitted v${asg.mySubmission.version}${asg.mySubmission.fileName ? ` · ${asg.mySubmission.fileName}` : ''}`
                      : `${asg.submissionCount} submissions`}
                  </small>
                </div>
              </div>
              <span>{new Date(asg.deadlineAt).toLocaleDateString()}</span>
              <span>{asg.maxScore}</span>
              <span>{asg.allowLateWork ? 'Allowed' : 'No late work'}</span>
              <div>
                <button type="button" className="foundation-secondary" onClick={() => setSubmitTarget(asg)}>
                  <Paperclip size={13} /> {asg.mySubmission ? 'Resubmit' : 'Submit'}
                </button>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Tab 4: Quizzes */}
      {tab === 'quizzes' && (
        <section className="foundation-panel" style={{ padding: 16, display: 'grid', gap: 12 }}>
          {activeQuiz ? (
            <div style={{ display: 'grid', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                <div>
                  <p style={{ margin: '0 0 4px', color: 'var(--text-muted)', fontSize: 12 }}>Assessment in progress</p>
                  <h2 style={{ margin: 0, fontSize: 18 }}>{activeQuiz.title}</h2>
                </div>
                <button type="button" className="foundation-secondary" onClick={() => { setActiveQuiz(null); setQuizScore(null); }}>Exit quiz</button>
              </div>
              {quizScore !== null ? (
                <div style={{ border: '1px solid var(--status-success-bg)', background: 'var(--status-success-bg)', borderRadius: 12, padding: 20 }}>
                  <Trophy size={22} style={{ color: 'var(--status-success-fg)' }} />
                  <h3 style={{ margin: '8px 0 4px' }}>Submitted</h3>
                  <strong style={{ color: 'var(--status-success-fg)' }}>Score: {quizScore} points</strong>
                </div>
              ) : activeQuiz.questions.map((question, index) => (
                <fieldset key={question.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 16, display: 'grid', gap: 8 }}>
                  <legend style={{ padding: '0 8px', fontSize: 13, color: 'var(--text-muted)' }}>Question {index + 1} · {question.points} points</legend>
                  <strong>{question.prompt}</strong>
                  {question.options.map((option) => (
                    <label key={option} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                      <input
                        type={question.questionType === 'multiple_choice' ? 'checkbox' : 'radio'}
                        name={question.id}
                        checked={(quizAnswers[question.id] ?? []).includes(option)}
                        onChange={(event) => {
                          setQuizAnswers((answers) => {
                            const current = answers[question.id] ?? [];
                            if (question.questionType === 'multiple_choice') {
                              return { ...answers, [question.id]: event.target.checked ? [...current, option] : current.filter((value) => value !== option) };
                            }
                            return { ...answers, [question.id]: [option] };
                          });
                        }}
                      />
                      {option}
                    </label>
                  ))}
                </fieldset>
              ))}
              {quizScore === null && (
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="button" className="foundation-primary" onClick={submitQuiz}>Submit quiz</button>
                </div>
              )}
            </div>
          ) : (
            quizzes.map((quiz) => (
              <article key={quiz.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', border: '1px solid var(--border)', borderRadius: 12, padding: 14 }}>
                <div>
                  <strong style={{ display: 'block' }}>{quiz.title}</strong>
                  <small style={{ color: 'var(--text-muted)' }}>{quiz.timeLimitMin} minutes · {quiz.maxAttempts} attempt(s)</small>
                </div>
                <button type="button" className="foundation-primary" onClick={() => startQuiz(quiz)}>Start quiz</button>
              </article>
            ))
          )}
        </section>
      )}

      {/* Tab 5: Private Notes */}
      {tab === 'notes' && (
        <section style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 0.8fr) minmax(320px, 1.2fr)', gap: 16 }}>
          <form className="foundation-panel" onSubmit={handleSaveNote} style={{ padding: 16, display: 'grid', gap: 10, alignContent: 'start' }}>
            <h2 style={{ margin: 0, fontSize: 15 }}>Add private note</h2>
            <input name="title" required placeholder="Note title" style={{ height: 38, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 12px' }} />
            <textarea name="content" required placeholder="Capture key ideas or questions..." style={{ minHeight: 150, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: 12, resize: 'vertical' }} />
            <button type="submit" className="foundation-primary"><StickyNote size={14} /> Save note</button>
          </form>
          <div className="foundation-panel" style={{ padding: 16, display: 'grid', gap: 10 }}>
            {notes.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No private notes yet.</p>
            ) : notes.map((note) => (
              <article key={note.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{note.title}</strong>
                  <small style={{ color: 'var(--text-muted)' }}>{new Date(note.updatedAt).toLocaleDateString()}</small>
                </div>
                <p style={{ margin: '8px 0 0', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', fontSize: 13 }}>{note.content}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Tab 6: Announcements */}
      {tab === 'announcements' && (
        <section style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 0.8fr) minmax(320px, 1.2fr)', gap: 16 }}>
          <form className="foundation-panel" onSubmit={handlePostAnnouncement} style={{ padding: 16, display: 'grid', gap: 10, alignContent: 'start' }}>
            <h2 style={{ margin: 0, fontSize: 15 }}>Publish announcement</h2>
            <input name="title" required placeholder="Announcement title" style={{ height: 38, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 12px' }} />
            <textarea name="body" required placeholder="Write an update for the course..." style={{ minHeight: 120, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: 12, resize: 'vertical' }} />
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input name="pinned" type="checkbox" /> Pin to the top
            </label>
            <button type="submit" className="foundation-primary"><Megaphone size={14} /> Publish</button>
          </form>
          <div className="foundation-panel" style={{ padding: 16, display: 'grid', gap: 10 }}>
            {announcements.map((announcement) => (
              <article key={announcement.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{announcement.pinned ? 'Pinned · ' : ''}{announcement.title}</strong>
                  <small style={{ color: 'var(--text-muted)' }}>{new Date(announcement.createdAt).toLocaleDateString()}</small>
                </div>
                <p style={{ margin: '8px 0 0', color: 'var(--text-secondary)', fontSize: 13 }}>{announcement.body}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Tab 7: Questions & Discussion */}
      {tab === 'discussions' && (
        <section style={{ display: 'grid', gap: 16 }}>
          <form className="foundation-panel" onSubmit={handlePostDiscussion} style={{ padding: 16, display: 'grid', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15 }}>Ask a question or start a discussion</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 10 }}>
              <input
                name="title"
                required
                placeholder="Question or discussion topic"
                style={{ height: 38, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 12px' }}
              />
              <select
                name="moduleId"
                aria-label="Related module"
                style={{ height: 38, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 10px' }}
              >
                <option value="">General course topic</option>
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>Week {m.weekNumber}: {m.title}</option>
                ))}
              </select>
            </div>
            <textarea
              name="body"
              required
              placeholder="Write your question or comment for instructors and classmates..."
              style={{ minHeight: 80, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: 10 }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="foundation-primary">
                <Send size={14} /> Post question
              </button>
            </div>
          </form>

          <div className="foundation-panel" style={{ padding: 16, display: 'grid', gap: 12 }}>
            {discussions.map((d) => (
              <article key={d.id} style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border)', display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 14, color: 'var(--text-primary)' }}>
                    <MessageSquare size={14} style={{ verticalAlign: 'middle', marginRight: 6, color: 'var(--indigo-400)' }} />
                    {d.title}
                  </strong>
                  <span className="badge badge-muted">{d.authorName} · {d.authorRole}</span>
                </div>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>{d.body}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Modal: Add Syllabus Module */}
      {moduleModalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setModuleModalOpen(false)}>
          <form className="foundation-modal" onSubmit={handleAddModule} onMouseDown={(e) => e.stopPropagation()}>
            <header>
              <div><p>Syllabus builder</p><h2>Add course module</h2></div>
              <button type="button" onClick={() => setModuleModalOpen(false)} aria-label="Close"><X size={18} /></button>
            </header>
            <div className="modal-fields">
              <label><span>Module title</span><input name="title" required placeholder="e.g., Graph Algorithms" /></label>
              <label><span>Week number</span><input name="weekNumber" type="number" min="1" max="52" defaultValue={modules.length + 1} required /></label>
            </div>
            <label><span>Topics (comma-separated)</span><input name="topics" placeholder="BFS, DFS, Shortest Path" /></label>
            <label>
              <span>Visibility</span>
              <select name="status" defaultValue="PUBLISHED">
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
              </select>
            </label>
            <footer>
              <button type="button" className="foundation-secondary" onClick={() => setModuleModalOpen(false)}>Cancel</button>
              <button type="submit" className="foundation-primary">Save module</button>
            </footer>
          </form>
        </div>
      )}

      {/* Modal: Upload Material (PDF, DOCX, TXT) */}
      {uploadModalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setUploadModalOpen(false)}>
          <form className="foundation-modal" onSubmit={handleUploadMaterial} onMouseDown={(e) => e.stopPropagation()}>
            <header>
              <div><p>Learning material repository</p><h2>Upload document for Read Aloud</h2></div>
              <button type="button" onClick={() => setUploadModalOpen(false)} aria-label="Close"><X size={18} /></button>
            </header>
            <label>
              <span>Target module</span>
              <select name="moduleId" value={uploadModuleId} onChange={(e) => setUploadModuleId(e.target.value)}>
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>Week {m.weekNumber}: {m.title}</option>
                ))}
              </select>
            </label>
            <label><span>Material title</span><input name="title" required placeholder="e.g., Week 2 Lecture Notes" /></label>
            <label>
              <span>Document file (PDF, DOCX, TXT)</span>
              <input name="file" type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" />
            </label>
            <label>
              <span>Or paste text directly</span>
              <textarea
                name="plainText"
                placeholder="Optional: paste lecture text directly if not uploading a file"
                style={{ minHeight: 80, resize: 'vertical', padding: 10, border: '1px solid var(--border-medium)', borderRadius: 10, background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
              />
            </label>
            <footer>
              <button type="button" className="foundation-secondary" onClick={() => setUploadModalOpen(false)}>Cancel</button>
              <button type="submit" className="foundation-primary" disabled={uploading}>
                <Upload size={14} /> {uploading ? 'Extracting text...' : 'Upload & extract text'}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Modal: Create Assignment */}
      {assignmentModalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setAssignmentModalOpen(false)}>
          <form className="foundation-modal" onSubmit={handleCreateAssignment} onMouseDown={(e) => e.stopPropagation()}>
            <header>
              <div><p>Assignment engine</p><h2>Create assignment</h2></div>
              <button type="button" onClick={() => setAssignmentModalOpen(false)} aria-label="Close"><X size={18} /></button>
            </header>
            <label><span>Title</span><input name="title" required placeholder="Assignment title" /></label>
            <div className="modal-fields">
              <label><span>Max marks</span><input name="maxScore" type="number" min="1" defaultValue="20" required /></label>
              <label><span>Due date</span><input name="deadlineAt" type="datetime-local" defaultValue="2026-12-30T23:59" required /></label>
            </div>
            <label>
              <span>Instructions</span>
              <textarea name="instructions" required placeholder="Task description and rubric" style={{ minHeight: 80, padding: 10, border: '1px solid var(--border-medium)', borderRadius: 10, background: 'var(--bg-elevated)', color: 'var(--text-primary)' }} />
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input name="allowLateWork" type="checkbox" defaultChecked />
              <span>Allow late submissions</span>
            </label>
            <footer>
              <button type="button" className="foundation-secondary" onClick={() => setAssignmentModalOpen(false)}>Cancel</button>
              <button type="submit" className="foundation-primary">Publish assignment</button>
            </footer>
          </form>
        </div>
      )}

      {/* Modal: Student Assignment Submission */}
      {submitTarget && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setSubmitTarget(null)}>
          <form className="foundation-modal" onSubmit={handleSubmitAssignment} onMouseDown={(e) => e.stopPropagation()}>
            <header>
              <div><p>Student submission</p><h2>{submitTarget.title}</h2></div>
              <button type="button" onClick={() => setSubmitTarget(null)} aria-label="Close"><X size={18} /></button>
            </header>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>{submitTarget.instructions}</p>
            <label>
              <span>Submission notes / answer</span>
              <textarea name="textContent" required placeholder="Write your answer or summary of attached work" style={{ minHeight: 90, padding: 10, border: '1px solid var(--border-medium)', borderRadius: 10, background: 'var(--bg-elevated)', color: 'var(--text-primary)' }} />
            </label>
            <label>
              <span>Attach file (PDF, DOCX, ZIP, TXT)</span>
              <input name="file" type="file" />
            </label>
            <footer>
              <button type="button" className="foundation-secondary" onClick={() => setSubmitTarget(null)}>Cancel</button>
              <button type="submit" className="foundation-primary"><Send size={14} /> Submit work</button>
            </footer>
          </form>
        </div>
      )}

      {/* Distraction-free Read Aloud Document Reader */}
      <ReadAloudReader
        material={readerMaterial}
        onClose={() => setReaderMaterial(null)}
        onToggleProgress={toggleMaterialProgress}
      />
    </main>
  );
}
