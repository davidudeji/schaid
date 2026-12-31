import { createHash, randomUUID } from 'node:crypto';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { ApiError, notFound } from '../errors.js';
import {
  getRequestId,
  recordAudit,
  requireAnyPerm,
  requireAuthMiddleware,
  requirePerm,
  requireTenant,
} from '../context.js';
import type { SchaidStore } from '../store.js';

export function createManualAttendanceRouter(store: SchaidStore): Router {
  const router = Router();
  const requireAuth = requireAuthMiddleware(store);

  function canManage(request: Request) {
    const auth = request.appAuth!;
    return auth.permissions.includes('attendance.manage')
      || auth.permissions.includes('attendance.approve')
      || auth.permissions.includes('academic.manage')
      || auth.roleKeys.includes('school_admin')
      || auth.roleKeys.includes('super_admin');
  }

  function canAccessClass(request: Request, classId: string) {
    if (canManage(request)) return true;
    const auth = request.appAuth!;
    return store.allocations.some(
      (allocation) =>
        allocation.institutionId === auth.institutionId &&
        allocation.classId === classId &&
        allocation.membershipId === auth.membershipId,
    );
  }

  router.get(
    '/attendance/manual/meta',
    requireAuth,
    requireTenant,
    requireAnyPerm(['attendance.view', 'attendance.manage', 'teach.manage', 'teach.view_own']),
    (request, response) => {
      const institutionId = request.appAuth!.institutionId!;
      const templates = store.manualAttendanceTemplates.filter((item) => item.institutionId === institutionId);
      const classes = store.classes
        .filter((item) => item.institutionId === institutionId && canAccessClass(request, item.id))
        .map((item) => {
          const course = store.courses.find((course) => course.id === item.courseId);
          const semester = store.semesters.find((semester) => semester.id === item.semesterId);
          return { ...item, courseCode: course?.code ?? '', courseTitle: course?.title ?? '', semesterName: semester?.name ?? '' };
        });
      const sessions = store.sessions.filter((item) => item.institutionId === institutionId);
      const semesters = store.semesters.filter((item) => item.institutionId === institutionId);
      response.json({ templates, classes, sessions, semesters });
    },
  );

  router.get('/attendance/manual/templates', requireAuth, requireTenant, (request, response) => {
    const institutionId = request.appAuth!.institutionId!;
    response.json({
      items: store.manualAttendanceTemplates
        .filter((item) => item.institutionId === institutionId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    });
  });

  router.post('/attendance/manual/templates', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'academic.manage']), (request, response, next) => {
    try {
      const institutionId = request.appAuth!.institutionId!;
      const input = z.object({
        name: z.string().trim().min(2).max(160),
        description: z.string().trim().max(500).optional(),
        category: z.enum(['LECTURE', 'DAILY', 'EXAMINATION', 'EVENT']).default('LECTURE'),
        title: z.string().trim().min(2).max(160),
        orientation: z.enum(['PORTRAIT', 'LANDSCAPE']).default('PORTRAIT'),
      }).parse(request.body);
      const now = new Date().toISOString();
      const template = {
        id: `mat_${randomUUID().slice(0, 8)}`,
        institutionId,
        ...input,
        status: 'DRAFT' as const,
        version: 1,
        createdById: request.appAuth!.userId,
        createdAt: now,
        updatedAt: now,
      };
      store.manualAttendanceTemplates.push(template);
      recordAudit(store, {
        institutionId,
        actorId: request.appAuth!.userId,
        action: 'MANUAL_ATTENDANCE_TEMPLATE_CREATED',
        entityType: 'AttendanceSheetTemplate',
        entityId: template.id,
        requestId: getRequestId(request),
        summary: { name: template.name, version: template.version },
      });
      response.status(201).json({ template });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/attendance/manual/templates/:templateId', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'academic.manage']), (request, response, next) => {
    try {
      const institutionId = request.appAuth!.institutionId!;
      const template = store.manualAttendanceTemplates.find((item) => item.id === request.params.templateId && item.institutionId === institutionId);
      if (!template) throw notFound(getRequestId(request));
      if (template.status !== 'DRAFT') throw new ApiError(409, 'TEMPLATE_NOT_EDITABLE', 'Published templates are immutable; create a new draft version.');
      const input = z.object({
        name: z.string().trim().min(2).max(160).optional(),
        description: z.string().trim().max(500).optional(),
        category: z.enum(['LECTURE', 'DAILY', 'EXAMINATION', 'EVENT']).optional(),
        title: z.string().trim().min(2).max(160).optional(),
        orientation: z.enum(['PORTRAIT', 'LANDSCAPE']).optional(),
      }).parse(request.body);
      Object.assign(template, input, { updatedAt: new Date().toISOString() });
      response.json({ template });
    } catch (error) {
      next(error);
    }
  });

  router.post('/attendance/manual/templates/:templateId/publish', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'academic.manage']), (request, response, next) => {
    try {
      const institutionId = request.appAuth!.institutionId!;
      const template = store.manualAttendanceTemplates.find((item) => item.id === request.params.templateId && item.institutionId === institutionId);
      if (!template) throw notFound(getRequestId(request));
      if (!template.title) throw new ApiError(422, 'TEMPLATE_INCOMPLETE', 'Template title is required.');
      template.status = 'PUBLISHED';
      template.updatedAt = new Date().toISOString();
      recordAudit(store, {
        institutionId,
        actorId: request.appAuth!.userId,
        action: 'MANUAL_ATTENDANCE_TEMPLATE_PUBLISHED',
        entityType: 'AttendanceSheetTemplate',
        entityId: template.id,
        requestId: getRequestId(request),
        summary: { version: template.version },
      });
      response.json({ template });
    } catch (error) {
      next(error);
    }
  });

  router.post('/attendance/manual/templates/:templateId/archive', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'academic.manage']), (request, response, next) => {
    try {
      const institutionId = request.appAuth!.institutionId!;
      const template = store.manualAttendanceTemplates.find((item) => item.id === request.params.templateId && item.institutionId === institutionId);
      if (!template) throw notFound(getRequestId(request));
      template.status = 'ARCHIVED';
      template.updatedAt = new Date().toISOString();
      response.json({ template });
    } catch (error) {
      next(error);
    }
  });

  router.post('/attendance/manual/sheets/generate', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'teach.manage', 'teach.view_own']), (request, response, next) => {
    try {
      const institutionId = request.appAuth!.institutionId!;
      const input = z.object({
        templateId: z.string().min(1),
        classId: z.string().min(1),
        attendanceDate: z.string().min(10),
        title: z.string().trim().min(2).max(160).optional(),
      }).parse(request.body);

      const template = store.manualAttendanceTemplates.find((item) => item.id === input.templateId && item.institutionId === institutionId && item.status === 'PUBLISHED');
      if (!template) throw notFound(getRequestId(request));
      if (!canAccessClass(request, input.classId)) throw new ApiError(403, 'OUT_OF_ATTENDANCE_SCOPE', 'You cannot generate sheets for this class.');

      const cls = store.classes.find((item) => item.id === input.classId && item.institutionId === institutionId);
      if (!cls) throw notFound(getRequestId(request));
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
        recordedById: request.appAuth!.userId,
        createdAt: now,
        status: 'OPEN' as const,
        lateGraceMinutes: 15,
        records: [],
      };
      store.attendanceSessions.push(attendanceSession);

      const referenceCode = `SAT-${randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`;
      const rosterSnapshotHash = createHash('sha256').update(JSON.stringify(roster)).digest('hex');
      const sheetTokenHash = createHash('sha256').update(`${institutionId}:${attendanceSession.id}:${referenceCode}`).digest('hex');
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
        generatedById: request.appAuth!.userId,
        generatedAt: now,
      };
      store.manualAttendanceSheetInstances.push(sheet);
      recordAudit(store, {
        institutionId,
        actorId: request.appAuth!.userId,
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
    } catch (error) {
      next(error);
    }
  });

  router.get('/attendance/manual/sheets', requireAuth, requireTenant, (request, response) => {
    const institutionId = request.appAuth!.institutionId!;
    const auth = request.appAuth!;
    const items = store.manualAttendanceSheetInstances
      .filter((sheet) => sheet.institutionId === institutionId)
      .filter((sheet) => canManage(request) || sheet.generatedById === auth.userId || canAccessClass(request, sheet.classId))
      .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
    response.json({ items });
  });

  router.post('/attendance/manual/imports', requireAuth, requireTenant, requireAnyPerm(['attendance.manage', 'teach.manage', 'teach.view_own']), (request, response, next) => {
    try {
      const institutionId = request.appAuth!.institutionId!;
      const input = z.object({
        sheetInstanceId: z.string().optional(),
        attendanceSessionId: z.string().optional(),
        fileName: z.string().trim().min(1).max(255),
        mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
        fileSize: z.number().int().nonnegative().max(25 * 1024 * 1024),
      }).parse(request.body);

      let sheet = input.sheetInstanceId
        ? store.manualAttendanceSheetInstances.find((item) => item.id === input.sheetInstanceId && item.institutionId === institutionId)
        : undefined;
      let sessionId = input.attendanceSessionId ?? sheet?.attendanceSessionId;
      if (!sessionId) throw new ApiError(422, 'SESSION_REQUIRED', 'A sheet instance or attendance session is required.');
      const session = store.attendanceSessions.find((item) => item.id === sessionId && item.institutionId === institutionId);
      if (!session) throw notFound(getRequestId(request));
      if (!canAccessClass(request, session.classId)) throw new ApiError(403, 'OUT_OF_ATTENDANCE_SCOPE', 'You cannot import attendance for this session.');

      sheet = sheet ?? store.manualAttendanceSheetInstances.find((item) => item.attendanceSessionId === sessionId);
      if (!sheet) throw new ApiError(422, 'MANUAL_RESOLUTION_REQUIRED', 'No sheet token is available; manual session resolution is required.');

      const raw = `${institutionId}:${sessionId}:${input.fileName}:${input.fileSize}:${sheet.rosterSnapshotHash}`;
      const fileSha256 = createHash('sha256').update(raw).digest('hex');
      const duplicate = store.manualAttendanceImportBatches.find((batch) =>
        batch.institutionId === institutionId &&
        batch.attendanceSessionId === sessionId &&
        batch.fileSha256 === fileSha256 &&
        batch.status !== 'CANCELLED' &&
        batch.status !== 'REJECTED',
      );
      if (duplicate) throw new ApiError(409, 'DUPLICATE_IMPORT', 'This file has already been uploaded for the selected sheet.');

      const now = new Date().toISOString();
      const batch = {
        id: `mai_${randomUUID().slice(0, 8)}`,
        institutionId,
        sheetInstanceId: sheet.id,
        attendanceSessionId: sessionId,
        uploadedById: request.appAuth!.userId,
        status: 'REVIEW_REQUIRED' as const,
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
          provisionalStatus: 'UNMARKED' as const,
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
        actorId: request.appAuth!.userId,
        action: 'MANUAL_ATTENDANCE_IMPORT_UPLOADED',
        entityType: 'AttendanceImportBatch',
        entityId: batch.id,
        requestId: getRequestId(request),
        summary: { attendanceSessionId: sessionId, fileName: input.fileName },
      });
      response.status(201).json({ batch });
    } catch (error) {
      next(error);
    }
  });

  router.get('/attendance/manual/imports', requireAuth, requireTenant, (request, response) => {
    const institutionId = request.appAuth!.institutionId!;
    const auth = request.appAuth!;
    const items = store.manualAttendanceImportBatches
      .filter((batch) => batch.institutionId === institutionId)
      .filter((batch) => canManage(request) || batch.uploadedById === auth.userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    response.json({ items });
  });

  router.get('/attendance/manual/imports/:batchId', requireAuth, requireTenant, (request, response) => {
    const institutionId = request.appAuth!.institutionId!;
    const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
    if (!batch) throw notFound(getRequestId(request));
    if (!canManage(request) && batch.uploadedById !== request.appAuth!.userId) throw new ApiError(403, 'FORBIDDEN', 'This batch is outside your scope.');
    response.json({ batch });
  });

  router.patch('/attendance/manual/imports/:batchId/rows/:rowId', requireAuth, requireTenant, (request, response, next) => {
    try {
      const institutionId = request.appAuth!.institutionId!;
      const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
      if (!batch) throw notFound(getRequestId(request));
      if (!canManage(request) && batch.uploadedById !== request.appAuth!.userId) throw new ApiError(403, 'FORBIDDEN', 'This batch is outside your scope.');
      if (!['REVIEW_REQUIRED', 'RETURNED_FOR_CORRECTION'].includes(batch.status)) throw new ApiError(409, 'INVALID_BATCH_STATE', 'This batch cannot be reviewed in its current state.');
      const row = batch.rows.find((item) => item.id === request.params.rowId);
      if (!row) throw notFound(getRequestId(request));
      const input = z.object({
        finalStatus: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED', 'UNMARKED']),
        reviewReason: z.string().trim().max(500).optional(),
        isExcluded: z.boolean().optional(),
      }).parse(request.body);
      const before = { ...row };
      Object.assign(row, input);
      row.confidence = 1;
      row.validationFlags = input.isExcluded ? ['EXCLUDED'] : input.finalStatus === 'UNMARKED' ? ['UNMARKED'] : [];
      batch.updatedAt = new Date().toISOString();
      recordAudit(store, {
        institutionId,
        actorId: request.appAuth!.userId,
        action: 'MANUAL_ATTENDANCE_ROW_CORRECTED',
        entityType: 'AttendanceImportRow',
        entityId: row.id,
        requestId: getRequestId(request),
        summary: { before, after: row, batchId: batch.id },
      });
      response.json({ row });
    } catch (error) {
      next(error);
    }
  });

  router.post('/attendance/manual/imports/:batchId/submit', requireAuth, requireTenant, (request, response, next) => {
    try {
      const institutionId = request.appAuth!.institutionId!;
      const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
      if (!batch) throw notFound(getRequestId(request));
      if (!canManage(request) && batch.uploadedById !== request.appAuth!.userId) throw new ApiError(403, 'FORBIDDEN', 'This batch is outside your scope.');
      if (!['REVIEW_REQUIRED', 'RETURNED_FOR_CORRECTION'].includes(batch.status)) throw new ApiError(409, 'INVALID_BATCH_STATE', 'This batch cannot be submitted.');
      const blocking = batch.rows.filter((row) => !row.isExcluded && (!row.finalStatus || row.finalStatus === 'UNMARKED'));
      if (blocking.length) throw new ApiError(422, 'UNRESOLVED_ROWS', `${blocking.length} student row(s) must be resolved or excluded.`);
      batch.status = 'SUBMITTED';
      batch.submittedAt = new Date().toISOString();
      batch.updatedAt = batch.submittedAt;
      response.json({ batch });
    } catch (error) {
      next(error);
    }
  });

  router.post('/attendance/manual/imports/:batchId/approve', requireAuth, requireTenant, requirePerm('attendance.approve'), (request, response, next) => {
    try {
      const institutionId = request.appAuth!.institutionId!;
      const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
      if (!batch) throw notFound(getRequestId(request));
      if (batch.status !== 'SUBMITTED') throw new ApiError(409, 'INVALID_BATCH_STATE', 'Only submitted batches can be approved.');
      if (batch.uploadedById === request.appAuth!.userId) throw new ApiError(403, 'SELF_APPROVAL_PROHIBITED', 'The uploader cannot approve this batch.');

      const session = store.attendanceSessions.find((item) => item.id === batch.attendanceSessionId && item.institutionId === institutionId);
      if (!session) throw notFound(getRequestId(request));
      for (const row of batch.rows) {
        if (row.isExcluded || !row.finalStatus || row.finalStatus === 'UNMARKED') continue;
        if (!row.matchedMembershipId) throw new ApiError(422, 'UNMATCHED_STUDENT', 'Every imported student must be matched by student ID.');
        const existing = session.records.find((record) => record.studentId === row.matchedMembershipId);
        if (existing) existing.status = row.finalStatus;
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
      batch.approvedById = request.appAuth!.userId;
      batch.approvedAt = new Date().toISOString();
      batch.importedAt = batch.approvedAt;
      batch.updatedAt = batch.approvedAt;
      recordAudit(store, {
        institutionId,
        actorId: request.appAuth!.userId,
        action: 'MANUAL_ATTENDANCE_BATCH_IMPORTED',
        entityType: 'AttendanceImportBatch',
        entityId: batch.id,
        requestId: getRequestId(request),
        summary: { attendanceSessionId: session.id, importedRowCount: batch.rows.filter((row) => !row.isExcluded && row.finalStatus !== 'UNMARKED').length },
      });
      response.json({ batch, session });
    } catch (error) {
      next(error);
    }
  });

  router.post('/attendance/manual/imports/:batchId/return', requireAuth, requireTenant, requirePerm('attendance.approve'), (request, response, next) => {
    try {
      const institutionId = request.appAuth!.institutionId!;
      const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
      if (!batch) throw notFound(getRequestId(request));
      if (batch.status !== 'SUBMITTED') throw new ApiError(409, 'INVALID_BATCH_STATE', 'Only submitted batches can be returned.');
      const input = z.object({ reason: z.string().trim().min(2).max(500) }).parse(request.body);
      batch.status = 'RETURNED_FOR_CORRECTION';
      batch.rejectionReason = input.reason;
      batch.updatedAt = new Date().toISOString();
      response.json({ batch });
    } catch (error) {
      next(error);
    }
  });

  router.post('/attendance/manual/imports/:batchId/reject', requireAuth, requireTenant, requirePerm('attendance.approve'), (request, response, next) => {
    try {
      const institutionId = request.appAuth!.institutionId!;
      const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
      if (!batch) throw notFound(getRequestId(request));
      if (batch.status !== 'SUBMITTED') throw new ApiError(409, 'INVALID_BATCH_STATE', 'Only submitted batches can be rejected.');
      const input = z.object({ reason: z.string().trim().min(2).max(500) }).parse(request.body);
      batch.status = 'REJECTED';
      batch.rejectionReason = input.reason;
      batch.updatedAt = new Date().toISOString();
      response.json({ batch });
    } catch (error) {
      next(error);
    }
  });

  router.get('/attendance/manual/imports/:batchId/audit', requireAuth, requireTenant, (request, response) => {
    const institutionId = request.appAuth!.institutionId!;
    const batch = store.manualAttendanceImportBatches.find((item) => item.id === request.params.batchId && item.institutionId === institutionId);
    if (!batch) throw notFound(getRequestId(request));
    if (!canManage(request) && batch.uploadedById !== request.appAuth!.userId) throw new ApiError(403, 'FORBIDDEN', 'This batch is outside your scope.');
    const items = store.auditEntries.filter((entry) =>
      entry.institutionId === institutionId &&
      (entry.entityId === batch.id || entry.summary?.batchId === batch.id),
    );
    response.json({ items });
  });

  return router;
}
