import { Router } from 'express';
import { z } from 'zod';
import { ApiError, notFound } from '../errors.js';
import { getRequestId, recordAudit, requireAuthMiddleware, requirePerm, requireTenant, } from '../context.js';
import { applyApprovedCorrection, getInstitutionTimeZone, getStaffDaySummary, } from './attendance.js';
import { getLocalDateKey } from '../domain/geolocation.js';
export function createHrAttendanceRouter(store) {
    const router = Router();
    const requireAuth = requireAuthMiddleware(store);
    router.get('/hr/attendance/daily', requireAuth, requireTenant, requirePerm('attendance.view'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const timeZone = getInstitutionTimeZone(store, institutionId);
        const date = typeof request.query.date === 'string'
            ? request.query.date.slice(0, 10)
            : getLocalDateKey(new Date().toISOString(), timeZone);
        const search = typeof request.query.search === 'string' ? request.query.search.trim().toLowerCase() : '';
        const departmentId = typeof request.query.departmentId === 'string' ? request.query.departmentId : '';
        const branchId = typeof request.query.branchId === 'string' ? request.query.branchId : '';
        const status = typeof request.query.status === 'string' ? request.query.status.toUpperCase() : '';
        const sort = typeof request.query.sort === 'string' ? request.query.sort : 'name';
        const page = Math.max(1, Number.parseInt(typeof request.query.page === 'string' ? request.query.page : '1', 10) || 1);
        const pageSize = Math.min(100, Math.max(1, Number.parseInt(typeof request.query.pageSize === 'string' ? request.query.pageSize : '20', 10) || 20));
        const profiles = store.employeeAttendanceProfiles.filter((profile) => profile.institutionId === institutionId
            && (!departmentId || profile.departmentId === departmentId)
            && (!branchId || profile.branchId === branchId));
        const rows = profiles
            .map((profile) => getStaffDaySummary(store, institutionId, profile, date))
            .filter((row) => {
            const matchesSearch = !search || row.name.toLowerCase().includes(search) || row.employeeId.toLowerCase().includes(search);
            const matchesStatus = !status || row.status === status;
            return matchesSearch && matchesStatus;
        });
        if (sort === 'name_desc')
            rows.sort((a, b) => b.name.localeCompare(a.name));
        else if (sort === 'status')
            rows.sort((a, b) => a.status.localeCompare(b.status));
        else if (sort === 'employeeId')
            rows.sort((a, b) => a.employeeId.localeCompare(b.employeeId));
        else
            rows.sort((a, b) => a.name.localeCompare(b.name));
        const total = rows.length;
        const items = rows.slice((page - 1) * pageSize, page * pageSize);
        const kpis = {
            present: rows.filter((row) => row.status === 'PRESENT').length,
            absent: rows.filter((row) => row.status === 'ABSENT').length,
            late: rows.filter((row) => row.status === 'LATE').length,
            onLeave: rows.filter((row) => row.status === 'ON_LEAVE').length,
            pendingCorrections: store.attendanceCorrections.filter((item) => item.institutionId === institutionId && item.status === 'PENDING').length,
        };
        response.json({ date, items, kpis, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) } });
    });
    router.get('/hr/attendance/employees/:membershipId', requireAuth, requireTenant, requirePerm('attendance.view'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const timeZone = getInstitutionTimeZone(store, institutionId);
        const date = typeof request.query.date === 'string'
            ? request.query.date.slice(0, 10)
            : getLocalDateKey(new Date().toISOString(), timeZone);
        const profile = store.employeeAttendanceProfiles.find((item) => item.institutionId === institutionId && item.membershipId === request.params.membershipId);
        if (!profile)
            throw notFound(getRequestId(request));
        const summary = getStaffDaySummary(store, institutionId, profile, date);
        response.json({
            date,
            employee: {
                membershipId: summary.membershipId,
                employeeId: summary.employeeId,
                name: summary.name,
                department: summary.department,
                branch: summary.branch,
                schedule: summary.schedule,
            },
            summary: {
                status: summary.status,
                firstClockIn: summary.firstClockIn,
                lastClockOut: summary.lastClockOut,
                durationMinutes: summary.durationMinutes,
            },
            events: summary.events,
        });
    });
    router.get('/hr/attendance/corrections/pending', requireAuth, requireTenant, requirePerm('attendance.view'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const items = store.attendanceCorrections
            .filter((item) => item.institutionId === institutionId && item.status === 'PENDING')
            .map((item) => {
            const profile = store.employeeAttendanceProfiles.find((profile) => profile.membershipId === item.membershipId);
            const membership = store.memberships.find((membership) => membership.id === item.membershipId);
            const user = membership ? store.users.find((user) => user.id === membership.userId) : undefined;
            return { ...item, employeeId: profile?.employeeNumber ?? 'Unknown', employeeName: user?.name ?? 'Unknown employee' };
        });
        response.json({ items });
    });
    router.post('/hr/attendance/corrections/:id/approve', requireAuth, requireTenant, requirePerm('attendance.approve'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const input = z.object({ reason: z.string().trim().min(1).max(500).optional() }).parse(request.body ?? {});
            const correction = store.attendanceCorrections.find((item) => item.id === request.params.id && item.institutionId === institutionId);
            if (!correction)
                throw notFound(getRequestId(request));
            if (correction.status !== 'PENDING')
                throw new ApiError(409, 'CORRECTION_ALREADY_DECIDED', 'This correction has already been processed.');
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
                summary: { membershipId: correction.membershipId, correctionType: correction.correctionType },
            });
            response.json({ correction });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/hr/attendance/corrections/:id/reject', requireAuth, requireTenant, requirePerm('attendance.approve'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const input = z.object({ reason: z.string().trim().min(1).max(500) }).parse(request.body ?? {});
            const correction = store.attendanceCorrections.find((item) => item.id === request.params.id && item.institutionId === institutionId);
            if (!correction)
                throw notFound(getRequestId(request));
            if (correction.status !== 'PENDING')
                throw new ApiError(409, 'CORRECTION_ALREADY_DECIDED', 'This correction has already been processed.');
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
                summary: { membershipId: correction.membershipId, correctionType: correction.correctionType },
            });
            response.json({ correction });
        }
        catch (error) {
            next(error);
        }
    });
    return router;
}
