import { randomUUID } from 'node:crypto';
import { hashPassword, hashToken } from './domain/security.js';
import type { AbsentPolicy } from './domain/rules.js';
import {
  DEFAULT_ATTENDANCE_POLICY,
  type AdminGeoLocation,
  type AttendancePolicy,
  type LocationVerificationStatus,
} from './domain/geolocation.js';
import { getAcademicPolicy, type AcademicPolicy } from './domain/academicPolicy.js';

export type InstitutionStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';
export type MembershipStatus = 'INVITED' | 'ACTIVE' | 'INACTIVE' | 'EXPIRED';

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  preferredName?: string;
  phone?: string;
  timeZone: string;
  isPlatformAdmin: boolean;
  passwordHash: string;
  failedLoginCount: number;
  lockedUntil?: number;
}

export interface InstitutionRecord {
  id: string;
  name: string;
  shortCode: string;
  country: string;
  timeZone: string;
  status: InstitutionStatus;
  absentPolicy: AbsentPolicy;
  attendancePolicy: AttendancePolicy;
  academicPolicy: AcademicPolicy;
  createdAt: string;
}

export interface MembershipRecord {
  id: string;
  institutionId: string;
  userId: string;
  status: MembershipStatus;
  roleKeys: string[];
  departmentIds?: string[];
  studentNumber?: string;
  level?: number;
  joinedAt: string;
}

export interface InvitationRecord {
  id: string;
  institutionId: string;
  email: string;
  tokenHash: string;
  roleKeys: string[];
  expiresAt: number;
  acceptedAt?: number;
}

export interface PasswordResetRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: number;
  usedAt?: number;
}

export interface RefreshSessionRecord {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  expiresAt: number;
  rotatedAt?: number;
  revokedAt?: number;
}

export interface AuditEntryRecord {
  id: string;
  institutionId: string;
  actorId?: string;
  action: string;
  entityType: string;
  entityId: string;
  requestId: string;
  reason?: string;
  summary: Record<string, unknown>;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  institutionId: string;
  userId: string;
  category: string;
  title: string;
  body: string;
  readAt?: string;
  createdAt: string;
}

export interface OutboxJobRecord {
  id: string;
  institutionId: string;
  principalType: 'USER' | 'SYSTEM';
  principalId: string;
  jobType: string;
  payload: Record<string, unknown>;
  attempts: number;
  maxAttempts: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED';
  lastError?: string;
}

export interface FileRecord {
  id: string;
  institutionId: string;
  ownerType: string;
  ownerId: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha: string;
  scanStatus: 'UPLOADED' | 'SCANNING' | 'AVAILABLE' | 'REJECTED';
  contentText?: string;
}

export const ROLE_PERMISSIONS: Record<string, string[]> = {
  super_admin: ['institution.read', 'institution.manage'],
  school_admin: [
    'institution.read',
    'institution.settings',
    'user.invite',
    'membership.read',
    'membership.manage',
    'role.assign',
    'audit.read',
    'academic.manage',
    'calendar.manage',
    'calendar.override',
    'teach.override',
    'attendance.view',
    'attendance.check_in',
    'attendance.manage',
    'attendance.approve',
    'attendance.override',
    'attendance.settings.manage',
    'research.supervisor.assign',
    'research.metadata.read',
    'file.read',
    'file.write',
  ],
  department_admin: [
    'institution.read',
    'membership.read',
    'academic.manage',
    'calendar.manage',
    'teach.override',
    'attendance.view',
    'attendance.check_in',
    'attendance.manage',
    'attendance.approve',
    'file.read',
    'file.write',
  ],
  lecturer: [
    'institution.read',
    'calendar.read',
    'calendar.availability',
    'lms.manage',
    'teach.manage',
    'attendance.view',
    'attendance.check_in',
    'research.create',
    'file.read',
    'file.write',
  ],
  user: [
    'institution.read',
    'lms.learn',
    'teach.view_own',
    'attendance.check_in',
    'file.read',
    'file.write',
  ],
  student: [
    'institution.read',
    'calendar.read',
    'lms.learn',
    'teach.view_own',
    'attendance.check_in',
    'research.create',
    'file.read',
    'file.write',
  ],
  research_supervisor: [
    'institution.read',
    'calendar.read',
    'calendar.availability',
    'attendance.check_in',
    'research.supervise',
    'file.read',
  ],
  researcher: [
    'institution.read',
    'calendar.read',
    'attendance.check_in',
    'research.create',
    'file.read',
    'file.write',
  ],
};

export function getPermissionsForRoles(roleKeys: string[]): string[] {
  const set = new Set<string>();
  for (const key of roleKeys) {
    for (const perm of ROLE_PERMISSIONS[key] ?? []) {
      set.add(perm);
    }
  }
  return Array.from(set);
}

export interface SchaidStore {
  users: UserRecord[];
  institutions: InstitutionRecord[];
  zoteroConnections: Array<{
    id: string;
    institutionId: string;
    userId: string;
    zoteroUserId: string;
    credentialDigest?: string;
    accountName?: string;
    libraries: Array<{ id: string; name: string; type: 'user' | 'group'; version: number }>;
    collections: Array<{ key: string; libraryId: string; name: string; parentKey?: string }>;
    lastSyncedAt?: string;
    lastSyncStatus: 'CONNECTED' | 'SYNCING' | 'SYNCED' | 'FAILED';
    lastSyncError?: string;
  }>;
  memberships: MembershipRecord[];
  invitations: InvitationRecord[];
  passwordResets: PasswordResetRecord[];
  refreshSessions: RefreshSessionRecord[];
  auditEntries: AuditEntryRecord[];
  notifications: NotificationRecord[];
  outboxJobs: OutboxJobRecord[];
  files: FileRecord[];

