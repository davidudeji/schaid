import { createHash, randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { ApiError, notFound } from '../errors.js';
import { getRequestId, recordAudit, requireAnyPerm, requireAuthMiddleware, requirePerm, requireTenant, } from '../context.js';
import { neutralizeCsvCell } from '../domain/security.js';
import { createAttendanceWorkbook } from '../domain/attendanceWorkbook.js';
function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    })[character] ?? character);
}
export function createManualAttendanceRouter(store) {
    const router = Router();
    const requireAuth = requireAuthMiddleware(store);
    function canManage(request) {
        const auth = request.appAuth;
        return auth.permissions.includes('attendance.manage')
            || auth.permissions.includes('attendance.approve')
            || auth.permissions.includes('academic.manage')
            || auth.roleKeys.includes('school_admin')
            || auth.roleKeys.includes('super_admin');
    }
    function canAccessClass(request, classId) {
        if (canManage(request))
            return true;
        const auth = request.appAuth;
        return store.allocations.some((allocation) => allocation.institutionId === auth.institutionId &&
            allocation.classId === classId &&
            allocation.membershipId === auth.membershipId);
    }
    router.get('/attendance/manual/meta', requireAuth, requireTenant, requireAnyPerm(['attendance.view', 'attendance.manage', 'teach.manage', 'teach.view_own']), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const templates = store.manualAttendanceTemplates
            .filter((item) => item.institutionId === institutionId)
            .filter((item) => canManage(request) || item.status === 'PUBLISHED');
        const classes = store.classes
            .filter((item) => item.institutionId === institutionId && canAccessClass(request, item.id))
            .map((item) => {
            const course = store.courses.find((course) => course.id === item.courseId);
            const semester = store.semesters.find((semester) => semester.id === item.semesterId);
            return { ...item, courseCode: course?.code ?? '', courseTitle: course?.title ?? '', semesterName: semester?.name ?? '' };
        });
        const courses = store.courses
            .filter((item) => item.institutionId === institutionId && !item.archivedAt)
            .map(({ id, code, title, departmentId }) => ({ id, code, title, departmentId: departmentId ?? null }));
        const sessions = store.sessions.filter((item) => item.institutionId === institutionId);
        const semesters = store.semesters.filter((item) => item.institutionId === institutionId);
        response.json({ templates, classes, courses, sessions, semesters });
    });
    router.get('/attendance/manual/templates', requireAuth, requireTenant, requireAnyPerm(['attendance.view', 'attendance.manage', 'academic.manage', 'teach.manage', 'teach.view_own']), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        response.json({
            items: store.manualAttendanceTemplates
                .filter((item) => item.institutionId === institutionId)
                .filter((item) => canManage(request) || item.status === 'PUBLISHED')
                .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        });
    });
    router.get('/attendance/manual/templates/:templateId', requireAuth, requireTenant, (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const template = store.manualAttendanceTemplates.find((item) => item.id === request.params.templateId && item.institutionId === institutionId);
        if (!template || (!canManage(request) && template.status !== 'PUBLISHED'))
            throw notFound(getRequestId(request));
        response.json({ template });
    });
    router.post('/attendance/manual/templates', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'academic.manage']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const input = z.object({
                name: z.string().trim().min(2).max(160),
                description: z.string().trim().max(500).optional(),
                category: z.enum(['LECTURE', 'DAILY', 'EXAMINATION', 'EVENT']).default('LECTURE'),
                title: z.string().trim().min(2).max(160),
                orientation: z.enum(['PORTRAIT', 'LANDSCAPE']).default('PORTRAIT'),
                classIds: z.array(z.string().min(1)).max(100).default([]),
            }).parse(request.body);
            const classes = store.classes.filter((item) => item.institutionId === institutionId &&
                input.classIds.includes(item.id) &&
                canAccessClass(request, item.id));
            if (classes.length !== input.classIds.length) {
                throw new ApiError(422, 'INVALID_TEMPLATE_SCOPE', 'One or more selected classes are unavailable or outside your scope.');
            }
            const now = new Date().toISOString();
            const template = {
                id: `mat_${randomUUID().slice(0, 8)}`,
                institutionId,
                name: input.name,
                description: input.description,
                category: input.category,
                title: input.title,
                orientation: input.orientation,
                scopeConfig: { classIds: input.classIds },
                status: 'DRAFT',
                version: 1,
                createdById: request.appAuth.userId,
                createdAt: now,
                updatedAt: now,
            };
            store.manualAttendanceTemplates.push(template);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_TEMPLATE_CREATED',
                entityType: 'AttendanceSheetTemplate',
                entityId: template.id,
                requestId: getRequestId(request),
                summary: { name: template.name, version: template.version },
            });
            response.status(201).json({ template });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/attendance/manual/templates/:templateId', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'academic.manage']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const template = store.manualAttendanceTemplates.find((item) => item.id === request.params.templateId && item.institutionId === institutionId);
            if (!template)
                throw notFound(getRequestId(request));
            if (template.status !== 'DRAFT')
                throw new ApiError(409, 'TEMPLATE_NOT_EDITABLE', 'Published templates are immutable; create a new draft version.');
            const input = z.object({
                name: z.string().trim().min(2).max(160).optional(),
                description: z.string().trim().max(500).optional(),
                category: z.enum(['LECTURE', 'DAILY', 'EXAMINATION', 'EVENT']).optional(),
                title: z.string().trim().min(2).max(160).optional(),
                orientation: z.enum(['PORTRAIT', 'LANDSCAPE']).optional(),
                classIds: z.array(z.string().min(1)).max(100).optional(),
            }).parse(request.body);
            if (input.classIds) {
                const validClasses = store.classes.filter((item) => item.institutionId === institutionId &&
                    input.classIds.includes(item.id) &&
                    canAccessClass(request, item.id));
                if (validClasses.length !== input.classIds.length) {
                    throw new ApiError(422, 'INVALID_TEMPLATE_SCOPE', 'One or more selected classes are unavailable or outside your scope.');
                }
            }
            const { classIds, ...templateFields } = input;
            Object.assign(template, templateFields, classIds ? { scopeConfig: { classIds } } : {}, { updatedAt: new Date().toISOString() });
            response.json({ template });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/manual/templates/:templateId/publish', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'academic.manage']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const template = store.manualAttendanceTemplates.find((item) => item.id === request.params.templateId && item.institutionId === institutionId);
            if (!template)
                throw notFound(getRequestId(request));
            if (!template.title)
                throw new ApiError(422, 'TEMPLATE_INCOMPLETE', 'Template title is required.');
            if (!template.previewConfirmed)
                throw new ApiError(422, 'TEMPLATE_PREVIEW_REQUIRED', 'Preview and OCR-readiness confirmation are required before publishing.');
            template.status = 'PUBLISHED';
            template.updatedAt = new Date().toISOString();
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_TEMPLATE_PUBLISHED',
                entityType: 'AttendanceSheetTemplate',
                entityId: template.id,
                requestId: getRequestId(request),
                summary: { version: template.version },
            });
            response.json({ template });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/manual/templates/:templateId/archive', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'academic.manage']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const template = store.manualAttendanceTemplates.find((item) => item.id === request.params.templateId && item.institutionId === institutionId);
            if (!template)
                throw notFound(getRequestId(request));
            template.status = 'ARCHIVED';
            template.updatedAt = new Date().toISOString();
            response.json({ template });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/manual/templates/:templateId/preview', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'academic.manage']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const template = store.manualAttendanceTemplates.find((item) => item.id === request.params.templateId && item.institutionId === institutionId);
            if (!template)
                throw notFound(getRequestId(request));
            template.previewConfirmed = true;
            template.updatedAt = new Date().toISOString();
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_TEMPLATE_PREVIEWED',
                entityType: 'AttendanceSheetTemplate',
                entityId: template.id,
                requestId: getRequestId(request),
                summary: { version: template.version, previewConfirmed: true },
            });
            response.json({
                preview: {
                    templateId: template.id,
                    templateVersion: template.version,
                    title: template.title,
                    orientation: template.orientation,
                    sampleRows: [
                        { rowNumber: 1, studentNumber: 'SAMPLE-001', name: 'Sample Student', statuses: ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'] },
                    ],
                    ocrReady: true,
                },
            });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/manual/templates/:templateId/versions', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'academic.manage']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const source = store.manualAttendanceTemplates.find((item) => item.id === request.params.templateId && item.institutionId === institutionId);
            if (!source)
                throw notFound(getRequestId(request));
            const input = z.object({
                name: z.string().trim().min(2).max(160).optional(),
                title: z.string().trim().min(2).max(160).optional(),
                description: z.string().trim().max(500).optional(),
            }).parse(request.body ?? {});
            const now = new Date().toISOString();
            const draft = {
                ...source,
                id: `mat_${randomUUID().slice(0, 8)}`,
                name: input.name ?? `${source.name} v${source.version + 1}`,
                title: input.title ?? source.title,
                description: input.description ?? source.description,
                status: 'DRAFT',
                version: source.version + 1,
                previewConfirmed: false,
                createdById: request.appAuth.userId,
                createdAt: now,
                updatedAt: now,
            };
            store.manualAttendanceTemplates.push(draft);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_TEMPLATE_VERSION_CREATED',
                entityType: 'AttendanceSheetTemplate',
                entityId: draft.id,
                requestId: getRequestId(request),
                summary: { sourceTemplateId: source.id, sourceVersion: source.version, version: draft.version },
            });
            response.status(201).json({ template: draft });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/manual/sheets/generate', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'teach.manage', 'teach.view_own']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const input = z.object({
                templateId: z.string().min(1),
                classId: z.string().min(1),
                attendanceDate: z.string().min(10),
                title: z.string().trim().min(2).max(160).optional(),
                scenario: z.enum(['DAILY', 'LECTURE', 'EXAMINATION', 'EVENT']).default('LECTURE'),
                academicSessionId: z.string().optional(),
                semesterId: z.string().optional(),
                campusId: z.string().optional(),
                programmeId: z.string().optional(),
                lectureId: z.string().optional(),
                examinationId: z.string().optional(),
                eventId: z.string().optional(),
                venue: z.string().trim().max(160).optional(),
            }).parse(request.body);
            const template = store.manualAttendanceTemplates.find((item) => item.id === input.templateId && item.institutionId === institutionId && item.status === 'PUBLISHED');
            if (!template)
                throw notFound(getRequestId(request));
            if (!canAccessClass(request, input.classId))
                throw new ApiError(403, 'OUT_OF_ATTENDANCE_SCOPE', 'You cannot generate sheets for this class.');
            const scopedClassIds = template.scopeConfig?.classIds;
            if (Array.isArray(scopedClassIds) && scopedClassIds.length > 0 && !scopedClassIds.includes(input.classId)) {
                throw new ApiError(422, 'TEMPLATE_SCOPE_MISMATCH', 'The selected class or group is not included in this template.');
            }
            const cls = store.classes.find((item) => item.id === input.classId && item.institutionId === institutionId);
            if (!cls)
                throw notFound(getRequestId(request));
            const course = store.courses.find((item) => item.id === cls.courseId);
            const roster = store.enrollments
                .filter((item) => item.institutionId === institutionId && item.classId === cls.id && item.status === 'ENROLLED')
                .map((item) => {
                const membership = store.memberships.find((member) => member.id === item.membershipId);
                const user = membership ? store.users.find((person) => person.id === membership.userId) : undefined;
                return {
                    membershipId: item.membershipId,
                    studentNumber: membership?.studentNumber ?? item.membershipId,
                    name: user?.name ?? 'Unknown student',
                };
            });
            const now = new Date().toISOString();
            const attendanceSession = {
                id: `att_${randomUUID().slice(0, 8)}`,
                institutionId,
                classId: cls.id,
                title: input.title ?? `${course?.code ?? 'Class'} ${template.title}`,
                sessionDate: input.attendanceDate,
                recordedById: request.appAuth.userId,
                createdAt: now,
                status: 'OPEN',
                lateGraceMinutes: 15,
                records: [],
            };
            store.attendanceSessions.push(attendanceSession);
            const referenceCode = `SAT-${randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`;
            const rosterSnapshotHash = createHash('sha256').update(JSON.stringify(roster)).digest('hex');
            const sheetTokenHash = createHash('sha256').update(`${institutionId}:${attendanceSession.id}:${referenceCode}`).digest('hex');
            const academicContext = {
                scenario: input.scenario,
                attendanceDate: input.attendanceDate,
                academicSessionId: input.academicSessionId ?? null,
                semesterId: input.semesterId ?? cls.semesterId,
                campusId: input.campusId ?? null,
                departmentId: course?.departmentId ?? null,
                courseId: course?.id ?? cls.courseId,
                classId: cls.id,
                programmeId: input.programmeId ?? null,
                lectureId: input.lectureId ?? null,
                examinationId: input.examinationId ?? null,
                eventId: input.eventId ?? null,
                venue: input.venue ?? null,
                lecturerMembershipId: request.appAuth.membershipId,
            };
            const sheet = {
                id: `mas_${randomUUID().slice(0, 8)}`,
                institutionId,
                templateId: template.id,
                templateVersion: template.version,
                attendanceSessionId: attendanceSession.id,
                classId: cls.id,
                referenceCode,
                sheetTokenHash,
                rosterSnapshotHash,
                rosterSnapshot: roster,
                academicContext,
                pageCount: Math.max(1, Math.ceil(roster.length / 30)),
                artifactMetadata: { formats: ['PDF', 'CSV', 'XLSX'], schemaVersion: '1.1' },
                expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
                generatedById: request.appAuth.userId,
                generatedAt: now,
            };
            store.manualAttendanceSheetInstances.push(sheet);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_SHEET_GENERATED',
                entityType: 'AttendanceSheetInstance',
                entityId: sheet.id,
                requestId: getRequestId(request),
                summary: { attendanceSessionId: attendanceSession.id, rosterCount: roster.length, referenceCode },
            });
            response.status(201).json({
                sheet,
                template,
                attendanceSession,
                roster,
                formats: ['PDF', 'CSV', 'XLSX'],
            });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/attendance/manual/sheets', requireAuth, requireTenant, (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const auth = request.appAuth;
        const items = store.manualAttendanceSheetInstances
            .filter((sheet) => sheet.institutionId === institutionId)
            .filter((sheet) => canManage(request) || sheet.generatedById === auth.userId || canAccessClass(request, sheet.classId))
            .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
        response.json({ items });
    });
    router.get('/attendance/manual/sheets/:sheetInstanceId', requireAuth, requireTenant, (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const sheet = store.manualAttendanceSheetInstances.find((item) => item.id === request.params.sheetInstanceId && item.institutionId === institutionId);
        if (!sheet)
            throw notFound(getRequestId(request));
        if (!canManage(request) && sheet.generatedById !== request.appAuth.userId && !canAccessClass(request, sheet.classId)) {
            throw new ApiError(403, 'FORBIDDEN', 'This sheet is outside your scope.');
        }
        response.json({ sheet });
    });
    router.get('/attendance/manual/sheets/:sheetInstanceId/download', requireAuth, requireTenant, (request, response, next) => {
        const institutionId = request.appAuth.institutionId;
        const sheet = store.manualAttendanceSheetInstances.find((item) => item.id === request.params.sheetInstanceId && item.institutionId === institutionId);
        if (!sheet)
            throw notFound(getRequestId(request));
        if (!canManage(request) && sheet.generatedById !== request.appAuth.userId && !canAccessClass(request, sheet.classId)) {
            throw new ApiError(403, 'FORBIDDEN', 'This sheet is outside your scope.');
        }
        const format = typeof request.query.format === 'string' ? request.query.format.toLowerCase() : 'pdf';
        if (!['pdf', 'csv', 'xlsx'].includes(format)) {
            response.status(400).json({ error: { code: 'INVALID_FORMAT', message: 'Supported formats are PDF, CSV and XLSX.' } });
            return;
        }
        recordAudit(store, {
            institutionId,
            actorId: request.appAuth.userId,
            action: 'MANUAL_ATTENDANCE_SHEET_DOWNLOAD_AUTHORIZED',
            entityType: 'AttendanceSheetInstance',
            entityId: sheet.id,
            requestId: getRequestId(request),
            summary: { format, referenceCode: sheet.referenceCode },
        });
        const header = ['sheet_reference', 'attendance_session_id', 'student_id', 'student_name', 'status'];
        const rows = sheet.rosterSnapshot.map((student) => [
            neutralizeCsvCell(sheet.referenceCode),
            neutralizeCsvCell(sheet.attendanceSessionId),
            neutralizeCsvCell(student.studentNumber),
            neutralizeCsvCell(student.name),
            '',
        ]);
        if (format === 'xlsx') {
            void createAttendanceWorkbook({
                referenceCode: sheet.referenceCode,
                attendanceSessionId: sheet.attendanceSessionId,
                templateId: sheet.templateId,
                templateVersion: sheet.templateVersion,
                schemaVersion: '1.1',
                generatedAt: sheet.generatedAt,
                roster: sheet.rosterSnapshot,
            }).then((workbook) => {
                response.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                response.setHeader('Content-Disposition', `attachment; filename="${sheet.referenceCode}.xlsx"`);
                response.status(200).send(workbook);
            }).catch(next);
            return;
        }
        if (format === 'csv') {
            const csv = [header, ...rows]
                .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
                .join('\n');
            response.setHeader('Content-Type', 'text/csv; charset=utf-8');
            response.setHeader('Content-Disposition', `attachment; filename="${sheet.referenceCode}.csv"`);
            response.status(200).send(csv);
            return;
        }
        const studentRows = sheet.rosterSnapshot.map((student, index) => `<tr><td>${index + 1}</td><td>${escapeHtml(student.studentNumber)}</td><td>${escapeHtml(student.name)}</td><td>□</td><td>□</td><td>□</td><td>□</td></tr>`).join('');
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.status(200).send(`<!doctype html><html><head><title>${escapeHtml(sheet.referenceCode)}</title><style>@page{size:A4 portrait;margin:12mm}body{font-family:Arial;color:#111}h1{text-align:center;font-size:18px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #111;padding:7px;font-size:11px}.ref{font-family:monospace}</style></head><body><h1>ATTENDANCE REGISTER</h1><p>Sheet reference: <b class="ref">${escapeHtml(sheet.referenceCode)}</b></p><p>Session: ${escapeHtml(sheet.attendanceSessionId)}</p><p>Mark exactly one box per student with a dark pen.</p><table><thead><tr><th>No.</th><th>Student ID</th><th>Student name</th><th>Present</th><th>Absent</th><th>Late</th><th>Excused</th></tr></thead><tbody>${studentRows}</tbody></table></body></html>`);
    });
    router.post('/attendance/manual/imports', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'teach.manage', 'teach.view_own']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const input = z.object({
                sheetInstanceId: z.string().optional(),
                attendanceSessionId: z.string().optional(),
                fileName: z.string().trim().min(1).max(255),
                mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
                fileSize: z.number().int().nonnegative().max(25 * 1024 * 1024),
                fileSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
                idempotencyKey: z.string().trim().min(8).max(128).optional(),
            }).parse(request.body);
            const idempotencyKey = input.idempotencyKey ?? request.headers['idempotency-key']?.toString();
            let sheet = input.sheetInstanceId
                ? store.manualAttendanceSheetInstances.find((item) => item.id === input.sheetInstanceId && item.institutionId === institutionId)
                : undefined;
            let sessionId = input.attendanceSessionId ?? sheet?.attendanceSessionId;
            if (!sessionId)
                throw new ApiError(422, 'SESSION_REQUIRED', 'A sheet instance or attendance session is required.');
            const session = store.attendanceSessions.find((item) => item.id === sessionId && item.institutionId === institutionId);
            if (!session)
                throw notFound(getRequestId(request));
            if (!canAccessClass(request, session.classId))
                throw new ApiError(403, 'OUT_OF_ATTENDANCE_SCOPE', 'You cannot import attendance for this session.');
            sheet = sheet ?? store.manualAttendanceSheetInstances.find((item) => item.attendanceSessionId === sessionId);
            if (!sheet)
                throw new ApiError(422, 'MANUAL_RESOLUTION_REQUIRED', 'No sheet token is available; manual session resolution is required.');
            const raw = `${institutionId}:${sessionId}:${input.fileName}:${input.fileSize}:${sheet.rosterSnapshotHash}`;
            const fileSha256 = input.fileSha256 ?? createHash('sha256').update(raw).digest('hex');
            if (idempotencyKey) {
                const existing = store.manualAttendanceImportBatches.find((batch) => batch.institutionId === institutionId &&
                    batch.idempotencyKey === idempotencyKey &&
                    batch.uploadedById === request.appAuth.userId);
                if (existing) {
                    response.status(200).json({ batch: existing, duplicate: true });
                    return;
                }
            }
            const duplicate = store.manualAttendanceImportBatches.find((batch) => batch.institutionId === institutionId &&
                batch.attendanceSessionId === sessionId &&
                batch.fileSha256 === fileSha256 &&
                batch.status !== 'CANCELLED' &&
                batch.status !== 'REJECTED');
            if (duplicate)
                throw new ApiError(409, 'DUPLICATE_IMPORT', 'This file has already been uploaded for the selected sheet.');
            const now = new Date().toISOString();
            const batch = {
                id: `mai_${randomUUID().slice(0, 8)}`,
                institutionId,
                sheetInstanceId: sheet.id,
                attendanceSessionId: sessionId,
                uploadedById: request.appAuth.userId,
                status: 'UPLOADED',
                idempotencyKey,
                originalFileName: input.fileName,
                mimeType: input.mimeType,
                fileSize: input.fileSize,
                fileSha256,
                pageCount: 1,
                rows: sheet.rosterSnapshot.map((student, index) => ({
                    id: `mar_${randomUUID().slice(0, 8)}`,
                    pageNumber: 1,
                    rowNumber: index + 1,
                    expectedMembershipId: student.membershipId,
                    matchedMembershipId: student.membershipId,
                    extractedStudentIdentifier: student.studentNumber,
                    provisionalStatus: 'UNMARKED',
                    finalStatus: null,
                    confidence: 0,
                    validationFlags: ['UNMARKED'],
                    isExcluded: false,
                })),
                createdAt: now,
                updatedAt: now,
            };
            store.manualAttendanceImportBatches.push(batch);
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_IMPORT_UPLOADED',
                entityType: 'AttendanceImportBatch',
                entityId: batch.id,
                requestId: getRequestId(request),
                summary: { attendanceSessionId: sessionId, fileName: input.fileName },
            });
            response.status(201).json({ batch });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/attendance/manual/imports', requireAuth, requireTenant, (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const auth = request.appAuth;
        const items = store.manualAttendanceImportBatches
            .filter((batch) => batch.institutionId === institutionId)
            .filter((batch) => canManage(request) || batch.uploadedById === auth.userId)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        response.json({ items });
    });
    router.post('/attendance/manual/imports/:batchId/process', requireAuth, requireTenant, (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
            if (!batch)
                throw notFound(getRequestId(request));
            if (!canManage(request) && batch.uploadedById !== request.appAuth.userId)
                throw new ApiError(403, 'FORBIDDEN', 'This batch is outside your scope.');
            if (!['UPLOADED', 'QUEUED', 'FAILED'].includes(batch.status))
                throw new ApiError(409, 'INVALID_BATCH_STATE', 'This batch cannot be processed in its current state.');
            batch.status = 'PROCESSING';
            batch.processorProvider = 'SCHAID_FIXED_LAYOUT_POC';
            batch.processorVersion = '1.0';
            batch.processingStartedAt = new Date().toISOString();
            batch.updatedAt = batch.processingStartedAt;
            const completedAt = new Date().toISOString();
            batch.status = 'REVIEW_REQUIRED';
            batch.processingCompletedAt = completedAt;
            batch.updatedAt = completedAt;
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_IMPORT_PROCESSED',
                entityType: 'AttendanceImportBatch',
                entityId: batch.id,
                requestId: getRequestId(request),
                summary: { processorProvider: batch.processorProvider, processorVersion: batch.processorVersion, rowCount: batch.rows.length },
            });
            response.json({ batch });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/attendance/manual/imports/:batchId/rows', requireAuth, requireTenant, (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
        if (!batch)
            throw notFound(getRequestId(request));
        if (!canManage(request) && batch.uploadedById !== request.appAuth.userId)
            throw new ApiError(403, 'FORBIDDEN', 'This batch is outside your scope.');
        const page = Math.max(1, Number.parseInt(typeof request.query.page === 'string' ? request.query.page : '1', 10) || 1);
        const pageSize = Math.min(100, Math.max(1, Number.parseInt(typeof request.query.pageSize === 'string' ? request.query.pageSize : '100', 10) || 100));
        const filter = typeof request.query.filter === 'string' ? request.query.filter : 'all';
        let rows = batch.rows;
        if (filter === 'unresolved')
            rows = rows.filter((row) => !row.isExcluded && (!row.finalStatus || row.finalStatus === 'UNMARKED'));
        if (filter === 'low_confidence')
            rows = rows.filter((row) => row.confidence < 0.7);
        if (filter === 'conflicts')
            rows = rows.filter((row) => row.validationFlags.includes('CONFLICT'));
        if (filter === 'unmarked')
            rows = rows.filter((row) => row.finalStatus === 'UNMARKED');
        if (filter === 'corrected')
            rows = rows.filter((row) => Boolean(row.reviewReason));
        const start = (page - 1) * pageSize;
        response.json({ items: rows.slice(start, start + pageSize), total: rows.length, page, pageSize });
    });
    router.get('/attendance/manual/imports/:batchId', requireAuth, requireTenant, (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
        if (!batch)
            throw notFound(getRequestId(request));
        if (!canManage(request) && batch.uploadedById !== request.appAuth.userId)
            throw new ApiError(403, 'FORBIDDEN', 'This batch is outside your scope.');
        response.json({ batch });
    });
    router.patch('/attendance/manual/imports/:batchId/rows/:rowId', requireAuth, requireTenant, (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
            if (!batch)
                throw notFound(getRequestId(request));
            if (!canManage(request) && batch.uploadedById !== request.appAuth.userId)
                throw new ApiError(403, 'FORBIDDEN', 'This batch is outside your scope.');
            if (!['REVIEW_REQUIRED', 'RETURNED_FOR_CORRECTION'].includes(batch.status))
                throw new ApiError(409, 'INVALID_BATCH_STATE', 'This batch cannot be reviewed in its current state.');
            const row = batch.rows.find((item) => item.id === request.params.rowId);
            if (!row)
                throw notFound(getRequestId(request));
            const input = z.object({
                finalStatus: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED', 'UNMARKED']),
                reviewReason: z.string().trim().max(500).optional(),
                isExcluded: z.boolean().optional(),
                conflictResolution: z.enum(['KEEP_EXISTING', 'REPLACE_EXISTING']).optional(),
            }).parse(request.body);
            const before = { ...row };
            Object.assign(row, input);
            row.confidence = 1;
            row.validationFlags = input.isExcluded ? ['EXCLUDED'] : input.finalStatus === 'UNMARKED' ? ['UNMARKED'] : [];
            batch.updatedAt = new Date().toISOString();
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_ROW_CORRECTED',
                entityType: 'AttendanceImportRow',
                entityId: row.id,
                requestId: getRequestId(request),
                summary: { before, after: row, batchId: batch.id },
            });
            response.json({ row });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/manual/imports/:batchId/submit', requireAuth, requireTenant, (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
            if (!batch)
                throw notFound(getRequestId(request));
            if (!canManage(request) && batch.uploadedById !== request.appAuth.userId)
                throw new ApiError(403, 'FORBIDDEN', 'This batch is outside your scope.');
            if (!['REVIEW_REQUIRED', 'RETURNED_FOR_CORRECTION'].includes(batch.status))
                throw new ApiError(409, 'INVALID_BATCH_STATE', 'This batch cannot be submitted.');
            const blocking = batch.rows.filter((row) => !row.isExcluded && (!row.finalStatus || row.finalStatus === 'UNMARKED'));
            if (blocking.length)
                throw new ApiError(422, 'UNRESOLVED_ROWS', `${blocking.length} student row(s) must be resolved or excluded.`);
            batch.status = 'SUBMITTED';
            batch.submittedAt = new Date().toISOString();
            batch.updatedAt = batch.submittedAt;
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_BATCH_SUBMITTED',
                entityType: 'AttendanceImportBatch',
                entityId: batch.id,
                requestId: getRequestId(request),
                summary: { unresolvedCount: blocking.length, rowCount: batch.rows.length },
            });
            response.json({ batch });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/manual/imports/:batchId/approve', requireAuth, requireTenant, requirePerm('attendance.approve'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
            if (!batch)
                throw notFound(getRequestId(request));
            if (batch.status === 'IMPORTED') {
                response.json({ batch, duplicate: true });
                return;
            }
            if (batch.status !== 'SUBMITTED')
                throw new ApiError(409, 'INVALID_BATCH_STATE', 'Only submitted batches can be approved.');
            if (batch.uploadedById === request.appAuth.userId)
                throw new ApiError(403, 'SELF_APPROVAL_PROHIBITED', 'The uploader cannot approve this batch.');
            const input = z.object({
                reason: z.string().trim().max(500).optional(),
            }).parse(request.body ?? {});
            const session = store.attendanceSessions.find((item) => item.id === batch.attendanceSessionId && item.institutionId === institutionId);
            if (!session)
                throw notFound(getRequestId(request));
            const conflicts = batch.rows.filter((row) => {
                if (row.isExcluded || !row.finalStatus || row.finalStatus === 'UNMARKED' || !row.matchedMembershipId)
                    return false;
                const existing = session.records.find((record) => record.studentId === row.matchedMembershipId);
                return Boolean(existing && existing.status !== row.finalStatus);
            });
            if (conflicts.length && conflicts.some((row) => !['KEEP_EXISTING', 'REPLACE_EXISTING'].includes(row.conflictResolution ?? ''))) {
                throw new ApiError(409, 'ATTENDANCE_CONFLICT', `${conflicts.length} conflicting existing attendance record(s) require an explicit conflict resolution.`);
            }
            for (const row of batch.rows) {
                if (row.isExcluded || !row.finalStatus || row.finalStatus === 'UNMARKED')
                    continue;
                if (!row.matchedMembershipId)
                    throw new ApiError(422, 'UNMATCHED_STUDENT', 'Every imported student must be matched by student ID.');
                const existing = session.records.find((record) => record.studentId === row.matchedMembershipId);
                if (existing) {
                    if (row.conflictResolution === 'KEEP_EXISTING')
                        continue;
                    if (existing.status !== row.finalStatus) {
                        row.originalStatus = existing.status;
                    }
                    existing.status = row.finalStatus;
                    existing.method = 'MANUAL';
                }
                else {
                    session.records.push({
                        studentId: row.matchedMembershipId,
                        status: row.finalStatus,
                        checkedInAt: new Date().toISOString(),
                        method: 'MANUAL',
                        verificationStatus: 'UNAVAILABLE',
                    });
                }
            }
            batch.status = 'IMPORTED';
            batch.approvedById = request.appAuth.userId;
            batch.approvedAt = new Date().toISOString();
            batch.importedAt = batch.approvedAt;
            batch.updatedAt = batch.approvedAt;
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_BATCH_IMPORTED',
                entityType: 'AttendanceImportBatch',
                entityId: batch.id,
                requestId: getRequestId(request),
                summary: {
                    attendanceSessionId: session.id,
                    importedRowCount: batch.rows.filter((row) => !row.isExcluded && row.finalStatus !== 'UNMARKED').length,
                    conflictCount: conflicts.length,
                    reason: input.reason,
                },
            });
            response.json({ batch, session });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/manual/imports/:batchId/return', requireAuth, requireTenant, requirePerm('attendance.approve'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
            if (!batch)
                throw notFound(getRequestId(request));
            if (batch.status !== 'SUBMITTED')
                throw new ApiError(409, 'INVALID_BATCH_STATE', 'Only submitted batches can be returned.');
            const input = z.object({ reason: z.string().trim().min(2).max(500) }).parse(request.body);
            batch.status = 'RETURNED_FOR_CORRECTION';
            batch.rejectionReason = input.reason;
            batch.updatedAt = new Date().toISOString();
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_BATCH_RETURNED',
                entityType: 'AttendanceImportBatch',
                entityId: batch.id,
                requestId: getRequestId(request),
                reason: input.reason,
                summary: { batchId: batch.id },
            });
            response.json({ batch });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/manual/imports/:batchId/reject', requireAuth, requireTenant, requirePerm('attendance.approve'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
            if (!batch)
                throw notFound(getRequestId(request));
            if (batch.status !== 'SUBMITTED')
                throw new ApiError(409, 'INVALID_BATCH_STATE', 'Only submitted batches can be rejected.');
            const input = z.object({ reason: z.string().trim().min(2).max(500) }).parse(request.body);
            batch.status = 'REJECTED';
            batch.rejectionReason = input.reason;
            batch.updatedAt = new Date().toISOString();
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_BATCH_REJECTED',
                entityType: 'AttendanceImportBatch',
                entityId: batch.id,
                requestId: getRequestId(request),
                reason: input.reason,
                summary: { batchId: batch.id },
            });
            response.json({ batch });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/attendance/manual/imports/:batchId/cancel', requireAuth, requireTenant, (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
            if (!batch)
                throw notFound(getRequestId(request));
            if (!canManage(request) && batch.uploadedById !== request.appAuth.userId)
                throw new ApiError(403, 'FORBIDDEN', 'This batch is outside your scope.');
            if (['IMPORTED', 'REJECTED', 'CANCELLED'].includes(batch.status))
                throw new ApiError(409, 'INVALID_BATCH_STATE', 'This batch cannot be cancelled.');
            batch.status = 'CANCELLED';
            batch.updatedAt = new Date().toISOString();
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MANUAL_ATTENDANCE_BATCH_CANCELLED',
                entityType: 'AttendanceImportBatch',
                entityId: batch.id,
                requestId: getRequestId(request),
                summary: { batchId: batch.id },
            });
            response.json({ batch });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/attendance/manual/imports/:batchId/audit', requireAuth, requireTenant, (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
        if (!batch)
            throw notFound(getRequestId(request));
        if (!canManage(request) && batch.uploadedById !== request.appAuth.userId)
            throw new ApiError(403, 'FORBIDDEN', 'This batch is outside your scope.');
        const items = store.auditEntries.filter((entry) => entry.institutionId === institutionId &&
            (entry.entityId === batch.id || entry.summary?.batchId === batch.id));
        response.json({ items });
    });
    return router;
}
