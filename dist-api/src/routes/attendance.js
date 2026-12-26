import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { ApiError, notFound } from '../errors.js';
import { getRequestId, recordAudit, requireAnyPerm, requireAuthMiddleware, requirePerm, requireTenant, } from '../context.js';
import { DEFAULT_ATTENDANCE_POLICY, getLocalDateKey, getLocalMinutesOfDay, getLocalTimeHHMM, verifyAgainstAdminLocations, } from '../domain/geolocation.js';
import { neutralizeCsvCell } from '../domain/security.js';
export function calculateStaffDurationMinutes(events) {
    const ordered = [...events].sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
    let workedMs = 0;
    let clockIn = null;
    let breakStart = null;
    for (const event of ordered) {
        const time = Date.parse(event.occurredAt);
        if (event.eventType === 'CLOCK_IN')
            clockIn = clockIn ?? time;
        if (event.eventType === 'CLOCK_OUT' && clockIn !== null) {
            workedMs += Math.max(0, time - clockIn);
            clockIn = null;
        }
        if (event.eventType === 'BREAK_START')
            breakStart = time;
        if (event.eventType === 'BREAK_END' && breakStart !== null) {
            workedMs -= Math.max(0, time - breakStart);
            breakStart = null;
        }
    }
    return Math.max(0, Math.round(workedMs / 60000));
}
export function getInstitutionTimeZone(store, institutionId) {
    return store.institutions.find((inst) => inst.id === institutionId)?.timeZone ?? 'UTC';
}
export function getInstitutionAttendancePolicy(store, institutionId) {
    const inst = store.institutions.find((item) => item.id === institutionId);
    return inst?.attendancePolicy ?? { ...DEFAULT_ATTENDANCE_POLICY };
}
export function getStaffDaySummary(store, institutionId, profile, date) {
    const timeZone = getInstitutionTimeZone(store, institutionId);
    const policy = getInstitutionAttendancePolicy(store, institutionId);
    const membership = store.memberships.find((item) => item.id === profile.membershipId);
    const user = membership ? store.users.find((item) => item.id === membership.userId) : undefined;
    const department = profile.departmentId
        ? store.departments.find((item) => item.id === profile.departmentId)
        : undefined;
    const branch = store.branches.find((item) => item.id === profile.branchId);
    const events = store.employeeClockEvents
        .filter((event) => event.institutionId === institutionId &&
        event.membershipId === profile.membershipId &&
        getLocalDateKey(event.occurredAt, timeZone) === date)
        .sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));
    const firstClockIn = events.find((event) => event.eventType === 'CLOCK_IN');
    const lastClockOut = [...events].reverse().find((event) => event.eventType === 'CLOCK_OUT');
    let status = 'ABSENT';
    if (firstClockIn) {
        const minutes = getLocalMinutesOfDay(firstClockIn.occurredAt, timeZone);
        const [hour, scheduleMinute] = profile.scheduleStart.split(':').map(Number);
        const threshold = hour * 60 + scheduleMinute + policy.staffLateGraceMinutes;
        status = minutes > threshold ? 'LATE' : 'PRESENT';
    }
    const approvedLeave = store.attendanceCorrections.some((item) => item.institutionId === institutionId &&
        item.membershipId === profile.membershipId &&
        (item.subjectType ?? 'STAFF') === 'STAFF' &&
        item.requestDate === date &&
        item.correctionType === 'STATUS' &&
        item.requestedValue === 'ON_LEAVE' &&
        item.status === 'APPROVED');
    if (approvedLeave)
        status = 'ON_LEAVE';
    return {
        membershipId: profile.membershipId,
        employeeId: profile.employeeNumber,
        name: user?.name ?? 'Unknown employee',
        department: department?.name ?? 'Unassigned',
        departmentId: profile.departmentId ?? null,
        branch: branch?.name ?? 'Unassigned',
        branchId: profile.branchId,
        schedule: `${profile.scheduleStart}-${profile.scheduleEnd}`,
        firstClockIn: getLocalTimeHHMM(firstClockIn?.occurredAt, timeZone),
        lastClockOut: getLocalTimeHHMM(lastClockOut?.occurredAt, timeZone),
        status,
        durationMinutes: calculateStaffDurationMinutes(events),
        firstLocation: firstClockIn?.locationName ?? firstClockIn?.address ?? null,
        firstLocationId: firstClockIn?.locationId ?? profile.branchId ?? null,
        firstDistanceMeters: firstClockIn?.distanceMeters ?? null,
        firstAccuracyMeters: firstClockIn?.accuracyMeters ?? null,
        firstLocationVerification: (firstClockIn?.verificationStatus ?? 'UNAVAILABLE'),
        events,
    };
}
export function applyApprovedCorrection(store, correction) {
    const timeZone = getInstitutionTimeZone(store, correction.institutionId);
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
        return;
    }
    // Staff CLOCK_IN or CLOCK_OUT correction (HH:mm format)
    if ((correction.correctionType === 'CLOCK_IN' || correction.correctionType === 'CLOCK_OUT') &&
        /^\d{2}:\d{2}$/.test(correction.requestedValue)) {
        const eventType = correction.correctionType;
        const targetIso = `${correction.requestDate}T${correction.requestedValue}:00.000Z`;
        const match = store.employeeClockEvents.find((e) => e.institutionId === correction.institutionId &&
            e.membershipId === correction.membershipId &&
            e.eventType === eventType &&
            getLocalDateKey(e.occurredAt, timeZone) === correction.requestDate);
        if (match) {
            match.occurredAt = targetIso;
            match.source = 'MANUAL';
        }
        else {
            const profile = store.employeeAttendanceProfiles.find((p) => p.institutionId === correction.institutionId && p.membershipId === correction.membershipId);
            const branch = profile ? store.branches.find((b) => b.id === profile.branchId) : undefined;
            store.employeeClockEvents.push({
                id: `evt_${randomUUID().slice(0, 8)}`,
                institutionId: correction.institutionId,
                membershipId: correction.membershipId,
                eventType,
                occurredAt: targetIso,
                address: branch?.address ?? branch?.name,
                locationId: branch?.id,
                locationName: branch?.name,
                source: 'MANUAL',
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
function buildDateRange(from, to) {
    const start = new Date(`${from}T00:00:00.000Z`);
    const end = new Date(`${to}T00:00:00.000Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start)
        return [from];
    const dates = [];
    const cursor = new Date(start);
    let safety = 0;
    while (cursor <= end && safety < 93) {
        dates.push(cursor.toISOString().slice(0, 10));
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        safety += 1;
    }
    return dates;
}
export function createAttendanceRouter(store) {
    const router = Router();
    const requireAuth = requireAuthMiddleware(store);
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
    // 2. ATTENDANCE POLICY SETTINGS (/attendance/settings)
    // ============================================================
    router.get('/attendance/settings', requireAuth, requireTenant, requirePerm('institution.read'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const inst = store.institutions.find((item) => item.id === institutionId);
        response.json({
            policy: getInstitutionAttendancePolicy(store, institutionId),
            timeZone: inst?.timeZone ?? 'UTC',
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
                allowSelfCorrection: z.boolean().optional(),
            }).parse(request.body);
            inst.attendancePolicy = {
                ...getInstitutionAttendancePolicy(store, institutionId),
                ...input,
            };
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ATTENDANCE_POLICY_UPDATED',
                entityType: 'Institution',
                entityId: institutionId,
                requestId: getRequestId(request),
                summary: { ...inst.attendancePolicy },
            });
            response.json({ policy: inst.attendancePolicy });
        }
        catch (error) {
            next(error);
        }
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
        const clockState = staffSummary ? getCurrentClockState(staffSummary.events) : null;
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
                ? {
                    enrolled: true,
                    clockState,
                    summary: staffSummary,
                }
                : {
                    enrolled: false,
                    clockState: null,
                    summary: null,
                },
            student: {
                enrolledClasses: Array.from(enrolledClassIds),
                sessions: studentSessions,
            },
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
                    {
                        field: 'location',
                        code: geo.status,
                        message: geo.reason,
                    },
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
                    {
                        field: 'location',
                        code: geo.status,
                        message: geo.reason,
                    },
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
    // 4. UNIFIED OVERVIEW (/attendance/overview)
    // ============================================================
    router.get('/attendance/overview', requireAuth, requireTenant, requireAnyPerm(['attendance.view', 'teach.manage']), (request, response) => {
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
        const includeAll = canManageAllClasses(request);
        const hasStaffView = request.appAuth.permissions.includes('attendance.view');
        const staffRows = hasStaffView
            ? store.employeeAttendanceProfiles
                .filter((p) => p.institutionId === institutionId &&
                (!departmentId || p.departmentId === departmentId) &&
                (!locationId || p.branchId === locationId))
                .map((profile) => {
                const summary = getStaffDaySummary(store, institutionId, profile, date);
                return {
                    id: `staff_${profile.membershipId}_${date}`,
                    subjectType: 'STAFF',
                    membershipId: profile.membershipId,
                    identifier: summary.employeeId,
                    name: summary.name,
                    group: summary.department,
                    locationId: summary.firstLocationId,
                    locationName: summary.firstLocation ?? summary.branch,
                    checkInTime: summary.firstClockIn,
                    checkOutTime: summary.lastClockOut,
                    durationMinutes: summary.durationMinutes,
                    status: summary.status,
                    verificationStatus: summary.firstLocationVerification,
                    distanceMeters: summary.firstDistanceMeters,
                    accuracyMeters: summary.firstAccuracyMeters,
                    events: summary.events,
                };
            })
            : [];
        const visibleSessions = store.attendanceSessions.filter((s) => {
            if (s.institutionId !== institutionId)
                return false;
            if (getLocalDateKey(s.sessionDate, timeZone) !== date)
                return false;
            if (classId && s.classId !== classId)
                return false;
            if (locationId && s.locationId !== locationId)
                return false;
            if (!includeAll) {
                return store.allocations.some((a) => a.classId === s.classId && a.membershipId === request.appAuth.membershipId);
            }
            return true;
        });
        const studentRows = visibleSessions.flatMap((session) => {
            const cls = store.classes.find((c) => c.id === session.classId);
            const course = cls ? store.courses.find((c) => c.id === cls.courseId) : undefined;
            const location = session.locationId ? store.branches.find((b) => b.id === session.locationId) : undefined;
            if (departmentId && course?.departmentId !== departmentId)
                return [];
            const enrolled = store.enrollments.filter((e) => e.institutionId === institutionId && e.classId === session.classId && e.status === 'ENROLLED');
            return enrolled.map((enrollment) => {
                const mem = store.memberships.find((m) => m.id === enrollment.membershipId);
                const user = mem ? store.users.find((u) => u.id === mem.userId) : undefined;
                const record = session.records.find((r) => r.studentId === enrollment.membershipId);
                return {
                    id: `student_${session.id}_${enrollment.membershipId}`,
                    subjectType: 'STUDENT',
                    membershipId: enrollment.membershipId,
                    sessionId: session.id,
                    classId: session.classId,
                    identifier: course?.code ?? 'CLASS',
                    name: user?.name ?? 'Unknown student',
                    group: `${course?.code ?? 'Class'}${cls?.section ? ` · Sec ${cls.section}` : ''}`,
                    locationId: record?.locationId ?? location?.id ?? null,
                    locationName: record?.locationName ?? location?.name ?? 'Unassigned',
                    checkInTime: getLocalTimeHHMM(record?.checkedInAt, timeZone),
                    checkOutTime: null,
                    durationMinutes: 0,
                    status: record?.status ?? 'ABSENT',
                    verificationStatus: (record?.verificationStatus ?? 'UNAVAILABLE'),
                    distanceMeters: record?.distanceMeters ?? null,
                    accuracyMeters: record?.accuracyMeters ?? null,
                    events: record?.checkedInAt
                        ? [
                            {
                                id: `${session.id}_${enrollment.membershipId}`,
                                eventType: record.method === 'GEOLOCATION' ? 'GEO_CHECK_IN' : record.method === 'CORRECTION' ? 'CORRECTION' : 'MANUAL_MARK',
                                occurredAt: record.checkedInAt,
                                address: record.locationName ?? location?.name,
                                latitude: record.latitude,
                                longitude: record.longitude,
                                accuracyMeters: record.accuracyMeters,
                                distanceMeters: record.distanceMeters,
                                verificationStatus: record.verificationStatus ?? 'UNAVAILABLE',
                            },
                        ]
                        : [],
                };
            });
        });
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
            const matchesStatus = !statusFilter || row.status === statusFilter;
            const matchesVerification = !verificationFilter || row.verificationStatus === verificationFilter;
            return matchesSearch && matchesStatus && matchesVerification;
        });
        if (sort === 'name_desc')
            filtered.sort((a, b) => b.name.localeCompare(a.name));
        else if (sort === 'status')
            filtered.sort((a, b) => a.status.localeCompare(b.status));
        else if (sort === 'type')
            filtered.sort((a, b) => a.subjectType.localeCompare(b.subjectType) || a.name.localeCompare(b.name));
        else
            filtered.sort((a, b) => a.name.localeCompare(b.name));
        const total = filtered.length;
        const items = filtered.slice((page - 1) * pageSize, page * pageSize);
        const summarize = (list) => ({
            total: list.length,
            present: list.filter((r) => r.status === 'PRESENT').length,
            late: list.filter((r) => r.status === 'LATE').length,
            absent: list.filter((r) => r.status === 'ABSENT').length,
            excusedOrLeave: list.filter((r) => r.status === 'EXCUSED' || r.status === 'ON_LEAVE').length,
            geoVerified: list.filter((r) => r.verificationStatus === 'VERIFIED').length,
            geoUnverified: list.filter((r) => r.verificationStatus === 'UNVERIFIED').length,
        });
        response.json({
            date,
            timeZone,
            items,
            kpis: {
                ...summarize(filtered),
                pendingCorrections: store.attendanceCorrections.filter((item) => item.institutionId === institutionId && item.status === 'PENDING').length,
            },
            staffKpis: summarize(staffRows),
            studentKpis: summarize(studentRows),
            pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
        });
    });
    // ============================================================
    // 5. STUDENT CLASS SESSIONS (/attendance/sessions)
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
    // 6. UNIFIED CORRECTIONS & EXCUSES (/attendance/corrections)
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
            const session = item.sessionId ? store.attendanceSessions.find((s) => s.id === item.sessionId) : undefined;
            const cls = (item.classId ?? session?.classId) ? store.classes.find((c) => c.id === (item.classId ?? session?.classId)) : undefined;
            const course = cls ? store.courses.find((c) => c.id === cls.courseId) : undefined;
            return {
                ...item,
                subjectType: item.subjectType ?? 'STAFF',
                employeeId: profile?.employeeNumber ?? course?.code ?? 'Member',
                employeeName: user?.name ?? 'Unknown member',
                contextLabel: (item.subjectType ?? 'STAFF') === 'STUDENT' ? `${course?.code ?? 'Class'} · ${session?.title ?? 'Session'}` : (profile?.employeeNumber ?? 'Staff'),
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
                summary: { subjectType: correction.subjectType, correctionType: correction.correctionType },
            });
            response.status(201).json({ correction });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/corrections/:id/approve', requireAuth, requireTenant, requireAnyPerm(['attendance.approve', 'teach.override']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const input = z.object({ reason: z.string().trim().min(1).max(500).optional() }).parse(request.body ?? {});
            const correction = store.attendanceCorrections.find((item) => item.id === request.params.id && item.institutionId === institutionId);
            if (!correction)
                throw notFound(getRequestId(request));
            if (correction.status !== 'PENDING') {
                throw new ApiError(409, 'CORRECTION_ALREADY_DECIDED', 'This correction has already been processed.');
            }
            correction.status = 'APPROVED';
            correction.decidedById = request.appAuth.userId;
            correction.decisionReason = input.reason;
            correction.decidedAt = new Date().toISOString();
            applyApprovedCorrection(store, correction);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ATTENDANCE_CORRECTION_APPROVED',
                entityType: 'AttendanceCorrection',
                entityId: correction.id,
                requestId: getRequestId(request),
                reason: input.reason,
                summary: { subjectType: correction.subjectType ?? 'STAFF', membershipId: correction.membershipId, correctionType: correction.correctionType },
            });
            response.json({ correction });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/corrections/:id/reject', requireAuth, requireTenant, requireAnyPerm(['attendance.approve', 'teach.override']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const input = z.object({ reason: z.string().trim().min(1).max(500) }).parse(request.body ?? {});
            const correction = store.attendanceCorrections.find((item) => item.id === request.params.id && item.institutionId === institutionId);
            if (!correction)
                throw notFound(getRequestId(request));
            if (correction.status !== 'PENDING') {
                throw new ApiError(409, 'CORRECTION_ALREADY_DECIDED', 'This correction has already been processed.');
            }
            correction.status = 'REJECTED';
            correction.decidedById = request.appAuth.userId;
            correction.decisionReason = input.reason;
            correction.decidedAt = new Date().toISOString();
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ATTENDANCE_CORRECTION_REJECTED',
                entityType: 'AttendanceCorrection',
                entityId: correction.id,
                requestId: getRequestId(request),
                reason: input.reason,
                summary: { subjectType: correction.subjectType ?? 'STAFF', membershipId: correction.membershipId, correctionType: correction.correctionType },
            });
            response.json({ correction });
        }
        catch (error) {
            next(error);
        }
    });
    // ============================================================
    // 7. REPORTS & FORMULA-SAFE CSV EXPORT
    // ============================================================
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
        const profiles = store.employeeAttendanceProfiles.filter((p) => p.institutionId === institutionId);
        for (const d of dates) {
            for (const profile of profiles) {
                const s = getStaffDaySummary(store, institutionId, profile, d);
                staffTotals.total += 1;
                if (s.status === 'PRESENT')
                    staffTotals.present += 1;
                else if (s.status === 'LATE')
                    staffTotals.late += 1;
                else if (s.status === 'ON_LEAVE')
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
    router.get('/attendance/reports/export.csv', requireAuth, requireTenant, requireAnyPerm(['attendance.view', 'teach.manage']), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const timeZone = getInstitutionTimeZone(store, institutionId);
        const today = getLocalDateKey(new Date().toISOString(), timeZone);
        const date = typeof request.query.date === 'string' && request.query.date ? request.query.date.slice(0, 10) : today;
        const subjectType = typeof request.query.subjectType === 'string' ? request.query.subjectType.toLowerCase() : 'all';
        const rows = [
            ['Date', 'Type', 'Name', 'ID/Course', 'Group', 'Status', 'Check-in', 'Check-out', 'Location', 'Verification', 'Distance (m)'].map(neutralizeCsvCell).join(','),
        ];
        if (subjectType !== 'student' && request.appAuth.permissions.includes('attendance.view')) {
            for (const profile of store.employeeAttendanceProfiles.filter((p) => p.institutionId === institutionId)) {
                const s = getStaffDaySummary(store, institutionId, profile, date);
                rows.push([
                    date,
                    'STAFF',
                    s.name,
                    s.employeeId,
                    s.department,
                    s.status,
                    s.firstClockIn ?? '',
                    s.lastClockOut ?? '',
                    s.firstLocation ?? s.branch,
                    s.firstLocationVerification,
                    s.firstDistanceMeters ?? '',
                ]
                    .map(neutralizeCsvCell)
                    .join(','));
            }
        }
        if (subjectType !== 'staff') {
            const sessions = store.attendanceSessions.filter((s) => s.institutionId === institutionId && getLocalDateKey(s.sessionDate, timeZone) === date);
            for (const session of sessions) {
                const cls = store.classes.find((c) => c.id === session.classId);
                const course = cls ? store.courses.find((c) => c.id === cls.courseId) : undefined;
                const location = session.locationId ? store.branches.find((b) => b.id === session.locationId) : undefined;
                for (const rec of session.records) {
                    const mem = store.memberships.find((m) => m.id === rec.studentId);
                    const user = mem ? store.users.find((u) => u.id === mem.userId) : undefined;
                    rows.push([
                        date,
                        'STUDENT',
                        user?.name ?? rec.studentId,
                        course?.code ?? 'CLASS',
                        session.title ?? course?.title ?? '',
                        rec.status,
                        getLocalTimeHHMM(rec.checkedInAt, timeZone) ?? '',
                        '',
                        rec.locationName ?? location?.name ?? '',
                        rec.verificationStatus ?? 'UNAVAILABLE',
                        rec.distanceMeters ?? '',
                    ]
                        .map(neutralizeCsvCell)
                        .join(','));
                }
            }
        }
        recordAudit(store, {
            institutionId,
            actorId: request.appAuth.userId,
            action: 'DATA_EXPORT',
            entityType: 'AttendanceReport',
            entityId: `${institutionId}_${date}`,
            requestId: getRequestId(request),
            summary: { date, subjectType, rowCount: rows.length - 1 },
        });
        response.setHeader('Content-Type', 'text/csv; charset=utf-8');
        response.setHeader('Content-Disposition', `attachment; filename="attendance-${date}.csv"`);
        response.send(rows.join('\n'));
    });
    return router;
}