  sessions: Array<{
    id: string;
    institutionId: string;
    name: string;
    startDate: string;
    endDate: string;
    status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  }>;
  semesters: Array<{
    id: string;
    institutionId: string;
    sessionId: string;
    name: string;
    startDate: string;
    endDate: string;
    status: 'DRAFT' | 'ACTIVE' | 'CLOSED';
  }>;
  faculties: Array<{ id: string; institutionId: string; name: string; code: string; archivedAt?: string }>;
  departments: Array<{ id: string; institutionId: string; facultyId: string; name: string; code: string; archivedAt?: string }>;
  branches: AdminGeoLocation[];
  employeeAttendanceProfiles: Array<{
    id: string;
    institutionId: string;
    membershipId: string;
    employeeNumber: string;
    departmentId?: string;
    branchId: string;
    scheduleStart: string;
    scheduleEnd: string;
  }>;
  employeeClockEvents: Array<{
    id: string;
    institutionId: string;
    membershipId: string;
    eventType: 'CLOCK_IN' | 'CLOCK_OUT' | 'BREAK_START' | 'BREAK_END';
    occurredAt: string;
    address?: string;
    latitude?: number;
    longitude?: number;
    accuracyMeters?: number;
    distanceMeters?: number;
    locationId?: string;
    locationName?: string;
    source?: 'GEOLOCATION' | 'MANUAL' | 'SYSTEM';
    verificationStatus: LocationVerificationStatus;
  }>;
  attendanceCorrections: Array<{
    id: string;
    institutionId: string;
    membershipId: string;
    subjectType?: 'STAFF' | 'STUDENT';
    sessionId?: string;
    classId?: string;
    attendanceEventId?: string;
    attachmentRef?: string;
    requestDate: string;
    correctionType: 'CLOCK_IN' | 'CLOCK_OUT' | 'STUNNS';
    reason: string;
    originalValue: string;
    requestedValue: string;
    status: 'PENDING' | 'INFO_REQUESTED' | 'APPROVED' | 'REJECTED';
    requestedById: string;
    decidedById?: string;
    decisionReason?: string;
    decidedAt?: string;
    createdAt: string;
  }>;
  attendanceExceptionRecords: Array<{
    id: string;
    key: string; // `${institutionId}:${membershipId}:${date}:${category}`
    institutionId: string;
    membershipId: string;
    date: string;
    category: string;
    severity: 'LOW' | 'MEDIUM' | 'HIGH';
    status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
    comments: Array<{ id: string; authorId: string; authorName: string; body: string; createdAt: string }>;
    resolvedById?: string;
    resolutionNote?: string;
    resolvedAt?: string;
    updatedAt: string;
  }>;
  programs: Array<{ id: string; institutionId: string; departmentId: string; name: string; code: string; archivedAt?: string }>;
  courses: Array<{
    id: string;
    institutionId: string;
    departmentId?: string;
    code: string;
    title: string;
    credits: number;
    description?: string;
    gradeLevel?: string;
    level?: number;
    semester?: string;
    courseType?: 'CORE' | 'ELECTIVE' | 'GENERAL';
    prerequisiteCourseId?: string;
    isActive?: boolean;
    archivedAt?: string;
  }>;
  classes: Array<{
    id: string;
    institutionId: string;
    courseId: string;
    semesterId: string;
    section: string;
    capacity: number;
    status: 'DRAFT' | 'OPEN_FOR_ENROLLMENT' | 'RUNNING' | 'CLOSED';
  }>;
  allocations: Array<{ id: string; institutionId: string; classId: string; membershipId: string }>;
  enrollments: Array<{
    id: string;
    institutionId: string;
    classId: string;
    membershipId: string;
    status: 'PENDING_APPROVAL' | 'ENROLLED' | 'WITHDRAWN' | 'DROPPED' | 'COMPLETED';
    enrolledAt: string;
    waiverReason?: string;
    waivedById?: string;
  }>;
  studentFeeAccounts: Array<{
    institutionId: string;
    membershipId: string;
    sessionId: string;
    totalDue: number;
    amountPaid: number;
    updatedAt: string;
  }>;
  creditWaivers: Array<{
    id: string;
    institutionId: string;
    membershipId: string;
    sessionId: string;
    maxCredits: number;
    reason: string;
    approvedById: string;
    createdAt: string;
  }>;
  courseChangeRequests: Array<{
    id: string;
    institutionId: string;
    membershipId: string;
    academicSessionId: string;
    semesterId: string;
    addClassIds: string[];
    dropEnrollmentIds: string[];
    reason: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    requestedAt: string;
    decidedById?: string;
    decidedAt?: string;
    decisionReason?: string;
  }>;
  academicResults: Array<{
    id: string;
    institutionId: string;
    membershipId: string;
    courseId: string;
    sessionId: string;
    score: number;
    grade: string;
    gradePoint: number;
    workflowStatus: 'SUBMITTED' | 'HOD_APPROVED' | 'SENATE_APPROVED';
    createdAt: string;
  }>;
  gradeSheets: Array<{
    id: string;
    institutionId: string;
    classId: string;
    workflowStatus: 'DRAFT' | 'SUBMITTED' | 'HOD_APPROVED' | 'SENATE_APPROVED';
    submittedById?: string;
    submittedAt?: string;
    hodApprovedById?: string;
    hodApprovedAt?: string;
    senateApprovedById?: string;
    senateApprovedAt?: string;
  }>;
  gradeAmendments: Array<{
    id: string;
    institutionId: string;
    classId: string;
    scoreId: string;
    requestedById: string;
    oldMarker: 'NUMERIC' | 'ABSENT' | 'EXCUSED';
    oldScore: number | null;
    newScore: number;
    reason: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    createdAt: string;
    decidedById?: string;
    decidedAt?: string;
    decisionReason?: string;
  }>;
  timetableSlots: Array<{
    id: string;
    institutionId: string;
    classId: string;
    lecturerId: string;
    room: string;
    dayOfWeek: number;
    startTimeLocal: string;
    endTimeLocal: string;
    timeZone: string;
    overrideReason?: string;
  }>;
  calendarEvents: Array<{
    id: string;
    institutionId: string;
    ownerUserId?: string;
    sourceType?: string;
    sourceId?: string;
    title: string;
    eventType: string;
    room?: string;
    startAt: string;
    endAt: string;
    isPrivate: boolean;
    overrideReason?: string;
  }>;
  availabilitySlots: Array<{ id: string; institutionId: string; membershipId: string; dayOfWeek: number; startTime: string; endTime: string }>;
  appointments: Array<{ id: string; institutionId: string; supervisorId: string; requesterId: string; startAt: string; endAt: string; status: 'PENDING' | 'CONFIRMED' | 'DECLINED'; topic: string }>;

