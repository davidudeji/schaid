import {
  getLocalDateKey,
  getLocalMinutesOfDay,
  getLocalTimeHHMM,
  type AttendancePolicy,
  type LocationVerificationStatus,
} from './geolocation.js';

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

export type ExceptionCategory =
  | 'LATE_ARRIVAL'
  | 'EARLY_DEPARTURE'
  | 'MISSING_CLOCK_IN'
  | 'MISSING_CLOCK_OUT'
  | 'INCOMPLETE_ATTENDANCE'
  | 'DUPLICATE_EVENT'
  | 'INVALID_EVENT_ORDER'
  | 'OUTSIDE_LOCATION'
  | 'LONG_BREAK'
  | 'OPEN_BREAK';

export type ExceptionSeverity = 'LOW' | 'MEDIUM' | 'HIGH';

export interface ClockEventInput {
  id: string;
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
}

export interface EffectiveClockEvent extends ClockEventInput {
  isCorrected: boolean;
  originalOccurredAt?: string;
  correctionId?: string;
  isDuplicate?: boolean;
}

export interface CorrectionInput {
  id: string;
  attendanceEventId?: string;
  requestDate: string;
  correctionType: 'CLOCK_IN' | 'CLOCK_OUT' | 'STATUS';
  originalValue: string;
  requestedValue: string;
  status: 'PENDING' | 'INFO_REQUESTED' | 'APPROVED' | 'REJECTED';
}

export interface DetectedException {
  key: string;
  category: ExceptionCategory;
  severity: ExceptionSeverity;
  recordedTime: string | null;
  expectedTime: string | null;
  summary: string;
}

export interface DailyCalculationResult {
  date: string;
  firstClockIn: string | null;
  lastClockOut: string | null;
  workDurationMinutes: number;
  breakDurationMinutes: number;
  lateDurationMinutes: number;
  earlyDepartureMinutes: number;
  overtimeMinutes: number;
  primaryStatus: PrimaryAttendanceStatus;
  legacyStatus: 'PRESENT' | 'LATE' | 'ABSENT' | 'ON_LEAVE';
  flags: string[];
  firstLocation: string | null;
  firstLocationId: string | null;
  firstDistanceMeters: number | null;
  firstAccuracyMeters: number | null;
  firstLocationVerification: LocationVerificationStatus;
  isOvernightShift: boolean;
  hasPendingCorrection: boolean;
  hasApprovedCorrection: boolean;
  effectiveEvents: EffectiveClockEvent[];
  exceptions: DetectedException[];
  calculationStatus: 'COMPLETE' | 'INCOMPLETE' | 'PENDING' | 'EXEMPT';
}

function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => Number.parseInt(n, 10) || 0);
  return h * 60 + m;
}

function hhmmToUtcIso(date: string, hhmm: string): string {
  return `${date}T${hhmm}:00.000Z`;
}

/**
 * Computes day of week (0=Sun..6=Sat) for a YYYY-MM-DD calendar date.
 */
export function getDayOfWeekFromDateKey(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1)).getUTCDay();
}

/**
 * Deterministic, pure attendance calculation engine.
 * Preserves original clock events immutably and overlays approved corrections.
 */
