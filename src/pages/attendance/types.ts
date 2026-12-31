import type { GeoLocationTarget } from '../../lib/geolocation';

export type AttendanceTab =
  | 'overview'
  | 'daily'
  | 'history'
  | 'check-in'
  | 'sessions'
  | 'exceptions'
  | 'approvals'
  | 'reports'
  | 'locations';

export type VerificationStatus = 'VERIFIED' | 'UNVERIFIED' | 'UNAVAILABLE';

export type PrimaryAttendanceStatus =
  | 'PRESENT'
  | 'LATE'
  | 'ABSENT'
  | 'HALF_DAY'
  | 'ON_LEAVE'
  | 'EXCUSED'
  | 'EARLY_DEPARTURE'
  | 'INCOMPLETE'
  | 'HOLIDAY'
  | 'REST_DAY'
  | 'IN_PROGRESS';

export interface AttendancePolicy {
  enforceGeofenceForStaff: boolean;
  enforceGeofenceForStudents: boolean;
  requireHighAccuracy: boolean;
  maxAccuracyMeters: number;
  defaultRadiusMeters: number;
  staffLateGraceMinutes: number;
  studentLateGraceMinutes: number;
  earlyDepartureGraceMinutes: number;
  defaultBreakMinutes: number;
  maxBreakMinutes: number;
  halfDayThresholdMinutes: number;
  overtimeThresholdMinutes: number;
  workingDays: number[];
  allowSelfCorrection: boolean;
}

export interface DepartmentOption {
  id: string;
  name: string;
  code: string;
}

export interface HolidayItem {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
}

export interface AttendanceEventItem {
  id: string;
  eventType: string;
  occurredAt: string;
  originalOccurredAt?: string;
  isCorrected?: boolean;
  isDuplicate?: boolean;
  address?: string;
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number;
  distanceMeters?: number;
  locationName?: string;
  source?: string;
  verificationStatus: VerificationStatus;
}

export interface UnifiedOverviewRow {
  id: string;
  subjectType: 'STAFF' | 'STUDENT';
  membershipId: string;
  sessionId?: string;
  classId?: string;
  departmentId?: string | null;
  identifier: string;
  name: string;
  group: string;
  schedule?: string;
  locationId: string | null;
  locationName: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  workDurationMinutes: number;
  breakDurationMinutes: number;
  lateDurationMinutes: number;
  earlyDepartureMinutes: number;
  overtimeMinutes: number;
  durationMinutes: number;
  status: PrimaryAttendanceStatus;
  primaryStatus: PrimaryAttendanceStatus;
  flags: string[];
  calculationStatus?: 'COMPLETE' | 'INCOMPLETE' | 'PENDING' | 'EXEMPT';
  verificationStatus: VerificationStatus;
  distanceMeters: number | null;
  accuracyMeters: number | null;
  eventCount: number;
  exceptionCount: number;
  events?: AttendanceEventItem[];
}

export interface OverviewSummaryCounts {
  total: number;
  present: number;
  onTime: number;
  late: number;
  absent: number;
  earlyDeparture: number;
  halfDay: number;
  incomplete: number;
  onLeave: number;
  excusedOrLeave: number;
  holiday: number;
  restDay: number;
  inProgress: number;
  geoVerified: number;
  geoUnverified: number;
  openExceptions: number;
}

export interface OverviewDistribution {
  onTimeVsLate: { onTime: number; late: number };
  presentVsAbsent: { present: number; absent: number; onLeave: number; other: number };
  byGroup: Array<{ name: string; total: number; present: number; late: number; absent: number }>;
  trend: Array<{ date: string; total: number; present: number; late: number; absent: number; rate: number }>;
}