  modules: Array<{
    id: string;
    institutionId: string;
    classId: string;
    title: string;
    weekNumber?: number;
    topics?: string[];
    sortOrder: number;
    status: 'DRAFT' | 'PUBLISHED';
  }>;
  lessons: Array<{ id: string; institutionId: string; moduleId: string; title: string; body: string; externalUrl?: string; status: 'DRAFT' | 'PUBLISHED'; sortOrder: number }>;
  lessonProgress: Array<{ lessonId: string; membershipId: string; completedAt: string }>;
  materials: Array<{
    id: string;
    institutionId: string;
    classId: string;
    moduleId: string;
    title: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    extractedText: string;
    wordCount: number;
    format?: 'pdf' | 'docx' | 'txt';
    uploadedById: string;
    createdAt: string;
  }>;
  materialProgress: Array<{ materialId: string; membershipId: string; completedAt: string }>;
  cognitiveRoadmaps: Array<{
    id: string;
    institutionId: string;
    classId: string;
    materialId: string;
    ownerMembershipId: string;
    title: string;
    sourceType: 'pdf' | 'txt' | 'docx';
    targetDeadline: string;
    dailyBudgetMinutes: number;
    maxCapacityMinutes: number;
    status: 'ON_TRACK' | 'REBALANCED' | 'TRIAGE_OUT_OF_TIME';
    nodes: Array<{
      id: string;
      orderIndex: number;
      title: string;
      content: string;
      estimatedMinutes: number;
      priorityWeight: 1 | 2 | 3;
      completed: boolean;
    }>;
    cards: Array<{
      id: string;
      nodeId: string;
      question: string;
      answer: string;
      due: string;
      stability: number;
      difficulty: number;
      scheduledDays: number;
      reps: number;
      lapses: number;
      state: number;
      lastReview?: string;
    }>;
  }>;
  discussions: Array<{
    id: string;
    institutionId: string;
    classId: string;
    moduleId?: string;
    materialId?: string;
    authorUserId: string;
    authorName: string;
    authorRole: string;
    title: string;
    body: string;
    parentId?: string;
    createdAt: string;
  }>;
  assignments: Array<{
    id: string;
    institutionId: string;
    classId: string;
    title: string;
    instructions: string;
    maxScore: number;
    deadlineAt: string;
    allowLateWork: boolean;
    status: 'DRAFT' | 'PUBLISHED' | 'CLOSED';
  }>;
  submissions: Array<{
    id: string;
    institutionId: string;
    assignmentId: string;
    membershipId: string;
    version: number;
    textContent?: string;
    fileName?: string;
    mimeType?: string;
    sizeBytes?: number;
    isLate: boolean;
    submittedAt: string;
  }>;
  quizzes: Array<{
    id: string;
    institutionId: string;
    classId: string;
    title: string;
    timeLimitMin: number;
    maxAttempts: number;
    opensAt: string;
    closesAt: string;
    status: 'DRAFT' | 'PUBLISHED' | 'CLOSED';
    questions: Array<{
      id: string;
      questionType: 'single_choice' | 'multiple_choice' | 'true_false';
      prompt: string;
      options: string[];
      correctAnswers: string[];
      points: number;
    }>;
  }>;
  quizAttempts: Array<{
    id: string;
    institutionId: string;
    quizId: string;
    membershipId: string;
    startedAt: number;
    expiresAt: number;
    submittedAt?: number;
    answers: Record<string, string[]>;
    score?: number;
    status: 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED' | 'SCORED';
  }>;
  studentNotes: Array<{
    id: string;
    institutionId: string;
    ownerUserId: string;
    classId: string;
    lessonId?: string;
    title: string;
    content: string;
    updatedAt: string;
  }>;
  announcements: Array<{ id: string; institutionId: string; classId: string; authorId: string; title: string; body: string; pinned: boolean; createdAt: string }>;
  attendanceSessions: Array<{
    id: string;
    institutionId: string;
    classId: string;
    title?: string;
    sessionDate: string;
    recordedById: string;
    createdAt: string;
    status?: 'OPEN' | 'CLOSED';
    locationId?: string;
    radiusOverrideMeters?: number;
    opensAt?: string;
    closesAt?: string;
    lateGraceMinutes?: number;
    records: Array<{
      studentId: string;
      status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
      checkedInAt?: string;
      method?: 'GEOLOCATION' | 'MANUAL' | 'CORRECTION';
      latitude?: number;
      longitude?: number;
      accuracyMeters?: number;
      distanceMeters?: number;
      locationId?: string;
      locationName?: string;
      verificationStatus?: LocationVerificationStatus;
    }>;
  }>;
  manualAttendanceTemplates: Array<{
    id: string;
    institutionId: string;
    name: string;
    description?: string;
    category: 'LECTURE' | 'DAILY' | 'EXAMINATION' | 'EVENT';
    status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    version: number;
    title: string;
    orientation: 'PORTRAIT' | 'LANDSCAPE';
    scopeConfig?: Record<string, unknown>;
    previewConfirmed?: boolean;
    createdById: string;
    createdAt: string;
    updatedAt: string;
  }>;
  manualAttendanceSheetInstances: Array<{
    id: string;
    institutionId: string;
    templateId: string;
    templateVersion: number;
    attendanceSessionId: string;
    classId: string;
    referenceCode: string;
    sheetTokenHash: string;
    rosterSnapshotHash: string;
    rosterSnapshot: Array<{ membershipId: string; studentNumber: string; name: string }>;
    academicContext?: Record<string, unknown>;
    pageCount: number;
    artifactMetadata?: Record<string, unknown>;
    expiresAt?: string;
    generatedById: string;
    generatedAt: string;
  }>;
  manualAttendanceImportBatches: Array<{
    id: string;
    institutionId: string;
    sheetInstanceId?: string;
    attendanceSessionId: string;
    uploadedById: string;
    status: 'UPLOADED' | 'QUEUED' | 'PROCESSING' | 'REVIEW_REQUIRED' | 'SUBMITTED' | 'APPROVED' | 'IMPORTED' | 'FAILED' | 'REJECTED' | 'RETURNED_FOR_CORRECTION' | 'CANCELLED';
    idempotencyKey?: string;
    processorProvider?: string;
    processorVersion?: string;
    processingStartedAt?: string;
    processingCompletedAt?: string;
    originalFileName: string;
    mimeType: string;
    fileSize: number;
    fileSha256: string;
    pageCount: number;
    rows: Array<{
      id: string;
      pageNumber: number;
      rowNumber: number;
      expectedMembershipId?: string;
      matchedMembershipId?: string;
      extractedStudentIdentifier: string;
      provisionalStatus: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED' | 'UNMARKED';
      finalStatus: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED' | 'UNMARKED' | null;
      confidence: number;
      validationFlags: string[];
      isExcluded: boolean;
      reviewReason?: string;
      originalStatus?: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
      conflictResolution?: 'KEEP_EXISTING' | 'REPLACE_EXISTING';
    }>;
    submittedAt?: string;
    approvedById?: string;
    approvedAt?: string;
    importedAt?: string;
    rejectionReason?: string;
    createdAt: string;
    updatedAt: string;
  }>;
  assessmentComponents: Array<{ id: string; institutionId: string; classId: string; name: string; maxScore: number; weightPercent: number }>;
  gradeScores: Array<{
    id: string;
    institutionId: string;
    componentId: string;
    studentId: string;
    marker: 'NUMERIC' | 'ABSENT' | 'EXCUSED';
    numericScore: number | null;
    feedback?: string;
    status: 'DRAFT' | 'PUBLISHED' | 'FINALIZED';
    overrideReason?: string;
  }>;

