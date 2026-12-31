import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { ApiError, notFound } from '../errors.js';
import { getRequestId, recordAudit, requireAnyPerm, requireAuthMiddleware, requirePerm, requireTenant, } from '../context.js';
import { DEFAULT_ATTENDANCE_POLICY, getLocalDateKey, getLocalTimeHHMM, verifyAgainstAdminLocations, } from '../domain/geolocation.js';
import { calculateStaffDailyAttendance, getDayOfWeekFromDateKey, } from '../domain/attendanceCalc.js';
import { neutralizeCsvCell } from '../domain/security.js';
export function getInstitutionTimeZone(store, institutionId) {
    return store.institutions.find((inst) => inst.id === institutionId)?.timeZone ?? 'UTC';
}
export function getInstitutionAttendancePolicy(store, institutionId) {
    const inst = store.institutions.find((item) => item.id === institutionId);
    return {
        ...DEFAULT_ATTENDANCE_POLICY,
        ...(inst?.attendancePolicy ?? {}),
    };
}
export function getHolidayForDate(store, institutionId, date, timeZone) {
    return store.calendarEvents.find((ev) => ev.institutionId === institutionId &&
        ev.eventType === 'HOLIDAY' &&
        getLocalDateKey(ev.startAt, timeZone) <= date &&
        getLocalDateKey(ev.endAt, timeZone) >= date);
}
/**
 * Computes one employee's daily summary using the pure deterministic engine.
 * Original clock events remain immutable; approved corrections are overlaid dynamically.
 */
export function getStaffDaySummary(store, institutionId, profile, date) {
    const timeZone = getInstitutionTimeZone(store, institutionId);
    const policy = getInstitutionAttendancePolicy(store, institutionId);
    const membership = store.memberships.find((item) => item.id === profile.membershipId);
    const user = membership ? store.users.find((item) => item.id === membership.userId) : undefined;
    const department = profile.departmentId
        ? store.departments.find((item) => item.id === profile.departmentId)
        : undefined;
    const branch = store.branches.find((item) => item.id === profile.branchId);
    const rawEvents = store.employeeClockEvents.filter((event) => event.institutionId === institutionId &&
        event.membershipId === profile.membershipId &&
        getLocalDateKey(event.occurredAt, timeZone) === date);
    const corrections = store.attendanceCorrections.filter((item) => item.institutionId === institutionId &&
        item.membershipId === profile.membershipId &&
        (item.subjectType ?? 'STAFF') === 'STAFF' &&
        item.requestDate === date);
    const holiday = getHolidayForDate(store, institutionId, date, timeZone);
    const dayOfWeek = getDayOfWeekFromDateKey(date);
    const isRestDay = !policy.workingDays.includes(dayOfWeek);
    const calc = calculateStaffDailyAttendance({
        date,
        timeZone,
        scheduleStart: profile.scheduleStart,
        scheduleEnd: profile.scheduleEnd,
        defaultBranchId: profile.branchId,
        defaultBranchName: branch?.name,
        policy,
        rawEvents,
        corrections,
        isHoliday: Boolean(holiday),
        holidayTitle: holiday?.title,
        isRestDay,
    });
    return {
        membershipId: profile.membershipId,
        employeeId: profile.employeeNumber,
        name: user?.name ?? 'Unknown employee',
        department: department?.name ?? 'Unassigned',
        departmentId: profile.departmentId ?? null,
        branch: branch?.name ?? 'Unassigned',
        branchId: profile.branchId,
        schedule: `${profile.scheduleStart}-${profile.scheduleEnd}`,
        firstClockIn: calc.firstClockIn,
        lastClockOut: calc.lastClockOut,
        // Legacy 4-state status retained for backwards compatibility with /hr/attendance/daily
        status: calc.legacyStatus,
        primaryStatus: calc.primaryStatus,
        flags: calc.flags,
        calculationStatus: calc.calculationStatus,
        durationMinutes: calc.workDurationMinutes,
        workDurationMinutes: calc.workDurationMinutes,
        breakDurationMinutes: calc.breakDurationMinutes,
        lateDurationMinutes: calc.lateDurationMinutes,
        earlyDepartureMinutes: calc.earlyDepartureMinutes,
        overtimeMinutes: calc.overtimeMinutes,
        isOvernightShift: calc.isOvernightShift,
        hasPendingCorrection: calc.hasPendingCorrection,
        hasApprovedCorrection: calc.hasApprovedCorrection,
        firstLocation: calc.firstLocation,
        firstLocationId: calc.firstLocationId,
        firstDistanceMeters: calc.firstDistanceMeters,
        firstAccuracyMeters: calc.firstAccuracyMeters,
        firstLocationVerification: calc.firstLocationVerification,
        eventCount: calc.effectiveEvents.length,
        events: calc.effectiveEvents,
        rawEvents,
        exceptions: calc.exceptions,
    };
}
/**
 * Applies an approved correction.
 * IMPORTANT: Staff clock events remain strictly immutable — approved staff corrections
 * are dynamically overlaid by calculateStaffDailyAttendance() so original timestamps
 * are never overwritten or destroyed. Student session records are updated with method='CORRECTION'.
 */
