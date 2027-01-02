import { Router } from 'express';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { ApiError, notFound } from '../errors.js';
import { getRequestId, pushNotification, recordAudit, requireAnyPerm, requireAuthMiddleware, requirePerm, requireTenant, } from '../context.js';
import { detectTimetableConflicts } from '../domain/rules.js';
export function createAdminRouter(store) {
    const router = Router();
    const requireAuth = requireAuthMiddleware(store);
    // Academic Sessions (ADMIN-002, AC-ADMIN-001)
    router.get('/admin/sessions', requireAuth, requireTenant, requirePerm('institution.read'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        response.json({ items: store.sessions.filter((s) => s.institutionId === institutionId) });
    });
    router.post('/admin/sessions', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const input = z.object({
                name: z.string().trim().min(1),
                startDate: z.string().min(10),
                endDate: z.string().min(10),
                status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).default('DRAFT'),
            }).parse(request.body);
            if (input.endDate <= input.startDate) {
                throw new ApiError(400, 'INVALID_DATES', 'End date must be after start date.');
            }
            const institutionId = request.appAuth.institutionId;
            const existing = store.sessions.filter((s) => s.institutionId === institutionId);
            if (existing.some((s) => input.startDate < s.endDate && s.startDate < input.endDate)) {
                throw new ApiError(409, 'SESSION_OVERLAP', 'Academic sessions cannot overlap.');
            }
            if (input.status === 'ACTIVE' && existing.some((s) => s.status === 'ACTIVE')) {
                throw new ApiError(409, 'ACTIVE_SESSION_EXISTS', 'Only one academic session may be Active.');
            }
            const session = { id: `ses_${randomUUID().slice(0, 8)}`, institutionId, ...input };
            store.sessions.push(session);
            response.status(201).json({ session });
        }
        catch (error) {
            next(error);
        }
    });
    // Semesters (ADMIN-003, ADMIN-012, AC-ADMIN-002, AC-ADMIN-008)
    router.get('/admin/semesters', requireAuth, requireTenant, requirePerm('institution.read'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        response.json({ items: store.semesters.filter((s) => s.institutionId === institutionId) });
    });
    router.post('/admin/semesters', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const input = z.object({
                sessionId: z.string().min(1),
                name: z.string().trim().min(1),
                startDate: z.string().min(10),
                endDate: z.string().min(10),
                status: z.enum(['DRAFT', 'ACTIVE', 'CLOSED']).default('DRAFT'),
            }).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const session = store.sessions.find((s) => s.id === input.sessionId && s.institutionId === institutionId);
            if (!session) {
                throw notFound(getRequestId(request));
            }
            if (input.startDate < session.startDate || input.endDate > session.endDate || input.endDate <= input.startDate) {
                throw new ApiError(400, 'INVALID_SEMESTER_DATES', 'Semester dates must remain within parent session dates.', [
                    { field: 'endDate', code: 'OUT_OF_BOUNDS', message: 'Semester dates must fit within parent session.' },
                ]);
            }
            const siblings = store.semesters.filter((s) => s.institutionId === institutionId && s.sessionId === session.id);
            if (siblings.some((s) => input.startDate < s.endDate && s.startDate < input.endDate)) {
                throw new ApiError(409, 'SEMESTER_OVERLAP', 'Semesters within a session cannot overlap.');
            }
            const semester = { id: `sem_${randomUUID().slice(0, 8)}`, institutionId, ...input };
            store.semesters.push(semester);
            response.status(201).json({ semester });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/admin/semesters/:id/close', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const input = z.object({ confirm: z.boolean().default(false) }).parse(request.body ?? {});
            const institutionId = request.appAuth.institutionId;
            const semester = store.semesters.find((s) => s.id === request.params.id && s.institutionId === institutionId);
            if (!semester) {
                throw notFound(getRequestId(request));
            }
            const classes = store.classes.filter((c) => c.institutionId === institutionId && c.semesterId === semester.id);
            const unfinalized = classes.filter((c) => {
                const comps = store.assessmentComponents.filter((ac) => ac.classId === c.id);
                const scores = store.gradeScores.filter((gs) => comps.some((ac) => ac.id === gs.componentId));
                return scores.length === 0 || scores.some((s) => s.status !== 'FINALIZED');
            });
            if (unfinalized.length > 0 && !input.confirm) {
                response.status(409).json({
                    error: {
                        code: 'CONFIRMATION_REQUIRED',
                        message: 'Some classes do not have finalized grades. Confirm to close semester.',
                        details: unfinalized.map((c) => ({ field: 'classId', code: 'UNFINALIZED_GRADES', message: c.id })),
                        requestId: getRequestId(request),
                    },
                    unfinalizedClasses: unfinalized,
                });
                return;
            }
            semester.status = 'CLOSED';
            for (const cls of classes) {
                cls.status = 'CLOSED';
            }
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'SEMESTER_CLOSED',
                entityType: 'Semester',
                entityId: semester.id,
                requestId: getRequestId(request),
                summary: { semesterName: semester.name, unfinalizedCount: unfinalized.length },
            });
            response.json({ semester, unfinalizedClasses: unfinalized });
        }
        catch (error) {
            next(error);
        }
    });
    // Faculties & Departments
    router.get('/admin/faculties', requireAuth, requireTenant, requirePerm('institution.read'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        response.json({
            faculties: store.faculties.filter((f) => f.institutionId === institutionId),
            departments: store.departments.filter((d) => d.institutionId === institutionId),
            programs: store.programs.filter((p) => p.institutionId === institutionId),
        });
    });
    // Courses (ADMIN-005, AC-ADMIN-003, AC-ADMIN-007)
    router.get('/admin/courses', requireAuth, requireTenant, requirePerm('institution.read'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const search = typeof request.query.q === 'string' ? request.query.q.toLowerCase() : '';
        let items = store.courses.filter((c) => c.institutionId === institutionId);
        if (search) {
            items = items.filter((c) => c.code.toLowerCase().includes(search) || c.title.toLowerCase().includes(search));
        }
        response.json({ items });
    });
    router.post('/admin/courses', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const input = z.object({
                code: z.string().trim().min(2).max(20),
                title: z.string().trim().min(2).max(160),
                credits: z.number().int().min(1).max(6),
                departmentId: z.string().optional(),
                description: z.string().trim().max(1000).optional(),
                gradeLevel: z.string().trim().max(40).optional(),
                level: z.number().int().min(100).max(900).optional(),
                semester: z.enum(['FIRST', 'SECOND']).optional(),
                courseType: z.enum(['CORE', 'ELECTIVE', 'GENERAL']).optional(),
                prerequisiteCourseId: z.string().optional(),
                isActive: z.boolean().default(true),
            }).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            if (store.courses.some((c) => c.institutionId === institutionId && c.code.toLowerCase() === input.code.toLowerCase())) {
                throw new ApiError(409, 'DUPLICATE_COURSE_CODE', 'Course code already exists in this institution.');
            }
            if (input.prerequisiteCourseId
                && !store.courses.some((course) => course.id === input.prerequisiteCourseId && course.institutionId === institutionId)) {
                throw notFound(getRequestId(request));
            }
            const course = { id: `crs_${randomUUID().slice(0, 8)}`, institutionId, ...input };
            store.courses.push(course);
            response.status(201).json({ course });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/admin/courses/:id', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        const institutionId = request.appAuth.institutionId;
        const idx = store.courses.findIndex((c) => c.id === request.params.id && c.institutionId === institutionId);
        if (idx === -1) {
            next(notFound(getRequestId(request)));
            return;
        }
        const dependentClasses = store.classes.filter((c) => c.courseId === request.params.id && c.institutionId === institutionId);
        if (dependentClasses.length > 0) {
            response.status(409).json({
                error: {
                    code: 'RECORD_IN_USE',
                    message: 'Course has dependent classes and cannot be deleted; archive it instead.',
                    details: [{ code: 'DEPENDENT_COUNT', message: String(dependentClasses.length) }],
                    requestId: getRequestId(request),
                },
                archiveAvailable: true,
                dependentCount: dependentClasses.length,
            });
            return;
        }
        store.courses.splice(idx, 1);
        response.json({ deleted: true });
    });
    // Classes & Enrollment (ADMIN-006..008, AC-ADMIN-004..006)
    router.get('/admin/classes', requireAuth, requireTenant, requirePerm('institution.read'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const isAdmin = request.appAuth.permissions.includes('academic.manage');
        const isLearner = request.appAuth.permissions.includes('lms.learn');
        const items = store.classes
            .filter((c) => {
            if (c.institutionId !== institutionId)
                return false;
            if (isAdmin)
                return true;
            if (isLearner) {
                return store.enrollments.some((enrollment) => enrollment.classId === c.id
                    && enrollment.membershipId === request.appAuth.membershipId
                    && enrollment.status === 'ENROLLED');
            }
            return store.allocations.some((allocation) => allocation.classId === c.id
                && allocation.membershipId === request.appAuth.membershipId);
        })
            .map((c) => ({
            ...c,
            course: store.courses.find((crs) => crs.id === c.courseId),
            semester: store.semesters.find((sem) => sem.id === c.semesterId),
            enrolledCount: store.enrollments.filter((e) => e.classId === c.id && e.status === 'ENROLLED').length,
        }));
        response.json({ items });
    });
    router.post('/admin/classes', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const input = z.object({
                courseId: z.string().min(1),
                semesterId: z.string().min(1),
                section: z.string().trim().min(1).max(12),
                capacity: z.number().int().min(1).max(1000),
            }).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const course = store.courses.find((c) => c.id === input.courseId && c.institutionId === institutionId);
            const semester = store.semesters.find((s) => s.id === input.semesterId && s.institutionId === institutionId);
            if (!course || !semester) {
                throw notFound(getRequestId(request));
            }
            // Department admin scoping (AC-ADMIN-006)
            const membership = store.memberships.find((m) => m.id === request.appAuth.membershipId);
            if (membership &&
                !membership.roleKeys.includes('school_admin') &&
                membership.roleKeys.includes('department_admin') &&
                membership.departmentIds &&
                course.departmentId &&
                !membership.departmentIds.includes(course.departmentId)) {
                throw new ApiError(403, 'FORBIDDEN', 'Department administrators may only manage classes in assigned departments.');
            }
            if (store.classes.some((c) => c.institutionId === institutionId &&
                c.courseId === input.courseId &&
                c.semesterId === input.semesterId &&
                c.section === input.section)) {
                throw new ApiError(409, 'DUPLICATE_CLASS', 'Class already exists for this course, semester, and section.');
            }
            const cls = {
                id: `cls_${randomUUID().slice(0, 8)}`,
                institutionId,
                courseId: input.courseId,
                semesterId: input.semesterId,
                section: input.section,
                capacity: input.capacity,
                status: 'OPEN_FOR_ENROLLMENT',
            };
            store.classes.push(cls);
            response.status(201).json({ classOffering: cls });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/admin/classes/:id/enroll', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const input = z.object({ membershipId: z.string().min(1) }).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const cls = store.classes.find((c) => c.id === request.params.id && c.institutionId === institutionId);
            const student = store.memberships.find((m) => m.id === input.membershipId && m.institutionId === institutionId);
            if (!cls || !student) {
                throw notFound(getRequestId(request));
            }
            if (student.status !== 'ACTIVE') {
                throw new ApiError(400, 'INACTIVE_STUDENT', 'Only active students may be enrolled.');
            }
            const semester = store.semesters.find((s) => s.id === cls.semesterId);
            if (semester?.status === 'CLOSED') {
                throw new ApiError(409, 'SEMESTER_CLOSED', 'Cannot enroll into a closed semester.');
            }
            if (store.enrollments.some((e) => e.classId === cls.id && e.membershipId === student.id && e.status === 'ENROLLED')) {
                throw new ApiError(409, 'DUPLICATE_ENROLLMENT', 'Student is already enrolled in this class.');
            }
            const currentEnrolled = store.enrollments.filter((e) => e.classId === cls.id && e.status === 'ENROLLED').length;
            if (currentEnrolled >= cls.capacity) {
                throw new ApiError(409, 'CAPACITY_REACHED', 'Class capacity has been reached.');
            }
            const enrollment = {
                id: `enr_${randomUUID().slice(0, 8)}`,
                institutionId,
                classId: cls.id,
                membershipId: student.id,
                status: 'ENROLLED',
                enrolledAt: new Date().toISOString(),
            };
            store.enrollments.push(enrollment);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ENROLLMENT_CHANGED',
                entityType: 'Enrollment',
                entityId: enrollment.id,
                requestId: getRequestId(request),
                summary: { classId: cls.id, membershipId: student.id, status: 'ENROLLED' },
            });
            response.status(201).json({ enrollment });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/admin/memberships', requireAuth, requireTenant, requirePerm('membership.read'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const role = typeof request.query.role === 'string' ? request.query.role : '';
        const items = store.memberships
            .filter((membership) => membership.institutionId === institutionId
            && membership.status === 'ACTIVE'
            && (!role || membership.roleKeys.includes(role)))
            .map((membership) => ({
            id: membership.id,
            status: membership.status,
            roleKeys: membership.roleKeys,
            user: store.users.find((user) => user.id === membership.userId) ?? null,
        }));
        response.json({ items });
    });
    router.post('/admin/classes/:id/allocate', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const input = z.object({ membershipId: z.string().min(1) }).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const cls = store.classes.find((item) => item.id === request.params.id && item.institutionId === institutionId);
            const lecturer = store.memberships.find((item) => item.id === input.membershipId
                && item.institutionId === institutionId
                && item.status === 'ACTIVE'
                && item.roleKeys.includes('lecturer'));
            if (!cls || !lecturer)
                throw notFound(getRequestId(request));
            if (store.allocations.some((item) => item.classId === cls.id && item.membershipId === lecturer.id)) {
                throw new ApiError(409, 'DUPLICATE_ALLOCATION', 'Lecturer is already allocated to this class.');
            }
            const allocation = {
                id: `alc_${randomUUID().slice(0, 8)}`,
                institutionId,
                classId: cls.id,
                membershipId: lecturer.id,
            };
            store.allocations.push(allocation);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MEMBERSHIP_CHANGED',
                entityType: 'ClassAllocation',
                entityId: allocation.id,
                requestId: getRequestId(request),
                summary: { classId: cls.id, membershipId: lecturer.id },
            });
            response.status(201).json({ allocation });
        }
        catch (error) {
            next(error);
        }
    });
    // Calendar & Timetable (CAL-001..010, AC-CAL-001..009)
    router.get('/calendar/timetable', requireAuth, requireTenant, requireAnyPerm(['calendar.read', 'calendar.manage']), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const slots = store.timetableSlots.filter((t) => t.institutionId === institutionId);
        response.json({ items: slots });
    });
    router.post('/calendar/timetable', requireAuth, requireTenant, requirePerm('calendar.manage'), (request, response, next) => {
        try {
            const input = z.object({
                classId: z.string().min(1),
                lecturerId: z.string().min(1),
                room: z.string().trim().min(1),
                dayOfWeek: z.number().int().min(1).max(7),
                startTimeLocal: z.string().regex(/^\d{2}:\d{2}$/),
                endTimeLocal: z.string().regex(/^\d{2}:\d{2}$/),
                timeZone: z.string().default('Africa/Lagos'),
                confirmSoftConflicts: z.boolean().optional(),
                overrideReason: z.string().trim().min(3).optional(),
            }).parse(request.body);
            if (input.endTimeLocal <= input.startTimeLocal) {
                throw new ApiError(400, 'INVALID_TIME_RANGE', 'End time must be after start time.');
            }
            const institutionId = request.appAuth.institutionId;
            const cls = store.classes.find((c) => c.id === input.classId && c.institutionId === institutionId);
            if (!cls) {
                throw notFound(getRequestId(request));
            }
            const existingSlots = store.timetableSlots.filter((t) => t.institutionId === institutionId);
            const enrolledStudents = new Set(store.enrollments.filter((e) => e.classId === cls.id && e.status === 'ENROLLED').map((e) => e.membershipId));
            const sharedClassIds = new Set(store.enrollments
                .filter((e) => e.institutionId === institutionId && e.status === 'ENROLLED' && enrolledStudents.has(e.membershipId))
                .map((e) => e.classId));
            const conflicts = detectTimetableConflicts(input, existingSlots, sharedClassIds);
            const hardConflicts = conflicts.filter((c) => c.severity === 'HARD');
            const softConflicts = conflicts.filter((c) => c.severity === 'SOFT');
            if (hardConflicts.length > 0) {
                const canOverride = request.appAuth.permissions.includes('calendar.override');
                if (!canOverride || !input.overrideReason) {
                    throw new ApiError(409, 'TIMETABLE_HARD_CONFLICT', hardConflicts[0].reason, [
                        { code: 'HARD_CONFLICT', message: hardConflicts[0].reason },
                    ]);
                }
            }
            if (softConflicts.length > 0 && !input.confirmSoftConflicts) {
                response.status(409).json({
                    error: {
                        code: 'TIMETABLE_SOFT_CONFLICT',
                        message: softConflicts[0].reason,
                        details: softConflicts.map((c) => ({ code: 'SOFT_CONFLICT', message: c.reason })),
                        requestId: getRequestId(request),
                    },
                    softConflicts,
                });
                return;
            }
            const slot = {
                id: `tt_${randomUUID().slice(0, 8)}`,
                institutionId,
                classId: input.classId,
                lecturerId: input.lecturerId,
                room: input.room,
                dayOfWeek: input.dayOfWeek,
                startTimeLocal: input.startTimeLocal,
                endTimeLocal: input.endTimeLocal,
                timeZone: input.timeZone,
                overrideReason: input.overrideReason,
            };
            store.timetableSlots.push(slot);
            if (hardConflicts.length > 0 && input.overrideReason) {
                recordAudit(store, {
                    institutionId,
                    actorId: request.appAuth.userId,
                    action: 'TIMETABLE_OVERRIDE',
                    entityType: 'TimetableSlot',
                    entityId: slot.id,
                    requestId: getRequestId(request),
                    reason: input.overrideReason,
                    summary: { conflicts: hardConflicts },
                });
            }
            response.status(201).json({ slot, conflicts });
        }
        catch (error) {
            next(error);
        }
    });
    // GET /api/v1/calendar/events (AC-CAL-005)
    router.get('/calendar/events', requireAuth, requireTenant, requireAnyPerm(['calendar.read', 'calendar.manage']), (request, response) => {
        const { institutionId, userId, membershipId, roleKeys } = request.appAuth;
        const isAdmin = roleKeys.includes('school_admin') || roleKeys.includes('department_admin');
        const enrolledClassIds = new Set(store.enrollments.filter((e) => e.membershipId === membershipId && e.status === 'ENROLLED').map((e) => e.classId));
        const events = store.calendarEvents.filter((ev) => {
            if (ev.institutionId !== institutionId)
                return false;
            if (ev.isPrivate)
                return ev.ownerUserId === userId;
            if (isAdmin)
                return true;
            if (ev.sourceType === 'ASSIGNMENT') {
                const asg = store.assignments.find((a) => a.id === ev.sourceId);
                return asg ? enrolledClassIds.has(asg.classId) : true;
            }
            return true;
        });
        response.json({ items: events });
    });
    router.post('/calendar/events', requireAuth, requireTenant, requireAnyPerm(['calendar.read', 'calendar.manage']), (request, response, next) => {
        try {
            const input = z.object({
                title: z.string().trim().min(1),
                eventType: z.string().default('PERSONAL'),
                startAt: z.string().min(10),
                endAt: z.string().min(10),
                isPrivate: z.boolean().default(true),
            }).parse(request.body);
            if (input.endAt <= input.startAt) {
                throw new ApiError(400, 'INVALID_RANGE', 'Event end time must be after start time.');
            }
            const event = {
                id: `cal_${randomUUID().slice(0, 8)}`,
                institutionId: request.appAuth.institutionId,
                ownerUserId: request.appAuth.userId,
                title: input.title,
                eventType: input.eventType,
                startAt: input.startAt,
                endAt: input.endAt,
                isPrivate: input.isPrivate,
            };
            store.calendarEvents.push(event);
            response.status(201).json({ event });
        }
        catch (error) {
            next(error);
        }
    });
    // Supervisor Availability & Appointments (CAL-006, CAL-007, AC-CAL-006, AC-CAL-007)
    router.get('/calendar/availability', requireAuth, requireTenant, (request, response) => {
        const institutionId = request.appAuth.institutionId;
        response.json({
            slots: store.availabilitySlots.filter((s) => s.institutionId === institutionId),
            appointments: store.appointments.filter((a) => a.institutionId === institutionId),
        });
    });
    router.post('/calendar/appointments', requireAuth, requireTenant, (request, response, next) => {
        try {
            const input = z.object({
                supervisorId: z.string().min(1),
                startAt: z.string().min(10),
                endAt: z.string().min(10),
                topic: z.string().trim().min(2),
            }).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const date = new Date(input.startAt);
            const dayOfWeek = date.getUTCDay() === 0 ? 7 : date.getUTCDay();
            const startTime = input.startAt.slice(11, 16);
            const endTime = input.endAt.slice(11, 16);
            const available = store.availabilitySlots.some((slot) => slot.institutionId === institutionId &&
                slot.membershipId === input.supervisorId &&
                slot.dayOfWeek === dayOfWeek &&
                startTime >= slot.startTime &&
                endTime <= slot.endTime);
            if (!available) {
                throw new ApiError(409, 'OUTSIDE_AVAILABILITY', 'Requested time is outside supervisor availability.');
            }
            const conflict = store.appointments.some((appt) => appt.institutionId === institutionId &&
                appt.supervisorId === input.supervisorId &&
                appt.status !== 'DECLINED' &&
                input.startAt < appt.endAt &&
                appt.startAt < input.endAt);
            if (conflict) {
                throw new ApiError(409, 'APPOINTMENT_CONFLICT', 'Requested slot is already booked.');
            }
            const appointment = {
                id: `apt_${randomUUID().slice(0, 8)}`,
                institutionId,
                supervisorId: input.supervisorId,
                requesterId: request.appAuth.membershipId,
                startAt: input.startAt,
                endAt: input.endAt,
                status: 'CONFIRMED',
                topic: input.topic,
            };
            store.appointments.push(appointment);
            const supervisorMembership = store.memberships.find((m) => m.id === input.supervisorId);
            if (supervisorMembership) {
                pushNotification(store, {
                    institutionId,
                    userId: supervisorMembership.userId,
                    category: 'appointment',
                    title: 'New appointment booked',
                    body: input.topic,
                });
            }
            response.status(201).json({ appointment });
        }
        catch (error) {
            next(error);
        }
    });
    return router;
}