export interface OverviewResponse {
  date: string;
  timeZone: string;
  holiday: { id: string; title: string } | null;
  items: UnifiedOverviewRow[];
  kpis: OverviewSummaryCounts & { pendingCorrections: number };
  staffKpis: OverviewSummaryCounts;
  studentKpis: OverviewSummaryCounts;
  distribution?: OverviewDistribution;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface OnDemandEventsResponse {
  subjectType: 'STAFF' | 'STUDENT';
  date: string;
  summary?: {
    primaryStatus: PrimaryAttendanceStatus;
    flags: string[];
    workDurationMinutes: number;
    breakDurationMinutes: number;
    lateDurationMinutes: number;
    earlyDepartureMinutes: number;
    overtimeMinutes: number;
    calculationStatus: string;
    schedule: string;
  };
  events: AttendanceEventItem[];
  corrections: CorrectionItem[];
  exceptions: ExceptionItem[];
  auditHistory?: Array<{
    id: string;
    action: string;
    reason?: string;
    createdAt: string;
  }>;
}

export interface EmployeeHistoryResponse {
  employee: {
    membershipId: string;
    employeeId: string;
    name: string;
    department: string;
    schedule: string;
  };
  from: string;
  to: string;
  totals: {
    daysInRange: number;
    workingDays: number;
    attendedDays: number;
    lateDays: number;
    absentDays: number;
    totalWorkMinutes: number;
    exceptionCount: number;
    attendanceRate: number;
  };
  items: Array<{
    date: string;
    firstClockIn: string | null;
    lastClockOut: string | null;
    workDurationMinutes: number;
    breakDurationMinutes: number;
    lateDurationMinutes: number;
    earlyDepartureMinutes: number;
    primaryStatus: PrimaryAttendanceStatus;
    flags: string[];
    verificationStatus: VerificationStatus;
    locationName: string;
    eventCount: number;
    exceptionCount: number;
  }>;
}

export interface ExceptionItem {
  id: string;
  membershipId: string;
  employeeId: string;
  employeeName: string;
  department: string;
  departmentId: string | null;
  date: string;
  category: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  recordedTime: string | null;
  expectedTime: string | null;
  summary: string;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
  comments: Array<{ id: string; authorId: string; authorName: string; body: string; createdAt: string }>;
  resolutionNote: string | null;
  resolvedById: string | null;
  resolvedAt: string | null;
  updatedAt: string;
}

export interface ExceptionsResponse {
  from: string;
  to: string;
  counts: {
    total: number;
    open: number;
    underReview: number;
    resolved: number;
    dismissed: number;
    high: number;
  };
  items: ExceptionItem[];
}

export interface ClassSessionRecord {
  studentId: string;
  studentName?: string;
  status: 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED';
  checkedInAt?: string;
  method?: 'GEOLOCATION' | 'MANUAL' | 'CORRECTION';
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number;
  distanceMeters?: number;
  locationId?: string;
  locationName?: string;
  verificationStatus?: VerificationStatus;
}

export interface ClassSessionItem {
  id: string;
  classId: string;
  title?: string;
  courseCode: string;
  courseTitle: string;
  section: string;
  sessionDate: string;
  opensAt: string;
  closesAt?: string;
  status: 'OPEN' | 'CLOSED';
  locationId?: string;
  radiusOverrideMeters?: number;
  lateGraceMinutes?: number;
  location: {
    id: string;
    name: string;
    code: string;
    address?: string;
    latitude?: number;
    longitude?: number;
    radiusMeters: number;
  } | null;
  enrolledCount: number;
  roster?: Array<{ membershipId: string; name: string; email: string }>;
  records: ClassSessionRecord[];
  summary: {
    present: number;
    late: number;
    absent: number;
    excused: number;
    verified: number;
  };
}

export interface MyStatusResponse {
  date: string;
  timeZone: string;
  policy: AttendancePolicy;
  locations: GeoLocationTarget[];
  staff: {
    enrolled: boolean;
    clockState: 'OUT' | 'CLOCKED_IN' | 'ON_BREAK' | null;
    summary: {
      employeeId: string;
      name: string;
      department: string;
      branch: string;
      schedule: string;
      firstClockIn: string | null;
      lastClockOut: string | null;
      status: PrimaryAttendanceStatus;
      primaryStatus?: PrimaryAttendanceStatus;
      durationMinutes: number;
      firstLocationVerification: VerificationStatus;
      firstDistanceMeters: number | null;
      events: AttendanceEventItem[];
    } | null;
  };
  student: {
    enrolledClasses: string[];
    sessions: ClassSessionItem[];
  };
}

export interface CorrectionItem {
  id: string;
  subjectType: 'STAFF' | 'STUDENT';
  membershipId: string;
  sessionId?: string;
  attendanceEventId?: string;
  attachmentRef?: string;
  employeeId: string;
  employeeName: string;
  reviewerName?: string | null;
  contextLabel: string;
  requestDate: string;
  correctionType: 'CLOCK_IN' | 'CLOCK_OUT' | 'STUNNS';
  reason: string;
  originalValue: string;
  requestedValue: string;
  status: 'PENDING' | 'INFO_REQUESTED' | 'APPROVED' | 'REJECTED';
  decisionReason?: string;
  decidedAt?: string;
  createdAt: string;
}

export interface ReportDataResponse {
  organization: string;
  reportType: string;
  from: string;
  to: string;
  generatedAt: string;
  columns: string[];
  rows: Array<Array<string | number>>;
}

export interface AdminClassOption {
  id: string;
  section: string;
  course?: { code: string; title: string };
}

export function formatMinutes(totalMinutes: number | null | undefined): string {
  if (!totalMinutes || totalMinutes <= 0) return '—';
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}