export function applyApprovedCorrection(store, correction) {
    if ((correction.subjectType ?? 'STAFF') === 'STUDENT' && correction.sessionId) {
        const session = store.attendanceSessions.find((s) => s.id === correction.sessionId && s.institutionId === correction.institutionId);
        if (!session)
            return;
        const validStatuses = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'];
        const target = correction.requestedValue.toUpperCase();
        if (!validStatuses.includes(target))
            return;
        const existing = session.records.find((r) => r.studentId === correction.membershipId);
        if (existing) {
            existing.status = target;
            existing.method = 'CORRECTION';
        }
        else {
            session.records.push({
                studentId: correction.membershipId,
                status: target,
                method: 'CORRECTION',
                checkedInAt: new Date().toISOString(),
                verificationStatus: 'UNAVAILABLE',
            });
        }
    }
}
function getCurrentClockState(events) {
    const ordered = [...events].sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
    let state = 'OUT';
    for (const event of ordered) {
        if (event.eventType === 'CLOCK_IN')
            state = 'CLOCKED_IN';
        else if (event.eventType === 'BREAK_START')
            state = 'ON_BREAK';
        else if (event.eventType === 'BREAK_END')
            state = 'CLOCKED_IN';
        else if (event.eventType === 'CLOCK_OUT')
            state = 'OUT';
    }
    return state;
}
function buildDateRange(from, to, maxDays = 93) {
    const start = new Date(`${from}T00:00:00.000Z`);
    const end = new Date(`${to}T00:00:00.000Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start)
        return [from];
    const dates = [];
    const cursor = new Date(start);
    let safety = 0;
    while (cursor <= end && safety < maxDays) {
        dates.push(cursor.toISOString().slice(0, 10));
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        safety += 1;
    }
    return dates;
}
function addDays(dateKey, delta) {
    const d = new Date(`${dateKey}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() + delta);
    return d.toISOString().slice(0, 10);
}
export function createAttendanceRouter(store) {
    const router = Router();
    const requireAuth = requireAuthMiddleware(store);
    function getScopedDepartmentIds(request) {
        const { institutionId, membershipId, roleKeys } = request.appAuth;
        if (roleKeys.includes('school_admin'))
            return null; // full org scope
        if (roleKeys.includes('department_admin')) {
            const mem = store.memberships.find((m) => m.id === membershipId && m.institutionId === institutionId);
            if (mem?.departmentIds && mem.departmentIds.length > 0)
                return mem.departmentIds;
        }
        return null;
    }
    function isProfileInScope(request, profile) {
        const scopedDepts = getScopedDepartmentIds(request);
        if (!scopedDepts)
            return true;
        return Boolean(profile.departmentId && scopedDepts.includes(profile.departmentId));
    }
    function canManageAllClasses(request) {
        const { roleKeys, permissions } = request.appAuth;
        return (roleKeys.includes('school_admin') ||
            roleKeys.includes('department_admin') ||
            permissions.includes('attendance.manage') ||
            permissions.includes('teach.override'));
    }
    function assertSessionTeachAccess(request, classId) {
        const { institutionId, membershipId } = request.appAuth;
        const cls = store.classes.find((c) => c.id === classId && c.institutionId === institutionId);
        if (!cls)
            throw notFound(getRequestId(request));
        if (canManageAllClasses(request))
            return cls;
        const allocated = store.allocations.some((a) => a.classId === cls.id && a.membershipId === membershipId);
        if (!allocated)
            throw notFound(getRequestId(request));
        return cls;
    }
    function enrichSession(session, includeAllRecords, viewerMembershipId) {
        const cls = store.classes.find((c) => c.id === session.classId);
        const course = cls ? store.courses.find((c) => c.id === cls.courseId) : undefined;
        const location = session.locationId
            ? store.branches.find((b) => b.id === session.locationId && b.institutionId === session.institutionId)
            : store.branches.find((b) => b.institutionId === session.institutionId && b.isDefault && b.active);
        const enrolled = store.enrollments
            .filter((e) => e.institutionId === session.institutionId && e.classId === session.classId && e.status === 'ENROLLED')
            .map((e) => {
            const mem = store.memberships.find((m) => m.id === e.membershipId);
            const user = mem ? store.users.find((u) => u.id === mem.userId) : undefined;
            return { membershipId: e.membershipId, name: user?.name ?? 'Unknown student', email: user?.email ?? '' };
        });
        const visibleRecords = includeAllRecords
            ? session.records.map((record) => {
                const mem = store.memberships.find((m) => m.id === record.studentId);
                const user = mem ? store.users.find((u) => u.id === mem.userId) : undefined;
                return { ...record, studentName: user?.name ?? 'Unknown student' };
            })
            : session.records
                .filter((record) => record.studentId === viewerMembershipId)
                .map((record) => ({ ...record }));
        return {
            ...session,
            status: session.status ?? 'OPEN',
            opensAt: session.opensAt ?? session.sessionDate,
            courseCode: course?.code ?? cls?.courseId ?? 'Class',
            courseTitle: course?.title ?? 'Class session',
            section: cls?.section ?? '',
            location: location
                ? {
                    id: location.id,
                    name: location.name,
                    code: location.code,
                    address: location.address,
                    latitude: location.latitude,
                    longitude: location.longitude,
                    radiusMeters: session.radiusOverrideMeters ?? location.radiusMeters,
                }
                : null,
            enrolledCount: enrolled.length,
            roster: includeAllRecords ? enrolled : undefined,
            records: visibleRecords,
            summary: {
                present: session.records.filter((r) => r.status === 'PRESENT').length,
                late: session.records.filter((r) => r.status === 'LATE').length,
                absent: session.records.filter((r) => r.status === 'ABSENT').length,
                excused: session.records.filter((r) => r.status === 'EXCUSED').length,
                verified: session.records.filter((r) => r.verificationStatus === 'VERIFIED').length,
            },
        };
    }
    function buildStudentRows(request, institutionId, date, filters) {
        const timeZone = getInstitutionTimeZone(store, institutionId);
        const includeAll = canManageAllClasses(request);
        const scopedDepts = getScopedDepartmentIds(request);
        const visibleSessions = store.attendanceSessions.filter((s) => {
            if (s.institutionId !== institutionId)
                return false;
            if (getLocalDateKey(s.sessionDate, timeZone) !== date)
                return false;
            if (filters.classId && s.classId !== filters.classId)
                return false;
            if (filters.locationId && s.locationId !== filters.locationId)
                return false;
            if (!includeAll) {
                return store.allocations.some((a) => a.classId === s.classId && a.membershipId === request.appAuth.membershipId);
            }
            return true;
        });
        return visibleSessions.flatMap((session) => {
            const cls = store.classes.find((c) => c.id === session.classId);
            const course = cls ? store.courses.find((c) => c.id === cls.courseId) : undefined;
            const location = session.locationId ? store.branches.find((b) => b.id === session.locationId) : undefined;
            if (filters.departmentId && course?.departmentId !== filters.departmentId)
                return [];
            if (scopedDepts && course?.departmentId && !scopedDepts.includes(course.departmentId))
                return [];
            const enrolled = store.enrollments.filter((e) => e.institutionId === institutionId && e.classId === session.classId && e.status === 'ENROLLED');
            return enrolled.map((enrollment) => {
                const mem = store.memberships.find((m) => m.id === enrollment.membershipId);
                const user = mem ? store.users.find((u) => u.id === mem.userId) : undefined;
                const record = session.records.find((r) => r.studentId === enrollment.membershipId);
                const flags = [];
                if (record?.verificationStatus === 'UNVERIFIED')
                    flags.push('OUTSIDE_LOCATION');
                if (record?.method === 'CORRECTION')
                    flags.push('CORRECTED');
                const primaryStatus = record?.status ?? (session.status === 'OPEN' ? 'IN_PROGRESS' : 'ABSENT');
                return {
                    id: `student_${session.id}_${enrollment.membershipId}`,
                    subjectType: 'STUDENT',
                    membershipId: enrollment.membershipId,
                    sessionId: session.id,
                    classId: session.classId,
                    departmentId: course?.departmentId ?? null,
                    identifier: course?.code ?? 'CLASS',
                    name: user?.name ?? 'Unknown student',
                    group: `${course?.code ?? 'Class'}${cls?.section ? ` · Sec ${cls.section}` : ''}`,
                    locationId: record?.locationId ?? location?.id ?? null,
                    locationName: record?.locationName ?? location?.name ?? 'Unassigned',
                    checkInTime: getLocalTimeHHMM(record?.checkedInAt, timeZone),
                    checkOutTime: null,
                    workDurationMinutes: 0,
                    breakDurationMinutes: 0,
                    lateDurationMinutes: 0,
                    earlyDepartureMinutes: 0,
                    overtimeMinutes: 0,
                    durationMinutes: 0,
                    status: primaryStatus,
                    primaryStatus,
                    flags,
                    calculationStatus: (record ? 'COMPLETE' : session.status === 'OPEN' ? 'PENDING' : 'COMPLETE'),
                    verificationStatus: (record?.verificationStatus ?? 'UNAVAILABLE'),
                    distanceMeters: record?.distanceMeters ?? null,
                    accuracyMeters: record?.accuracyMeters ?? null,
                    eventCount: record?.checkedInAt ? 1 : 0,
                    exceptionCount: record?.verificationStatus === 'UNVERIFIED' ? 1 : 0,
                };
            });
        });
    }
    function syncDetectedExceptions(institutionId, membershipId, date, detected) {
        const nowIso = new Date().toISOString();
        return detected.map((ex) => {
            const key = `${institutionId}:${membershipId}:${date}:${ex.category}`;
            let persisted = store.attendanceExceptionRecords.find((r) => r.key === key && r.institutionId === institutionId);
            if (!persisted) {
                persisted = {
                    id: `exc_${randomUUID().slice(0, 8)}`,
                    key,
                    institutionId,
                    membershipId,
                    date,
                    category: ex.category,
                    severity: ex.severity,
                    status: 'OPEN',
                    comments: [],
                    updatedAt: nowIso,
                };
                store.attendanceExceptionRecords.push(persisted);
            }
            const profile = store.employeeAttendanceProfiles.find((p) => p.membershipId === membershipId);
            const mem = store.memberships.find((m) => m.id === membershipId);
            const user = mem ? store.users.find((u) => u.id === mem.userId) : undefined;
            const dept = profile?.departmentId ? store.departments.find((d) => d.id === profile.departmentId) : undefined;
            return {
                id: persisted.id,
                membershipId,
                employeeId: profile?.employeeNumber ?? 'Member',
                employeeName: user?.name ?? 'Unknown employee',
                department: dept?.name ?? 'Unassigned',
                departmentId: profile?.departmentId ?? null,
                date,
                category: ex.category,
                severity: persisted.severity,
                recordedTime: ex.recordedTime,
                expectedTime: ex.expectedTime,
                summary: ex.summary,
                status: persisted.status,
                comments: persisted.comments,
                resolutionNote: persisted.resolutionNote ?? null,
                resolvedById: persisted.resolvedById ?? null,
                resolvedAt: persisted.resolvedAt ?? null,
                updatedAt: persisted.updatedAt,
            };
        });
    }
    // ============================================================
    // 1. ADMIN GEOLOCATION ZONES (/attendance/locations)
    // ============================================================
    router.get('/attendance/locations', requireAuth, requireTenant, requirePerm('institution.read'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const includeInactive = request.query.includeInactive === 'true';
        const items = store.branches.filter((b) => b.institutionId === institutionId && (includeInactive || b.active));
        response.json({ items });
    });
    router.post('/attendance/locations', requireAuth, requireTenant, requirePerm('attendance.settings.manage'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const policy = getInstitutionAttendancePolicy(store, institutionId);
            const input = z.object({
                name: z.string().trim().min(2).max(120),
                code: z.string().trim().min(2).max(20),
                address: z.string().trim().max(240).optional(),
                latitude: z.number().min(-90).max(90),
                longitude: z.number().min(-180).max(180),
                radiusMeters: z.number().int().min(10).max(5000).default(policy.defaultRadiusMeters),
                isDefault: z.boolean().default(false),
                active: z.boolean().default(true),
            }).parse(request.body);
            if (store.branches.some((b) => b.institutionId === institutionId && b.code.toLowerCase() === input.code.toLowerCase())) {
                throw new ApiError(409, 'DUPLICATE_LOCATION_CODE', 'A location with this code already exists.');
            }
            if (input.isDefault) {
                for (const existing of store.branches) {
                    if (existing.institutionId === institutionId)
                        existing.isDefault = false;
                }
            }
            const location = {
                id: `loc_${randomUUID().slice(0, 8)}`,
                institutionId,
                name: input.name,
                code: input.code.toUpperCase(),
                address: input.address,
                latitude: input.latitude,
                longitude: input.longitude,
                radiusMeters: input.radiusMeters,
                isDefault: input.isDefault || !store.branches.some((b) => b.institutionId === institutionId && b.isDefault),
                active: input.active,
            };
            store.branches.push(location);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ATTENDANCE_LOCATION_CREATED',
                entityType: 'AttendanceBranch',
                entityId: location.id,
                requestId: getRequestId(request),
                summary: {
                    name: location.name,
                    code: location.code,
                    latitude: location.latitude,
                    longitude: location.longitude,
                    radiusMeters: location.radiusMeters,
                },
            });
            response.status(201).json({ location });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/attendance/locations/:id', requireAuth, requireTenant, requirePerm('attendance.settings.manage'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const location = store.branches.find((b) => b.id === request.params.id && b.institutionId === institutionId);
            if (!location)
                throw notFound(getRequestId(request));
            const input = z.object({
                name: z.string().trim().min(2).max(120).optional(),
                code: z.string().trim().min(2).max(20).optional(),
                address: z.string().trim().max(240).nullable().optional(),
                latitude: z.number().min(-90).max(90).optional(),
                longitude: z.number().min(-180).max(180).optional(),
                radiusMeters: z.number().int().min(10).max(5000).optional(),
                isDefault: z.boolean().optional(),
                active: z.boolean().optional(),
            }).parse(request.body);
            if (input.code &&
                store.branches.some((b) => b.institutionId === institutionId && b.id !== location.id && b.code.toLowerCase() === input.code.toLowerCase())) {
                throw new ApiError(409, 'DUPLICATE_LOCATION_CODE', 'A location with this code already exists.');
            }
            if (input.isDefault === true) {
                for (const existing of store.branches) {
                    if (existing.institutionId === institutionId)
                        existing.isDefault = false;
                }
                location.isDefault = true;
            }
            else if (input.isDefault === false) {
                location.isDefault = false;
            }
            if (input.name !== undefined)
                location.name = input.name;
            if (input.code !== undefined)
                location.code = input.code.toUpperCase();
            if (input.address !== undefined)
                location.address = input.address ?? undefined;
            if (input.latitude !== undefined)
                location.latitude = input.latitude;
            if (input.longitude !== undefined)
                location.longitude = input.longitude;
            if (input.radiusMeters !== undefined)
                location.radiusMeters = input.radiusMeters;
            if (input.active !== undefined)
                location.active = input.active;
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ATTENDANCE_LOCATION_UPDATED',
                entityType: 'AttendanceBranch',
                entityId: location.id,
                requestId: getRequestId(request),
                summary: {
                    name: location.name,
                    latitude: location.latitude,
                    longitude: location.longitude,
                    radiusMeters: location.radiusMeters,
                    active: location.active,
                    isDefault: location.isDefault,
                },
            });
            response.json({ location });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/attendance/locations/:id', requireAuth, requireTenant, requirePerm('attendance.settings.manage'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const idx = store.branches.findIndex((b) => b.id === request.params.id && b.institutionId === institutionId);
            if (idx === -1)
                throw notFound(getRequestId(request));
            const location = store.branches[idx];
            const usedByProfiles = store.employeeAttendanceProfiles.some((p) => p.institutionId === institutionId && p.branchId === location.id);
            const usedBySessions = store.attendanceSessions.some((s) => s.institutionId === institutionId && s.locationId === location.id);
            if (usedByProfiles || usedBySessions) {
                throw new ApiError(409, 'LOCATION_IN_USE', 'This location is referenced by staff profiles or attendance sessions. Deactivate it instead.');
            }
            store.branches.splice(idx, 1);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ATTENDANCE_LOCATION_DELETED',
                entityType: 'AttendanceBranch',
                entityId: location.id,
                requestId: getRequestId(request),
                summary: { name: location.name, code: location.code },
            });
            response.json({ deleted: true });
        }
        catch (error) {
            next(error);
        }
    });
    // ============================================================
    // 2. ATTENDANCE POLICY & HOLIDAY CALENDAR (reuses CalendarEvent)
    // ============================================================
    router.get('/attendance/settings', requireAuth, requireTenant, requirePerm('institution.read'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const inst = store.institutions.find((item) => item.id === institutionId);
        response.json({
            policy: getInstitutionAttendancePolicy(store, institutionId),
            timeZone: inst?.timeZone ?? 'UTC',
            departments: store.departments.filter((d) => d.institutionId === institutionId),
        });
    });
    router.patch('/attendance/settings', requireAuth, requireTenant, requirePerm('attendance.settings.manage'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const inst = store.institutions.find((item) => item.id === institutionId);
            if (!inst)
                throw notFound(getRequestId(request));
            const input = z.object({
                enforceGeofenceForStaff: z.boolean().optional(),
                enforceGeofenceForStudents: z.boolean().optional(),
                requireHighAccuracy: z.boolean().optional(),
                maxAccuracyMeters: z.number().int().min(10).max(1000).optional(),
                defaultRadiusMeters: z.number().int().min(10).max(5000).optional(),
                staffLateGraceMinutes: z.number().int().min(0).max(180).optional(),
                studentLateGraceMinutes: z.number().int().min(0).max(180).optional(),
                earlyDepartureGraceMinutes: z.number().int().min(0).max(180).optional(),
                defaultBreakMinutes: z.number().int().min(0).max(240).optional(),
                maxBreakMinutes: z.number().int().min(0).max(360).optional(),
                halfDayThresholdMinutes: z.number().int().min(60).max(480).optional(),
                overtimeThresholdMinutes: z.number().int().min(180).max(960).optional(),
                workingDays: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
                allowSelfCorrection: z.boolean().optional(),
            }).parse(request.body);
            const previous = getInstitutionAttendancePolicy(store, institutionId);
            inst.attendancePolicy = {
                ...previous,
                ...input,
            };
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ATTENDANCE_POLICY_UPDATED',
                entityType: 'Institution',
                entityId: institutionId,
                requestId: getRequestId(request),
                summary: { previous, next: inst.attendancePolicy },
            });
            response.json({ policy: inst.attendancePolicy });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/attendance/holidays', requireAuth, requireTenant, requirePerm('institution.read'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const timeZone = getInstitutionTimeZone(store, institutionId);
        const items = store.calendarEvents
            .filter((ev) => ev.institutionId === institutionId && ev.eventType === 'HOLIDAY')
            .sort((a, b) => a.startAt.localeCompare(b.startAt))
            .map((ev) => ({
            id: ev.id,
            title: ev.title,
            startDate: getLocalDateKey(ev.startAt, timeZone),
            endDate: getLocalDateKey(ev.endAt, timeZone),
        }));
        response.json({ items });
    });
    router.post('/attendance/holidays', requireAuth, requireTenant, requirePerm('attendance.settings.manage'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const input = z.object({
                title: z.string().trim().min(2).max(120),
                startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
                endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
            }).parse(request.body);
            const endDate = input.endDate && input.endDate >= input.startDate ? input.endDate : input.startDate;
            const event = {
                id: `cal_holiday_${randomUUID().slice(0, 8)}`,
                institutionId,
                sourceType: 'INSTITUTION',
                title: input.title,
                eventType: 'HOLIDAY',
                startAt: `${input.startDate}T00:00:00.000Z`,
                endAt: `${endDate}T23:59:59.000Z`,
                isPrivate: false,
            };
            store.calendarEvents.push(event);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ATTENDANCE_HOLIDAY_CREATED',
                entityType: 'CalendarEvent',
                entityId: event.id,
                requestId: getRequestId(request),
                summary: { title: input.title, startDate: input.startDate, endDate },
            });
            response.status(201).json({ holiday: { id: event.id, title: event.title, startDate: input.startDate, endDate } });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/attendance/holidays/:id', requireAuth, requireTenant, requirePerm('attendance.settings.manage'), (request, response, next) => {
        const institutionId = request.appAuth.institutionId;
        const idx = store.calendarEvents.findIndex((ev) => ev.id === request.params.id && ev.institutionId === institutionId && ev.eventType === 'HOLIDAY');
        if (idx === -1) {
            next(notFound(getRequestId(request)));
            return;
        }
        store.calendarEvents.splice(idx, 1);
        response.json({ deleted: true });
    });
    // ============================================================
    // 3. SELF-SERVICE STATUS & GEOLOCATION CHECK-IN
    // ============================================================
    router.get('/attendance/my-status', requireAuth, requireTenant, (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const membershipId = request.appAuth.membershipId;
        const timeZone = getInstitutionTimeZone(store, institutionId);
        const today = typeof request.query.date === 'string'
            ? request.query.date.slice(0, 10)
            : getLocalDateKey(new Date().toISOString(), timeZone);
        const staffProfile = store.employeeAttendanceProfiles.find((p) => p.institutionId === institutionId && p.membershipId === membershipId);
        const staffSummary = staffProfile ? getStaffDaySummary(store, institutionId, staffProfile, today) : null;
        const clockState = staffSummary ? getCurrentClockState(staffSummary.rawEvents) : null;
        const enrolledClassIds = new Set(store.enrollments
            .filter((e) => e.institutionId === institutionId && e.membershipId === membershipId && e.status === 'ENROLLED')
            .map((e) => e.classId));
        const studentSessions = store.attendanceSessions
            .filter((s) => s.institutionId === institutionId && enrolledClassIds.has(s.classId))
            .sort((a, b) => Date.parse(b.sessionDate) - Date.parse(a.sessionDate))
            .map((session) => enrichSession(session, false, membershipId));
        const locations = store.branches.filter((b) => b.institutionId === institutionId && b.active);
        response.json({
            date: today,
            timeZone,
            policy: getInstitutionAttendancePolicy(store, institutionId),
            locations,
            staff: staffProfile
                ? { enrolled: true, clockState, summary: staffSummary }
                : { enrolled: false, clockState: null, summary: null },
            student: { enrolledClasses: Array.from(enrolledClassIds), sessions: studentSessions },
        });
    });
    router.post('/attendance/staff/clock', requireAuth, requireTenant, requirePerm('attendance.check_in'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const membershipId = request.appAuth.membershipId;
            const timeZone = getInstitutionTimeZone(store, institutionId);
            const policy = getInstitutionAttendancePolicy(store, institutionId);
            const input = z.object({
                eventType: z.enum(['CLOCK_IN', 'CLOCK_OUT', 'BREAK_START', 'BREAK_END']),
                latitude: z.number().min(-90).max(90).optional(),
                longitude: z.number().min(-180).max(180).optional(),
                accuracyMeters: z.number().min(0).max(50000).optional(),
                address: z.string().trim().max(240).optional(),
                locationId: z.string().optional(),
            }).parse(request.body);
            const profile = store.employeeAttendanceProfiles.find((p) => p.institutionId === institutionId && p.membershipId === membershipId);
            if (!profile) {
                throw new ApiError(404, 'STAFF_PROFILE_NOT_FOUND', 'No staff attendance profile is assigned to your account.');
            }
            if (input.locationId) {
                const exists = store.branches.some((b) => b.id === input.locationId && b.institutionId === institutionId && b.active);
                if (!exists)
                    throw notFound(getRequestId(request));
            }
            const nowIso = new Date().toISOString();
            const todayKey = getLocalDateKey(nowIso, timeZone);
            const todayEvents = store.employeeClockEvents.filter((e) => e.institutionId === institutionId &&
                e.membershipId === membershipId &&
                getLocalDateKey(e.occurredAt, timeZone) === todayKey);
            const currentState = getCurrentClockState(todayEvents);
            if (input.eventType === 'CLOCK_IN' && currentState !== 'OUT') {
                throw new ApiError(409, 'ALREADY_CLOCKED_IN', 'You are already clocked in for today.');
            }
            if (input.eventType === 'CLOCK_OUT' && currentState === 'OUT') {
                throw new ApiError(409, 'NOT_CLOCKED_IN', 'You must clock in before clocking out.');
            }
            if (input.eventType === 'BREAK_START' && currentState !== 'CLOCKED_IN') {
                throw new ApiError(409, 'INVALID_CLOCK_TRANSITION', 'You can only start a break while clocked in.');
            }
            if (input.eventType === 'BREAK_END' && currentState !== 'ON_BREAK') {
                throw new ApiError(409, 'INVALID_CLOCK_TRANSITION', 'You are not currently on a break.');
            }
            const coords = input.latitude !== undefined && input.longitude !== undefined
                ? { latitude: input.latitude, longitude: input.longitude, accuracyMeters: input.accuracyMeters }
                : null;
            const geo = verifyAgainstAdminLocations({
                coords,
                locations: store.branches.filter((b) => b.institutionId === institutionId),
                preferredLocationId: input.locationId,
                maxAccuracyMeters: policy.maxAccuracyMeters,
                requireHighAccuracy: policy.requireHighAccuracy,
            });
            if (policy.enforceGeofenceForStaff && geo.status !== 'VERIFIED') {
                throw new ApiError(403, 'OUTSIDE_GEOFENCE', geo.reason, [
                    { field: 'location', code: geo.status, message: geo.reason },
                ]);
            }
            const matchedBranch = store.branches.find((b) => b.id === (geo.matchedLocationId ?? geo.nearestLocationId ?? profile.branchId));
            const event = {
                id: `evt_${randomUUID().slice(0, 8)}`,
                institutionId,
                membershipId,
                eventType: input.eventType,
                occurredAt: nowIso,
                address: input.address ?? matchedBranch?.address ?? matchedBranch?.name,
                latitude: input.latitude,
                longitude: input.longitude,
                accuracyMeters: geo.accuracyMeters ?? undefined,
                distanceMeters: geo.distanceMeters ?? undefined,
                locationId: geo.matchedLocationId ?? geo.nearestLocationId ?? profile.branchId,
                locationName: geo.matchedLocationName ?? geo.nearestLocationName ?? matchedBranch?.name,
                source: coords ? 'GEOLOCATION' : 'MANUAL',
                verificationStatus: geo.status,
            };
            store.employeeClockEvents.push(event);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'STAFF_ATTENDANCE_CLOCK',
                entityType: 'EmployeeClockEvent',
                entityId: event.id,
                requestId: getRequestId(request),
                summary: {
                    eventType: event.eventType,
                    verificationStatus: geo.status,
                    distanceMeters: geo.distanceMeters,
                    locationName: event.locationName,
                },
            });
            response.status(201).json({
                event,
                verification: geo,
                summary: getStaffDaySummary(store, institutionId, profile, todayKey),
                clockState: getCurrentClockState([...todayEvents, event]),
            });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/student/check-in', requireAuth, requireTenant, requirePerm('attendance.check_in'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const membershipId = request.appAuth.membershipId;
            const policy = getInstitutionAttendancePolicy(store, institutionId);
            const input = z.object({
                sessionId: z.string().min(1),
                latitude: z.number().min(-90).max(90).optional(),
                longitude: z.number().min(-180).max(180).optional(),
                accuracyMeters: z.number().min(0).max(50000).optional(),
            }).parse(request.body);
            const session = store.attendanceSessions.find((s) => s.id === input.sessionId && s.institutionId === institutionId);
            if (!session)
                throw notFound(getRequestId(request));
            const enrolled = store.enrollments.some((e) => e.institutionId === institutionId &&
                e.classId === session.classId &&
                e.membershipId === membershipId &&
                e.status === 'ENROLLED');
            if (!enrolled)
                throw notFound(getRequestId(request));
            const sessionStatus = session.status ?? 'OPEN';
            if (sessionStatus === 'CLOSED') {
                throw new ApiError(409, 'SESSION_CLOSED', 'This attendance session is closed.');
            }
            if (session.closesAt && Date.now() > Date.parse(session.closesAt)) {
                session.status = 'CLOSED';
                throw new ApiError(409, 'SESSION_CLOSED', 'This attendance session window has expired.');
            }
            if (session.records.some((r) => r.studentId === membershipId)) {
                throw new ApiError(409, 'ALREADY_CHECKED_IN', 'You have already checked in for this session.');
            }
            const coords = input.latitude !== undefined && input.longitude !== undefined
                ? { latitude: input.latitude, longitude: input.longitude, accuracyMeters: input.accuracyMeters }
                : null;
            const geo = verifyAgainstAdminLocations({
                coords,
                locations: store.branches.filter((b) => b.institutionId === institutionId),
                preferredLocationId: session.locationId,
                radiusOverrideMeters: session.radiusOverrideMeters,
                maxAccuracyMeters: policy.maxAccuracyMeters,
                requireHighAccuracy: policy.requireHighAccuracy,
            });
            if (policy.enforceGeofenceForStudents && geo.status !== 'VERIFIED') {
                throw new ApiError(403, 'OUTSIDE_GEOFENCE', geo.reason, [
                    { field: 'location', code: geo.status, message: geo.reason },
                ]);
            }
            const now = Date.now();
            const opensAtMs = Date.parse(session.opensAt ?? session.sessionDate);
            const graceMinutes = session.lateGraceMinutes ?? policy.studentLateGraceMinutes;
            const isLate = Number.isFinite(opensAtMs) && now > opensAtMs + graceMinutes * 60_000;
            const recordStatus = isLate ? 'LATE' : 'PRESENT';
            const record = {
                studentId: membershipId,
                status: recordStatus,
                checkedInAt: new Date(now).toISOString(),
                method: coords ? 'GEOLOCATION' : 'MANUAL',
                latitude: input.latitude,
                longitude: input.longitude,
                accuracyMeters: geo.accuracyMeters ?? undefined,
                distanceMeters: geo.distanceMeters ?? undefined,
                locationId: geo.matchedLocationId ?? geo.nearestLocationId ?? session.locationId,
                locationName: geo.matchedLocationName ?? geo.nearestLocationName,
                verificationStatus: geo.status,
            };
            session.records.push(record);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'STUDENT_ATTENDANCE_CHECK_IN',
                entityType: 'AttendanceSession',
                entityId: session.id,
                requestId: getRequestId(request),
                summary: {
                    classId: session.classId,
                    status: record.status,
                    verificationStatus: geo.status,
                    distanceMeters: geo.distanceMeters,
                    locationName: record.locationName,
                },
            });
            response.status(201).json({ record, verification: geo, sessionId: session.id });
        }
        catch (error) {
            next(error);
        }
    });
    // ============================================================
    // 4. EMPLOYEE-CENTRIC DAILY & OVERVIEW (no N+1 full events!)
    // ============================================================
    function buildUnifiedDaily(request) {
        const institutionId = request.appAuth.institutionId;
        const timeZone = getInstitutionTimeZone(store, institutionId);
        const date = typeof request.query.date === 'string' && request.query.date
            ? request.query.date.slice(0, 10)
            : getLocalDateKey(new Date().toISOString(), timeZone);
        const subjectType = typeof request.query.subjectType === 'string' ? request.query.subjectType.toLowerCase() : 'all';
        const search = typeof request.query.search === 'string' ? request.query.search.trim().toLowerCase() : '';
        const statusFilter = typeof request.query.status === 'string' ? request.query.status.toUpperCase() : '';
        const verificationFilter = typeof request.query.verificationStatus === 'string' ? request.query.verificationStatus.toUpperCase() : '';
        const locationId = typeof request.query.locationId === 'string' ? request.query.locationId : '';
        const departmentId = typeof request.query.departmentId === 'string' ? request.query.departmentId : '';
        const classId = typeof request.query.classId === 'string' ? request.query.classId : '';
        const sort = typeof request.query.sort === 'string' ? request.query.sort : 'name';
        const page = Math.max(1, Number.parseInt(typeof request.query.page === 'string' ? request.query.page : '1', 10) || 1);
        const pageSize = Math.min(100, Math.max(1, Number.parseInt(typeof request.query.pageSize === 'string' ? request.query.pageSize : '20', 10) || 20));
        const includeEvents = request.query.includeEvents === 'true';
        const hasStaffView = request.appAuth.permissions.includes('attendance.view');
        const staffRows = hasStaffView
            ? store.employeeAttendanceProfiles
                .filter((p) => p.institutionId === institutionId &&
                isProfileInScope(request, p) &&
                (!departmentId || p.departmentId === departmentId) &&
                (!locationId || p.branchId === locationId))
                .map((profile) => {
                const summary = getStaffDaySummary(store, institutionId, profile, date);
                return {
                    id: `staff_${profile.membershipId}_${date}`,
                    subjectType: 'STAFF',
                    membershipId: profile.membershipId,
                    departmentId: summary.departmentId,
                    identifier: summary.employeeId,
                    name: summary.name,
                    group: summary.department,
                    schedule: summary.schedule,
                    locationId: summary.firstLocationId,
                    locationName: summary.firstLocation ?? summary.branch,
                    checkInTime: summary.firstClockIn,
                    checkOutTime: summary.lastClockOut,
                    workDurationMinutes: summary.workDurationMinutes,
                    breakDurationMinutes: summary.breakDurationMinutes,
                    lateDurationMinutes: summary.lateDurationMinutes,
                    earlyDepartureMinutes: summary.earlyDepartureMinutes,
                    overtimeMinutes: summary.overtimeMinutes,
                    durationMinutes: summary.workDurationMinutes,
                    status: summary.primaryStatus,
                    primaryStatus: summary.primaryStatus,
                    flags: summary.flags,
                    calculationStatus: summary.calculationStatus,
                    verificationStatus: summary.firstLocationVerification,
                    distanceMeters: summary.firstDistanceMeters,
                    accuracyMeters: summary.firstAccuracyMeters,
                    eventCount: summary.eventCount,
                    exceptionCount: summary.exceptions.length,
                    ...(includeEvents ? { events: summary.events } : {}),
                };
            })
            : [];
        const studentRows = buildStudentRows(request, institutionId, date, { departmentId, classId, locationId });
        const combined = subjectType === 'staff'
            ? staffRows
            : subjectType === 'student'
                ? studentRows
                : [...staffRows, ...studentRows];
        const filtered = combined.filter((row) => {
            const matchesSearch = !search ||
                row.name.toLowerCase().includes(search) ||
                row.identifier.toLowerCase().includes(search) ||
                row.group.toLowerCase().includes(search);
            const matchesStatus = !statusFilter || row.primaryStatus === statusFilter || row.flags.includes(statusFilter);
            const matchesVerification = !verificationFilter || row.verificationStatus === verificationFilter;
            return matchesSearch && matchesStatus && matchesVerification;
        });
        if (sort === 'name_desc')
            filtered.sort((a, b) => b.name.localeCompare(a.name));
        else if (sort === 'status')
            filtered.sort((a, b) => a.primaryStatus.localeCompare(b.primaryStatus));
        else if (sort === 'duration')
            filtered.sort((a, b) => b.workDurationMinutes - a.workDurationMinutes);
        else if (sort === 'late')
            filtered.sort((a, b) => b.lateDurationMinutes - a.lateDurationMinutes);
        else if (sort === 'identifier')
            filtered.sort((a, b) => a.identifier.localeCompare(b.identifier));
        else if (sort === 'type')
            filtered.sort((a, b) => a.subjectType.localeCompare(b.subjectType) || a.name.localeCompare(b.name));
        else
            filtered.sort((a, b) => a.name.localeCompare(b.name) || a.identifier.localeCompare(b.identifier));
        const total = filtered.length;
        const items = filtered.slice((page - 1) * pageSize, page * pageSize);
        const summarize = (list) => ({
            total: list.length,
            present: list.filter((r) => r.primaryStatus === 'PRESENT' || r.primaryStatus === 'LATE' || r.primaryStatus === 'EARLY_DEPARTURE' || r.primaryStatus === 'HALF_DAY').length,
            onTime: list.filter((r) => r.primaryStatus === 'PRESENT').length,
            late: list.filter((r) => r.primaryStatus === 'LATE' || r.flags.includes('LATE')).length,
            absent: list.filter((r) => r.primaryStatus === 'ABSENT').length,
            earlyDeparture: list.filter((r) => r.primaryStatus === 'EARLY_DEPARTURE' || r.flags.includes('EARLY_DEPARTURE')).length,
            halfDay: list.filter((r) => r.primaryStatus === 'HALF_DAY').length,
            incomplete: list.filter((r) => r.primaryStatus === 'INCOMPLETE').length,
            onLeave: list.filter((r) => r.primaryStatus === 'ON_LEAVE' || r.primaryStatus === 'EXCUSED').length,
            excusedOrLeave: list.filter((r) => r.primaryStatus === 'ON_LEAVE' || r.primaryStatus === 'EXCUSED').length,
            holiday: list.filter((r) => r.primaryStatus === 'HOLIDAY').length,
            restDay: list.filter((r) => r.primaryStatus === 'REST_DAY').length,
            inProgress: list.filter((r) => r.primaryStatus === 'IN_PROGRESS').length,
            geoVerified: list.filter((r) => r.verificationStatus === 'VERIFIED').length,
            geoUnverified: list.filter((r) => r.verificationStatus === 'UNVERIFIED').length,
            openExceptions: list.reduce((sum, r) => sum + r.exceptionCount, 0),
        });
        return {
            institutionId,
            date,
            timeZone,
            combined,
            staffRows,
            studentRows,
            items,
            kpis: {
                ...summarize(filtered),
                pendingCorrections: store.attendanceCorrections.filter((item) => item.institutionId === institutionId &&
                    (item.status === 'PENDING' || item.status === 'INFO_REQUESTED')).length,
            },
            staffKpis: summarize(staffRows),
            studentKpis: summarize(studentRows),
            pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
            holiday: getHolidayForDate(store, institutionId, date, timeZone) ?? null,
        };
    }
    router.get('/attendance/daily', requireAuth, requireTenant, requireAnyPerm(['attendance.view', 'teach.manage']), (request, response) => {
        const result = buildUnifiedDaily(request);
        response.json({
            date: result.date,
            timeZone: result.timeZone,
            holiday: result.holiday ? { id: result.holiday.id, title: result.holiday.title } : null,
            items: result.items,
            kpis: result.kpis,
            pagination: result.pagination,
        });
    });
    router.get('/attendance/overview', requireAuth, requireTenant, requireAnyPerm(['attendance.view', 'teach.manage']), (request, response) => {
        const result = buildUnifiedDaily(request);
        const { institutionId, date, timeZone, combined, staffRows, studentRows } = result;
        // Department comparison breakdown
        const deptMap = new Map();
        for (const row of combined) {
            const key = row.group || 'Unassigned';
            const entry = deptMap.get(key) ?? { name: key, total: 0, present: 0, late: 0, absent: 0 };
            entry.total += 1;
            if (['PRESENT', 'LATE', 'EARLY_DEPARTURE', 'HALF_DAY'].includes(row.primaryStatus))
                entry.present += 1;
            if (row.primaryStatus === 'LATE' || row.flags.includes('LATE'))
                entry.late += 1;
            if (row.primaryStatus === 'ABSENT')
                entry.absent += 1;
            deptMap.set(key, entry);
        }
        // 7-day trend
        const trendDates = Array.from({ length: 7 }, (_, i) => addDays(date, i - 6));
        const profiles = store.employeeAttendanceProfiles.filter((p) => p.institutionId === institutionId && isProfileInScope(request, p));
        const trend = trendDates.map((d) => {
            let present = 0;
            let late = 0;
            let absent = 0;
            let total = 0;
            for (const profile of profiles) {
                const s = getStaffDaySummary(store, institutionId, profile, d);
                if (s.primaryStatus === 'HOLIDAY' || s.primaryStatus === 'REST_DAY')
                    continue;
                total += 1;
                if (['PRESENT', 'LATE', 'EARLY_DEPARTURE', 'HALF_DAY'].includes(s.primaryStatus))
                    present += 1;
                if (s.primaryStatus === 'LATE' || s.flags.includes('LATE'))
                    late += 1;
                if (s.primaryStatus === 'ABSENT')
                    absent += 1;
            }
            const sessionsOnDay = store.attendanceSessions.filter((s) => s.institutionId === institutionId && getLocalDateKey(s.sessionDate, timeZone) === d);
            for (const session of sessionsOnDay) {
                for (const rec of session.records) {
                    total += 1;
                    if (rec.status === 'PRESENT' || rec.status === 'LATE')
                        present += 1;
                    if (rec.status === 'LATE')
                        late += 1;
                    if (rec.status === 'ABSENT')
                        absent += 1;
                }
            }
            return { date: d, total, present, late, absent, rate: total > 0 ? Math.round((present / total) * 100) : 0 };
        });
        const onTimeVsLate = {
            onTime: combined.filter((r) => r.primaryStatus === 'PRESENT').length,
            late: combined.filter((r) => r.primaryStatus === 'LATE' || r.flags.includes('LATE')).length,
        };
        response.json({
            date,
            timeZone,
            holiday: result.holiday ? { id: result.holiday.id, title: result.holiday.title } : null,
            items: result.items,
            kpis: result.kpis,
            staffKpis: result.staffKpis,
            studentKpis: result.studentKpis,
            distribution: {
                onTimeVsLate,
                presentVsAbsent: {
                    present: result.kpis.present,
                    absent: result.kpis.absent,
                    onLeave: result.kpis.onLeave,
                    other: Math.max(0, result.kpis.total - result.kpis.present - result.kpis.absent - result.kpis.onLeave),
                },
                byGroup: Array.from(deptMap.values()).sort((a, b) => b.total - a.total),
                trend,
            },
            staffCount: staffRows.length,
            studentCount: studentRows.length,
            pagination: result.pagination,
        });
    });
    // ============================================================
    // 5. ON-DEMAND EVENT HISTORY & EMPLOYEE HISTORICAL SEARCH
    // ============================================================
    router.get('/attendance/events/:membershipId', requireAuth, requireTenant, (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const callerMembershipId = request.appAuth.membershipId;
            const targetMembershipId = String(request.params.membershipId);
            const timeZone = getInstitutionTimeZone(store, institutionId);
            const date = typeof request.query.date === 'string' && request.query.date
                ? request.query.date.slice(0, 10)
                : getLocalDateKey(new Date().toISOString(), timeZone);
            const subjectType = typeof request.query.subjectType === 'string' ? request.query.subjectType.toUpperCase() : 'STAFF';
            const sessionId = typeof request.query.sessionId === 'string' ? request.query.sessionId : '';
            const isSelf = targetMembershipId === callerMembershipId;
            const canView = request.appAuth.permissions.includes('attendance.view') || request.appAuth.permissions.includes('teach.manage');
            if (!isSelf && !canView) {
                throw new ApiError(403, 'FORBIDDEN', 'You can only view your own attendance event history.');
            }
            if (subjectType === 'STUDENT' && sessionId) {
                const session = store.attendanceSessions.find((s) => s.id === sessionId && s.institutionId === institutionId);
                if (!session)
                    throw notFound(getRequestId(request));
                const record = session.records.find((r) => r.studentId === targetMembershipId);
                const location = session.locationId ? store.branches.find((b) => b.id === session.locationId) : undefined;
                const corrections = store.attendanceCorrections.filter((c) => c.institutionId === institutionId && c.membershipId === targetMembershipId && c.sessionId === sessionId);
                response.json({
                    subjectType: 'STUDENT',
                    date,
                    events: record?.checkedInAt
                        ? [
                            {
                                id: `${session.id}_${targetMembershipId}`,
                                eventType: record.method === 'GEOLOCATION' ? 'GEO_CHECK_IN' : record.method === 'CORRECTION' ? 'CORRECTION' : 'MANUAL_MARK',
                                occurredAt: record.checkedInAt,
                                address: record.locationName ?? location?.address ?? location?.name,
                                locationName: record.locationName ?? location?.name,
                                latitude: record.latitude,
                                longitude: record.longitude,
                                accuracyMeters: record.accuracyMeters,
                                distanceMeters: record.distanceMeters,
                                source: record.method ?? 'MANUAL',
                                verificationStatus: record.verificationStatus ?? 'UNAVAILABLE',
                                isCorrected: record.method === 'CORRECTION',
                            },
                        ]
                        : [],
                    corrections,
                    exceptions: [],
                });
                return;
            }
            const profile = store.employeeAttendanceProfiles.find((p) => p.institutionId === institutionId && p.membershipId === targetMembershipId);
            if (!profile)
                throw notFound(getRequestId(request));
            if (!isSelf && !isProfileInScope(request, profile))
                throw notFound(getRequestId(request));
            const summary = getStaffDaySummary(store, institutionId, profile, date);
            const corrections = store.attendanceCorrections.filter((c) => c.institutionId === institutionId &&
                c.membershipId === targetMembershipId &&
                (c.subjectType ?? 'STAFF') === 'STAFF' &&
                c.requestDate === date);
            const auditHistory = store.auditEntries.filter((a) => a.institutionId === institutionId &&
                (a.summary.membershipId === targetMembershipId || a.actorId === store.memberships.find((m) => m.id === targetMembershipId)?.userId) &&
                a.action.startsWith('ATTENDANCE_')).slice(0, 15);
            response.json({
                subjectType: 'STAFF',
                date,
                summary: {
                    primaryStatus: summary.primaryStatus,
                    flags: summary.flags,
                    workDurationMinutes: summary.workDurationMinutes,
                    breakDurationMinutes: summary.breakDurationMinutes,
                    lateDurationMinutes: summary.lateDurationMinutes,
                    earlyDepartureMinutes: summary.earlyDepartureMinutes,
                    overtimeMinutes: summary.overtimeMinutes,
                    calculationStatus: summary.calculationStatus,
                    schedule: summary.schedule,
                },
                events: summary.events,
                rawEvents: summary.rawEvents,
                corrections,
                exceptions: syncDetectedExceptions(institutionId, targetMembershipId, date, summary.exceptions),
                auditHistory,
            });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/attendance/employees/:membershipId/history', requireAuth, requireTenant, (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const targetMembershipId = String(request.params.membershipId);
            const timeZone = getInstitutionTimeZone(store, institutionId);
            const today = getLocalDateKey(new Date().toISOString(), timeZone);
            const from = typeof request.query.from === 'string' && request.query.from ? request.query.from.slice(0, 10) : addDays(today, -14);
            const to = typeof request.query.to === 'string' && request.query.to ? request.query.to.slice(0, 10) : today;
            const statusFilter = typeof request.query.status === 'string' ? request.query.status.toUpperCase() : '';
            const isSelf = targetMembershipId === request.appAuth.membershipId;
            const canView = request.appAuth.permissions.includes('attendance.view');
            if (!isSelf && !canView) {
                throw new ApiError(403, 'FORBIDDEN', 'You can only view your own attendance history.');
            }
            const profile = store.employeeAttendanceProfiles.find((p) => p.institutionId === institutionId && p.membershipId === targetMembershipId);
            if (!profile)
                throw notFound(getRequestId(request));
            if (!isSelf && !isProfileInScope(request, profile))
                throw notFound(getRequestId(request));
            const dates = buildDateRange(from, to, 93).reverse();
            const allDays = dates.map((d) => {
                const s = getStaffDaySummary(store, institutionId, profile, d);
                return {
                    date: d,
                    firstClockIn: s.firstClockIn,
                    lastClockOut: s.lastClockOut,
                    workDurationMinutes: s.workDurationMinutes,
                    breakDurationMinutes: s.breakDurationMinutes,
                    lateDurationMinutes: s.lateDurationMinutes,
                    earlyDepartureMinutes: s.earlyDepartureMinutes,
                    primaryStatus: s.primaryStatus,
                    flags: s.flags,
                    verificationStatus: s.firstLocationVerification,
                    locationName: s.firstLocation ?? s.branch,
                    eventCount: s.eventCount,
                    exceptionCount: s.exceptions.length,
                };
            });
            const filteredDays = statusFilter
                ? allDays.filter((d) => d.primaryStatus === statusFilter || d.flags.includes(statusFilter))
                : allDays;
            const workingDays = allDays.filter((d) => !['HOLIDAY', 'REST_DAY', 'IN_PROGRESS'].includes(d.primaryStatus));
            const attendedDays = workingDays.filter((d) => ['PRESENT', 'LATE', 'EARLY_DEPARTURE', 'HALF_DAY', 'ON_LEAVE'].includes(d.primaryStatus));
            const mem = store.memberships.find((m) => m.id === profile.membershipId);
            const user = mem ? store.users.find((u) => u.id === mem.userId) : undefined;
            const dept = profile.departmentId ? store.departments.find((d) => d.id === profile.departmentId) : undefined;
            response.json({
                employee: {
                    membershipId: profile.membershipId,
                    employeeId: profile.employeeNumber,
                    name: user?.name ?? 'Unknown employee',
                    department: dept?.name ?? 'Unassigned',
                    schedule: `${profile.scheduleStart}-${profile.scheduleEnd}`,
                },
                from,
                to,
                totals: {
                    daysInRange: allDays.length,
                    workingDays: workingDays.length,
                    attendedDays: attendedDays.length,
                    lateDays: allDays.filter((d) => d.primaryStatus === 'LATE' || d.flags.includes('LATE')).length,
                    absentDays: allDays.filter((d) => d.primaryStatus === 'ABSENT').length,
                    totalWorkMinutes: allDays.reduce((sum, d) => sum + d.workDurationMinutes, 0),
                    exceptionCount: allDays.reduce((sum, d) => sum + d.exceptionCount, 0),
                    attendanceRate: workingDays.length > 0 ? Math.round((attendedDays.length / workingDays.length) * 100) : 0,
                },
                items: filteredDays,
            });
        }
        catch (error) {
            next(error);
        }
    });
    // ============================================================
    // 6. ATTENDANCE EXCEPTIONS WORKFLOW (/attendance/exceptions)
    // ============================================================
    router.get('/attendance/exceptions', requireAuth, requireTenant, requirePerm('attendance.view'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const timeZone = getInstitutionTimeZone(store, institutionId);
        const today = getLocalDateKey(new Date().toISOString(), timeZone);
        const from = typeof request.query.from === 'string' && request.query.from ? request.query.from.slice(0, 10) : addDays(today, -7);
        const to = typeof request.query.to === 'string' && request.query.to ? request.query.to.slice(0, 10) : today;
        const statusFilter = typeof request.query.status === 'string' ? request.query.status.toUpperCase() : '';
        const categoryFilter = typeof request.query.category === 'string' ? request.query.category.toUpperCase() : '';
        const severityFilter = typeof request.query.severity === 'string' ? request.query.severity.toUpperCase() : '';
        const departmentId = typeof request.query.departmentId === 'string' ? request.query.departmentId : '';
        const search = typeof request.query.search === 'string' ? request.query.search.trim().toLowerCase() : '';
        const dates = buildDateRange(from, to, 31);
        const profiles = store.employeeAttendanceProfiles.filter((p) => p.institutionId === institutionId &&
            isProfileInScope(request, p) &&
            (!departmentId || p.departmentId === departmentId));
        const allExceptions = dates.flatMap((d) => profiles.flatMap((profile) => {
            const s = getStaffDaySummary(store, institutionId, profile, d);
            return syncDetectedExceptions(institutionId, profile.membershipId, d, s.exceptions);
        }));
        const filtered = allExceptions
            .filter((item) => {
            if (statusFilter && item.status !== statusFilter)
                return false;
            if (categoryFilter && item.category !== categoryFilter)
                return false;
            if (severityFilter && item.severity !== severityFilter)
                return false;
            if (search && !item.employeeName.toLowerCase().includes(search) && !item.employeeId.toLowerCase().includes(search))
                return false;
            return true;
        })
            .sort((a, b) => b.date.localeCompare(a.date) || a.severity.localeCompare(b.severity));
        response.json({
            from,
            to,
            counts: {
                total: allExceptions.length,
                open: allExceptions.filter((e) => e.status === 'OPEN').length,
                underReview: allExceptions.filter((e) => e.status === 'UNDER_REVIEW').length,
                resolved: allExceptions.filter((e) => e.status === 'RESOLVED').length,
                dismissed: allExceptions.filter((e) => e.status === 'DISMISSED').length,
                high: allExceptions.filter((e) => e.severity === 'HIGH').length,
            },
            items: filtered,
        });
    });
    router.patch('/attendance/exceptions/:id', requireAuth, requireTenant, requireAnyPerm(['attendance.approve', 'attendance.manage']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const record = store.attendanceExceptionRecords.find((r) => r.id === request.params.id && r.institutionId === institutionId);
            if (!record)
                throw notFound(getRequestId(request));
            const input = z.object({
                status: z.enum(['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED']).optional(),
                comment: z.string().trim().min(1).max(500).optional(),
                resolutionNote: z.string().trim().max(500).optional(),
            }).parse(request.body);
            const previousStatus = record.status;
            const actor = store.users.find((u) => u.id === request.appAuth.userId);
            const nowIso = new Date().toISOString();
            if (input.comment) {
                record.comments.push({
                    id: `cmt_${randomUUID().slice(0, 8)}`,
                    authorId: request.appAuth.userId,
                    authorName: actor?.name ?? 'Administrator',
                    body: input.comment,
                    createdAt: nowIso,
                });
            }
            if (input.status) {
                record.status = input.status;
                if (input.status === 'RESOLVED' || input.status === 'DISMISSED') {
                    record.resolvedById = request.appAuth.userId;
                    record.resolvedAt = nowIso;
                    if (input.resolutionNote)
                        record.resolutionNote = input.resolutionNote;
                }
            }
            record.updatedAt = nowIso;
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ATTENDANCE_EXCEPTION_UPDATED',
                entityType: 'AttendanceException',
                entityId: record.id,
                requestId: getRequestId(request),
                reason: input.resolutionNote ?? input.comment,
                summary: {
                    membershipId: record.membershipId,
                    category: record.category,
                    previousStatus,
                    newStatus: record.status,
                },
            });
            response.json({ exception: record });
        }
        catch (error) {
            next(error);
        }
    });
    // ============================================================
    // 7. STUDENT CLASS SESSIONS (/attendance/sessions)
    // ============================================================
    router.get('/attendance/sessions', requireAuth, requireTenant, requireAnyPerm(['teach.manage', 'attendance.view', 'teach.view_own']), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const membershipId = request.appAuth.membershipId;
        const classId = typeof request.query.classId === 'string' ? request.query.classId : '';
        const status = typeof request.query.status === 'string' ? request.query.status.toUpperCase() : '';
        const isAdmin = canManageAllClasses(request);
        const isTeacher = request.appAuth.permissions.includes('teach.manage');
        const sessions = store.attendanceSessions
            .filter((s) => {
            if (s.institutionId !== institutionId)
                return false;
            if (classId && s.classId !== classId)
                return false;
            if (status && (s.status ?? 'OPEN') !== status)
                return false;
            if (isAdmin)
                return true;
            if (isTeacher && store.allocations.some((a) => a.classId === s.classId && a.membershipId === membershipId))
                return true;
            return store.enrollments.some((e) => e.classId === s.classId && e.membershipId === membershipId && e.status === 'ENROLLED');
        })
            .sort((a, b) => Date.parse(b.sessionDate) - Date.parse(a.sessionDate))
            .map((session) => {
            const canViewAll = isAdmin || (isTeacher && store.allocations.some((a) => a.classId === session.classId && a.membershipId === membershipId));
            return enrichSession(session, canViewAll, membershipId);
        });
        response.json({ items: sessions });
    });
    router.post('/attendance/sessions', requireAuth, requireTenant, requireAnyPerm(['teach.manage', 'attendance.manage']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const policy = getInstitutionAttendancePolicy(store, institutionId);
            const input = z.object({
                classId: z.string().min(1),
                title: z.string().trim().min(2).max(160).optional(),
                sessionDate: z.string().min(10).optional(),
                locationId: z.string().optional(),
                radiusOverrideMeters: z.number().int().min(10).max(5000).optional(),
                lateGraceMinutes: z.number().int().min(0).max(180).optional(),
                closesAt: z.string().optional(),
            }).parse(request.body);
            const cls = assertSessionTeachAccess(request, input.classId);
            const course = store.courses.find((c) => c.id === cls.courseId);
            let locationId = input.locationId;
            if (locationId) {
                const loc = store.branches.find((b) => b.id === locationId && b.institutionId === institutionId && b.active);
                if (!loc)
                    throw notFound(getRequestId(request));
            }
            else {
                locationId =
                    store.branches.find((b) => b.institutionId === institutionId && b.isDefault && b.active)?.id ??
                        store.branches.find((b) => b.institutionId === institutionId && b.active)?.id;
            }
            const nowIso = new Date().toISOString();
            const session = {
                id: `att_${randomUUID().slice(0, 8)}`,
                institutionId,
                classId: cls.id,
                title: input.title ?? `${course?.code ?? 'Class'} Attendance`,
                sessionDate: input.sessionDate ?? nowIso,
                recordedById: request.appAuth.userId,
                createdAt: nowIso,
                status: 'OPEN',
                locationId,
                radiusOverrideMeters: input.radiusOverrideMeters,
                opensAt: nowIso,
                closesAt: input.closesAt,
                lateGraceMinutes: input.lateGraceMinutes ?? policy.studentLateGraceMinutes,
                records: [],
            };
            store.attendanceSessions.push(session);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ATTENDANCE_SESSION_OPENED',
                entityType: 'AttendanceSession',
                entityId: session.id,
                requestId: getRequestId(request),
                summary: { classId: cls.id, locationId, lateGraceMinutes: session.lateGraceMinutes },
            });
            response.status(201).json({ session: enrichSession(session, true) });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/attendance/sessions/:sessionId/close', requireAuth, requireTenant, requireAnyPerm(['teach.manage', 'attendance.manage']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const session = store.attendanceSessions.find((s) => s.id === request.params.sessionId && s.institutionId === institutionId);
            if (!session)
                throw notFound(getRequestId(request));
            assertSessionTeachAccess(request, session.classId);
            const input = z.object({ markUnrecordedAbsent: z.boolean().default(true) }).parse(request.body ?? {});
            session.status = 'CLOSED';
            session.closesAt = new Date().toISOString();
            if (input.markUnrecordedAbsent) {
                const enrolled = store.enrollments.filter((e) => e.institutionId === institutionId && e.classId === session.classId && e.status === 'ENROLLED');
                for (const e of enrolled) {
                    if (!session.records.some((r) => r.studentId === e.membershipId)) {
                        session.records.push({
                            studentId: e.membershipId,
                            status: 'ABSENT',
                            method: 'MANUAL',
                            verificationStatus: 'UNAVAILABLE',
                        });
                    }
                }
            }
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ATTENDANCE_SESSION_CLOSED',
                entityType: 'AttendanceSession',
                entityId: session.id,
                requestId: getRequestId(request),
                summary: { markUnrecordedAbsent: input.markUnrecordedAbsent, recordCount: session.records.length },
            });
            response.json({ session: enrichSession(session, true) });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/attendance/sessions/:sessionId/records', requireAuth, requireTenant, requireAnyPerm(['teach.manage', 'attendance.override', 'teach.override']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const session = store.attendanceSessions.find((s) => s.id === request.params.sessionId && s.institutionId === institutionId);
            if (!session)
                throw notFound(getRequestId(request));
            assertSessionTeachAccess(request, session.classId);
            const ageDays = (Date.now() - Date.parse(session.createdAt)) / (1000 * 60 * 60 * 24);
            const isOverride = request.appAuth.permissions.includes('teach.override') || request.appAuth.permissions.includes('attendance.override');
            if (ageDays > 7 && !isOverride) {
                throw new ApiError(403, 'ATTENDANCE_LOCKED', 'Attendance older than seven days requires administrator override.');
            }
            const input = z.object({
                records: z.array(z.object({ studentId: z.string(), status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']) })),
                reason: z.string().trim().max(500).optional(),
            }).parse(request.body);
            const existingMap = new Map(session.records.map((r) => [r.studentId, r]));
            for (const update of input.records) {
                const current = existingMap.get(update.studentId);
                if (current) {
                    current.status = update.status;
                    if (!current.method)
                        current.method = 'MANUAL';
                }
                else {
                    existingMap.set(update.studentId, {
                        studentId: update.studentId,
                        status: update.status,
                        method: 'MANUAL',
                        checkedInAt: new Date().toISOString(),
                        verificationStatus: 'UNAVAILABLE',
                    });
                }
            }
            session.records = Array.from(existingMap.values());
            if (ageDays > 7 || input.reason) {
                recordAudit(store, {
                    institutionId,
                    actorId: request.appAuth.userId,
                    action: 'ATTENDANCE_OVERRIDE',
                    entityType: 'AttendanceSession',
                    entityId: session.id,
                    requestId: getRequestId(request),
                    reason: input.reason ?? 'Session roster updated',
                    summary: { recordCount: input.records.length },
                });
            }
            response.json({ session: enrichSession(session, true) });
        }
        catch (error) {
            next(error);
        }
    });
    // ============================================================
    // 8. UNIFIED CORRECTIONS & EXCUSES (immutable originals!)
    // ============================================================
    router.get('/attendance/corrections', requireAuth, requireTenant, (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const membershipId = request.appAuth.membershipId;
        const canViewAll = request.appAuth.permissions.includes('attendance.view') || canManageAllClasses(request);
        const status = typeof request.query.status === 'string' ? request.query.status.toUpperCase() : '';
        const subjectType = typeof request.query.subjectType === 'string' ? request.query.subjectType.toUpperCase() : '';
        const items = store.attendanceCorrections
            .filter((item) => {
            if (item.institutionId !== institutionId)
                return false;
            if (!canViewAll && item.membershipId !== membershipId)
                return false;
            if (status && item.status !== status)
                return false;
            if (subjectType && (item.subjectType ?? 'STAFF') !== subjectType)
                return false;
            return true;
        })
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
            .map((item) => {
            const profile = store.employeeAttendanceProfiles.find((p) => p.membershipId === item.membershipId);
            const mem = store.memberships.find((m) => m.id === item.membershipId);
            const user = mem ? store.users.find((u) => u.id === mem.userId) : undefined;
            const reviewer = item.decidedById ? store.users.find((u) => u.id === item.decidedById) : undefined;
            const session = item.sessionId ? store.attendanceSessions.find((s) => s.id === item.sessionId) : undefined;
            const cls = (item.classId ?? session?.classId) ? store.classes.find((c) => c.id === (item.classId ?? session?.classId)) : undefined;
            const course = cls ? store.courses.find((c) => c.id === cls.courseId) : undefined;
            return {
                ...item,
                subjectType: item.subjectType ?? 'STAFF',
                employeeId: profile?.employeeNumber ?? course?.code ?? 'Member',
                employeeName: user?.name ?? 'Unknown member',
                reviewerName: reviewer?.name ?? null,
                contextLabel: (item.subjectType ?? 'STAFF') === 'STUDENT'
                    ? `${course?.code ?? 'Class'} · ${session?.title ?? 'Session'}`
                    : (profile?.employeeNumber ?? 'Staff'),
            };
        });
        response.json({ items });
    });
    router.post('/attendance/corrections', requireAuth, requireTenant, (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const policy = getInstitutionAttendancePolicy(store, institutionId);
            if (!policy.allowSelfCorrection && !canManageAllClasses(request)) {
                throw new ApiError(403, 'CORRECTIONS_DISABLED', 'Self-service attendance corrections are currently disabled.');
            }
            const input = z.object({
                subjectType: z.enum(['STAFF', 'STUDENT']).default('STAFF'),
                sessionId: z.string().optional(),
                attendanceEventId: z.string().optional(),
                attachmentRef: z.string().trim().max(300).optional(),
                requestDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
                correctionType: z.enum(['CLOCK_IN', 'CLOCK_OUT', 'STATUS']),
                originalValue: z.string().trim().max(80).default('—'),
                requestedValue: z.string().trim().min(1).max(80),
                reason: z.string().trim().min(3).max(500),
            }).parse(request.body);
            let classId;
            if (input.subjectType === 'STUDENT' && input.sessionId) {
                const session = store.attendanceSessions.find((s) => s.id === input.sessionId && s.institutionId === institutionId);
                if (!session)
                    throw notFound(getRequestId(request));
                classId = session.classId;
            }
            const correction = {
                id: `corr_${randomUUID().slice(0, 8)}`,
                institutionId,
                membershipId: request.appAuth.membershipId,
                subjectType: input.subjectType,
                sessionId: input.sessionId,
                classId,
                attendanceEventId: input.attendanceEventId,
                attachmentRef: input.attachmentRef,
                requestDate: input.requestDate,
                correctionType: input.correctionType,
                reason: input.reason,
                originalValue: input.originalValue,
                requestedValue: input.requestedValue,
                status: 'PENDING',
                requestedById: request.appAuth.userId,
                createdAt: new Date().toISOString(),
            };
            store.attendanceCorrections.push(correction);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ATTENDANCE_CORRECTION_REQUESTED',
                entityType: 'AttendanceCorrection',
                entityId: correction.id,
                requestId: getRequestId(request),
                reason: correction.reason,
                summary: { subjectType: correction.subjectType, correctionType: correction.correctionType, requestedValue: correction.requestedValue },
            });
            response.status(201).json({ correction });
        }
        catch (error) {
            next(error);
        }
    });
    function processCorrectionDecision(request, action, reason) {
        const institutionId = request.appAuth.institutionId;
        const correction = store.attendanceCorrections.find((item) => item.id === request.params.id && item.institutionId === institutionId);
        if (!correction)
            throw notFound(getRequestId(request));
        if (correction.status !== 'PENDING' && correction.status !== 'INFO_REQUESTED') {
            throw new ApiError(409, 'CORRECTION_ALREADY_DECIDED', 'This correction has already been processed.');
        }
        if (action === 'APPROVE') {
            correction.status = 'APPROVED';
            applyApprovedCorrection(store, correction);
        }
        else if (action === 'REJECT') {
            correction.status = 'REJECTED';
        }
        else {
            correction.status = 'INFO_REQUESTED';
        }
        correction.decidedById = request.appAuth.userId;
        correction.decisionReason = reason;
        correction.decidedAt = new Date().toISOString();
        recordAudit(store, {
            institutionId,
            actorId: request.appAuth.userId,
            action: action === 'APPROVE'
                ? 'ATTENDANCE_CORRECTION_APPROVED'
                : action === 'REJECT'
                    ? 'ATTENDANCE_CORRECTION_REJECTED'
                    : 'ATTENDANCE_CORRECTION_INFO_REQUESTED',
            entityType: 'AttendanceCorrection',
            entityId: correction.id,
            requestId: getRequestId(request),
            reason,
            summary: {
                subjectType: correction.subjectType ?? 'STAFF',
                membershipId: correction.membershipId,
                correctionType: correction.correctionType,
                originalValue: correction.originalValue,
                requestedValue: correction.requestedValue,
            },
        });
        return correction;
    }
    router.patch('/attendance/corrections/:id', requireAuth, requireTenant, requireAnyPerm(['attendance.approve', 'teach.override']), (request, response, next) => {
        try {
            const input = z.object({
                action: z.enum(['APPROVE', 'REJECT', 'REQUEST_INFO']),
                reason: z.string().trim().max(500).optional(),
            }).parse(request.body);
            if ((input.action === 'REJECT' || input.action === 'REQUEST_INFO') && !input.reason?.trim()) {
                throw new ApiError(400, 'REASON_REQUIRED', 'A reason or clarification prompt is required.');
            }
            const correction = processCorrectionDecision(request, input.action, input.reason?.trim());
            response.json({ correction });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/corrections/:id/approve', requireAuth, requireTenant, requireAnyPerm(['attendance.approve', 'teach.override']), (request, response, next) => {
        try {
            const input = z.object({ reason: z.string().trim().min(1).max(500).optional() }).parse(request.body ?? {});
            response.json({ correction: processCorrectionDecision(request, 'APPROVE', input.reason) });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/corrections/:id/reject', requireAuth, requireTenant, requireAnyPerm(['attendance.approve', 'teach.override']), (request, response, next) => {
        try {
            const input = z.object({ reason: z.string().trim().min(1).max(500) }).parse(request.body ?? {});
            response.json({ correction: processCorrectionDecision(request, 'REJECT', input.reason) });
        }
        catch (error) {
            next(error);
        }
    });
    // ============================================================
    // 9. ALL 10 REPORT TYPES & METADATA-RICH CSV EXPORT
    // ============================================================
    function buildReport(request, type, from, to, departmentId) {
        const institutionId = request.appAuth.institutionId;
        const timeZone = getInstitutionTimeZone(store, institutionId);
        const dates = buildDateRange(from, to, 93);
        const profiles = store.employeeAttendanceProfiles.filter((p) => p.institutionId === institutionId &&
            isProfileInScope(request, p) &&
            (!departmentId || p.departmentId === departmentId));
        const dailyStaffRows = dates.flatMap((d) => profiles.map((p) => ({ date: d, ...getStaffDaySummary(store, institutionId, p, d) })));
        if (type === 'employee_summary') {
            const rows = profiles.map((p) => {
                const items = dailyStaffRows.filter((r) => r.membershipId === p.membershipId);
                const working = items.filter((r) => !['HOLIDAY', 'REST_DAY', 'IN_PROGRESS'].includes(r.primaryStatus));
                const attended = working.filter((r) => ['PRESENT', 'LATE', 'EARLY_DEPARTURE', 'HALF_DAY', 'ON_LEAVE'].includes(r.primaryStatus));
                const first = items[0];
                return {
                    employeeId: p.employeeNumber,
                    name: first?.name ?? 'Unknown',
                    department: first?.department ?? 'Unassigned',
                    workingDays: working.length,
                    present: items.filter((r) => ['PRESENT', 'LATE', 'EARLY_DEPARTURE', 'HALF_DAY'].includes(r.primaryStatus)).length,
                    late: items.filter((r) => r.primaryStatus === 'LATE' || r.flags.includes('LATE')).length,
                    absent: items.filter((r) => r.primaryStatus === 'ABSENT').length,
                    workHours: Math.round((items.reduce((sum, r) => sum + r.workDurationMinutes, 0) / 60) * 10) / 10,
                    rate: working.length > 0 ? Math.round((attended.length / working.length) * 100) : 0,
                };
            });
            return { columns: ['Employee ID', 'Name', 'Department', 'Working Days', 'Present', 'Late', 'Absent', 'Work Hours', 'Rate %'], rows: rows.map((r) => [r.employeeId, r.name, r.department, r.workingDays, r.present, r.late, r.absent, r.workHours, `${r.rate}%`]) };
        }
        if (type === 'department_summary') {
            const map = new Map();
            for (const r of dailyStaffRows) {
                if (['HOLIDAY', 'REST_DAY', 'IN_PROGRESS'].includes(r.primaryStatus))
                    continue;
                const entry = map.get(r.department) ?? { name: r.department, employees: new Set(), present: 0, late: 0, absent: 0, total: 0 };
                entry.employees.add(r.membershipId);
                entry.total += 1;
                if (['PRESENT', 'LATE', 'EARLY_DEPARTURE', 'HALF_DAY'].includes(r.primaryStatus))
                    entry.present += 1;
                if (r.primaryStatus === 'LATE' || r.flags.includes('LATE'))
                    entry.late += 1;
                if (r.primaryStatus === 'ABSENT')
                    entry.absent += 1;
                map.set(r.department, entry);
            }
            return {
                columns: ['Department', 'Employees', 'Workdays', 'Present', 'Late', 'Absent', 'Rate %'],
                rows: Array.from(map.values()).map((d) => [d.name, d.employees.size, d.total, d.present, d.late, d.absent, `${d.total > 0 ? Math.round((d.present / d.total) * 100) : 0}%`]),
            };
        }
        if (type === 'late_arrivals') {
            const lateRows = dailyStaffRows.filter((r) => r.lateDurationMinutes > 0);
            return {
                columns: ['Date', 'Employee ID', 'Name', 'Department', 'Check-in', 'Schedule', 'Late (min)', 'Verification'],
                rows: lateRows.map((r) => [r.date, r.employeeId, r.name, r.department, r.firstClockIn ?? '—', r.schedule, r.lateDurationMinutes, r.firstLocationVerification]),
            };
        }
        if (type === 'absences') {
            const absentRows = dailyStaffRows.filter((r) => r.primaryStatus === 'ABSENT');
            return {
                columns: ['Date', 'Employee ID', 'Name', 'Department', 'Schedule', 'Status'],
                rows: absentRows.map((r) => [r.date, r.employeeId, r.name, r.department, r.schedule, r.primaryStatus]),
            };
        }
        if (type === 'early_departures') {
            const rows = dailyStaffRows.filter((r) => r.earlyDepartureMinutes > 0);
            return {
                columns: ['Date', 'Employee ID', 'Name', 'Department', 'Clock-out', 'Schedule', 'Early (min)'],
                rows: rows.map((r) => [r.date, r.employeeId, r.name, r.department, r.lastClockOut ?? '—', r.schedule, r.earlyDepartureMinutes]),
            };
        }
        if (type === 'exceptions') {
            const exc = dates.flatMap((d) => profiles.flatMap((p) => {
                const s = getStaffDaySummary(store, institutionId, p, d);
                return syncDetectedExceptions(institutionId, p.membershipId, d, s.exceptions);
            }));
            return {
                columns: ['Date', 'Employee ID', 'Name', 'Category', 'Severity', 'Status', 'Recorded', 'Expected'],
                rows: exc.map((e) => [e.date, e.employeeId, e.employeeName, e.category, e.severity, e.status, e.recordedTime ?? '—', e.expectedTime ?? '—']),
            };
        }
        if (type === 'corrections') {
            const dateSet = new Set(dates);
            const corr = store.attendanceCorrections.filter((c) => c.institutionId === institutionId && dateSet.has(c.requestDate));
            return {
                columns: ['Date', 'Type', 'Member', 'Correction', 'Original', 'Requested', 'Status', 'Reason'],
                rows: corr.map((c) => {
                    const mem = store.memberships.find((m) => m.id === c.membershipId);
                    const user = mem ? store.users.find((u) => u.id === mem.userId) : undefined;
                    return [c.requestDate, c.subjectType ?? 'STAFF', user?.name ?? 'Unknown', c.correctionType, c.originalValue, c.requestedValue, c.status, c.reason];
                }),
            };
        }
        // daily / weekly / monthly
        const studentCount = store.attendanceSessions
            .filter((s) => s.institutionId === institutionId && dates.includes(getLocalDateKey(s.sessionDate, timeZone)))
            .reduce((sum, s) => sum + s.records.length, 0);
        return {
            columns: ['Date', 'Employee ID', 'Name', 'Department', 'Clock-in', 'Clock-out', 'Work (min)', 'Break (min)', 'Status', 'Verification'],
            rows: dailyStaffRows.map((r) => [
                r.date, r.employeeId, r.name, r.department, r.firstClockIn ?? '—', r.lastClockOut ?? '—',
                r.workDurationMinutes, r.breakDurationMinutes, r.primaryStatus, r.firstLocationVerification,
            ]),
            studentRecordsIncluded: studentCount,
        };
    }
    router.get('/attendance/reports/summary', requireAuth, requireTenant, requireAnyPerm(['attendance.view', 'teach.manage']), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const timeZone = getInstitutionTimeZone(store, institutionId);
        const today = getLocalDateKey(new Date().toISOString(), timeZone);
        const from = typeof request.query.from === 'string' && request.query.from ? request.query.from.slice(0, 10) : today;
        const to = typeof request.query.to === 'string' && request.query.to ? request.query.to.slice(0, 10) : today;
        const dates = buildDateRange(from, to);
        const staffTotals = { total: 0, present: 0, late: 0, absent: 0, onLeave: 0, verified: 0, unverified: 0, unavailable: 0 };
        const studentTotals = { total: 0, present: 0, late: 0, absent: 0, excused: 0, verified: 0, unverified: 0, unavailable: 0 };
        const locationStats = new Map();
        for (const loc of store.branches.filter((b) => b.institutionId === institutionId)) {
            locationStats.set(loc.id, { id: loc.id, name: loc.name, staffCheckIns: 0, studentCheckIns: 0, verified: 0 });
        }
        const profiles = store.employeeAttendanceProfiles.filter((p) => p.institutionId === institutionId && isProfileInScope(request, p));
        for (const d of dates) {
            for (const profile of profiles) {
                const s = getStaffDaySummary(store, institutionId, profile, d);
                if (s.primaryStatus === 'HOLIDAY' || s.primaryStatus === 'REST_DAY')
                    continue;
                staffTotals.total += 1;
                if (s.primaryStatus === 'PRESENT' || s.primaryStatus === 'EARLY_DEPARTURE' || s.primaryStatus === 'HALF_DAY')
                    staffTotals.present += 1;
                else if (s.primaryStatus === 'LATE')
                    staffTotals.late += 1;
                else if (s.primaryStatus === 'ON_LEAVE')
                    staffTotals.onLeave += 1;
                else
                    staffTotals.absent += 1;
                if (s.firstClockIn) {
                    if (s.firstLocationVerification === 'VERIFIED')
                        staffTotals.verified += 1;
                    else if (s.firstLocationVerification === 'UNVERIFIED')
                        staffTotals.unverified += 1;
                    else
                        staffTotals.unavailable += 1;
                    const loc = s.firstLocationId ? locationStats.get(s.firstLocationId) : undefined;
                    if (loc) {
                        loc.staffCheckIns += 1;
                        if (s.firstLocationVerification === 'VERIFIED')
                            loc.verified += 1;
                    }
                }
            }
        }
        const dateSet = new Set(dates);
        const sessions = store.attendanceSessions.filter((s) => s.institutionId === institutionId && dateSet.has(getLocalDateKey(s.sessionDate, timeZone)));
        for (const session of sessions) {
            for (const rec of session.records) {
                studentTotals.total += 1;
                if (rec.status === 'PRESENT')
                    studentTotals.present += 1;
                else if (rec.status === 'LATE')
                    studentTotals.late += 1;
                else if (rec.status === 'EXCUSED')
                    studentTotals.excused += 1;
                else
                    studentTotals.absent += 1;
                if (rec.verificationStatus === 'VERIFIED')
                    studentTotals.verified += 1;
                else if (rec.verificationStatus === 'UNVERIFIED')
                    studentTotals.unverified += 1;
                else
                    studentTotals.unavailable += 1;
                const loc = rec.locationId ? locationStats.get(rec.locationId) : undefined;
                if (loc) {
                    loc.studentCheckIns += 1;
                    if (rec.verificationStatus === 'VERIFIED')
                        loc.verified += 1;
                }
            }
        }
        const staffRate = staffTotals.total > 0
            ? Math.round(((staffTotals.present + staffTotals.late + staffTotals.onLeave) / staffTotals.total) * 100)
            : 0;
        const studentRate = studentTotals.total > 0
            ? Math.round(((studentTotals.present + studentTotals.late + studentTotals.excused) / studentTotals.total) * 100)
            : 0;
        response.json({
            from,
            to,
            days: dates.length,
            staff: { ...staffTotals, attendanceRate: staffRate },
            students: { ...studentTotals, attendanceRate: studentRate },
            locations: Array.from(locationStats.values()),
        });
    });
    router.get('/attendance/reports', requireAuth, requireTenant, requireAnyPerm(['attendance.view', 'teach.manage']), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const timeZone = getInstitutionTimeZone(store, institutionId);
        const today = getLocalDateKey(new Date().toISOString(), timeZone);
        const type = typeof request.query.type === 'string' ? request.query.type.toLowerCase() : 'daily';
        const from = typeof request.query.from === 'string' && request.query.from ? request.query.from.slice(0, 10) : today;
        const to = typeof request.query.to === 'string' && request.query.to ? request.query.to.slice(0, 10) : today;
        const departmentId = typeof request.query.departmentId === 'string' ? request.query.departmentId : '';
        const inst = store.institutions.find((i) => i.id === institutionId);
        const data = buildReport(request, type, from, to, departmentId);
        response.json({
            organization: inst?.name ?? institutionId,
            reportType: type,
            from,
            to,
            generatedAt: new Date().toISOString(),
            ...data,
        });
    });
    router.get('/attendance/reports/export.csv', requireAuth, requireTenant, requireAnyPerm(['attendance.view', 'teach.manage']), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const inst = store.institutions.find((i) => i.id === institutionId);
        const timeZone = getInstitutionTimeZone(store, institutionId);
        const today = getLocalDateKey(new Date().toISOString(), timeZone);
        const date = typeof request.query.date === 'string' && request.query.date ? request.query.date.slice(0, 10) : today;
        const from = typeof request.query.from === 'string' && request.query.from ? request.query.from.slice(0, 10) : date;
        const to = typeof request.query.to === 'string' && request.query.to ? request.query.to.slice(0, 10) : date;
        const reportType = typeof request.query.type === 'string' ? request.query.type.toLowerCase() : '';
        const departmentId = typeof request.query.departmentId === 'string' ? request.query.departmentId : '';
        const subjectType = typeof request.query.subjectType === 'string' ? request.query.subjectType.toLowerCase() : 'all';
        let rows;
        if (reportType) {
            const generated = buildReport(request, reportType, from, to, departmentId);
            const deptName = departmentId
                ? store.departments.find((d) => d.id === departmentId)?.name ?? departmentId
                : 'All departments';
            rows = [
                ['Organization', inst?.name ?? institutionId].map(neutralizeCsvCell).join(','),
                ['Report Type', reportType.toUpperCase()].map(neutralizeCsvCell).join(','),
                ['Reporting Period', `${from} to ${to}`].map(neutralizeCsvCell).join(','),
                ['Department', deptName].map(neutralizeCsvCell).join(','),
                ['Generated At', new Date().toISOString()].map(neutralizeCsvCell).join(','),
                ['Row Count', String(generated.rows.length)].map(neutralizeCsvCell).join(','),
                '',
                generated.columns.map(neutralizeCsvCell).join(','),
                ...generated.rows.map((r) => r.map((v) => neutralizeCsvCell(String(v))).join(',')),
            ];
        }
        else {
            rows = [
                ['Date', 'Type', 'Name', 'ID/Course', 'Group', 'Status', 'Check-in', 'Check-out', 'Location', 'Verification', 'Distance (m)'].map(neutralizeCsvCell).join(','),
            ];
            const search = typeof request.query.search === 'string' ? request.query.search.trim().toLowerCase() : '';
            const statusFilter = typeof request.query.status === 'string' ? request.query.status.toUpperCase() : '';
            const verificationFilter = typeof request.query.verificationStatus === 'string' ? request.query.verificationStatus.toUpperCase() : '';
            const locationFilter = typeof request.query.locationId === 'string' ? request.query.locationId : '';
            const departmentFilter = typeof request.query.departmentId === 'string' ? request.query.departmentId : '';
            if (subjectType !== 'student' && request.appAuth.permissions.includes('attendance.view')) {
                for (const profile of store.employeeAttendanceProfiles.filter((p) => p.institutionId === institutionId
                    && isProfileInScope(request, p)
                    && (!departmentFilter || p.departmentId === departmentFilter)
                    && (!locationFilter || p.branchId === locationFilter))) {
                    const s = getStaffDaySummary(store, institutionId, profile, date);
                    const matchesSearch = !search
                        || s.name.toLowerCase().includes(search)
                        || s.employeeId.toLowerCase().includes(search)
                        || s.department.toLowerCase().includes(search);
                    const matchesStatus = !statusFilter
                        || s.primaryStatus === statusFilter
                        || s.flags.includes(statusFilter);
                    const matchesVerification = !verificationFilter
                        || s.firstLocationVerification === verificationFilter;
                    if (!matchesSearch || !matchesStatus || !matchesVerification)
                        continue;
                    rows.push([
                        date, 'STAFF', s.name, s.employeeId, s.department, s.primaryStatus,
                        s.firstClockIn ?? '', s.lastClockOut ?? '', s.firstLocation ?? s.branch,
                        s.firstLocationVerification, s.firstDistanceMeters ?? '',
                    ].map(neutralizeCsvCell).join(','));
                }
            }
            if (subjectType !== 'staff') {
                const sessions = store.attendanceSessions.filter((s) => s.institutionId === institutionId
                    && getLocalDateKey(s.sessionDate, timeZone) === date
                    && (!locationFilter || s.locationId === locationFilter));
                for (const session of sessions) {
                    const cls = store.classes.find((c) => c.id === session.classId);
                    const course = cls ? store.courses.find((c) => c.id === cls.courseId) : undefined;
                    if (departmentFilter && course?.departmentId !== departmentFilter)
                        continue;
                    const location = session.locationId ? store.branches.find((b) => b.id === session.locationId) : undefined;
                    for (const rec of session.records) {
                        const mem = store.memberships.find((m) => m.id === rec.studentId);
                        const user = mem ? store.users.find((u) => u.id === mem.userId) : undefined;
                        const name = user?.name ?? rec.studentId;
                        const code = course?.code ?? 'CLASS';
                        const verificationStatus = rec.verificationStatus ?? 'UNAVAILABLE';
                        const matchesSearch = !search
                            || name.toLowerCase().includes(search)
                            || code.toLowerCase().includes(search)
                            || (session.title ?? course?.title ?? '').toLowerCase().includes(search);
                        const matchesStatus = !statusFilter || rec.status === statusFilter;
                        const matchesVerification = !verificationFilter || verificationStatus === verificationFilter;
                        if (!matchesSearch || !matchesStatus || !matchesVerification)
                            continue;
                        rows.push([
                            date, 'STUDENT', name, code,
                            session.title ?? course?.title ?? '', rec.status, getLocalTimeHHMM(rec.checkedInAt, timeZone) ?? '',
                            '', rec.locationName ?? location?.name ?? '', verificationStatus,
                            rec.distanceMeters ?? '',
                        ].map(neutralizeCsvCell).join(','));
                    }
                }
            }
        }
        recordAudit(store, {
            institutionId,
            actorId: request.appAuth.userId,
            action: 'DATA_EXPORT',
            entityType: 'AttendanceReport',
            entityId: `${institutionId}_${from}_${to}`,
            requestId: getRequestId(request),
            summary: { reportType: reportType || 'unified_daily', from, to, subjectType, rowCount: rows.length - 1 },
        });
        response.setHeader('Content-Type', 'text/csv; charset=utf-8');
        response.setHeader('Content-Disposition', `attachment; filename="attendance-${reportType || date}.csv"`);
        response.send(rows.join('\n'));
    });
    return router;
}