  researchProjects: Array<{
    id: string;
    institutionId: string;
    title: string;
    description?: string;
    status: 'DRAFT' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
    members: Array<{ membershipId: string; role: 'OWNER' | 'CONTRIBUTOR' | 'VIEWER' }>;
    supervisors: Array<{ membershipId: string; startsAt: string; endsAt?: string }>;
    milestones: Array<{ id: string; title: string; dueDate: string; status: 'NOT_STARTED' | 'IN_PROGRESS' | 'SUBMITTED' | 'APPROVED' | 'CHANGES_REQUESTED'; reviewComment?: string }>;
    tasks: Array<{ id: string; milestoneId?: string; assigneeId?: string; title: string; dueDate?: string; status: string }>;
    papers: Array<{
      id: string;
      title: string;
      authors?: string;
      readingStatus: string;
      versions: Array<{
        id: string;
        versionNumber: number;
        fileId: string;
        checksumSha: string;
        reviews: Array<{ id: string; reviewerId: string; status: 'REQUESTED' | 'APPROVED' | 'CHANGES_REQUESTED'; feedback?: string; createdAt: string }>;
      }>;
    }>;
    notes: Array<{ id: string; authorId: string; title: string; content: string; isPrivate: boolean; version: number; updatedAt: string }>;
    references: Array<{
      id: string;
      refType: 'journal_article' | 'book' | 'chapter' | 'conference_paper' | 'thesis' | 'website' | 'report';
      title: string;
      authors: string[];
      year?: number | null;
      containerTitle?: string | null;
      publisher?: string | null;
      volume?: string | null;
      issue?: string | null;
      pages?: string | null;
      doi?: string | null;
      url?: string | null;
      verificationState: 'UNCONFIRMED' | 'CONFIRMED' | 'IMPORTED';
      provenance?: {
        sourceProvider: 'MANUAL' | 'ZOTERO';
        externalLibraryId?: string;
        externalItemId?: string;
        importedAt?: string;
        lastSyncedAt?: string;
        libraryVersion?: number;
      };
    }>;
  }>;
  personalTasks: Array<{
    id: string;
    institutionId: string;
    ownerId: string;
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
  }>;
}

