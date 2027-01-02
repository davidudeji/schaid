import { useEffect, useState } from 'react';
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
import { useAuth } from '../../lib/auth';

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
  authorUserId?: string;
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

interface CognitiveNode {
  id: string;
  orderIndex: number;
  title: string;
  content: string;
  estimatedMinutes: number;
  priorityWeight: 1 | 2 | 3;
  completed: boolean;
}

interface CognitiveCard {
  id: string;
  nodeId: string;
  question: string;
  answer: string;
  due: string;
  stability: number;
  difficulty: number;
  state: number;
  reps: number;
  lapses: number;
}

interface CognitiveRoadmap {
  id: string;
  materialId: string;
  title: string;
  targetDeadline: string;
  dailyBudgetMinutes: number;
  maxCapacityMinutes: number;
  status: 'ON_TRACK' | 'REBALANCED' | 'TRIAGE_OUT_OF_TIME';
  nodes: CognitiveNode[];
  cards: CognitiveCard[];
}

interface DailyPlan {
  mode: 'ON_TRACK' | 'REBALANCED' | 'TRIAGE_OUT_OF_TIME';
  daysRemaining: number;
  requiredDailyMinutes: number;
  dueReviewMinutes: number;
  todaysNodes: CognitiveNode[];
  deferredLowYieldNodes: CognitiveNode[];
  message: string;
}

