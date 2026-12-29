import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { ApiError } from '../errors.js';
import { academicPolicySchema, gradeForScore } from '../domain/academicPolicy.js';
import { computeFinalGrade, timeIntervalsOverlap, validateScoreRange } from '../domain/rules.js';
import { getRequestId, pushNotification, recordAudit, requireAnyPerm, requireAuthMiddleware, requirePerm, requireTenant } from '../context.js';
import { notFound } from '../errors.js';
import { extractTextFromDocument } from '../domain/textExtractor.js';
function parseCsvRecords(csv) {
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;
    for (let index = 0; index < csv.length; index += 1) {
        const character = csv[index];
        if (quoted) {
            if (character === '"' && csv[index + 1] === '"') {
                field += '"';
                index += 1;
            }
            else if (character === '"') {
                quoted = false;
            }
            else {
                field += character;
            }
        }
        else if (character === '"' && field.length === 0) {
            quoted = true;
        }
        else if (character === ',') {
            row.push(field.trim());
            field = '';
        }
        else if (character === '\n' || character === '\r') {
            if (character === '\r' && csv[index + 1] === '\n')
                index += 1;
            row.push(field.trim());
            field = '';
            if (row.some((value) => value.length > 0))
                rows.push(row);
            row = [];
        }
        else {
            field += character;
        }
    }
    if (quoted)
        throw new ApiError(400, 'INVALID_CSV', 'CSV contains an unclosed quoted field.');
    row.push(field.trim());
    if (row.some((value) => value.length > 0))
        rows.push(row);
    return rows;
}
export function createAcademicRouter(store) {
    const router = Router();
    const requireAuth = requireAuthMiddleware(store);
    function getCurrentAcademicContext(institutionId) {
        const session = store.sessions.find((item) => item.institutionId === institutionId && item.status === 'ACTIVE');
        const semester = session
            ? store.semesters.find((item) => item.institutionId === institutionId && item.sessionId === session.id && item.status === 'ACTIVE')
            : undefined;
        return { session, semester };
    }
    function withinWindow(openAt, closeAt, now) {
        if (!openAt || !closeAt)
            return false;
        return now >= Date.parse(openAt) && now <= Date.parse(closeAt);
    }
    function feeGatePasses(institutionId, membershipId, sessionId, policy) {
        if (policy.feeClearanceRule === 'DISABLED')
            return true;
        const account = store.studentFeeAccounts.find((item) => item.institutionId === institutionId && item.membershipId === membershipId && item.sessionId === sessionId);
        if (!account || account.totalDue < 0 || account.amountPaid < 0)
            return false;
        if (policy.feeClearanceRule === 'FULL')
            return account.amountPaid >= account.totalDue;
        if (policy.feeClearanceRule === 'MINIMUM_AMOUNT')
            return account.amountPaid >= policy.feeMinimumAmount;
        return account.totalDue === 0 || account.amountPaid / account.totalDue * 100 >= policy.feeMinimumPercent;
    }
    function classCredits(classId) {
        const classOffering = store.classes.find((item) => item.id === classId);
        const course = classOffering && store.courses.find((item) => item.id === classOffering.courseId);
        return course?.credits ?? 0;
    }
    function getLecturerAllocation(request, allocationId) {
        const institutionId = request.appAuth.institutionId;
        const allocation = store.allocations.find((item) => item.id === allocationId && item.institutionId === institutionId);
        if (!allocation)
            throw notFound(getRequestId(request));
        const isAdmin = request.appAuth.permissions.includes('academic.manage');
        if (!isAdmin && allocation.membershipId !== request.appAuth.membershipId)
            throw notFound(getRequestId(request));
        const classOffering = store.classes.find((item) => item.id === allocation.classId && item.institutionId === institutionId);
        if (!classOffering)
            throw notFound(getRequestId(request));
        return { allocation, classOffering };
    }
    function checkStudentTimetable(institutionId, membershipId, classIds, excludedEnrollmentIds = []) {
        const excluded = new Set(excludedEnrollmentIds);
        const studentClassIds = new Set([
            ...store.enrollments
                .filter((item) => item.institutionId === institutionId && item.membershipId === membershipId
                && item.status === 'ENROLLED' && !excluded.has(item.id))
                .map((item) => item.classId),
            ...classIds,
        ]);
        const slots = store.timetableSlots.filter((item) => item.institutionId === institutionId && studentClassIds.has(item.classId));
        for (let i = 0; i < slots.length; i += 1) {
            for (let j = i + 1; j < slots.length; j += 1) {
                const left = slots[i];
                const right = slots[j];
                if (left.classId !== right.classId && left.dayOfWeek === right.dayOfWeek
                    && timeIntervalsOverlap(left.startTimeLocal, left.endTimeLocal, right.startTimeLocal, right.endTimeLocal)) {
                    throw new ApiError(409, 'TIMETABLE_CONFLICT', 'Selected courses overlap on the student timetable.', [
                        { code: 'TIMETABLE_CONFLICT', message: `${left.classId} overlaps ${right.classId} on day ${left.dayOfWeek}.` },
                    ]);
                }
            }
        }
    }
    function validateAndRegister(institutionId, membershipId, actorId, classIds, now, requestId, options = {}) {
        const { session, semester } = getCurrentAcademicContext(institutionId);
        if (!session || !semester)
            throw new ApiError(409, 'NO_ACTIVE_SEMESTER', 'There is no active academic semester.');
        const institution = store.institutions.find((item) => item.id === institutionId);
        if (!institution)
            throw notFound(requestId);
        const policy = institution.academicPolicy;
        const windowOpen = options.window === 'addDrop' ? policy.addDropOpensAt : policy.registrationOpensAt;
        const windowClose = options.window === 'addDrop' ? policy.addDropClosesAt : policy.registrationClosesAt;
        if (!options.skipWindow && !withinWindow(windowOpen, windowClose, now)) {
            throw new ApiError(409, 'REGISTRATION_WINDOW_CLOSED', 'Course registration is not open.');
        }
        if (!feeGatePasses(institutionId, membershipId, session.id, policy)) {
            throw new ApiError(403, 'FEE_CLEARANCE_REQUIRED', 'The student has not met the institution fee-clearance threshold.');
        }
        const carryoverCourseIds = new Set(store.academicResults
            .filter((result) => result.institutionId === institutionId && result.membershipId === membershipId
            && result.workflowStatus === 'SENATE_APPROVED' && result.gradePoint === 0
            && store.sessions.some((prior) => prior.id === result.sessionId && prior.startDate < session.startDate))
            .map((result) => result.courseId));
        const requestedIds = new Set(classIds);
        if (policy.carryoverPolicy === 'AUTO_REGISTER') {
            for (const failedCourseId of carryoverCourseIds) {
                const carryoverClass = store.classes.find((item) => item.institutionId === institutionId
                    && item.semesterId === semester.id && item.courseId === failedCourseId
                    && ['OPEN_FOR_ENROLLMENT', 'RUNNING'].includes(item.status));
                if (carryoverClass)
                    requestedIds.add(carryoverClass.id);
            }
        }
        const currentEnrollments = store.enrollments.filter((item) => item.institutionId === institutionId && item.membershipId === membershipId
            && item.status === 'ENROLLED'
            && !options.excludedEnrollmentIds?.includes(item.id)
            && store.classes.some((cls) => cls.id === item.classId && cls.semesterId === semester.id));
        const existingClassIds = new Set(currentEnrollments.map((item) => item.classId));
        const newClassIds = Array.from(requestedIds).filter((id) => !existingClassIds.has(id));
        if (newClassIds.length === 0) {
            throw new ApiError(409, 'NO_NEW_COURSES', 'Select at least one course that is not already registered.');
        }
        const newCourseIds = newClassIds.map((id) => store.classes.find((item) => item.id === id)?.courseId).filter(Boolean);
        if (new Set(newCourseIds).size !== newCourseIds.length
            || newCourseIds.some((courseId) => currentEnrollments.some((enrollment) => {
                const classOffering = store.classes.find((item) => item.id === enrollment.classId);
                return classOffering?.courseId === courseId;
            }))) {
            throw new ApiError(409, 'COURSE_ALREADY_SELECTED', 'A student may register only one class section for each course in a semester.');
        }
        const classes = newClassIds.map((id) => {
            const classOffering = store.classes.find((item) => item.id === id && item.institutionId === institutionId
                && item.semesterId === semester.id && ['OPEN_FOR_ENROLLMENT', 'RUNNING'].includes(item.status));
            if (!classOffering)
                throw notFound(requestId);
            const course = store.courses.find((item) => item.id === classOffering.courseId && item.institutionId === institutionId);
            if (!course || course.archivedAt || course.isActive === false)
                throw notFound(requestId);
            if (course.prerequisiteCourseId && !carryoverCourseIds.has(course.id)) {
                const passed = store.academicResults.some((result) => result.institutionId === institutionId
                    && result.membershipId === membershipId && result.courseId === course.prerequisiteCourseId
                    && result.gradePoint > 0 && result.workflowStatus === 'SENATE_APPROVED'
                    && store.sessions.some((prior) => prior.id === result.sessionId && prior.startDate < session.startDate));
                if (!passed) {
                    throw new ApiError(409, 'PREREQUISITE_NOT_PASSED', `Prerequisite not passed for ${course.code}.`);
                }
            }
            const enrolledCount = store.enrollments.filter((item) => item.classId === classOffering.id && item.status === 'ENROLLED'
                && !options.excludedEnrollmentIds?.includes(item.id)).length;
            if (enrolledCount >= classOffering.capacity) {
                throw new ApiError(409, 'CLASS_FULL', `Class ${course.code} has reached capacity.`);
            }
            return classOffering;
        });
        const totalCredits = currentEnrollments.reduce((sum, item) => sum + classCredits(item.classId), 0)
            + classes.reduce((sum, item) => sum + classCredits(item.id), 0);
        const waiver = store.creditWaivers.find((item) => item.institutionId === institutionId
            && item.membershipId === membershipId && item.sessionId === session.id && item.maxCredits >= totalCredits);
        if (totalCredits < policy.minCredits) {
            throw new ApiError(409, 'CREDIT_LOAD_TOO_LOW', `Registration must total at least ${policy.minCredits} credits.`);
        }
        if (totalCredits > policy.maxCredits && (!policy.allowOverloadWaiver || !waiver)) {
            throw new ApiError(409, 'CREDIT_LIMIT_EXCEEDED', `Registration exceeds the ${policy.maxCredits}-credit limit. An approved waiver is required.`);
        }
        const selectedClassIds = classes.map((item) => item.id);
        checkStudentTimetable(institutionId, membershipId, selectedClassIds, options.excludedEnrollmentIds);
        const registrations = classes.map((classOffering) => ({
            id: `enr_${randomUUID().slice(0, 8)}`,
            institutionId,
            classId: classOffering.id,
            membershipId,
            status: 'ENROLLED',
            enrolledAt: new Date(now).toISOString(),
            ...(waiver && totalCredits > policy.maxCredits
                ? { waiverReason: waiver.reason, waivedById: waiver.approvedById }
                : {}),
        }));
        store.enrollments.push(...registrations);
        for (const registration of registrations) {
            recordAudit(store, {
                institutionId,
                actorId,
                action: 'ENROLLMENT_CHANGED',
                entityType: 'Enrollment',
                entityId: registration.id,
                requestId,
                summary: { classId: registration.classId, membershipId, status: 'ENROLLED' },
            });
        }
        return { registrations, totalCredits };
    }
    router.get('/institution/academic-settings', requireAuth, requireTenant, requirePerm('institution.read'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const institution = store.institutions.find((item) => item.id === institutionId);
            if (!institution)
                throw notFound(getRequestId(request));
            response.json({ policy: institution.academicPolicy });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/institution/academic-settings', requireAuth, requireTenant, requirePerm('institution.settings'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const institution = store.institutions.find((item) => item.id === institutionId);
            if (!institution)
                throw notFound(getRequestId(request));
            const policy = academicPolicySchema.parse(request.body);
            const previous = institution.academicPolicy;
            institution.academicPolicy = policy;
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ACADEMIC_POLICY_UPDATED',
                entityType: 'Institution',
                entityId: institutionId,
                requestId: getRequestId(request),
                summary: { previous, next: policy },
            });
            response.json({ policy });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/student/courses/available', requireAuth, requireTenant, requirePerm('teach.view_own'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const membershipId = request.appAuth.membershipId;
            const { session, semester } = getCurrentAcademicContext(institutionId);
            if (!session || !semester)
                throw new ApiError(409, 'NO_ACTIVE_SEMESTER', 'There is no active academic semester.');
            const institution = store.institutions.find((item) => item.id === institutionId);
            const registered = store.enrollments.filter((item) => item.institutionId === institutionId
                && item.membershipId === membershipId && item.status === 'ENROLLED'
                && store.classes.some((cls) => cls.id === item.classId && cls.semesterId === semester.id));
            const failedCourseIds = new Set(store.academicResults
                .filter((result) => result.institutionId === institutionId && result.membershipId === membershipId
                && result.gradePoint === 0 && result.workflowStatus === 'SENATE_APPROVED'
                && store.sessions.some((prior) => prior.id === result.sessionId && prior.startDate < session.startDate))
                .map((result) => result.courseId));
            const items = store.classes
                .filter((classOffering) => classOffering.institutionId === institutionId && classOffering.semesterId === semester.id
                && ['OPEN_FOR_ENROLLMENT', 'RUNNING'].includes(classOffering.status))
                .flatMap((classOffering) => {
                const course = store.courses.find((item) => item.id === classOffering.courseId);
                if (!course || course.archivedAt || course.isActive === false)
                    return [];
                const isCarryover = failedCourseIds.has(course.id);
                const alreadyRegistered = registered.some((item) => item.classId === classOffering.id);
                const prerequisitesPassed = !course.prerequisiteCourseId || isCarryover
                    || store.academicResults.some((result) => result.institutionId === institutionId
                        && result.membershipId === membershipId && result.courseId === course.prerequisiteCourseId
                        && result.gradePoint > 0 && result.workflowStatus === 'SENATE_APPROVED'
                        && store.sessions.some((prior) => prior.id === result.sessionId && prior.startDate < session.startDate));
                const feeEligible = feeGatePasses(institutionId, membershipId, session.id, institution.academicPolicy);
                const windowEligible = withinWindow(institution.academicPolicy.registrationOpensAt, institution.academicPolicy.registrationClosesAt, Date.now());
                const capacityAvailable = store.enrollments.filter((item) => item.classId === classOffering.id && item.status === 'ENROLLED').length
                    < classOffering.capacity;
                const group = isCarryover ? 'CARRYOVER' : course.courseType ?? 'CORE';
                return [{
                        classId: classOffering.id,
                        section: classOffering.section,
                        capacity: classOffering.capacity,
                        enrolledCount: store.enrollments.filter((item) => item.classId === classOffering.id && item.status === 'ENROLLED').length,
                        course: {
                            id: course.id,
                            code: course.code,
                            title: course.title,
                            credits: course.credits,
                            level: course.level,
                            semester: course.semester,
                            courseType: course.courseType ?? 'CORE',
                            prerequisiteCourseId: course.prerequisiteCourseId,
                        },
                        timetableSlots: store.timetableSlots.filter((slot) => slot.classId === classOffering.id).map((slot) => ({
                            dayOfWeek: slot.dayOfWeek,
                            startTimeLocal: slot.startTimeLocal,
                            endTimeLocal: slot.endTimeLocal,
                            room: slot.room,
                        })),
                        group,
                        required: isCarryover && institution.academicPolicy.carryoverPolicy === 'AUTO_REGISTER',
                        alreadyRegistered,
                        eligible: prerequisitesPassed && feeEligible && windowEligible && capacityAvailable && !alreadyRegistered,
                        ineligibilityReasons: [
                            ...(!prerequisitesPassed ? ['PREREQUISITE_NOT_PASSED'] : []),
                            ...(!feeEligible ? ['FEE_CLEARANCE_REQUIRED'] : []),
                            ...(!windowEligible ? ['REGISTRATION_WINDOW_CLOSED'] : []),
                            ...(!capacityAvailable ? ['CLASS_FULL'] : []),
                            ...(alreadyRegistered ? ['ALREADY_REGISTERED'] : []),
                        ],
                    }];
            })
                .sort((left, right) => {
                const order = { CARRYOVER: 0, CORE: 1, GENERAL: 2, ELECTIVE: 3 };
                return order[left.group] - order[right.group] || left.course.code.localeCompare(right.course.code);
            });
            const waiver = store.creditWaivers.find((item) => item.institutionId === institutionId
                && item.membershipId === membershipId && item.sessionId === session.id);
            response.json({
                academicSession: session,
                semester,
                policy: institution.academicPolicy,
                registeredCredits: registered.reduce((sum, item) => sum + classCredits(item.classId), 0),
                feeEligible: feeGatePasses(institutionId, membershipId, session.id, institution.academicPolicy),
                registrationOpen: withinWindow(institution.academicPolicy.registrationOpensAt, institution.academicPolicy.registrationClosesAt, Date.now()),
                creditLimit: Math.max(institution.academicPolicy.maxCredits, waiver?.maxCredits ?? 0),
                hasOverloadWaiver: Boolean(waiver),
                registeredSlots: store.timetableSlots.filter((slot) => slot.institutionId === institutionId
                    && registered.some((enrollment) => enrollment.classId === slot.classId)).map((slot) => ({
                    dayOfWeek: slot.dayOfWeek,
                    startTimeLocal: slot.startTimeLocal,
                    endTimeLocal: slot.endTimeLocal,
                    classId: slot.classId,
                })),
                items,
            });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/student/courses/register', requireAuth, requireTenant, requirePerm('teach.view_own'), (request, response, next) => {
        try {
            const input = z.object({ classIds: z.array(z.string().min(1)).min(1).max(60) }).parse(request.body);
            if (new Set(input.classIds).size !== input.classIds.length) {
                throw new ApiError(400, 'DUPLICATE_COURSE_SELECTION', 'A class may only be selected once.');
            }
            const result = validateAndRegister(request.appAuth.institutionId, request.appAuth.membershipId, request.appAuth.userId, input.classIds, Date.now(), getRequestId(request));
            response.status(201).json(result);
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/student/courses/timetable', requireAuth, requireTenant, requirePerm('teach.view_own'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const membershipId = request.appAuth.membershipId;
        const registeredClassIds = new Set(store.enrollments
            .filter((item) => item.institutionId === institutionId && item.membershipId === membershipId && item.status === 'ENROLLED')
            .map((item) => item.classId));
        const items = store.timetableSlots
            .filter((slot) => slot.institutionId === institutionId && registeredClassIds.has(slot.classId))
            .map((slot) => {
            const classOffering = store.classes.find((item) => item.id === slot.classId);
            const course = classOffering && store.courses.find((item) => item.id === classOffering.courseId);
            return { ...slot, courseCode: course?.code, courseTitle: course?.title, section: classOffering?.section };
        })
            .sort((left, right) => left.dayOfWeek - right.dayOfWeek || left.startTimeLocal.localeCompare(right.startTimeLocal));
        response.json({ items });
    });
    router.get('/student/courses/:classId/materials', requireAuth, requireTenant, requirePerm('teach.view_own'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const membershipId = request.appAuth.membershipId;
            const classId = String(request.params.classId);
            const isEnrolled = store.enrollments.some((item) => item.institutionId === institutionId
                && item.classId === classId && item.membershipId === membershipId && item.status === 'ENROLLED');
            if (!isEnrolled)
                throw notFound(getRequestId(request));
            const publishedModules = new Set(store.modules.filter((item) => item.institutionId === institutionId
                && item.classId === classId && item.status === 'PUBLISHED').map((item) => item.id));
            const items = store.materials.filter((item) => item.institutionId === institutionId
                && item.classId === classId && publishedModules.has(item.moduleId));
            response.json({ items });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/student/courses/add-drop', requireAuth, requireTenant, requirePerm('teach.view_own'), (request, response, next) => {
        try {
            const input = z.object({
                addClassIds: z.array(z.string().min(1)).max(60).default([]),
                dropEnrollmentIds: z.array(z.string().min(1)).max(60).default([]),
            }).refine((value) => value.addClassIds.length + value.dropEnrollmentIds.length > 0).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const membershipId = request.appAuth.membershipId;
            const institution = store.institutions.find((item) => item.id === institutionId);
            const { session, semester } = getCurrentAcademicContext(institutionId);
            if (!session || !semester)
                throw new ApiError(409, 'NO_ACTIVE_SEMESTER', 'There is no active academic semester.');
            if (!withinWindow(institution.academicPolicy.addDropOpensAt, institution.academicPolicy.addDropClosesAt, Date.now())) {
                throw new ApiError(409, 'ADD_DROP_WINDOW_CLOSED', 'The official add/drop period is closed.');
            }
            const drops = input.dropEnrollmentIds.map((id) => {
                const enrollment = store.enrollments.find((item) => item.id === id && item.institutionId === institutionId
                    && item.membershipId === membershipId && item.status === 'ENROLLED');
                if (!enrollment || !store.classes.some((cls) => cls.id === enrollment.classId && cls.semesterId === semester.id)) {
                    throw notFound(getRequestId(request));
                }
                return enrollment;
            });
            const droppedIds = new Set(drops.map((item) => item.id));
            const keptCredits = store.enrollments
                .filter((item) => item.institutionId === institutionId && item.membershipId === membershipId
                && item.status === 'ENROLLED' && !droppedIds.has(item.id)
                && store.classes.some((cls) => cls.id === item.classId && cls.semesterId === semester.id))
                .reduce((sum, item) => sum + classCredits(item.classId), 0);
            const additions = input.addClassIds.length
                ? validateAndRegister(institutionId, membershipId, request.appAuth.userId, input.addClassIds, Date.now(), getRequestId(request), { window: 'addDrop', excludedEnrollmentIds: input.dropEnrollmentIds })
                : null;
            const finalCredits = additions?.totalCredits ?? keptCredits;
            if (finalCredits < institution.academicPolicy.minCredits) {
                throw new ApiError(409, 'CREDIT_LOAD_TOO_LOW', `Registration must total at least ${institution.academicPolicy.minCredits} credits.`);
            }
            for (const enrollment of drops)
                enrollment.status = 'DROPPED';
            response.json({ dropped: drops.map((item) => item.id), added: additions?.registrations ?? [] });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/student/courses/add-drop-requests', requireAuth, requireTenant, requirePerm('teach.view_own'), (request, response, next) => {
        try {
            const input = z.object({
                addClassIds: z.array(z.string().min(1)).max(60).default([]),
                dropEnrollmentIds: z.array(z.string().min(1)).max(60).default([]),
                reason: z.string().trim().min(3).max(500),
            }).refine((value) => value.addClassIds.length + value.dropEnrollmentIds.length > 0).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const membershipId = request.appAuth.membershipId;
            const { session, semester } = getCurrentAcademicContext(institutionId);
            if (!session || !semester)
                throw new ApiError(409, 'NO_ACTIVE_SEMESTER', 'There is no active academic semester.');
            const institution = store.institutions.find((item) => item.id === institutionId);
            if (withinWindow(institution.academicPolicy.addDropOpensAt, institution.academicPolicy.addDropClosesAt, Date.now())) {
                throw new ApiError(409, 'ADD_DROP_WINDOW_OPEN', 'Use the standard add/drop operation while the official window is open.');
            }
            for (const id of input.dropEnrollmentIds) {
                if (!store.enrollments.some((item) => item.id === id && item.institutionId === institutionId
                    && item.membershipId === membershipId && item.status === 'ENROLLED'
                    && store.classes.some((classOffering) => classOffering.id === item.classId && classOffering.semesterId === semester.id))) {
                    throw notFound(getRequestId(request));
                }
            }
            for (const id of input.addClassIds) {
                if (!store.classes.some((item) => item.id === id && item.institutionId === institutionId
                    && item.semesterId === semester.id && ['OPEN_FOR_ENROLLMENT', 'RUNNING'].includes(item.status))) {
                    throw notFound(getRequestId(request));
                }
            }
            const changeRequest = {
                id: `cch_${randomUUID().slice(0, 8)}`,
                institutionId,
                membershipId,
                academicSessionId: session.id,
                semesterId: semester.id,
                addClassIds: input.addClassIds,
                dropEnrollmentIds: input.dropEnrollmentIds,
                reason: input.reason,
                status: 'PENDING',
                requestedAt: new Date().toISOString(),
            };
            store.courseChangeRequests.push(changeRequest);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'LATE_ADD_DROP_REQUESTED',
                entityType: 'CourseChangeRequest',
                entityId: changeRequest.id,
                requestId: getRequestId(request),
                reason: input.reason,
                summary: { addClassIds: input.addClassIds, dropEnrollmentIds: input.dropEnrollmentIds },
            });
            response.status(201).json({ request: changeRequest });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/admin/course-change-requests', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        response.json({
            items: store.courseChangeRequests.filter((item) => item.institutionId === institutionId)
                .map((item) => ({
                ...item,
                student: store.memberships.find((membership) => membership.id === item.membershipId),
                user: (() => {
                    const membership = store.memberships.find((record) => record.id === item.membershipId);
                    return membership && store.users.find((user) => user.id === membership.userId);
                })(),
            })),
        });
    });
    router.post('/admin/course-change-requests/:requestId/approve', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const changeRequest = store.courseChangeRequests.find((item) => item.id === request.params.requestId
                && item.institutionId === request.appAuth.institutionId && item.status === 'PENDING');
            if (!changeRequest)
                throw notFound(getRequestId(request));
            const requestingMembership = store.memberships.find((item) => item.id === changeRequest.membershipId);
            if (requestingMembership?.userId === request.appAuth.userId) {
                throw new ApiError(403, 'SELF_APPROVAL_FORBIDDEN', 'A late add/drop request must be reviewed by a different administrator.');
            }
            const current = getCurrentAcademicContext(changeRequest.institutionId);
            if (current.session?.id !== changeRequest.academicSessionId || current.semester?.id !== changeRequest.semesterId) {
                throw new ApiError(409, 'ACADEMIC_PERIOD_CHANGED', 'The requested semester is no longer active.');
            }
            const drops = changeRequest.dropEnrollmentIds.map((id) => {
                const enrollment = store.enrollments.find((item) => item.id === id && item.institutionId === changeRequest.institutionId
                    && item.membershipId === changeRequest.membershipId && item.status === 'ENROLLED');
                if (!enrollment)
                    throw notFound(getRequestId(request));
                return enrollment;
            });
            const institution = store.institutions.find((item) => item.id === changeRequest.institutionId);
            const remainingCredits = store.enrollments
                .filter((item) => item.institutionId === changeRequest.institutionId && item.membershipId === changeRequest.membershipId
                && item.status === 'ENROLLED' && !changeRequest.dropEnrollmentIds.includes(item.id)
                && store.classes.some((classOffering) => classOffering.id === item.classId && classOffering.semesterId === changeRequest.semesterId))
                .reduce((sum, item) => sum + classCredits(item.classId), 0);
            const added = changeRequest.addClassIds.length
                ? validateAndRegister(changeRequest.institutionId, changeRequest.membershipId, request.appAuth.userId, changeRequest.addClassIds, Date.now(), getRequestId(request), { window: 'addDrop', skipWindow: true, excludedEnrollmentIds: changeRequest.dropEnrollmentIds })
                : null;
            const finalCredits = added?.totalCredits ?? remainingCredits;
            if (finalCredits < institution.academicPolicy.minCredits) {
                throw new ApiError(409, 'CREDIT_LOAD_TOO_LOW', `Approved changes must leave at least ${institution.academicPolicy.minCredits} credits.`);
            }
            for (const enrollment of drops)
                enrollment.status = 'DROPPED';
            changeRequest.status = 'APPROVED';
            changeRequest.decidedById = request.appAuth.userId;
            changeRequest.decidedAt = new Date().toISOString();
            const approvalInput = z.object({ reason: z.string().trim().max(500).optional() }).parse(request.body ?? {});
            changeRequest.decisionReason = approvalInput.reason || 'Approved';
            const studentMembership = store.memberships.find((item) => item.id === changeRequest.membershipId);
            if (studentMembership)
                pushNotification(store, {
                    institutionId: changeRequest.institutionId,
                    userId: studentMembership.userId,
                    category: 'course_registration',
                    title: 'Late course change approved',
                    body: 'Your late add/drop request has been approved.',
                });
            recordAudit(store, {
                institutionId: changeRequest.institutionId,
                actorId: request.appAuth.userId,
                action: 'LATE_ADD_DROP_APPROVED',
                entityType: 'CourseChangeRequest',
                entityId: changeRequest.id,
                requestId: getRequestId(request),
                reason: changeRequest.decisionReason,
                summary: { finalCredits, dropped: drops.map((item) => item.id), added: added?.registrations.map((item) => item.id) ?? [] },
            });
            response.json({ request: changeRequest, added: added?.registrations ?? [], dropped: drops.map((item) => item.id) });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/admin/course-change-requests/:requestId/decline', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const input = z.object({ reason: z.string().trim().min(3).max(500) }).parse(request.body);
            const changeRequest = store.courseChangeRequests.find((item) => item.id === request.params.requestId
                && item.institutionId === request.appAuth.institutionId && item.status === 'PENDING');
            if (!changeRequest)
                throw notFound(getRequestId(request));
            changeRequest.status = 'REJECTED';
            changeRequest.decidedById = request.appAuth.userId;
            changeRequest.decidedAt = new Date().toISOString();
            changeRequest.decisionReason = input.reason;
            const studentMembership = store.memberships.find((item) => item.id === changeRequest.membershipId);
            if (studentMembership)
                pushNotification(store, {
                    institutionId: changeRequest.institutionId,
                    userId: studentMembership.userId,
                    category: 'course_registration',
                    title: 'Late course change declined',
                    body: input.reason,
                });
            recordAudit(store, {
                institutionId: changeRequest.institutionId,
                actorId: request.appAuth.userId,
                action: 'LATE_ADD_DROP_DECLINED',
                entityType: 'CourseChangeRequest',
                entityId: changeRequest.id,
                requestId: getRequestId(request),
                reason: input.reason,
                summary: { membershipId: changeRequest.membershipId },
            });
            response.json({ request: changeRequest });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/student/results', requireAuth, requireTenant, requirePerm('teach.view_own'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const membershipId = request.appAuth.membershipId;
        const results = store.academicResults
            .filter((item) => item.institutionId === institutionId && item.membershipId === membershipId
            && item.workflowStatus === 'SENATE_APPROVED')
            .map((item) => ({
            ...item,
            course: store.courses.find((course) => course.id === item.courseId),
        }));
        const gradePoints = results.map((item) => {
            const enrollment = store.enrollments.find((row) => row.institutionId === institutionId
                && row.membershipId === membershipId
                && store.classes.some((cls) => cls.id === row.classId && cls.courseId === item.courseId));
            return { gradePoint: item.gradePoint, credits: enrollment ? classCredits(enrollment.classId) : 0 };
        }).filter((item) => item.credits > 0);
        const totalCredits = gradePoints.reduce((sum, item) => sum + item.credits, 0);
        const cgpa = totalCredits > 0
            ? gradePoints.reduce((sum, item) => sum + item.gradePoint * item.credits, 0) / totalCredits
            : null;
        response.json({ items: results, gpa: cgpa, cgpa });
    });
    router.patch('/admin/student-fee-accounts/:membershipId', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const input = z.object({
                sessionId: z.string().min(1),
                totalDue: z.number().min(0),
                amountPaid: z.number().min(0),
            }).refine((value) => value.amountPaid <= value.totalDue, 'Amount paid cannot exceed total due.').parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const membershipId = String(request.params.membershipId);
            const membership = store.memberships.find((item) => item.id === membershipId && item.institutionId === institutionId);
            const session = store.sessions.find((item) => item.id === input.sessionId && item.institutionId === institutionId);
            if (!membership || !session)
                throw notFound(getRequestId(request));
            let account = store.studentFeeAccounts.find((item) => item.institutionId === institutionId
                && item.membershipId === membershipId && item.sessionId === input.sessionId);
            if (!account) {
                account = { institutionId, membershipId, ...input, updatedAt: new Date().toISOString() };
                store.studentFeeAccounts.push(account);
            }
            else {
                Object.assign(account, input, { updatedAt: new Date().toISOString() });
            }
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'STUDENT_FEE_CLEARANCE_UPDATED',
                entityType: 'StudentFeeAccount',
                entityId: membershipId,
                requestId: getRequestId(request),
                summary: { sessionId: input.sessionId, totalDue: input.totalDue, amountPaid: input.amountPaid },
            });
            response.json({ account });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/admin/credit-waivers', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const input = z.object({
                membershipId: z.string().min(1),
                sessionId: z.string().min(1),
                maxCredits: z.number().int().min(1).max(60),
                reason: z.string().trim().min(3).max(500),
            }).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const institution = store.institutions.find((item) => item.id === institutionId);
            const membership = store.memberships.find((item) => item.id === input.membershipId && item.institutionId === institutionId);
            const session = store.sessions.find((item) => item.id === input.sessionId && item.institutionId === institutionId);
            if (!institution.academicPolicy.allowOverloadWaiver) {
                throw new ApiError(409, 'OVERLOAD_WAIVER_DISABLED', 'Overload waivers are disabled by institution policy.');
            }
            if (!membership || !session)
                throw notFound(getRequestId(request));
            const waiver = {
                id: `crw_${randomUUID().slice(0, 8)}`,
                institutionId,
                membershipId: input.membershipId,
                sessionId: input.sessionId,
                maxCredits: input.maxCredits,
                reason: input.reason,
                approvedById: request.appAuth.userId,
                createdAt: new Date().toISOString(),
            };
            store.creditWaivers.push(waiver);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'CREDIT_OVERLOAD_WAIVED',
                entityType: 'CreditWaiver',
                entityId: waiver.id,
                requestId: getRequestId(request),
                reason: waiver.reason,
                summary: { membershipId: waiver.membershipId, sessionId: waiver.sessionId, maxCredits: waiver.maxCredits },
            });
            router.get('/lecturer/courses', requireAuth, requireTenant, requireAnyPerm(['teach.manage', 'academic.manage']), (request, response) => {
                const institutionId = request.appAuth.institutionId;
                const isAdmin = request.appAuth.permissions.includes('academic.manage');
                const allocations = store.allocations.filter((item) => item.institutionId === institutionId
                    && (isAdmin || item.membershipId === request.appAuth.membershipId));
                const items = allocations.map((allocation) => {
                    const classOffering = store.classes.find((item) => item.id === allocation.classId);
                    const course = classOffering && store.courses.find((item) => item.id === classOffering.courseId);
                    const semester = classOffering && store.semesters.find((item) => item.id === classOffering.semesterId);
                    return {
                        allocationId: allocation.id,
                        classOffering,
                        course,
                        semester,
                        enrolledCount: store.enrollments.filter((item) => item.classId === allocation.classId && item.status === 'ENROLLED').length,
                        timetable: store.timetableSlots.filter((item) => item.classId === allocation.classId),
                        gradeSheet: store.gradeSheets.find((item) => item.classId === allocation.classId),
                    };
                }).filter((item) => item.classOffering && item.course);
                response.json({ items });
            });
            router.get('/lecturer/courses/:allocationId/roster', requireAuth, requireTenant, requireAnyPerm(['teach.manage', 'academic.manage']), (request, response, next) => {
                try {
                    const { classOffering } = getLecturerAllocation(request, String(request.params.allocationId));
                    const items = store.enrollments
                        .filter((enrollment) => enrollment.classId === classOffering.id && enrollment.status === 'ENROLLED')
                        .map((enrollment) => {
                        const membership = store.memberships.find((item) => item.id === enrollment.membershipId);
                        const user = membership && store.users.find((item) => item.id === membership.userId);
                        const sessions = store.attendanceSessions.filter((item) => item.classId === classOffering.id);
                        const records = sessions.flatMap((session) => session.records.filter((record) => record.studentId === enrollment.membershipId));
                        const attendancePercent = sessions.length > 0
                            ? Math.round(records.filter((record) => record.status === 'PRESENT' || record.status === 'LATE').length / sessions.length * 100)
                            : 0;
                        return {
                            membershipId: enrollment.membershipId,
                            matricNo: membership?.studentNumber ?? '',
                            name: user?.name ?? 'Unknown',
                            level: membership?.level ?? null,
                            attendancePercent,
                        };
                    });
                    response.json({ items });
                }
                catch (error) {
                    next(error);
                }
            });
            router.get('/lecturer/courses/:allocationId/materials', requireAuth, requireTenant, requireAnyPerm(['lms.manage', 'academic.manage']), (request, response, next) => {
                try {
                    const { classOffering } = getLecturerAllocation(request, String(request.params.allocationId));
                    response.json({ items: store.materials.filter((material) => material.classId === classOffering.id) });
                }
                catch (error) {
                    next(error);
                }
            });
            router.post('/lecturer/courses/:allocationId/materials', requireAuth, requireTenant, requirePerm('lms.manage'), async (request, response, next) => {
                try {
                    const { classOffering } = getLecturerAllocation(request, String(request.params.allocationId));
                    const input = z.object({
                        moduleId: z.string().optional(),
                        title: z.string().trim().min(1).max(160),
                        fileName: z.string().trim().min(1).max(200),
                        mimeType: z.string().trim().default('text/plain'),
                        contentBase64: z.string().optional(),
                        plainText: z.string().optional(),
                    }).parse(request.body);
                    const module = input.moduleId
                        ? store.modules.find((item) => item.id === input.moduleId && item.classId === classOffering.id)
                        : store.modules.find((item) => item.classId === classOffering.id);
                    if (input.moduleId && !module)
                        throw notFound(getRequestId(request));
                    let buffer;
                    if (input.contentBase64) {
                        const cleaned = input.contentBase64.includes(',') ? input.contentBase64.split(',')[1] ?? '' : input.contentBase64;
                        buffer = Buffer.from(cleaned, 'base64');
                    }
                    else if (input.plainText !== undefined) {
                        buffer = Buffer.from(input.plainText, 'utf8');
                    }
                    else {
                        throw new ApiError(400, 'MISSING_FILE_CONTENT', 'Provide contentBase64 or plainText.');
                    }
                    const extracted = await extractTextFromDocument({ buffer, fileName: input.fileName, mimeType: input.mimeType });
                    const materialModule = module ?? {
                        id: `mod_${randomUUID().slice(0, 8)}`,
                        institutionId: classOffering.institutionId,
                        classId: classOffering.id,
                        title: 'Course materials',
                        sortOrder: store.modules.filter((item) => item.classId === classOffering.id).length + 1,
                        status: 'PUBLISHED',
                    };
                    if (!module)
                        store.modules.push(materialModule);
                    const material = {
                        id: `mat_${randomUUID().slice(0, 8)}`,
                        institutionId: classOffering.institutionId,
                        classId: classOffering.id,
                        moduleId: materialModule.id,
                        title: input.title,
                        fileName: input.fileName,
                        mimeType: input.mimeType,
                        sizeBytes: buffer.byteLength,
                        extractedText: extracted.text,
                        wordCount: extracted.wordCount,
                        uploadedById: request.appAuth.userId,
                        createdAt: new Date().toISOString(),
                    };
                    store.materials.push(material);
                    response.status(201).json({ material });
                }
                catch (error) {
                    next(error);
                }
            });
            router.post('/lecturer/courses/:allocationId/attendance', requireAuth, requireTenant, requirePerm('teach.manage'), (request, response, next) => {
                try {
                    const { classOffering } = getLecturerAllocation(request, String(request.params.allocationId));
                    const input = z.object({
                        sessionDate: z.string().date(),
                        records: z.array(z.object({
                            membershipId: z.string().min(1),
                            status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']),
                        })),
                    }).parse(request.body);
                    const enrolled = new Set(store.enrollments.filter((item) => item.classId === classOffering.id && item.status === 'ENROLLED')
                        .map((item) => item.membershipId));
                    if (input.records.some((record) => !enrolled.has(record.membershipId))) {
                        throw new ApiError(400, 'STUDENT_NOT_ENROLLED', 'Attendance may only be recorded for students enrolled in this class.');
                    }
                    const session = {
                        id: `att_${randomUUID().slice(0, 8)}`,
                        institutionId: classOffering.institutionId,
                        classId: classOffering.id,
                        sessionDate: input.sessionDate,
                        recordedById: request.appAuth.userId,
                        createdAt: new Date().toISOString(),
                        status: 'CLOSED',
                        records: input.records.map((record) => ({ studentId: record.membershipId, status: record.status })),
                    };
                    store.attendanceSessions.push(session);
                    response.status(201).json({ session });
                }
                catch (error) {
                    next(error);
                }
            });
            router.get('/lecturer/courses/:allocationId/grades', requireAuth, requireTenant, requireAnyPerm(['teach.manage', 'academic.manage']), (request, response, next) => {
                try {
                    const { classOffering } = getLecturerAllocation(request, String(request.params.allocationId));
                    const components = store.assessmentComponents.filter((item) => item.classId === classOffering.id);
                    const componentIds = new Set(components.map((item) => item.id));
                    response.json({
                        components,
                        scores: store.gradeScores.filter((score) => componentIds.has(score.componentId)),
                        gradeSheet: store.gradeSheets.find((sheet) => sheet.classId === classOffering.id),
                    });
                }
                catch (error) {
                    next(error);
                }
            });
            router.put('/lecturer/courses/:allocationId/grades', requireAuth, requireTenant, requirePerm('teach.manage'), (request, response, next) => {
                try {
                    const { classOffering } = getLecturerAllocation(request, String(request.params.allocationId));
                    if (store.gradeSheets.some((sheet) => sheet.classId === classOffering.id && sheet.workflowStatus !== 'DRAFT')) {
                        throw new ApiError(409, 'GRADE_LOCKED', 'Submitted grade sheets can only be changed through an approved amendment request.');
                    }
                    const components = store.assessmentComponents.filter((item) => item.classId === classOffering.id);
                    const input = z.object({
                        scores: z.array(z.object({
                            componentId: z.string().min(1),
                            studentId: z.string().min(1),
                            numericScore: z.number().nullable(),
                            marker: z.enum(['NUMERIC', 'ABSENT', 'EXCUSED']).default('NUMERIC'),
                        })).min(1).max(5000),
                    }).parse(request.body);
                    const enrolled = new Set(store.enrollments.filter((item) => item.classId === classOffering.id && item.status === 'ENROLLED')
                        .map((item) => item.membershipId));
                    for (const value of input.scores) {
                        const component = components.find((item) => item.id === value.componentId);
                        if (!component || !enrolled.has(value.studentId))
                            throw notFound(getRequestId(request));
                        if (value.marker === 'NUMERIC' && (value.numericScore === null || !validateScoreRange(value.numericScore, component.maxScore))) {
                            throw new ApiError(400, 'SCORE_OUT_OF_RANGE', `Score must be between 0 and ${component.maxScore}.`);
                        }
                    }
                    const updated = input.scores.map((value) => {
                        let score = store.gradeScores.find((item) => item.componentId === value.componentId && item.studentId === value.studentId);
                        if (!score) {
                            score = {
                                id: `gs_${randomUUID().slice(0, 8)}`,
                                institutionId: classOffering.institutionId,
                                componentId: value.componentId,
                                studentId: value.studentId,
                                marker: value.marker,
                                numericScore: value.marker === 'NUMERIC' ? value.numericScore : null,
                                status: 'DRAFT',
                            };
                            store.gradeScores.push(score);
                        }
                        else {
                            score.marker = value.marker;
                            score.numericScore = value.marker === 'NUMERIC' ? value.numericScore : null;
                            score.status = 'DRAFT';
                        }
                        return score;
                    });
                    router.post('/lecturer/courses/:allocationId/grades/import', requireAuth, requireTenant, requirePerm('teach.manage'), (request, response, next) => {
                        try {
                            const { classOffering } = getLecturerAllocation(request, String(request.params.allocationId));
                            if (store.gradeSheets.some((sheet) => sheet.classId === classOffering.id && sheet.workflowStatus !== 'DRAFT')) {
                                throw new ApiError(409, 'GRADE_LOCKED', 'Submitted grade sheets cannot accept CSV imports.');
                            }
                            const { csv } = z.object({ csv: z.string().min(1).max(5_000_000) }).parse(request.body);
                            const rows = parseCsvRecords(csv);
                            if (rows.length < 2)
                                throw new ApiError(400, 'INVALID_CSV', 'CSV must contain a header and at least one score row.');
                            const headers = rows[0].map((header) => header.toLowerCase().replace(/[\s_-]+/g, ''));
                            const matricIndex = headers.findIndex((header) => ['matricno', 'matriculationnumber'].includes(header));
                            const componentIndex = headers.findIndex((header) => ['component', 'componentid'].includes(header));
                            const scoreIndex = headers.findIndex((header) => ['score', 'numericscore'].includes(header));
                            if (matricIndex < 0 || componentIndex < 0 || scoreIndex < 0) {
                                throw new ApiError(400, 'INVALID_CSV_HEADERS', 'CSV headers must include Matric No, Component, and Score.');
                            }
                            const enrolled = store.enrollments
                                .filter((item) => item.classId === classOffering.id && item.status === 'ENROLLED')
                                .map((item) => store.memberships.find((membership) => membership.id === item.membershipId))
                                .filter((item) => item?.studentNumber);
                            const components = store.assessmentComponents.filter((item) => item.classId === classOffering.id);
                            const parsed = rows.slice(1).map((row, rowIndex) => {
                                if (row.length <= Math.max(matricIndex, componentIndex, scoreIndex)) {
                                    throw new ApiError(400, 'INVALID_CSV_ROW', `CSV row ${rowIndex + 2} is missing required values.`);
                                }
                                const matricNo = row[matricIndex].trim();
                                const membership = enrolled.find((item) => item?.studentNumber?.toLowerCase() === matricNo.toLowerCase());
                                if (!membership)
                                    throw new ApiError(400, 'STUDENT_NOT_ENROLLED', `Matriculation number on row ${rowIndex + 2} is not enrolled in this class.`);
                                const componentKey = row[componentIndex].trim();
                                const matchingComponents = components.filter((item) => item.id === componentKey
                                    || item.name.toLowerCase() === componentKey.toLowerCase());
                                if (matchingComponents.length !== 1) {
                                    throw new ApiError(400, 'UNKNOWN_ASSESSMENT_COMPONENT', `Assessment component on row ${rowIndex + 2} is missing or ambiguous.`);
                                }
                                const component = matchingComponents[0];
                                const score = Number(row[scoreIndex]);
                                if (!validateScoreRange(score, component.maxScore)) {
                                    throw new ApiError(400, 'SCORE_OUT_OF_RANGE', `Score on row ${rowIndex + 2} must be between 0 and ${component.maxScore}.`);
                                }
                                return { rowIndex, membershipId: membership.id, component, score };
                            });
                            const uniqueKeys = new Set(parsed.map((item) => `${item.membershipId}:${item.component.id}`));
                            if (uniqueKeys.size !== parsed.length) {
                                throw new ApiError(400, 'DUPLICATE_CSV_SCORE', 'CSV contains duplicate student/component rows.');
                            }
                            const scores = parsed.map((item) => {
                                let score = store.gradeScores.find((entry) => entry.componentId === item.component.id && entry.studentId === item.membershipId);
                                if (!score) {
                                    score = {
                                        id: `gs_${randomUUID().slice(0, 8)}`,
                                        institutionId: classOffering.institutionId,
                                        componentId: item.component.id,
                                        studentId: item.membershipId,
                                        marker: 'NUMERIC',
                                        numericScore: item.score,
                                        status: 'DRAFT',
                                    };
                                    store.gradeScores.push(score);
                                }
                                else {
                                    score.marker = 'NUMERIC';
                                    score.numericScore = item.score;
                                    score.status = 'DRAFT';
                                }
                                return score;
                            });
                            response.json({ importedCount: scores.length, scores });
                        }
                        catch (error) {
                            next(error);
                        }
                    });
                    response.json({ scores: updated });
                }
                catch (error) {
                    next(error);
                }
            });
            response.status(201).json({ waiver });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/admin/grade-sheets', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const items = store.gradeSheets
            .filter((sheet) => sheet.institutionId === institutionId)
            .map((sheet) => ({
            ...sheet,
            classOffering: store.classes.find((classOffering) => classOffering.id === sheet.classId),
            course: (() => {
                const classOffering = store.classes.find((item) => item.id === sheet.classId);
                return classOffering && store.courses.find((course) => course.id === classOffering.courseId);
            })(),
        }));
        response.json({ items });
    });
    router.post('/admin/classes/:classId/grades/hod-approve', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const classId = String(request.params.classId);
            const sheet = store.gradeSheets.find((item) => item.institutionId === institutionId && item.classId === classId);
            if (!sheet)
                throw notFound(getRequestId(request));
            if (sheet.workflowStatus !== 'SUBMITTED') {
                throw new ApiError(409, 'INVALID_GRADE_WORKFLOW', 'Only submitted grade sheets can receive HOD approval.');
            }
            const institution = store.institutions.find((item) => item.id === institutionId);
            const now = new Date().toISOString();
            sheet.hodApprovedById = request.appAuth.userId;
            sheet.hodApprovedAt = now;
            sheet.workflowStatus = institution.academicPolicy.requireSenateApproval ? 'HOD_APPROVED' : 'SENATE_APPROVED';
            for (const result of store.academicResults.filter((item) => item.institutionId === institutionId
                && item.courseId === store.classes.find((cls) => cls.id === classId)?.courseId
                && item.sessionId === store.semesters.find((sem) => sem.id === store.classes.find((cls) => cls.id === classId)?.semesterId)?.sessionId
                && item.workflowStatus === 'SUBMITTED')) {
                result.workflowStatus = sheet.workflowStatus;
            }
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'GRADE_SHEET_HOD_APPROVED',
                entityType: 'GradeSheet',
                entityId: sheet.id,
                requestId: getRequestId(request),
                summary: { classId, workflowStatus: sheet.workflowStatus },
            });
            response.json({ gradeSheet: sheet });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/admin/classes/:classId/grades/senate-approve', requireAuth, requireTenant, requirePerm('institution.settings'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const classId = String(request.params.classId);
            const sheet = store.gradeSheets.find((item) => item.institutionId === institutionId && item.classId === classId);
            if (!sheet)
                throw notFound(getRequestId(request));
            const institution = store.institutions.find((item) => item.id === institutionId);
            const expectedStatus = 'HOD_APPROVED';
            if (!institution.academicPolicy.requireSenateApproval || sheet.workflowStatus !== expectedStatus) {
                throw new ApiError(409, 'INVALID_GRADE_WORKFLOW', 'Grade sheet is not ready for Senate / Board approval.');
            }
            const now = new Date().toISOString();
            sheet.senateApprovedById = request.appAuth.userId;
            sheet.senateApprovedAt = now;
            sheet.workflowStatus = 'SENATE_APPROVED';
            const classOffering = store.classes.find((item) => item.id === classId);
            const semester = classOffering && store.semesters.find((item) => item.id === classOffering.semesterId);
            for (const result of store.academicResults.filter((item) => item.institutionId === institutionId
                && item.courseId === classOffering?.courseId && item.sessionId === semester?.sessionId
                && item.workflowStatus !== 'SENATE_APPROVED')) {
                result.workflowStatus = 'SENATE_APPROVED';
            }
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'GRADE_SHEET_SENATE_APPROVED',
                entityType: 'GradeSheet',
                entityId: sheet.id,
                requestId: getRequestId(request),
                summary: { classId },
            });
            response.json({ gradeSheet: sheet });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/teach/scores/:scoreId/amendment-requests', requireAuth, requireTenant, requirePerm('teach.manage'), (request, response, next) => {
        try {
            const score = store.gradeScores.find((item) => item.id === request.params.scoreId
                && item.institutionId === request.appAuth.institutionId);
            if (!score)
                throw notFound(getRequestId(request));
            const component = store.assessmentComponents.find((item) => item.id === score.componentId);
            if (!component)
                throw notFound(getRequestId(request));
            if (score.status !== 'FINALIZED')
                throw new ApiError(409, 'GRADE_NOT_LOCKED', 'Amendment requests are only available for submitted grade sheets.');
            const classOffering = store.classes.find((item) => item.id === component.classId);
            if (!classOffering)
                throw notFound(getRequestId(request));
            const isAdmin = request.appAuth.permissions.includes('academic.manage');
            const isAssignedLecturer = store.allocations.some((item) => item.institutionId === score.institutionId
                && item.classId === classOffering.id && item.membershipId === request.appAuth.membershipId);
            if (!isAdmin && !isAssignedLecturer)
                throw notFound(getRequestId(request));
            const input = z.object({
                newScore: z.number(),
                reason: z.string().trim().min(3).max(500),
            }).parse(request.body);
            if (!validateScoreRange(input.newScore, component.maxScore)) {
                throw new ApiError(400, 'SCORE_OUT_OF_RANGE', `Score must be between 0 and ${component.maxScore}.`);
            }
            const amendment = {
                id: `gam_${randomUUID().slice(0, 8)}`,
                institutionId: score.institutionId,
                classId: classOffering.id,
                scoreId: score.id,
                requestedById: request.appAuth.userId,
                oldMarker: score.marker,
                oldScore: score.numericScore,
                newScore: input.newScore,
                reason: input.reason,
                status: 'PENDING',
                createdAt: new Date().toISOString(),
            };
            store.gradeAmendments.push(amendment);
            recordAudit(store, {
                institutionId: score.institutionId,
                actorId: request.appAuth.userId,
                action: 'GRADE_AMENDMENT_REQUESTED',
                entityType: 'GradeAmendment',
                entityId: amendment.id,
                requestId: getRequestId(request),
                reason: amendment.reason,
                summary: { scoreId: score.id, oldScore: score.numericScore, newScore: input.newScore },
            });
            response.status(201).json({ amendment });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/admin/grade-amendments/:amendmentId/approve', requireAuth, requireTenant, requirePerm('academic.manage'), (request, response, next) => {
        try {
            const input = z.object({ reason: z.string().trim().min(3).max(500) }).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const amendment = store.gradeAmendments.find((item) => item.id === request.params.amendmentId
                && item.institutionId === institutionId && item.status === 'PENDING');
            if (!amendment)
                throw notFound(getRequestId(request));
            if (amendment.requestedById === request.appAuth.userId) {
                throw new ApiError(403, 'SELF_APPROVAL_FORBIDDEN', 'A grade amendment must be approved by a different authorized administrator.');
            }
            const score = store.gradeScores.find((item) => item.id === amendment.scoreId && item.institutionId === institutionId);
            const component = score && store.assessmentComponents.find((item) => item.id === score.componentId);
            const classOffering = component && store.classes.find((item) => item.id === component.classId);
            const institution = store.institutions.find((item) => item.id === institutionId);
            if (!score || !component || !classOffering || !institution)
                throw notFound(getRequestId(request));
            score.marker = 'NUMERIC';
            score.numericScore = amendment.newScore;
            score.overrideReason = amendment.reason;
            score.status = 'FINALIZED';
            const components = store.assessmentComponents.filter((item) => item.classId === classOffering.id);
            const studentScores = components.map((item) => {
                const found = store.gradeScores.find((entry) => entry.componentId === item.id && entry.studentId === score.studentId);
                return found
                    ? { componentId: found.componentId, marker: found.marker, numericScore: found.numericScore }
                    : { componentId: item.id, marker: 'ABSENT', numericScore: null };
            });
            const computed = computeFinalGrade(components, studentScores, institution.absentPolicy);
            if (!computed.ok)
                throw new ApiError(409, 'AMENDMENT_RECALCULATION_FAILED', computed.reason);
            const mapped = gradeForScore(institution.academicPolicy, computed.finalScore);
            const semester = store.semesters.find((item) => item.id === classOffering.semesterId);
            const result = store.academicResults.find((item) => item.institutionId === institutionId
                && item.membershipId === score.studentId && item.courseId === classOffering.courseId
                && item.sessionId === semester?.sessionId);
            if (!result || result.workflowStatus !== 'SENATE_APPROVED') {
                throw new ApiError(409, 'RESULT_NOT_APPROVED', 'The related final result is not approved.');
            }
            result.score = computed.finalScore;
            result.grade = mapped.grade;
            result.gradePoint = mapped.gradePoint;
            amendment.status = 'APPROVED';
            amendment.decidedById = request.appAuth.userId;
            amendment.decidedAt = new Date().toISOString();
            amendment.decisionReason = input.reason;
            const studentMembership = store.memberships.find((item) => item.id === score.studentId);
            if (studentMembership) {
                pushNotification(store, {
                    institutionId,
                    userId: studentMembership.userId,
                    category: 'grade',
                    title: 'Result amendment approved',
                    body: `${component.name} was amended; your final result is now ${mapped.grade}.`,
                });
            }
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'GRADE_AMENDMENT_APPROVED',
                entityType: 'GradeAmendment',
                entityId: amendment.id,
                requestId: getRequestId(request),
                reason: input.reason,
                summary: { scoreId: score.id, oldScore: amendment.oldScore, newScore: amendment.newScore, grade: mapped.grade },
            });
            response.json({ amendment, result });
        }
        catch (error) {
            next(error);
        }
    });
    return router;
}