export function createSeededStore(options: { includeSampleData?: boolean } = {}): SchaidStore {
  const demoPassHash = hashPassword('SchaidDemo2026!');

  const instUnn: InstitutionRecord = {
    id: 'inst_unn',
    name: 'University of Nigeria Nsukka',
    shortCode: 'UNN',
    country: 'Nigeria',
    timeZone: 'Africa/Lagos',
    status: 'ACTIVE',
    absentPolicy: 'ZERO',
    attendancePolicy: { ...DEFAULT_ATTENDANCE_POLICY },
    academicPolicy: getAcademicPolicy(),
    createdAt: '2026-09-01T08:00:00.000Z',
  };

  const instSbs: InstitutionRecord = {
    id: 'inst_sbs',
    name: 'Schaid Business School',
    shortCode: 'SBS',
    country: 'Nigeria',
    timeZone: 'Africa/Lagos',
    status: 'ACTIVE',
    absentPolicy: 'UNRESOLVED',
    attendancePolicy: { ...DEFAULT_ATTENDANCE_POLICY },
    academicPolicy: getAcademicPolicy(),
    createdAt: '2026-09-02T08:00:00.000Z',
  };

  const users: UserRecord[] = [
    {
      id: 'usr_super',
      email: 'super@schaid.org',
      name: 'Platform Operator',
      timeZone: 'UTC',
      isPlatformAdmin: true,
      passwordHash: demoPassHash,
      failedLoginCount: 0,
    },
    {
      id: 'usr_admin',
      email: 'admin@unn.edu',
      name: 'David Udeji',
      timeZone: 'Africa/Lagos',
      isPlatformAdmin: false,
      passwordHash: demoPassHash,
      failedLoginCount: 0,
    },
    {
      id: 'usr_lecturer',
      email: 'lecturer@unn.edu',
      name: 'Prof. Chukwuma Okafor',
      timeZone: 'Africa/Lagos',
      isPlatformAdmin: false,
      passwordHash: demoPassHash,
      failedLoginCount: 0,
    },
    {
      id: 'usr_student',
      email: 'student@unn.edu',
      name: 'Zara Ibrahim',
      timeZone: 'Africa/Lagos',
      isPlatformAdmin: false,
      passwordHash: demoPassHash,
      failedLoginCount: 0,
    },
    {
      id: 'usr_department_admin',
      email: 'department.admin@unn.edu',
      name: 'Department Administrator',
      timeZone: 'Africa/Lagos',
      isPlatformAdmin: false,
      passwordHash: demoPassHash,
      failedLoginCount: 0,
    },
    {
      id: 'usr_basic',
      email: 'user@unn.edu',
      name: 'Basic User',
      timeZone: 'Africa/Lagos',
      isPlatformAdmin: false,
      passwordHash: demoPassHash,
      failedLoginCount: 0,
    },
    {
      id: 'usr_supervisor',
      email: 'supervisor@unn.edu',
      name: 'Research Supervisor',
      timeZone: 'Africa/Lagos',
      isPlatformAdmin: false,
      passwordHash: demoPassHash,
      failedLoginCount: 0,
    },
    {
      id: 'usr_researcher',
      email: 'researcher@unn.edu',
      name: 'Researcher',
      timeZone: 'Africa/Lagos',
      isPlatformAdmin: false,
      passwordHash: demoPassHash,
      failedLoginCount: 0,
    },
  ];

  const memberships: MembershipRecord[] = [
    {
      id: 'mem_super_unn',
      institutionId: 'inst_unn',
      userId: 'usr_super',
      status: 'ACTIVE',
      roleKeys: ['super_admin'],
      joinedAt: '2026-09-01T07:00:00.000Z',
    },
    {
      id: 'mem_admin_unn',
      institutionId: 'inst_unn',
      userId: 'usr_admin',
      status: 'ACTIVE',
      roleKeys: ['school_admin'],
      joinedAt: '2026-09-01T08:00:00.000Z',
    },
    {
      id: 'mem_admin_sbs',
      institutionId: 'inst_sbs',
      userId: 'usr_admin',
      status: 'ACTIVE',
      roleKeys: ['school_admin'],
      joinedAt: '2026-09-02T08:00:00.000Z',
    },
    {
      id: 'mem_lecturer_unn',
      institutionId: 'inst_unn',
      userId: 'usr_lecturer',
      status: 'ACTIVE',
      roleKeys: ['lecturer', 'research_supervisor', 'researcher'],
      joinedAt: '2026-09-01T09:00:00.000Z',
    },
    {
      id: 'mem_student_unn',
      institutionId: 'inst_unn',
      userId: 'usr_student',
      status: 'ACTIVE',
      roleKeys: ['student', 'researcher'],
      studentNumber: 'UNN-2026-001',
      level: 300,
      joinedAt: '2026-09-01T10:00:00.000Z',
    },
    {
      id: 'mem_department_admin_unn',
      institutionId: 'inst_unn',
      userId: 'usr_department_admin',
      status: 'ACTIVE',
      roleKeys: ['department_admin'],
      joinedAt: '2026-09-01T08:30:00.000Z',
    },
    {
      id: 'mem_basic_unn',
      institutionId: 'inst_unn',
      userId: 'usr_basic',
      status: 'ACTIVE',
      roleKeys: ['user'],
      joinedAt: '2026-09-01T08:45:00.000Z',
    },
    {
      id: 'mem_supervisor_unn',
      institutionId: 'inst_unn',
      userId: 'usr_supervisor',
      status: 'ACTIVE',
      roleKeys: ['research_supervisor'],
      joinedAt: '2026-09-01T09:15:00.000Z',
    },
    {
      id: 'mem_researcher_unn',
      institutionId: 'inst_unn',
      userId: 'usr_researcher',
      status: 'ACTIVE',
      roleKeys: ['researcher'],
      joinedAt: '2026-09-01T09:30:00.000Z',
    },
  ];

  const store: SchaidStore = {
    users,
    institutions: [instUnn, instSbs],
    zoteroConnections: [],
    memberships,
    invitations: [
      {
        id: 'inv_demo',
        institutionId: 'inst_unn',
        email: 'new.lecturer@unn.edu',
        tokenHash: hashToken('demo-invite-token'),
        roleKeys: ['lecturer'],
        expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
      },
    ],
    passwordResets: [],
    refreshSessions: [],
    auditEntries: [
      {
        id: 'aud_1',
        institutionId: 'inst_unn',
        actorId: 'usr_admin',
        action: 'INSTITUTION_CREATED',
        entityType: 'Institution',
        entityId: 'inst_unn',
        requestId: randomUUID(),
        summary: { name: 'University of Nigeria Nsukka', shortCode: 'UNN' },
        createdAt: '2026-09-01T08:00:00.000Z',
      },
    ],
    notifications: [
      {
        id: 'not_1',
        institutionId: 'inst_unn',
        userId: 'usr_student',
        category: 'assignment',
        title: 'Assignment published: Institutional Systems Essay',
        body: 'Due on 2026-12-20T23:59:00Z in CS-301.',
        createdAt: '2026-12-10T09:00:00.000Z',
      },
    ],
    outboxJobs: [],
    files: [],

    sessions: [
      {
        id: 'ses_2026',
        institutionId: 'inst_unn',
        name: '2026/2027',
        startDate: '2026-09-01',
        endDate: '2027-08-31',
        status: 'ACTIVE',
      },
    ],
    semesters: [
      {
        id: 'sem_1',
        institutionId: 'inst_unn',
        sessionId: 'ses_2026',
        name: 'Semester 1',
        startDate: '2026-09-01',
        endDate: '2027-01-31',
        status: 'ACTIVE',
      },
    ],
    faculties: [
      { id: 'fac_sci', institutionId: 'inst_unn', name: 'Faculty of Applied Sciences', code: 'FAS' },
    ],
    departments: [
      { id: 'dept_cs', institutionId: 'inst_unn', facultyId: 'fac_sci', name: 'Computer Science', code: 'CS' },
      { id: 'dept_phys', institutionId: 'inst_unn', facultyId: 'fac_sci', name: 'Physics', code: 'PHY' },
    ],
    branches: [
      {
        id: 'branch_main',
        institutionId: 'inst_unn',
        name: 'Main Campus',
        code: 'MAIN',
        address: 'Main Campus, Nsukka',
        latitude: 6.8429,
        longitude: 7.3733,
        radiusMeters: 200,
        isDefault: true,
        active: true,
      },
      {
        id: 'branch_annex',
        institutionId: 'inst_unn',
        name: 'North Annex Campus',
        code: 'ANNEX',
        address: 'North Annex Road, Nsukka',
        latitude: 6.8510,
        longitude: 7.3810,
        radiusMeters: 150,
        isDefault: false,
        active: true,
      },
    ],
    employeeAttendanceProfiles: [
      { id: 'emp_admin', institutionId: 'inst_unn', membershipId: 'mem_admin_unn', employeeNumber: 'EMP-001', departmentId: 'dept_cs', branchId: 'branch_main', scheduleStart: '08:00', scheduleEnd: '17:00' },
      { id: 'emp_lecturer', institutionId: 'inst_unn', membershipId: 'mem_lecturer_unn', employeeNumber: 'EMP-002', departmentId: 'dept_cs', branchId: 'branch_main', scheduleStart: '08:00', scheduleEnd: '17:00' },
    ],
    employeeClockEvents: [
      { id: 'evt_1', institutionId: 'inst_unn', membershipId: 'mem_admin_unn', eventType: 'CLOCK_IN', occurredAt: '2026-12-26T06:58:00.000Z', address: 'Main Campus, Nsukka', latitude: 6.8429, longitude: 7.3733, distanceMeters: 0, accuracyMeters: 12, locationId: 'branch_main', locationName: 'Main Campus', source: 'GEOLOCATION', verificationStatus: 'VERIFIED' },
      { id: 'evt_2', institutionId: 'inst_unn', membershipId: 'mem_admin_unn', eventType: 'BREAK_START', occurredAt: '2026-12-26T11:30:00.000Z', address: 'Main Campus, Nsukka', locationId: 'branch_main', locationName: 'Main Campus', source: 'GEOLOCATION', verificationStatus: 'VERIFIED' },
      { id: 'evt_3', institutionId: 'inst_unn', membershipId: 'mem_admin_unn', eventType: 'BREAK_END', occurredAt: '2026-12-26T12:00:00.000Z', address: 'Main Campus, Nsukka', locationId: 'branch_main', locationName: 'Main Campus', source: 'GEOLOCATION', verificationStatus: 'VERIFIED' },
      { id: 'evt_4', institutionId: 'inst_unn', membershipId: 'mem_admin_unn', eventType: 'CLOCK_OUT', occurredAt: '2026-12-26T16:02:00.000Z', address: 'Main Campus, Nsukka', latitude: 6.8429, longitude: 7.3733, distanceMeters: 0, accuracyMeters: 10, locationId: 'branch_main', locationName: 'Main Campus', source: 'GEOLOCATION', verificationStatus: 'VERIFIED' },
      { id: 'evt_5', institutionId: 'inst_unn', membershipId: 'mem_lecturer_unn', eventType: 'CLOCK_IN', occurredAt: '2026-12-26T07:22:00.000Z', address: 'Physics Block', latitude: 6.8435, longitude: 7.3740, distanceMeters: 102.1, accuracyMeters: 42, locationId: 'branch_main', locationName: 'Main Campus', source: 'GEOLOCATION', verificationStatus: 'UNVERIFIED' },
      { id: 'evt_6', institutionId: 'inst_unn', membershipId: 'mem_lecturer_unn', eventType: 'CLOCK_OUT', occurredAt: '2026-12-26T15:45:00.000Z', address: 'Physics Block', source: 'MANUAL', verificationStatus: 'UNAVAILABLE' },
    ],
    attendanceCorrections: [
      { id: 'corr_1', institutionId: 'inst_unn', membershipId: 'mem_lecturer_unn', subjectType: 'STAFF', attendanceEventId: 'evt_5', requestDate: '2026-12-26', correctionType: 'CLOCK_IN', reason: 'Badge reader was unavailable', originalValue: '08:22', requestedValue: '08:10', status: 'PENDING', requestedById: 'usr_lecturer', createdAt: '2026-12-26T09:15:00.000Z' },
    ],
    attendanceExceptionRecords: [],
    programs: [
      { id: 'prog_bsc_cs', institutionId: 'inst_unn', departmentId: 'dept_cs', name: 'BSc Computer Science', code: 'BSC-CS' },
    ],
    courses: [
      {
        id: 'crs_cs301',
        institutionId: 'inst_unn',
        departmentId: 'dept_cs',
        code: 'CS-301',
        title: 'Distributed Institutional Systems',
        credits: 3,
        level: 300,
        semester: 'FIRST',
        courseType: 'CORE',
        isActive: true,
        gradeLevel: 'Level 300',
        description: 'Design and implementation of multi-tenant academic architectures, data isolation patterns, and resilient distributed services.',
      },
      {
        id: 'crs_phy101',
        institutionId: 'inst_unn',
        departmentId: 'dept_phys',
        code: 'PHY-101',
        title: 'Mechanics & Thermodynamics',
        credits: 3,
        level: 100,
        semester: 'FIRST',
        courseType: 'CORE',
        isActive: true,
        gradeLevel: 'Level 100',
        description: 'Foundational Newtonian mechanics, conservation laws, heat transfer, and thermodynamic cycles.',
      },
    ],
    classes: [
      { id: 'cls_cs301_a', institutionId: 'inst_unn', courseId: 'crs_cs301', semesterId: 'sem_1', section: 'A', capacity: 40, status: 'RUNNING' },
      { id: 'cls_phy101_a', institutionId: 'inst_unn', courseId: 'crs_phy101', semesterId: 'sem_1', section: 'A', capacity: 35, status: 'RUNNING' },
    ],
    allocations: [
      { id: 'alc_1', institutionId: 'inst_unn', classId: 'cls_cs301_a', membershipId: 'mem_lecturer_unn' },
    ],
    enrollments: [
      { id: 'enr_1', institutionId: 'inst_unn', classId: 'cls_cs301_a', membershipId: 'mem_student_unn', status: 'ENROLLED', enrolledAt: '2026-09-05T10:00:00.000Z' },
    ],
    studentFeeAccounts: [
      { institutionId: 'inst_unn', membershipId: 'mem_student_unn', sessionId: 'ses_2026', totalDue: 7000, amountPaid: 7000, updatedAt: '2026-09-05T10:00:00.000Z' },
    ],
    creditWaivers: [],
    courseChangeRequests: [],
    academicResults: [],
    gradeSheets: [],
    gradeAmendments: [],
    timetableSlots: [
      {
        id: 'tt_1',
        institutionId: 'inst_unn',
        classId: 'cls_cs301_a',
        lecturerId: 'mem_lecturer_unn',
        room: 'LT-101',
        dayOfWeek: 1,
        startTimeLocal: '10:00',
        endTimeLocal: '12:00',
        timeZone: 'Africa/Lagos',
      },
    ],
    calendarEvents: [
      {
        id: 'cal_1',
        institutionId: 'inst_unn',
        sourceType: 'ASSIGNMENT',
        sourceId: 'asg_1',
        title: 'Deadline: Institutional Systems Essay',
        eventType: 'DEADLINE',
        startAt: '2026-12-20T23:59:00.000Z',
        endAt: '2026-12-20T23:59:00.000Z',
        isPrivate: false,
      },
      {
        id: 'cal_holiday_1',
        institutionId: 'inst_unn',
        sourceType: 'INSTITUTION',
        title: 'New Year’s Day',
        eventType: 'HOLIDAY',
        startAt: '2027-01-01T00:00:00.000Z',
        endAt: '2027-01-01T23:59:59.000Z',
        isPrivate: false,
      },
    ],
    availabilitySlots: [
      { id: 'avl_1', institutionId: 'inst_unn', membershipId: 'mem_lecturer_unn', dayOfWeek: 3, startTime: '14:00', endTime: '16:00' },
    ],
    appointments: [],

    modules: [
      {
        id: 'mod_1',
        institutionId: 'inst_unn',
        classId: 'cls_cs301_a',
        title: 'Module 1: Tenancy & Isolation',
        weekNumber: 1,
        topics: ['Composite Keys', 'Row-Level Security', 'Audit Boundaries'],
        sortOrder: 1,
        status: 'PUBLISHED',
      },
    ],
    lessons: [
      { id: 'les_1', institutionId: 'inst_unn', moduleId: 'mod_1', title: 'Composite Keys & Data Boundaries', body: 'Every tenant row carries institution_id and composite parent references.', status: 'PUBLISHED', sortOrder: 1 },
      { id: 'les_2', institutionId: 'inst_unn', moduleId: 'mod_1', title: 'Draft: Advanced Replication', body: 'Not yet ready for students.', status: 'DRAFT', sortOrder: 2 },
    ],
    lessonProgress: [],
    materials: [
      {
        id: 'mat_1',
        institutionId: 'inst_unn',
        classId: 'cls_cs301_a',
        moduleId: 'mod_1',
        title: 'Tenancy & Data Isolation Lecture Notes',
        fileName: 'tenancy-isolation-notes.txt',
        mimeType: 'text/plain',
        sizeBytes: 540,
        extractedText:
          'Multi-tenant school ERP systems isolate institutional records at every layer of the stack.\n\nFirst, every domain entity carries an institution identifier that is verified on the server from the active session rather than trusted from client input.\n\nSecond, cross-tenant resource lookups return a 404 Not Found response so unauthorized users cannot infer whether an identifier exists in another school.',
        wordCount: 58,
        uploadedById: 'usr_lecturer',
        createdAt: '2026-09-06T09:00:00.000Z',
      },
    ],
    materialProgress: [],
    cognitiveRoadmaps: [],
    discussions: [
      {
        id: 'disc_1',
        institutionId: 'inst_unn',
        classId: 'cls_cs301_a',
        moduleId: 'mod_1',
        materialId: 'mat_1',
        authorUserId: 'usr_student',
        authorName: 'Zara Ibrahim',
        authorRole: 'student',
        title: 'Why return 404 instead of 403 for cross-tenant lookups?',
        body: 'In the lecture notes, it mentions returning 404 Not Found. Is that to prevent ID enumeration across institutions?',
        createdAt: '2026-09-07T14:20:00.000Z',
      },
    ],
    assignments: [
      {
        id: 'asg_1',
        institutionId: 'inst_unn',
        classId: 'cls_cs301_a',
        title: 'Institutional Systems Essay',
        instructions: 'Analyze tenant isolation strategies in 1,000 words.',
        maxScore: 20,
        deadlineAt: '2026-12-20T23:59:00.000Z',
        allowLateWork: true,
        status: 'PUBLISHED',
      },
    ],
    submissions: [],
    quizzes: [
      {
        id: 'qz_1',
        institutionId: 'inst_unn',
        classId: 'cls_cs301_a',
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
            correctAnswers: ['404'],
            points: 10,
          },
        ],
      },
    ],
    quizAttempts: [],
    studentNotes: [],
    announcements: [
      {
        id: 'ann_1',
        institutionId: 'inst_unn',
        classId: 'cls_cs301_a',
        authorId: 'usr_lecturer',
        title: 'Welcome to CS-301',
        body: 'Please review Module 1 before Friday.',
        pinned: true,
        createdAt: '2026-09-05T08:00:00.000Z',
      },
    ],
    attendanceSessions: [
      {
        id: 'att_1',
        institutionId: 'inst_unn',
        classId: 'cls_cs301_a',
        title: 'CS-301 Lecture: Composite Keys',
        sessionDate: '2026-12-12T10:00:00.000Z',
        recordedById: 'usr_lecturer',
        createdAt: '2026-12-12T10:00:00.000Z',
        status: 'CLOSED',
        locationId: 'branch_main',
        opensAt: '2026-12-12T10:00:00.000Z',
        closesAt: '2026-12-12T12:00:00.000Z',
        lateGraceMinutes: 15,
        records: [
          {
            studentId: 'mem_student_unn',
            status: 'PRESENT',
            checkedInAt: '2026-12-12T10:04:00.000Z',
            method: 'GEOLOCATION',
            latitude: 6.8429,
            longitude: -0.187,
            accuracyMeters: 14,
            distanceMeters: 0,
            locationId: 'branch_main',
            locationName: 'Main Campus',
            verificationStatus: 'VERIFIED',
          },
        ],
      },
      {
        id: 'att_2',
        institutionId: 'inst_unn',
        classId: 'cls_cs301_a',
        title: 'CS-301 Live Studio Check-In',
        sessionDate: '2026-12-26T10:00:00.000Z',
        recordedById: 'usr_lecturer',
        createdAt: '2026-12-26T10:00:00.000Z',
        status: 'OPEN',
        locationId: 'branch_main',
        opensAt: '2026-12-26T00:00:00.000Z',
        lateGraceMinutes: 15,
        records: [],
      },
    ],
    manualAttendanceTemplates: [
      {
        id: 'mat_standard',
        institutionId: 'inst_unn',
        name: 'Standard Lecture Attendance',
        description: 'A4 portrait register for course lectures.',
        category: 'LECTURE',
        status: 'PUBLISHED',
        version: 1,
        title: 'LECTURE ATTENDANCE REGISTER',
        orientation: 'PORTRAIT',
        previewConfirmed: true,
        createdById: 'usr_admin',
        createdAt: '2026-09-01T08:00:00.000Z',
        updatedAt: '2026-09-01T08:00:00.000Z',
      },
    ],
    manualAttendanceSheetInstances: [],
    manualAttendanceImportBatches: [],
    assessmentComponents: [
      { id: 'cmp_1', institutionId: 'inst_unn', classId: 'cls_cs301_a', name: 'Coursework', maxScore: 20, weightPercent: 30 },
      { id: 'cmp_2', institutionId: 'inst_unn', classId: 'cls_cs301_a', name: 'Final Exam', maxScore: 100, weightPercent: 70 },
    ],
    gradeScores: [
      { id: 'gs_1', institutionId: 'inst_unn', componentId: 'cmp_1', studentId: 'mem_student_unn', marker: 'NUMERIC', numericScore: 12, feedback: 'Clear isolation analysis.', status: 'PUBLISHED' },
      { id: 'gs_2', institutionId: 'inst_unn', componentId: 'cmp_2', studentId: 'mem_student_unn', marker: 'NUMERIC', numericScore: 70, feedback: 'Solid exam performance.', status: 'PUBLISHED' },
    ],

    personalTasks: [
      {
        id: 'ptsk_1',
        institutionId: 'inst_unn',
        ownerId: 'usr_admin',
        title: 'Review attendance correction queue',
        description: 'Check pending badge corrections before Friday.',
        priority: 2,
        dueDate: '2026-12-27T23:59:00.000Z',
        isCompleted: false,
        status: 'todo',
        order: 0,
        createdAt: '2026-12-26T10:00:00.000Z',
        updatedAt: '2026-12-26T10:00:00.000Z',
      },
    ],
    researchProjects: [
      {
        id: 'proj_1',
        institutionId: 'inst_unn',
        title: 'Verifiable Institutional Data Systems',
        description: 'Investigating tenant isolation and reproducible citation pipelines.',
        status: 'ACTIVE',
        members: [{ membershipId: 'mem_student_unn', role: 'OWNER' }],
        supervisors: [{ membershipId: 'mem_lecturer_unn', startsAt: '2026-09-01T00:00:00.000Z', endsAt: '2027-06-30T23:59:59.000Z' }],
        milestones: [
          { id: 'ms_1', title: 'Literature verification', dueDate: '2026-12-30T23:59:00.000Z', status: 'IN_PROGRESS' },
        ],
        tasks: [
          { id: 'tsk_1', milestoneId: 'ms_1', assigneeId: 'mem_student_unn', title: 'Verify 5 core citations', status: 'OPEN' },
        ],
        papers: [],
        notes: [
          {
            id: 'rnote_1',
            authorId: 'usr_student',
            title: 'Private Thesis Outline',
            content: 'Only visible to Zara Ibrahim.',
            isPrivate: true,
            version: 1,
            updatedAt: '2026-12-10T10:00:00.000Z',
          },
        ],
        references: [
          {
            id: 'ref_1',
            refType: 'journal_article',
            title: 'A Framework for Verifiable Institutional Data',
            authors: ['K. Mensah', 'A. Osei'],
            year: 2025,
            containerTitle: 'Journal of Institutional Systems',
            volume: '12',
            issue: '2',
            pages: '45-62',
            doi: '10.0000/schaid.2025.1',
            verificationState: 'CONFIRMED',
          },
        ],
      },
    ],
  };

  if (options.includeSampleData === false) {
    store.institutions = [instUnn];
    store.memberships = store.memberships.filter((membership) => membership.institutionId === instUnn.id);
    const emptyCollectionKeys = [
      'invitations',
      'passwordResets',
      'refreshSessions',
      'auditEntries',
      'notifications',
      'outboxJobs',
      'files',
      'sessions',
      'semesters',
      'faculties',
      'departments',
      'branches',
      'employeeAttendanceProfiles',
      'employeeClockEvents',
      'attendanceCorrections',
      'attendanceExceptionRecords',
      'programs',
      'courses',
      'classes',
      'allocations',
      'enrollments',
      'studentFeeAccounts',
      'creditWaivers',
      'courseChangeRequests',
      'academicResults',
      'gradeSheets',
      'gradeAmendments',
      'timetableSlots',
      'calendarEvents',
      'availabilitySlots',
      'appointments',
      'modules',
      'lessons',
      'lessonProgress',
      'materials',
      'materialProgress',
      'discussions',
      'assignments',
      'submissions',
      'quizzes',
      'quizAttempts',
      'studentNotes',
      'announcements',
      'cognitiveRoadmaps',
      'attendanceSessions',
      'manualAttendanceTemplates',
      'manualAttendanceSheetInstances',
      'manualAttendanceImportBatches',
      'assessmentComponents',
      'gradeScores',
      'researchProjects',
      'zoteroConnections',
      'personalTasks',
    ] as const;
    for (const key of emptyCollectionKeys) {
      store[key].length = 0;
    }
  }

  return store;
}