interface LearningClass {
  id: string;
  section: string;
  course?: {
    id: string;
    code: string;
    title: string;
    credits: number;
    gradeLevel?: string;
    departmentId?: string;
  };
  semester?: { name: string };
}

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
  const { permissions, user } = useAuth();
  const canManageLearning = permissions.includes('lms.manage');
  const requestedCourseCode = searchParams.get('course') ?? '';
  const [classes, setClasses] = useState<LearningClass[]>([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [tab, setTab] = useState<'info' | 'syllabus' | 'study' | 'assessments' | 'quizzes' | 'notes' | 'announcements' | 'discussions'>('syllabus');

  const [modules, setModules] = useState<SyllabusModule[]>([]);
  const [materials, setMaterials] = useState<CourseMaterialItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [discussions, setDiscussions] = useState<DiscussionItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [roadmaps, setRoadmaps] = useState<CognitiveRoadmap[]>([]);
  const [selectedRoadmapId, setSelectedRoadmapId] = useState('');
  const [dailyPlan, setDailyPlan] = useState<DailyPlan | null>(null);
  const [recallCard, setRecallCard] = useState<CognitiveCard | null>(null);
  const [recallAnswerVisible, setRecallAnswerVisible] = useState(false);
  const [roadmapModalOpen, setRoadmapModalOpen] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<QuizItem | null>(null);
  const [activeQuizAttemptId, setActiveQuizAttemptId] = useState('');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string[]>>({});
  const [quizScore, setQuizScore] = useState<number | null>(null);

  const [readerMaterial, setReaderMaterial] = useState<ReaderMaterial | null>(null);
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadModuleId, setUploadModuleId] = useState('');
  const [assignmentModalOpen, setAssignmentModalOpen] = useState(false);
  const [submitTarget, setSubmitTarget] = useState<AssignmentItem | null>(null);
  const [notice, setNotice] = useState('');
  const [courseLoading, setCourseLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!getStoredToken()) {
      setNotice('Sign in to load course content.');
      return;
    }
    let cancelled = false;
    setClasses([]);
    setSelectedClassId('');
    apiFetch<{ items: LearningClass[] }>('/admin/classes')
      .then(({ items }) => {
        if (cancelled) return;
        const availableClasses = items.filter((item) => item.course);
        setClasses(availableClasses);
        const selectedClass = availableClasses.find((item) => item.course?.code === requestedCourseCode)
          ?? availableClasses[0];
        setSelectedClassId(selectedClass?.id ?? '');
        setNotice(selectedClass ? '' : 'No classes are available yet.');
      })
      .catch((error) => {
        if (!cancelled) {
          setNotice(error instanceof ApiClientError ? error.message : 'Unable to load classes.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [requestedCourseCode]);

  const selectedClass = classes.find((item) => item.id === selectedClassId);
  const currentCourse = selectedClass?.course;

  useEffect(() => {
    setModules([]);
    setMaterials([]);
    setAssignments([]);
    setDiscussions([]);
    setNotes([]);
    setQuizzes([]);
    setAnnouncements([]);
    setRoadmaps([]);
    setSelectedRoadmapId('');
    setDailyPlan(null);
    if (!selectedClassId || !getStoredToken()) return;
    setCourseLoading(true);
    let cancelled = false;
    Promise.allSettled([
      apiFetch<{ items: Array<{ id: string; title: string; weekNumber?: number; topics?: string[]; status: 'PUBLISHED' | 'DRAFT' }> }>(`/lms/classes/${selectedClassId}/modules`),
      apiFetch<{ items: CourseMaterialItem[] }>(`/lms/classes/${selectedClassId}/materials`),
      apiFetch<{ items: AssignmentItem[] }>(`/lms/classes/${selectedClassId}/assignments`),
      apiFetch<{ items: DiscussionItem[] }>(`/lms/classes/${selectedClassId}/discussions`),
      apiFetch<{ items: NoteItem[] }>(`/lms/classes/${selectedClassId}/notes`),
      apiFetch<{ items: QuizItem[] }>(`/lms/classes/${selectedClassId}/quizzes`),
      apiFetch<{ items: AnnouncementItem[] }>(`/lms/classes/${selectedClassId}/announcements`),
      apiFetch<{ items: CognitiveRoadmap[] }>(`/lms/classes/${selectedClassId}/roadmaps`),
    ]).then(([modsRes, matsRes, asgRes, discRes, notesRes, quizzesRes, announcementsRes, roadmapsRes]) => {
      if (cancelled) return;
      setModules(modsRes.status === 'fulfilled'
        ? modsRes.value.items.map((module, index) => ({
            id: module.id,
            title: module.title,
            weekNumber: module.weekNumber ?? index + 1,
            topics: module.topics ?? [],
            status: module.status,
          }))
        : []);
      setMaterials(matsRes.status === 'fulfilled' ? matsRes.value.items : []);
      setAssignments(asgRes.status === 'fulfilled'
        ? asgRes.value.items.map((assignment) => ({ ...assignment, submissionCount: assignment.submissionCount ?? 0 }))
        : []);
      setDiscussions(discRes.status === 'fulfilled' ? discRes.value.items : []);
      setNotes(notesRes.status === 'fulfilled' ? notesRes.value.items : []);
      setQuizzes(quizzesRes.status === 'fulfilled' ? quizzesRes.value.items : []);
      setAnnouncements(announcementsRes.status === 'fulfilled' ? announcementsRes.value.items : []);
      if (roadmapsRes.status === 'fulfilled') {
        setRoadmaps(roadmapsRes.value.items);
        setSelectedRoadmapId(roadmapsRes.value.items[0]?.id ?? '');
      }

      const failedRequest = [modsRes, matsRes, asgRes, discRes, notesRes, quizzesRes, announcementsRes, roadmapsRes]
        .find((result) => result.status === 'rejected');
      if (failedRequest?.status === 'rejected') {
        setNotice(failedRequest.reason instanceof ApiClientError
          ? failedRequest.reason.message
          : 'Unable to load course content.');
      }
      setCourseLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedClassId]);

  useEffect(() => {
    if (selectedRoadmapId) void loadDailyPlan(selectedRoadmapId);
  }, [selectedRoadmapId]);

  const studiedCount = materials.filter((m) => m.completed).length;
  const progressPercent = materials.length > 0 ? Math.round((studiedCount / materials.length) * 100) : 0;

  async function loadDailyPlan(roadmapId: string) {
    if (!roadmapId) {
      setDailyPlan(null);
      return;
    }
    try {
      const result = await apiFetch<{ plan: DailyPlan }>(`/lms/roadmaps/${roadmapId}/daily`);
      setDailyPlan(result.plan);
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to load today’s study plan.');
    }
  }

  async function createRoadmap(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const materialId = String(form.get('materialId') ?? '');
    const targetDeadline = String(form.get('targetDeadline') ?? '');
    if (!materialId || !targetDeadline) return;
    try {
      const result = await apiFetch<{ roadmap: CognitiveRoadmap }>(`/lms/materials/${materialId}/roadmap`, {
        method: 'POST',
        body: JSON.stringify({
          targetDeadline: new Date(targetDeadline).toISOString(),
          dailyBudgetMinutes: Number(form.get('dailyBudgetMinutes') ?? 30),
          maxCapacityMinutes: Number(form.get('maxCapacityMinutes') ?? 90),
        }),
      });
      setRoadmaps((list) => {
        const existing = list.find((item) => item.id === result.roadmap.id);
        return existing
          ? list.map((item) => item.id === result.roadmap.id ? result.roadmap : item)
          : [result.roadmap, ...list];
      });
      setSelectedRoadmapId(result.roadmap.id);
      await loadDailyPlan(result.roadmap.id);
      setRoadmapModalOpen(false);
      setNotice(`Study roadmap created for "${result.roadmap.title}".`);
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to create study roadmap.');
    }
  }

  async function completeRoadmapNode(node: CognitiveNode, completed: boolean) {
    try {
      await apiFetch(`/lms/roadmap-nodes/${node.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ completed }),
      });
      setRoadmaps((list) => list.map((roadmap) => ({
        ...roadmap,
        nodes: roadmap.nodes.map((item) => item.id === node.id ? { ...item, completed } : item),
      })));
      if (selectedRoadmapId) await loadDailyPlan(selectedRoadmapId);
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to update roadmap progress.');
    }
  }

  async function startRecall(roadmap: CognitiveRoadmap) {
    const dueCard = roadmap.cards.find((card) => Date.parse(card.due) <= Date.now())
      ?? roadmap.cards[0];
    setRecallCard(dueCard ?? null);
    setRecallAnswerVisible(false);
  }

  async function rateRecallCard(rating: 1 | 2 | 3 | 4) {
    if (!recallCard) return;
    try {
      const result = await apiFetch<{ card: CognitiveCard }>(`/lms/reviews/${recallCard.id}`, {
        method: 'POST',
        body: JSON.stringify({ rating }),
      });
      setRoadmaps((list) => list.map((roadmap) => ({
        ...roadmap,
        cards: roadmap.cards.map((card) => card.id === result.card.id ? result.card : card),
      })));
      setRecallAnswerVisible(false);
      const roadmap = roadmaps.find((item) => item.cards.some((card) => card.id === recallCard.id));
      const nextCard = roadmap?.cards.find((card) => card.id !== recallCard.id && Date.parse(card.due) <= Date.now())
        ?? roadmap?.cards.find((card) => card.id !== recallCard.id)
        ?? null;
      setRecallCard(nextCard);
      if (selectedRoadmapId) await loadDailyPlan(selectedRoadmapId);
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to save recall rating.');
    }
  }

  async function toggleMaterialProgress(materialId: string, completed: boolean) {
    try {
      await apiFetch(`/lms/materials/${materialId}/progress`, {
        method: 'POST',
        body: JSON.stringify({ completed }),
      });
      setMaterials((list) => list.map((material) => (material.id === materialId ? { ...material, completed } : material)));
      if (readerMaterial?.id === materialId) {
        setReaderMaterial((previous) => (previous ? { ...previous, completed } : null));
      }
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to update material progress.');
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

    if (!selectedClassId) return;
    try {
      const res = await apiFetch<{ module: { id: string; title: string; weekNumber?: number; topics?: string[]; status: 'PUBLISHED' | 'DRAFT' } }>(
        `/lms/classes/${selectedClassId}/modules`,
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
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to add module.');
    }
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
    if (!selectedClassId || !getStoredToken()) {
      setNotice('Select an available class and sign in before uploading materials.');
      return;
    }

    setUploading(true);
    try {
      const fileName = fileInput && fileInput.size > 0 ? fileInput.name : `${title.toLowerCase().replace(/\s+/g, '-')}.txt`;
      const mimeType = fileInput && fileInput.size > 0 ? (fileInput.type || 'application/octet-stream') : 'text/plain';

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
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to upload material.');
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

    if (!selectedClassId) return;
    try {
      const res = await apiFetch<{ assignment: AssignmentItem }>(`/lms/classes/${selectedClassId}/assignments`, {
        method: 'POST',
        body: JSON.stringify({ title, instructions, maxScore, deadlineAt, allowLateWork, status: 'PUBLISHED' }),
      });
      setAssignments((list) => [...list, { ...res.assignment, submissionCount: 0 }]);
      setNotice(`Assignment "${title}" published.`);
      setAssignmentModalOpen(false);
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to create assignment.');
    }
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

    try {
      await apiFetch(`/lms/assignments/${submitTarget.id}/submissions`, {
        method: 'POST',
        body: JSON.stringify({ textContent, fileName, mimeType, sizeBytes }),
      });
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to submit assignment.');
      return;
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

    if (!selectedClassId) return;
    try {
      const res = await apiFetch<{ discussion: DiscussionItem }>(`/lms/classes/${selectedClassId}/discussions`, {
        method: 'POST',
        body: JSON.stringify({ title, body, moduleId }),
      });
      setDiscussions((list) => [res.discussion, ...list]);
      formEl.reset();
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to post discussion.');
    }
  }

  async function deleteDiscussion(discussion: DiscussionItem) {
    if (!window.confirm(`Delete discussion "${discussion.title}"?`)) return;
    try {
      await apiFetch(`/lms/discussions/${discussion.id}`, { method: 'DELETE' });
      setDiscussions((list) => list.filter((item) => item.id !== discussion.id));
      setNotice('Discussion deleted.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to delete discussion.');
    }
  }

  async function handleSaveNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const content = String(form.get('content') ?? '').trim();
    if (!title || !content) return;

    if (!selectedClassId) return;
    try {
      const res = await apiFetch<{ note: NoteItem }>(`/lms/classes/${selectedClassId}/notes`, {
        method: 'POST',
        body: JSON.stringify({ title, content }),
      });
      setNotes((list) => [res.note, ...list]);
      setNotice('Private note saved.');
      event.currentTarget.reset();
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to save note.');
    }
  }

  async function editNote(note: NoteItem) {
    const title = window.prompt('Edit note title', note.title)?.trim();
    if (!title) return;
    const content = window.prompt('Edit note content', note.content)?.trim();
    if (!content) return;
    try {
      const result = await apiFetch<{ note: NoteItem }>(`/lms/notes/${note.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title, content }),
      });
      setNotes((list) => list.map((item) => item.id === note.id ? result.note : item));
      setNotice('Private note updated.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to update note.');
    }
  }

  async function deleteNote(note: NoteItem) {
    if (!window.confirm(`Delete private note "${note.title}"?`)) return;
    try {
      await apiFetch(`/lms/notes/${note.id}`, { method: 'DELETE' });
      setNotes((list) => list.filter((item) => item.id !== note.id));
      setNotice('Private note deleted.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to delete note.');
    }
  }

  async function startQuiz(quiz: QuizItem) {
    setQuizScore(null);
    setQuizAnswers({});
    try {
      const started = await apiFetch<{ attempt: { id: string } }>(`/lms/quizzes/${quiz.id}/attempts`, {
        method: 'POST',
      });
      setActiveQuizAttemptId(started.attempt.id);
      setActiveQuiz(quiz);
      setNotice('');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to start quiz.');
    }
  }

  async function saveQuizAnswers(nextAnswers: Record<string, string[]>) {
    if (!activeQuizAttemptId) return;
    try {
      await apiFetch(`/lms/attempts/${activeQuizAttemptId}/answers`, {
        method: 'PUT',
        body: JSON.stringify({ answers: nextAnswers }),
      });
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to save quiz answers.');
    }
  }

  async function submitQuiz() {
    if (!activeQuiz) return;
    try {
      if (!activeQuizAttemptId) throw new Error('No active quiz attempt');
      await apiFetch(`/lms/attempts/${activeQuizAttemptId}/answers`, {
        method: 'PUT',
        body: JSON.stringify({ answers: quizAnswers }),
      });
      const submitted = await apiFetch<{ attempt: { score: number } }>(`/lms/attempts/${activeQuizAttemptId}/submit`, {
        method: 'POST',
      });
      setQuizScore(submitted.attempt.score);
      setActiveQuizAttemptId('');
      setNotice(`Quiz submitted. Score: ${submitted.attempt.score}`);
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to submit quiz.');
    }
  }

  async function handlePostAnnouncement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const body = String(form.get('body') ?? '').trim();
    if (!title || !body) return;

    if (!selectedClassId) return;
    try {
      const res = await apiFetch<{ announcement: AnnouncementItem }>(`/lms/classes/${selectedClassId}/announcements`, {
        method: 'POST',
        body: JSON.stringify({ title, body, pinned: form.get('pinned') === 'on' }),
      });
      setAnnouncements((list) => [res.announcement, ...list]);
      setNotice('Course announcement published.');
      event.currentTarget.reset();
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to publish announcement.');
    }
  }

  return (
    <main className="foundation-page course-workspace">
      <header className="course-hero">
        <div className="course-hero-copy">
          <div className="course-hero-kicker">
            <span>{currentCourse?.code ?? 'Course workspace'}</span>
            <span>{selectedClass?.section ?? 'No class selected'}</span>
            <span>{selectedClass?.semester?.name ?? ''}</span>
          </div>
          <h1>{currentCourse?.title ?? 'Learning'}</h1>
          <p>
            {currentCourse
              ? `Structured modules, course materials, assessments, and progress for ${currentCourse.code}.`
              : 'Course materials and learning activities will appear here when classes are available.'}
          </p>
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
              value={selectedClassId}
              disabled={classes.length === 0}
              onChange={(e) => {
                const nextClass = classes.find((item) => item.id === e.target.value);
                setSelectedClassId(nextClass?.id ?? '');
                if (nextClass?.course) setSearchParams({ course: nextClass.course.code });
              }}
            >
              {classes.length === 0 && <option value="">No classes available</option>}
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.course?.code} · {item.course?.title} — {item.section}
                </option>
              ))}
            </select>
            {canManageLearning && <button
              className="foundation-secondary"
              type="button"
              disabled={!selectedClass}
              onClick={() => {
                setUploadModuleId(modules[0]?.id ?? '');
                setUploadModalOpen(true);
              }}
            >
              <Upload size={15} /> Upload material
            </button>}
            {canManageLearning && <button className="foundation-primary" type="button" disabled={!selectedClass} onClick={() => setModuleModalOpen(true)}>
              <Plus size={15} /> Add module
            </button>}
          </div>
        </div>
      </header>

      <nav className="course-tabs" aria-label="Course workspace sections">
        {([
          ['info', 'Course Info'],
          ['syllabus', 'Syllabus & Materials'],
          ['study', 'Study Plan'],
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

      {courseLoading && (
        <div className="auth-notice" role="status">Loading course content…</div>
      )}

      {!selectedClass && (
        <section className="foundation-panel" style={{ padding: 24, textAlign: 'center' }}>
          <h2 style={{ margin: '0 0 8px' }}>No classes available</h2>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            Course materials, assignments, and discussions will appear here after a class is created and connected to this account.
          </p>
        </section>
      )}

      {/* Tab 1: Course Info */}
      {tab === 'info' && (
        <section className="foundation-panel" style={{ padding: 20, display: 'grid', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
              <small style={{ color: 'var(--text-muted)' }}>Course Code</small>
              <strong style={{ display: 'block', fontSize: 18, marginTop: 4 }}>{currentCourse?.code ?? '—'}</strong>
            </div>
            <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
              <small style={{ color: 'var(--text-muted)' }}>Department</small>
              <strong style={{ display: 'block', fontSize: 16, marginTop: 4 }}>{currentCourse?.departmentId ?? '—'}</strong>
            </div>
            <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
              <small style={{ color: 'var(--text-muted)' }}>Credits & Semester</small>
              <strong style={{ display: 'block', fontSize: 16, marginTop: 4 }}>
                {currentCourse?.credits ?? '—'} Credits · {selectedClass?.semester?.name ?? '—'}
              </strong>
            </div>
            <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--border)' }}>
              <small style={{ color: 'var(--text-muted)' }}>Instructor</small>
              <strong style={{ display: 'block', fontSize: 16, marginTop: 4 }}>—</strong>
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
                  {canManageLearning && <button
                    type="button"
                    className="foundation-secondary"
                    onClick={() => {
                      setUploadModuleId(mod.id);
                      setUploadModalOpen(true);
                    }}
                  >
                    <Upload size={14} /> Add material
                  </button>}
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
          {modules.length === 0 && (
            <div className="foundation-panel" style={{ padding: 18, color: 'var(--text-muted)' }}>
              No syllabus modules are available for this class yet.
            </div>
          )}
        </section>
      )}

      {/* Tab 3: Adaptive Study Plan & Active Recall */}
      {tab === 'study' && (
        <section style={{ display: 'grid', gap: 14 }}>
          <div className="foundation-panel" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <p className="overview-eyebrow">Cognitive study workspace</p>
              <h2 style={{ margin: '4px 0 0', fontSize: 16 }}>Adaptive roadmap & active recall</h2>
            </div>
            <button type="button" className="foundation-primary" disabled={!selectedClass || materials.length === 0} onClick={() => setRoadmapModalOpen(true)}>
              <Plus size={14} /> Create study roadmap
            </button>
          </div>

          {roadmaps.length === 0 ? (
            <div className="foundation-panel" style={{ padding: 18, color: 'var(--text-muted)', fontSize: 13 }}>
              Create a roadmap from an uploaded PDF, DOCX, or TXT material to generate prioritized study sections and recall cards.
            </div>
          ) : (
            <>
              <div className="foundation-panel" style={{ padding: 16, display: 'grid', gap: 12 }}>
                <label style={{ display: 'grid', gap: 7 }}>
                  <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>Study roadmap</span>
                  <select value={selectedRoadmapId} onChange={(event) => setSelectedRoadmapId(event.target.value)} style={{ height: 40, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 10px' }}>
                    {roadmaps.map((roadmap) => <option key={roadmap.id} value={roadmap.id}>{roadmap.title}</option>)}
                  </select>
                </label>
                {dailyPlan && (
                  <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, display: 'grid', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                      <strong>{dailyPlan.mode === 'TRIAGE_OUT_OF_TIME' ? 'High-yield triage' : dailyPlan.mode === 'REBALANCED' ? 'Pace rebalanced' : 'On track'}</strong>
                      <span className="status-badge status-pending">{dailyPlan.daysRemaining} day(s) left</span>
                    </div>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13 }}>{dailyPlan.message}</p>
                    <small style={{ color: 'var(--text-muted)' }}>{dailyPlan.requiredDailyMinutes} min/day · {dailyPlan.dueReviewMinutes} min of recall reviews</small>
                  </div>
                )}
              </div>

              {roadmaps.filter((roadmap) => roadmap.id === selectedRoadmapId).map((roadmap) => (
                <div key={roadmap.id} style={{ display: 'grid', gap: 12 }}>
                  <div className="foundation-panel" style={{ padding: 16, display: 'grid', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                      <strong>Today’s study sections</strong>
                      <button type="button" className="foundation-secondary" onClick={() => startRecall(roadmap)}>Test recall</button>
                    </div>
                    {(dailyPlan?.todaysNodes.length ?? 0) === 0 ? (
                      <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No study sections remain for today.</p>
                    ) : (dailyPlan?.todaysNodes ?? []).map((node) => (
                      <article key={node.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                        <div>
                          <strong style={{ fontSize: 13 }}>{node.title}</strong>
                          <p style={{ margin: '5px 0 0', color: 'var(--text-muted)', fontSize: 12 }}>{node.estimatedMinutes} min · Priority {node.priorityWeight}</p>
                        </div>
                        <button type="button" className="foundation-secondary" onClick={() => completeRoadmapNode(node, !roadmap.nodes.find((item) => item.id === node.id)?.completed)}>
                          {roadmap.nodes.find((item) => item.id === node.id)?.completed ? <CheckCircle2 size={14} /> : <Circle size={14} />}
                          {roadmap.nodes.find((item) => item.id === node.id)?.completed ? 'Completed' : 'Mark complete'}
                        </button>
                      </article>
                    ))}
                  </div>
                  {dailyPlan && dailyPlan.deferredLowYieldNodes.length > 0 && (
                    <div className="foundation-panel" style={{ padding: 16 }}>
                      <strong style={{ display: 'block', marginBottom: 8 }}>Deferred for triage</strong>
                      <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>{dailyPlan.deferredLowYieldNodes.map((node) => node.title).join(' · ')}</p>
                    </div>
                  )}
                </div>
              ))}

              {recallCard && (
                <div className="foundation-panel" style={{ padding: 16, display: 'grid', gap: 12, border: '1px solid var(--indigo-400)' }}>
                  <p style={{ margin: 0, color: 'var(--indigo-400)', fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>Active recall</p>
                  <strong>{recallCard.question}</strong>
                  {!recallAnswerVisible ? (
                    <button type="button" className="foundation-primary" onClick={() => setRecallAnswerVisible(true)}>Show answer</button>
                  ) : (
                    <>
                      <div style={{ padding: 12, borderRadius: 10, background: 'var(--bg-elevated)', color: 'var(--text-secondary)', fontSize: 13 }}>{recallCard.answer}</div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        {([1, 2, 3, 4] as const).map((rating) => (
                          <button key={rating} type="button" className="foundation-secondary" onClick={() => rateRecallCard(rating)}>
                            {rating === 1 ? 'Again' : rating === 2 ? 'Hard' : rating === 3 ? 'Good' : 'Easy'}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* Tab 4: Assessments (Assignments + File Upload) */}
      {tab === 'assessments' && (
        <section className="foundation-panel" style={{ overflow: 'hidden' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
            <strong style={{ fontSize: 14 }}>Course Assignments</strong>
            {canManageLearning && <button type="button" className="foundation-primary" disabled={!selectedClass} onClick={() => setAssignmentModalOpen(true)}>
              <Plus size={14} /> Create assignment
            </button>}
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
          {assignments.length === 0 && (
            <p style={{ margin: 16, color: 'var(--text-muted)', fontSize: 13 }}>No assignments are available for this class yet.</p>
          )}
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
                <button type="button" className="foundation-secondary" onClick={() => {
                  if (quizScore !== null || window.confirm('Exit this quiz attempt? Your saved answers will remain available to continue.')) {
                    setActiveQuiz(null);
                    setActiveQuizAttemptId('');
                    setQuizScore(null);
                  }
                }}>Exit quiz</button>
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
                              const next = { ...answers, [question.id]: event.target.checked ? [...current, option] : current.filter((value) => value !== option) };
                              void saveQuizAnswers(next);
                              return next;
                            }
                            const next = { ...answers, [question.id]: [option] };
                            void saveQuizAnswers(next);
                            return next;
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
            quizzes.length === 0
              ? <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No quizzes are available for this class yet.</p>
              : quizzes.map((quiz) => (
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
            <button type="submit" className="foundation-primary" disabled={!selectedClass}><StickyNote size={14} /> Save note</button>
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
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
                  <button type="button" className="foundation-secondary" onClick={() => editNote(note)}>Edit</button>
                  <button type="button" className="foundation-secondary" onClick={() => deleteNote(note)}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Tab 6: Announcements */}
      {tab === 'announcements' && (
        <section style={{ display: 'grid', gridTemplateColumns: canManageLearning ? 'minmax(260px, 0.8fr) minmax(320px, 1.2fr)' : '1fr', gap: 16 }}>
          {canManageLearning && <form className="foundation-panel" onSubmit={handlePostAnnouncement} style={{ padding: 16, display: 'grid', gap: 10, alignContent: 'start' }}>
            <h2 style={{ margin: 0, fontSize: 15 }}>Publish announcement</h2>
            <input name="title" required placeholder="Announcement title" style={{ height: 38, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 12px' }} />
            <textarea name="body" required placeholder="Write an update for the course..." style={{ minHeight: 120, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: 12, resize: 'vertical' }} />
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input name="pinned" type="checkbox" /> Pin to the top
            </label>
            <button type="submit" className="foundation-primary" disabled={!selectedClass}><Megaphone size={14} /> Publish</button>
          </form>}
          <div className="foundation-panel" style={{ padding: 16, display: 'grid', gap: 10 }}>
            {announcements.length === 0
              ? <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No announcements are available for this class yet.</p>
              : announcements.map((announcement) => (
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
              <button type="submit" className="foundation-primary" disabled={!selectedClass}>
                <Send size={14} /> Post question
              </button>
            </div>
          </form>

          <div className="foundation-panel" style={{ padding: 16, display: 'grid', gap: 12 }}>
            {discussions.length === 0
              ? <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No discussions are available for this class yet.</p>
              : discussions.map((d) => (
                  <article key={d.id} style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border)', display: 'grid', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 14, color: 'var(--text-primary)' }}>
                        <MessageSquare size={14} style={{ verticalAlign: 'middle', marginRight: 6, color: 'var(--indigo-400)' }} />
                        {d.title}
                      </strong>
                      <span className="badge badge-muted">{d.authorName} · {d.authorRole}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>{d.body}</p>
                    {(canManageLearning || d.authorUserId === user?.id) && (
                      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <button type="button" className="foundation-secondary" onClick={() => deleteDiscussion(d)}>Delete</button>
                      </div>
                    )}
                  </article>
                ))}
          </div>
        </section>
      )}

      {/* Modal: Create Cognitive Study Roadmap */}
      {roadmapModalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setRoadmapModalOpen(false)}>
          <form className="foundation-modal" onSubmit={createRoadmap} onMouseDown={(event) => event.stopPropagation()}>
            <header>
              <div><p>Adaptive learning</p><h2>Create study roadmap</h2></div>
              <button type="button" onClick={() => setRoadmapModalOpen(false)} aria-label="Close"><X size={18} /></button>
            </header>
            <label>
              <span>Learning material</span>
              <select name="materialId" required defaultValue={materials[0]?.id ?? ''}>
                {materials.map((material) => <option key={material.id} value={material.id}>{material.title}</option>)}
              </select>
            </label>
            <label><span>Target deadline</span><input name="targetDeadline" type="datetime-local" required /></label>
            <div className="modal-fields">
              <label><span>Daily budget (minutes)</span><input name="dailyBudgetMinutes" type="number" min="10" max="480" defaultValue="30" required /></label>
              <label><span>Maximum capacity (minutes)</span><input name="maxCapacityMinutes" type="number" min="10" max="720" defaultValue="90" required /></label>
            </div>
            <footer>
              <button type="button" className="foundation-secondary" onClick={() => setRoadmapModalOpen(false)}>Cancel</button>
              <button type="submit" className="foundation-primary">Generate roadmap</button>
            </footer>
          </form>
        </div>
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
              {modules.length === 0 && <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>Create a syllabus module before uploading material.</p>}
              <select name="moduleId" value={uploadModuleId} onChange={(e) => setUploadModuleId(e.target.value)} disabled={modules.length === 0}>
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
              <button type="submit" className="foundation-primary" disabled={uploading || modules.length === 0}>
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
