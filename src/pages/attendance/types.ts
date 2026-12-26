import type { GeoLocationTarget } from '../../lib/geolocation';

export type AttendanceTab =
  | 'overview'
  | 'check-in'
  | 'sessions'
  | 'approvals'
  | 'reports'
  | 'locations';

export type VerificationStatus = 'VERIFIED' | 'UNVERIFIED' | 'UNAVAILABLE';
export type AttendanceRowStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED' | 'ON_LEAVE';

export interface AttendancePolicy {
  enforceGeofenceForStaff: boolean;
  enforceGeofenceForStudents: boolean;
  requireHighAccuracy: boolean;
  maxAccuracyMeters: number;
  defaultRadiusMeters: number;
  staffLateGraceMinutes: number;
  studentLateGraceMinutes: number;
  allowSelfCorrection: boolean;
}

export interface AttendanceEventItem {
  id: string;
  eventType: string;
  occurredAt: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number;
  distanceMeters?: number;
  locationName?: string;
  verificationStatus: VerificationStatus;
}

export interface UnifiedOverviewRow {
  id: string;
  subjectType: 'STAFF' | 'STUDENT';
  membershipId: string;
  sessionId?: string;
  classId?: string;
  identifier: string;
  name: string;
  group: string;
  locationId: string | null;
  locationName: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  durationMinutes: number;
  status: AttendanceRowStatus;
  verificationStatus: VerificationStatus;
  distanceMeters: number | null;
  accuracyMeters: number | null;
  events: AttendanceEventItem[];
}

export interface OverviewSummaryCounts {
  total: number;
  present: number;
  late: number;
  absent: number;
  excusedOrLeave: number;
  geoVerified: number;
  geoUnverified: number;
}

export interface OverviewResponse {
  date: string;
  timeZone: string;
  items: UnifiedOverviewRow[];
  kpis: OverviewSummaryCounts & { pendingCorrections: number };
  staffKpis: OverviewSummaryCounts;
  studentKpis: OverviewSummaryCounts;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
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
      status: AttendanceRowStatus;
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
  employeeId: string;
  employeeName: string;
  contextLabel: string;
  requestDate: string;
  correctionType: 'CLOCK_IN' | 'CLOCK_OUT' | 'STATUS';
  reason: string;
  originalValue: string;
  requestedValue: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decisionReason?: string;
  createdAt: string;
}

export interface ReportSummaryResponse {
  from: string;
  to: string;
  days: number;
  staff: {
    total: number;
    present: number;
    late: number;
    absent: number;
    onLeave: number;
    verified: number;
    unverified: number;
    unavailable: number;
    attendanceRate: number;
  };
  students: {
    total: number;
    present: number;
    late: number;
    absent: number;
    excused: number;
    verified: number;
    unverified: number;
    unavailable: number;
    attendanceRate: number;
  };
  locations: Array<{
    id: string;
    name: string;
    staffCheckIns: number;
    studentCheckIns: number;
    verified: number;
  }>;
}

export interface AdminClassOption {
  id: string;
  section: string;
  course?: { code: string; title: string };
}