export function calculateStaffDailyAttendance(params: {
  date: string;
  timeZone: string;
  scheduleStart: string;
  scheduleEnd: string;
  defaultBranchId: string;
  defaultBranchName?: string;
  policy: AttendancePolicy;
  rawEvents: ClockEventInput[];
  corrections: CorrectionInput[];
  isHoliday: boolean;
  holidayTitle?: string;
  isRestDay: boolean;
  nowIso?: string;
}): DailyCalculationResult {
  const {
    date,
    timeZone,
    scheduleStart,
    scheduleEnd,
    defaultBranchId,
    defaultBranchName,
    policy,
    rawEvents,
    corrections,
    isHoliday,
    holidayTitle,
    isRestDay,
    nowIso = new Date().toISOString(),
  } = params;

  const schedStartMin = parseHHMM(scheduleStart);
  const schedEndRaw = parseHHMM(scheduleEnd);
  const isOvernightShift = schedEndRaw <= schedStartMin;
  const schedEndMin = isOvernightShift ? schedEndRaw + 1440 : schedEndRaw;

  // Never mutate original events — create effective projection
  const orderedRaw = [...rawEvents].sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
  const effectiveEvents: EffectiveClockEvent[] = orderedRaw.map((ev) => ({
    ...ev,
    isCorrected: false,
  }));

  const approvedCorrections = corrections.filter((c) => c.status === 'APPROVED');
  const pendingCorrections = corrections.filter((c) => c.status === 'PENDING' || c.status === 'INFO_REQUESTED');

  let hasApprovedCorrection = false;
  let approvedLeave = false;

  for (const corr of approvedCorrections) {
    if (corr.correctionType === 'STATUS' && corr.requestedValue.toUpperCase() === 'ON_LEAVE') {
      approvedLeave = true;
      hasApprovedCorrection = true;
      continue;
    }

    if (
      (corr.correctionType === 'CLOCK_IN' || corr.correctionType === 'CLOCK_OUT') &&
      /^\d{2}:\d{2}$/.test(corr.requestedValue)
    ) {
      hasApprovedCorrection = true;
      const targetIso = hhmmToUtcIso(date, corr.requestedValue);
      let matched = corr.attendanceEventId
        ? effectiveEvents.find((ev) => ev.id === corr.attendanceEventId)
        : undefined;
      if (!matched) {
        matched =
          corr.correctionType === 'CLOCK_IN'
            ? effectiveEvents.find((ev) => ev.eventType === 'CLOCK_IN')
            : [...effectiveEvents].reverse().find((ev) => ev.eventType === 'CLOCK_OUT');
      }

      if (matched) {
        matched.originalOccurredAt = matched.occurredAt;
        matched.occurredAt = targetIso;
        matched.isCorrected = true;
        matched.correctionId = corr.id;
      } else {
        effectiveEvents.push({
          id: `corr_ev_${corr.id}`,
          eventType: corr.correctionType,
          occurredAt: targetIso,
          address: defaultBranchName,
          locationId: defaultBranchId,
          locationName: defaultBranchName,
          source: 'MANUAL',
          verificationStatus: 'UNAVAILABLE',
          isCorrected: true,
          correctionId: corr.id,
        });
      }
    }
  }

  effectiveEvents.sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));

  // Detect duplicates (same eventType within 2 minutes of prior valid event of same type) & sequence anomalies
  const flags = new Set<string>();
  const exceptions: DetectedException[] = [];
  const lastSeenByType = new Map<string, number>();
  let workedMs = 0;
  let breakMs = 0;
  let openClockInMs: number | null = null;
  let openBreakStartMs: number | null = null;
  let invalidOrder = false;
  let duplicateFound = false;

  const validEvents: EffectiveClockEvent[] = [];

  for (const ev of effectiveEvents) {
    const timeMs = Date.parse(ev.occurredAt);
    const prevSame = lastSeenByType.get(ev.eventType);
    if (prevSame !== undefined && Math.abs(timeMs - prevSame) <= 2 * 60_000) {
      ev.isDuplicate = true;
      duplicateFound = true;
      continue;
    }
    lastSeenByType.set(ev.eventType, timeMs);
    validEvents.push(ev);

    if (ev.eventType === 'CLOCK_IN') {
      if (openClockInMs !== null) {
        duplicateFound = true;
      } else {
        openClockInMs = timeMs;
      }
    } else if (ev.eventType === 'CLOCK_OUT') {
      if (openClockInMs === null) {
        invalidOrder = true;
      } else {
        workedMs += Math.max(0, timeMs - openClockInMs);
        openClockInMs = null;
      }
    } else if (ev.eventType === 'BREAK_START') {
      if (openClockInMs === null || openBreakStartMs !== null) {
        invalidOrder = true;
      } else {
        openBreakStartMs = timeMs;
      }
    } else if (ev.eventType === 'BREAK_END') {
      if (openBreakStartMs === null) {
        invalidOrder = true;
      } else {
        breakMs += Math.max(0, timeMs - openBreakStartMs);
        openBreakStartMs = null;
      }
    }
  }

  const netWorkedMs = Math.max(0, workedMs - breakMs);
  const workDurationMinutes = Math.round(netWorkedMs / 60_000);
  const breakDurationMinutes = Math.round(breakMs / 60_000);

  const firstClockInEvent = validEvents.find((ev) => ev.eventType === 'CLOCK_IN');
  const lastClockOutEvent = [...validEvents].reverse().find((ev) => ev.eventType === 'CLOCK_OUT');

  const firstClockIn = getLocalTimeHHMM(firstClockInEvent?.occurredAt, timeZone);
  const lastClockOut = getLocalTimeHHMM(lastClockOutEvent?.occurredAt, timeZone);

  const todayKey = getLocalDateKey(nowIso, timeZone);
  const nowMin = getLocalMinutesOfDay(nowIso, timeZone);
  const isWorkdayInProgress = date === todayKey && nowMin < schedEndMin;

  // Late & early departure calculations (normalized for overnight shifts)
  let lateDurationMinutes = 0;
  if (firstClockInEvent) {
    let arrivalMin = getLocalMinutesOfDay(firstClockInEvent.occurredAt, timeZone);
    if (isOvernightShift && arrivalMin < schedStartMin - 360) arrivalMin += 1440;
    const graceThreshold = schedStartMin + policy.staffLateGraceMinutes;
    if (arrivalMin > graceThreshold) {
      lateDurationMinutes = arrivalMin - graceThreshold;
    }
  }

  let earlyDepartureMinutes = 0;
  if (lastClockOutEvent) {
    let departMin = getLocalMinutesOfDay(lastClockOutEvent.occurredAt, timeZone);
    if (isOvernightShift && departMin < schedStartMin) departMin += 1440;
    const earlyThreshold = schedEndMin - policy.earlyDepartureGraceMinutes;
    if (departMin < earlyThreshold) {
      earlyDepartureMinutes = earlyThreshold - departMin;
    }
  }

  const overtimeMinutes =
    workDurationMinutes > policy.overtimeThresholdMinutes
      ? workDurationMinutes - policy.overtimeThresholdMinutes
      : 0;

  // Flags & exceptions
  if (hasApprovedCorrection) flags.add('CORRECTED');
  if (pendingCorrections.length > 0) flags.add('PENDING_CORRECTION');

  const hasOutsideGeo = effectiveEvents.some((ev) => ev.verificationStatus === 'UNVERIFIED');
  if (hasOutsideGeo) {
    flags.add('OUTSIDE_LOCATION');
    const bad = effectiveEvents.find((ev) => ev.verificationStatus === 'UNVERIFIED');
    exceptions.push({
      key: `OUTSIDE_LOCATION:${date}`,
      category: 'OUTSIDE_LOCATION',
      severity: 'HIGH',
      recordedTime: getLocalTimeHHMM(bad?.occurredAt, timeZone),
      expectedTime: bad?.locationName ?? defaultBranchName ?? 'Approved zone',
      summary: `Clock event recorded outside approved admin location radius${bad?.distanceMeters !== undefined ? ` (${Math.round(bad.distanceMeters)}m away)` : ''}.`,
    });
  }

  if (duplicateFound) {
    flags.add('DUPLICATE_EVENT');
    exceptions.push({
      key: `DUPLICATE_EVENT:${date}`,
      category: 'DUPLICATE_EVENT',
      severity: 'LOW',
      recordedTime: firstClockIn,
      expectedTime: null,
      summary: 'Duplicate or overlapping clock-in events detected and deduplicated from totals.',
    });
  }

  if (invalidOrder) {
    flags.add('INVALID_EVENT_ORDER');
    exceptions.push({
      key: `INVALID_EVENT_ORDER:${date}`,
      category: 'INVALID_EVENT_ORDER',
      severity: 'HIGH',
      recordedTime: null,
      expectedTime: null,
      summary: 'Attendance events occurred out of valid sequence (e.g., clock-out before clock-in).',
    });
  }

  if (openBreakStartMs !== null && !isWorkdayInProgress) {
    flags.add('OPEN_BREAK');
    exceptions.push({
      key: `OPEN_BREAK:${date}`,
      category: 'OPEN_BREAK',
      severity: 'MEDIUM',
      recordedTime: null,
      expectedTime: null,
      summary: 'Break was started without a matching break-end event.',
    });
  }

  if (breakDurationMinutes > policy.maxBreakMinutes) {
    flags.add('LONG_BREAK');
    exceptions.push({
      key: `LONG_BREAK:${date}`,
      category: 'LONG_BREAK',
      severity: 'LOW',
      recordedTime: `${breakDurationMinutes}m`,
      expectedTime: `≤ ${policy.maxBreakMinutes}m`,
      summary: `Total break duration (${breakDurationMinutes}m) exceeded policy limit (${policy.maxBreakMinutes}m).`,
    });
  }

  if (lateDurationMinutes > 0) {
    flags.add('LATE');
    exceptions.push({
      key: `LATE_ARRIVAL:${date}`,
      category: 'LATE_ARRIVAL',
      severity: lateDurationMinutes >= 30 ? 'HIGH' : 'MEDIUM',
      recordedTime: firstClockIn,
      expectedTime: scheduleStart,
      summary: `Arrived ${lateDurationMinutes} min after scheduled start (${scheduleStart}).`,
    });
  }

  if (earlyDepartureMinutes > 0) {
    flags.add('EARLY_DEPARTURE');
    exceptions.push({
      key: `EARLY_DEPARTURE:${date}`,
      category: 'EARLY_DEPARTURE',
      severity: earlyDepartureMinutes >= 60 ? 'HIGH' : 'MEDIUM',
      recordedTime: lastClockOut,
      expectedTime: scheduleEnd,
      summary: `Departed ${earlyDepartureMinutes} min before scheduled end (${scheduleEnd}).`,
    });
  }

  if (firstClockInEvent && !lastClockOutEvent && !isWorkdayInProgress && !approvedLeave) {
    flags.add('MISSING_CLOCK_OUT');
    exceptions.push({
      key: `MISSING_CLOCK_OUT:${date}`,
      category: 'MISSING_CLOCK_OUT',
      severity: 'HIGH',
      recordedTime: null,
      expectedTime: scheduleEnd,
      summary: `Clock-in recorded at ${firstClockIn}, but clock-out is missing.`,
    });
  }

  if (!firstClockInEvent && lastClockOutEvent) {
    flags.add('MISSING_CLOCK_IN');
    exceptions.push({
      key: `MISSING_CLOCK_IN:${date}`,
      category: 'MISSING_CLOCK_IN',
      severity: 'HIGH',
      recordedTime: null,
      expectedTime: scheduleStart,
      summary: `Clock-out recorded at ${lastClockOut}, but clock-in is missing.`,
    });
  }

  if (overtimeMinutes > 0) flags.add('OVERTIME');

  // Determine primary status & calculation status
  let primaryStatus: PrimaryAttendanceStatus = 'ABSENT';
  let calculationStatus: DailyCalculationResult['calculationStatus'] = 'COMPLETE';

  if (approvedLeave) {
    primaryStatus = 'ON_LEAVE';
    calculationStatus = 'EXEMPT';
  } else if (!firstClockInEvent && !lastClockOutEvent) {
    if (isHoliday) {
      primaryStatus = 'HOLIDAY';
      calculationStatus = 'EXEMPT';
      if (holidayTitle) flags.add('HOLIDAY');
    } else if (isRestDay) {
      primaryStatus = 'REST_DAY';
      calculationStatus = 'EXEMPT';
    } else if (isWorkdayInProgress) {
      primaryStatus = 'IN_PROGRESS';
      calculationStatus = 'PENDING';
    } else {
      primaryStatus = 'ABSENT';
      calculationStatus = 'COMPLETE';
    }
  } else if ((!firstClockInEvent && lastClockOutEvent) || (firstClockInEvent && !lastClockOutEvent && !isWorkdayInProgress)) {
    primaryStatus = 'INCOMPLETE';
    calculationStatus = 'INCOMPLETE';
    flags.add('INCOMPLETE_ATTENDANCE');
  } else if (isHoliday || isRestDay) {
    flags.add(isHoliday ? 'HOLIDAY_WORK' : 'REST_DAY_WORK');
    primaryStatus = lateDurationMinutes > 0 ? 'LATE' : 'PRESENT';
  } else if (lateDurationMinutes > 0) {
    primaryStatus = 'LATE';
  } else if (lastClockOutEvent && workDurationMinutes > 0 && workDurationMinutes < policy.halfDayThresholdMinutes) {
    primaryStatus = 'HALF_DAY';
    flags.add('HALF_DAY');
  } else if (earlyDepartureMinutes > 0 && !lateDurationMinutes) {
    primaryStatus = 'EARLY_DEPARTURE';
  } else {
    primaryStatus = 'PRESENT';
  }

  if (firstClockInEvent && !lastClockOutEvent && isWorkdayInProgress) {
    calculationStatus = 'PENDING';
    flags.add('ACTIVE_SHIFT');
  }

  // Legacy 4-state status for backwards compatibility with /hr/attendance/daily
  let legacyStatus: DailyCalculationResult['legacyStatus'] = 'ABSENT';
  if (approvedLeave) legacyStatus = 'ON_LEAVE';
  else if (firstClockInEvent && lateDurationMinutes > 0) legacyStatus = 'LATE';
  else if (firstClockInEvent) legacyStatus = 'PRESENT';

  return {
    date,
    firstClockIn,
    lastClockOut,
    workDurationMinutes,
    breakDurationMinutes,
    lateDurationMinutes,
    earlyDepartureMinutes,
    overtimeMinutes,
    primaryStatus,
    legacyStatus,
    flags: Array.from(flags),
    firstLocation: firstClockInEvent?.locationName ?? firstClockInEvent?.address ?? null,
    firstLocationId: firstClockInEvent?.locationId ?? defaultBranchId ?? null,
    firstDistanceMeters: firstClockInEvent?.distanceMeters ?? null,
    firstAccuracyMeters: firstClockInEvent?.accuracyMeters ?? null,
    firstLocationVerification: firstClockInEvent?.verificationStatus ?? 'UNAVAILABLE',
    isOvernightShift,
    hasPendingCorrection: pendingCorrections.length > 0,
    hasApprovedCorrection,
    effectiveEvents,
    exceptions,
    calculationStatus,
  };
}
