import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { computeClassStatistics, computeFinalGrade, detectTimetableConflicts, formatBibliography, formatCitation, timeIntervalsOverlap, } from '../src/domain/rules.js';
import { neutralizeCsvCell, signDownloadUrl, validatePasswordStrength, verifyDownloadUrl, } from '../src/domain/security.js';
import { extractTextFromDocument } from '../src/domain/textExtractor.js';
import { buildDailyPlan } from '../src/services/paceEngine.js';
import { haversineDistanceMeters, verifyAgainstAdminLocations, } from '../src/domain/geolocation.js';
async function startTestServer() {
    const { app, store } = createApp();
    const server = await new Promise((resolve) => {
        const s = app.listen(0, () => resolve(s));
    });
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}/api/v1`;
    async function api(path, options = {}) {
        const headers = {
            'Content-Type': 'application/json',
            ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        };
        const res = await fetch(`${baseUrl}${path}`, { ...options, headers });
        const text = await res.text();
        let json = null;
        try {
            json = text ? JSON.parse(text) : null;
        }
        catch {
            json = text;
        }
        return { status: res.status, data: json };
    }
    return { server, store, api };
}
test('API Acceptance: each demo role has a usable seeded login', async () => {
    const { server, api } = await startTestServer();
    const demoAccounts = [
        { email: 'super@schaid.org', role: 'super_admin' },
        { email: 'admin@unn.edu', role: 'school_admin' },
        { email: 'department.admin@unn.edu', role: 'department_admin' },
        { email: 'lecturer@unn.edu', role: 'lecturer' },
        { email: 'user@unn.edu', role: 'user' },
        { email: 'student@unn.edu', role: 'student' },
        { email: 'supervisor@unn.edu', role: 'research_supervisor' },
        { email: 'researcher@unn.edu', role: 'researcher' },
    ];
    try {
        for (const account of demoAccounts) {
            const login = await api('/auth/login', {
                method: 'POST',
                body: JSON.stringify({
                    email: account.email,
                    password: 'SchaidDemo2026!',
                    institutionId: 'inst_unn',
                }),
            });
            assert.equal(login.status, 200, `${account.email} should sign in`);
            assert.ok(login.data.memberships[0].roleKeys.includes(account.role), `${account.email} should have the ${account.role} role`);
        }
    }
    finally {
        await new Promise((resolve) => server.close(() => resolve()));
    }
});
test('API Acceptance: default user role can access self-service course and attendance routes', async () => {
    const { server, store, api } = await startTestServer();
    try {
        const membership = store.memberships.find((item) => item.id === 'mem_student_unn');
        membership.roleKeys = ['user'];
        const login = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'student@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        const token = login.data.accessToken;
        const me = await api('/auth/me', { token });
        assert.deepEqual(['institution.read', 'lms.learn', 'teach.view_own', 'attendance.check_in']
            .filter((permission) => me.data.permissions.includes(permission)), ['institution.read', 'lms.learn', 'teach.view_own', 'attendance.check_in']);
        assert.equal((await api('/admin/courses', { token })).status, 200);
        assert.equal((await api('/student/courses/available', { token })).status, 200);
        assert.equal((await api('/attendance/sessions', { token })).status, 200);
        assert.equal((await api('/lms/lessons/les_1', { token })).status, 200);
    }
    finally {
        await new Promise((resolve) => server.close(() => resolve()));
    }
});
test('Domain rules: grade calculation, absent guard, statistics, CSV neutralization', () => {
    // AC-TEACH-008: 12/20 at 30% + 70/100 at 70% = 67.0
    const result = computeFinalGrade([
        { id: 'c1', name: 'Coursework', maxScore: 20, weightPercent: 30 },
        { id: 'c2', name: 'Exam', maxScore: 100, weightPercent: 70 },
    ], [
        { componentId: 'c1', marker: 'NUMERIC', numericScore: 12 },
        { componentId: 'c2', marker: 'NUMERIC', numericScore: 70 },
    ], 'ZERO');
    assert.equal(result.ok, true);
    if (result.ok) {
        assert.equal(result.finalScore, 67.0);
    }
    // AC-TEACH-006: Absent marker blocks finalization when D-11 is UNRESOLVED
    const unresolved = computeFinalGrade([{ id: 'c1', name: 'Exam', maxScore: 100, weightPercent: 100 }], [{ componentId: 'c1', marker: 'ABSENT', numericScore: null }], 'UNRESOLVED');
    assert.equal(unresolved.ok, false);
    // AC-TEACH-010: Statistics exclude absent/excused and state scored count
    const stats = computeClassStatistics([
        { marker: 'NUMERIC', numericScore: 80 },
        { marker: 'NUMERIC', numericScore: 60 },
        { marker: 'ABSENT', numericScore: null },
    ]);
    assert.equal(stats.scoredCount, 2);
    assert.equal(stats.mean, 70);
    // AC-SYS-004: CSV formula neutralization
    assert.equal(neutralizeCsvCell('=CMD()'), "'=CMD()");
    assert.equal(neutralizeCsvCell('+1+1'), "'+1+1");
    assert.equal(neutralizeCsvCell('Normal'), 'Normal');
});
test('Domain rules: timetable touching endpoints & conflict detection', () => {
    // AC-CAL-002: touching endpoints do not overlap
    assert.equal(timeIntervalsOverlap('10:00', '12:00', '12:00', '14:00'), false);
    assert.equal(timeIntervalsOverlap('10:00', '12:00', '11:00', '13:00'), true);
    const conflicts = detectTimetableConflicts({ classId: 'c2', lecturerId: 'lec1', room: 'R2', dayOfWeek: 1, startTimeLocal: '11:00', endTimeLocal: '13:00' }, [{ id: 's1', classId: 'c1', lecturerId: 'lec1', room: 'R1', dayOfWeek: 1, startTimeLocal: '10:00', endTimeLocal: '12:00' }]);
    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0].severity, 'HARD');
});
test('Cognitive LMS: adaptive pace switches to high-yield triage when capacity is exceeded', () => {
    const plan = buildDailyPlan({
        nodes: [
            { id: 'n1', orderIndex: 1, title: 'Core one', estimatedMinutes: 70, priorityWeight: 3, completed: false },
            { id: 'n2', orderIndex: 2, title: 'Core two', estimatedMinutes: 70, priorityWeight: 3, completed: false },
            { id: 'n3', orderIndex: 3, title: 'Supplement', estimatedMinutes: 60, priorityWeight: 1, completed: false },
        ],
        dueReviewCount: 8,
        targetDeadline: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
        dailyBudgetMinutes: 30,
        maxCapacityMinutes: 60,
    });
    assert.equal(plan.mode, 'TRIAGE_OUT_OF_TIME');
    assert.equal(plan.dueReviewMinutes, 6);
    assert.ok(plan.todaysNodes.length <= 2);
    assert.ok(plan.deferredLowYieldNodes.length >= 1);
});
test('Domain rules: citation formatting blocks missing fields & never fabricates DOI', () => {
    // AC-RES-009: missing year blocks generation
    const bad = formatCitation({ id: 'r1', refType: 'conference_paper', title: 'Test', authors: ['E. Darko'], containerTitle: 'Conf', verificationState: 'UNCONFIRMED' }, 'APA');
    assert.equal(bad.ok, false);
    if (!bad.ok) {
        assert.ok(bad.missingFields.includes('year'));
    }
    // AC-RES-008 & AC-RES-010: only stored values appear, no DOI invented
    const good = formatCitation({ id: 'r2', refType: 'journal_article', title: 'Tenancy', authors: ['A. Osei'], year: 2025, containerTitle: 'JSys', verificationState: 'CONFIRMED' }, 'APA');
    assert.equal(good.ok, true);
    if (good.ok) {
        assert.equal(good.text.includes('doi.org'), false);
        assert.equal(good.unverified, false);
    }
    const bib = formatBibliography([{ id: 'r2', refType: 'journal_article', title: 'Tenancy', authors: ['A. Osei'], year: 2025, containerTitle: 'JSys', verificationState: 'UNCONFIRMED' }], 'IEEE');
    assert.equal(bib.ok, true);
    if (bib.ok) {
        assert.equal(bib.entries[0].unverified, true);
        assert.ok(bib.entries[0].text.startsWith('[1]'));
    }
});
test('Domain security: password strength and signed URL expiration', () => {
    assert.ok(validatePasswordStrength('short11char') !== null);
    assert.equal(validatePasswordStrength('ValidPassword2026!'), null);
    const now = 1_700_000_000_000;
    const { expiresAt, signature } = signDownloadUrl('fil_1', 'inst_unn', 'secret', 300, now);
    assert.equal(verifyDownloadUrl('fil_1', 'inst_unn', expiresAt, signature, 'secret', now + 60_000), true);
    // AC-SYS-006: 6 minutes old (exceeds 5-min TTL) is rejected
    assert.equal(verifyDownloadUrl('fil_1', 'inst_unn', expiresAt, signature, 'secret', now + 360_000), false);
});
test('API Acceptance: HR attendance aggregation and correction decisions', async () => {
    const { server, api } = await startTestServer();
    try {
        const login = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'admin@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        assert.equal(login.status, 200);
        const token = login.data.accessToken;
        const daily = await api('/hr/attendance/daily?date=2026-12-26&pageSize=20', { token });
        assert.equal(daily.status, 200);
        assert.equal(daily.data.items.length, 2);
        assert.equal(new Set(daily.data.items.map((row) => row.membershipId)).size, 2);
        assert.equal(daily.data.items.find((row) => row.employeeId === 'EMP-001').status, 'PRESENT');
        assert.equal(daily.data.items.find((row) => row.employeeId === 'EMP-002').status, 'LATE');
        const detail = await api('/hr/attendance/employees/mem_admin_unn?date=2026-12-26', { token });
        assert.equal(detail.status, 200);
        assert.equal(detail.data.events.length, 4);
        assert.equal(detail.data.summary.durationMinutes, 514);
        const pending = await api('/hr/attendance/corrections/pending', { token });
        assert.equal(pending.status, 200);
        assert.equal(pending.data.items.length, 1);
        const approved = await api(`/hr/attendance/corrections/${pending.data.items[0].id}/approve`, {
            method: 'POST',
            token,
            body: JSON.stringify({ reason: 'Verified badge outage' }),
        });
        assert.equal(approved.status, 200);
        assert.equal(approved.data.correction.status, 'APPROVED');
        const pendingAgain = await api('/hr/attendance/corrections/pending', { token });
        assert.equal(pendingAgain.data.items.length, 0);
    }
    finally {
        await new Promise((resolve) => {
            server.closeAllConnections?.();
            server.close(() => resolve());
        });
    }
});
test('Manual attendance: generate, review, submit and import into existing attendance records', async () => {
    const { server, api } = await startTestServer();
    try {
        const adminLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'admin@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        const lecturerLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'lecturer@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        const adminToken = adminLogin.data.accessToken;
        const lecturerToken = lecturerLogin.data.accessToken;
        const manualMeta = await api('/attendance/manual/meta', { token: lecturerToken });
        assert.equal(manualMeta.status, 200);
        assert.ok(manualMeta.data.classes.some((item) => item.id === 'cls_cs301_a'));
        const templateCreate = await api('/attendance/manual/templates', {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({
                name: 'Lecture Register Test',
                title: 'LECTURE ATTENDANCE REGISTER',
                category: 'LECTURE',
                orientation: 'PORTRAIT',
                classIds: ['cls_cs301_a'],
            }),
        });
        assert.equal(templateCreate.status, 201);
        const templateId = templateCreate.data.template.id;
        await api(`/attendance/manual/templates/${templateId}/preview`, { method: 'POST', token: adminToken, body: '{}' });
        const published = await api(`/attendance/manual/templates/${templateId}/publish`, { method: 'POST', token: adminToken, body: '{}' });
        assert.equal(published.status, 200);
        const outOfScope = await api('/attendance/manual/sheets/generate', {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({ templateId, classId: 'cls_phy101_a', attendanceDate: '2026-12-31', scenario: 'LECTURE' }),
        });
        assert.equal(outOfScope.status, 422);
        const generated = await api('/attendance/manual/sheets/generate', {
            method: 'POST',
            token: lecturerToken,
            body: JSON.stringify({
                templateId,
                classId: 'cls_cs301_a',
                attendanceDate: '2026-12-31',
                scenario: 'LECTURE',
            }),
        });
        assert.equal(generated.status, 201);
        const sheet = generated.data.sheet;
        const xlsx = await api(`/attendance/manual/sheets/${sheet.id}/download?format=xlsx`, { token: lecturerToken });
        assert.equal(xlsx.status, 200);
        const uploaded = await api('/attendance/manual/imports', {
            method: 'POST',
            token: lecturerToken,
            body: JSON.stringify({
                sheetInstanceId: sheet.id,
                fileName: 'completed-sheet.pdf',
                mimeType: 'application/pdf',
                fileSize: 1024,
                idempotencyKey: 'manual-import-test-key',
            }),
        });
        assert.equal(uploaded.status, 201);
        const batchId = uploaded.data.batch.id;
        const processed = await api(`/attendance/manual/imports/${batchId}/process`, { method: 'POST', token: lecturerToken, body: '{}' });
        assert.equal(processed.status, 200);
        assert.equal(processed.data.batch.status, 'REVIEW_REQUIRED');
        for (const row of processed.data.batch.rows) {
            const corrected = await api(`/attendance/manual/imports/${batchId}/rows/${row.id}`, {
                method: 'PATCH',
                token: lecturerToken,
                body: JSON.stringify({ finalStatus: 'PRESENT', isExcluded: false }),
            });
            assert.equal(corrected.status, 200);
        }
        const submitted = await api(`/attendance/manual/imports/${batchId}/submit`, { method: 'POST', token: lecturerToken, body: '{}' });
        assert.equal(submitted.status, 200);
        assert.equal(submitted.data.batch.status, 'SUBMITTED');
        const approved = await api(`/attendance/manual/imports/${batchId}/approve`, {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({ reason: 'Reviewed against the completed sheet' }),
        });
        assert.equal(approved.status, 200);
        assert.equal(approved.data.batch.status, 'IMPORTED');
        const repeated = await api(`/attendance/manual/imports/${batchId}/approve`, {
            method: 'POST',
            token: adminToken,
            body: '{}',
        });
        assert.equal(repeated.status, 200);
        assert.equal(repeated.data.duplicate, true);
    }
    finally {
        await new Promise((resolve) => server.close(() => resolve()));
    }
});
test('API Acceptance: Personal tasks are tenant and owner scoped', async () => {
    const { server, api } = await startTestServer();
    try {
        const login = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                email: 'admin@unn.edu',
                password: 'SchaidDemo2026!',
                institutionId: 'inst_unn',
            }),
        });
        assert.equal(login.status, 200);
        const token = login.data.accessToken;
        const created = await api('/tasks', {
            method: 'POST',
            token,
            body: JSON.stringify({
                title: 'Prepare semester review',
                description: 'Compile open actions.',
                priority: 2,
                dueDate: '2026-12-30T23:59:00.000Z',
            }),
        });
        assert.equal(created.status, 201);
        assert.equal(created.data.task.title, 'Prepare semester review');
        assert.equal(created.data.task.priority, 2);
        assert.equal(created.data.task.status, 'todo');
        const open = await api('/tasks?completed=false', { token });
        assert.equal(open.status, 200);
        assert.ok(open.data.items.some((task) => task.id === created.data.task.id));
        const completed = await api(`/tasks/${created.data.task.id}`, {
            method: 'PATCH',
            token,
            body: JSON.stringify({ isCompleted: true }),
        });
        assert.equal(completed.status, 200);
        assert.equal(completed.data.task.isCompleted, true);
        assert.equal(completed.data.task.status, 'done');
        const staged = await api(`/tasks/${created.data.task.id}`, {
            method: 'PATCH',
            token,
            body: JSON.stringify({ status: 'in_progress' }),
        });
        assert.equal(staged.status, 200);
        assert.equal(staged.data.task.status, 'in_progress');
        assert.equal(staged.data.task.isCompleted, false);
        const switchInstitution = await api('/auth/switch-institution', {
            method: 'POST',
            token,
            body: JSON.stringify({ institutionId: 'inst_sbs' }),
        });
        assert.equal(switchInstitution.status, 200);
        const sbsToken = switchInstitution.data.accessToken;
        const sbsTasks = await api(`/tasks/${created.data.task.id}`, { token: sbsToken });
        assert.equal(sbsTasks.status, 404);
        const deleted = await api(`/tasks/${created.data.task.id}`, {
            method: 'DELETE',
            token,
        });
        assert.equal(deleted.status, 200);
    }
    finally {
        await new Promise((resolve) => {
            server.closeAllConnections?.();
            server.close(() => resolve());
        });
    }
});
test('API Acceptance: AUTH, TEN, ADMIN, CAL, LMS, TEACH, RES', async () => {
    const { server, api } = await startTestServer();
    try {
        // Login as UNN school admin
        const loginAdmin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'admin@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        assert.equal(loginAdmin.status, 200);
        const adminToken = loginAdmin.data.accessToken;
        // AC-AUTH-010: Cannot deactivate last active School Administrator
        const deact = await api('/memberships/mem_admin_unn/deactivate', { method: 'POST', token: adminToken });
        assert.equal(deact.status, 409);
        // AC-AUTH-005: Password reset is indistinguishable for existing vs absent emails
        const rst1 = await api('/auth/password-reset/request', {
            method: 'POST',
            body: JSON.stringify({ email: 'admin@unn.edu' }),
        });
        const rst2 = await api('/auth/password-reset/request', {
            method: 'POST',
            body: JSON.stringify({ email: 'nobody@example.com' }),
        });
        assert.equal(rst1.status, 200);
        assert.equal(rst2.status, 200);
        assert.equal(rst1.data.message, rst2.data.message);
        // AC-AUTH-001 & AC-AUTH-002: Accept invitation & reject reuse
        const inv = await api('/invitations', {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({ email: 'invited.staff@unn.edu', roleKeys: ['lecturer'] }),
        });
        assert.equal(inv.status, 201);
        const accept1 = await api('/invitations/accept', {
            method: 'POST',
            body: JSON.stringify({ token: inv.data.devInviteToken, name: 'Invited Staff', password: 'StrongPassword2026!' }),
        });
        assert.equal(accept1.status, 201);
        const accept2 = await api('/invitations/accept', {
            method: 'POST',
            body: JSON.stringify({ token: inv.data.devInviteToken, name: 'Invited Staff', password: 'StrongPassword2026!' }),
        });
        assert.equal(accept2.status, 400);
        // AC-TEN-001 & AC-AUTH-007: Switch to SBS and verify UNN class is 404
        const sw = await api('/auth/switch-institution', {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({ institutionId: 'inst_sbs' }),
        });
        assert.equal(sw.status, 200);
        const sbsToken = sw.data.accessToken;
        const crossTenant = await api('/admin/courses/crs_cs301', { method: 'DELETE', token: sbsToken });
        assert.equal(crossTenant.status, 404);
        // AC-ADMIN-007: Refuses deletion of in-use course
        const delCourse = await api('/admin/courses/crs_cs301', { method: 'DELETE', token: adminToken });
        assert.equal(delCourse.status, 409);
        assert.equal(delCourse.data.archiveAvailable, true);
        // AC-CAL-001 & AC-CAL-003: Hard timetable conflict blocks, override with reason succeeds & audits
        const ttBlocked = await api('/calendar/timetable', {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({
                classId: 'cls_phy101_a',
                lecturerId: 'mem_lecturer_unn',
                room: 'LT-202',
                dayOfWeek: 1,
                startTimeLocal: '11:00',
                endTimeLocal: '13:00',
            }),
        });
        assert.equal(ttBlocked.status, 409);
        const ttOverride = await api('/calendar/timetable', {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({
                classId: 'cls_phy101_a',
                lecturerId: 'mem_lecturer_unn',
                room: 'LT-202',
                dayOfWeek: 1,
                startTimeLocal: '11:00',
                endTimeLocal: '13:00',
                overrideReason: 'Emergency lab reallocation approved by Dean',
            }),
        });
        assert.equal(ttOverride.status, 201);
        // AC-LMS-001 & AC-AUTH-011: Student cannot see draft lesson or call admin endpoint
        const loginStudent = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'student@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        assert.equal(loginStudent.status, 200);
        const studentToken = loginStudent.data.accessToken;
        const draftLesson = await api('/lms/lessons/les_2', { token: studentToken });
        assert.equal(draftLesson.status, 404);
        const studentAdminCall = await api('/admin/courses', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({ code: 'HACK-101', title: 'Unauthorized', credits: 3 }),
        });
        assert.equal(studentAdminCall.status, 403);
        // AC-RES-012 & AC-RES-009: Research duplicate DOI blocked & missing citation field blocked
        const dupDoi = await api('/research/projects/proj_1/references', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({
                refType: 'journal_article',
                title: 'Duplicate DOI Paper',
                authors: ['Z. Ibrahim'],
                year: 2026,
                containerTitle: 'Journal',
                doi: '10.0000/schaid.2025.1',
            }),
        });
        assert.equal(dupDoi.status, 409);
        const zoteroConnect = await api('/research/zotero/connect', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({
                zoteroUserId: '12345',
                apiKey: 'test-secret-key',
                accountName: 'Zara Zotero',
            }),
        });
        assert.equal(zoteroConnect.status, 201);
        assert.equal(zoteroConnect.data.apiKey, undefined);
        const zoteroStatus = await api('/research/zotero/status', { token: studentToken });
        assert.equal(zoteroStatus.status, 200);
        assert.equal(zoteroStatus.data.connected, true);
        const zoteroImport = await api('/research/projects/proj_1/zotero/import', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({
                references: [{
                        itemKey: 'ZOTERO1',
                        refType: 'journal_article',
                        title: 'Zotero Imported Reference',
                        authors: ['A. Researcher'],
                        year: 2026,
                        containerTitle: 'Research Journal',
                        doi: '10.0000/zotero.2026.1',
                    }],
            }),
        });
        assert.equal(zoteroImport.status, 201);
        assert.equal(zoteroImport.data.imported, 1);
        const duplicateZoteroImport = await api('/research/projects/proj_1/zotero/import', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({
                references: [{
                        itemKey: 'ZOTERO2',
                        refType: 'journal_article',
                        title: 'Duplicate Zotero Reference',
                        authors: ['A. Researcher'],
                        year: 2026,
                        doi: '10.0000/zotero.2026.1',
                    }],
            }),
        });
        assert.equal(duplicateZoteroImport.status, 201);
        assert.equal(duplicateZoteroImport.data.duplicates, 1);
        // Research project management and owner-controlled team membership
        const updateProject = await api('/research/projects/proj_1', {
            method: 'PATCH',
            token: studentToken,
            body: JSON.stringify({ description: 'Updated tenant isolation and citation research.' }),
        });
        assert.equal(updateProject.status, 200);
        const addMember = await api('/research/projects/proj_1/members', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({ membershipId: 'mem_lecturer_unn', role: 'CONTRIBUTOR' }),
        });
        assert.equal(addMember.status, 201);
        const changeMemberRole = await api('/research/projects/proj_1/members/mem_lecturer_unn', {
            method: 'PATCH',
            token: studentToken,
            body: JSON.stringify({ role: 'VIEWER' }),
        });
        assert.equal(changeMemberRole.status, 200);
        assert.equal(changeMemberRole.data.member.role, 'VIEWER');
        const editReference = await api('/research/projects/proj_1/references/ref_1', {
            method: 'PATCH',
            token: studentToken,
            body: JSON.stringify({
                title: 'A Framework for Verifiable Institutional Data Systems',
                volume: '12',
                issue: '3',
                pages: '45-70',
                url: 'https://example.org/verifiable-data',
            }),
        });
        assert.equal(editReference.status, 200);
        const editNote = await api('/research/projects/proj_1/notes/rnote_1', {
            method: 'PATCH',
            token: studentToken,
            body: JSON.stringify({
                title: 'Updated Thesis Outline',
                content: 'Updated private thesis findings.',
                isPrivate: true,
                expectedVersion: 1,
            }),
        });
        assert.equal(editNote.status, 200);
        assert.equal(editNote.data.note.title, 'Updated Thesis Outline');
        // Course Module: Material Upload + Text Extraction + Study Progress + Discussions
        const lecturerLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'lecturer@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        assert.equal(lecturerLogin.status, 200);
        const lecturerToken = lecturerLogin.data.accessToken;
        const uploadMat = await api('/lms/modules/mod_1/materials', {
            method: 'POST',
            token: lecturerToken,
            body: JSON.stringify({
                title: 'Accessibility & Read Aloud Overview',
                fileName: 'accessibility-overview.txt',
                mimeType: 'text/plain',
                contentBase64: Buffer.from('Web Speech API enables browser-native text to speech.\n\nStudents can adjust speed and pitch.', 'utf8').toString('base64'),
            }),
        });
        assert.equal(uploadMat.status, 201);
        const uploadedId = uploadMat.data.material.id;
        const readMat = await api(`/lms/materials/${uploadedId}`, { token: studentToken });
        assert.equal(readMat.status, 200);
        assert.match(readMat.data.material.extractedText, /Web Speech API/);
        const markStudied = await api(`/lms/materials/${uploadedId}/progress`, {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({ completed: true }),
        });
        assert.equal(markStudied.status, 200);
        assert.equal(markStudied.data.completed, true);
        const postDisc = await api('/lms/classes/cls_cs301_a/discussions', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({
                title: 'Question on SpeechSynthesis voices',
                body: 'Which voice works best on Chrome?',
                moduleId: 'mod_1',
            }),
        });
        assert.equal(postDisc.status, 201);
        const listDisc = await api('/lms/classes/cls_cs301_a/discussions', { token: studentToken });
        assert.equal(listDisc.status, 200);
        assert.ok(listDisc.data.items.length >= 2);
    }
    finally {
        await new Promise((resolve) => {
            server.closeAllConnections?.();
            server.close(() => resolve());
        });
    }
});
test('Learning Workspace: admin can create and allocate a class, then lecturer can manage it', async () => {
    const { server, api } = await startTestServer();
    try {
        const adminLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                email: 'admin@unn.edu',
                password: 'SchaidDemo2026!',
                institutionId: 'inst_unn',
            }),
        });
        assert.equal(adminLogin.status, 200);
        const adminToken = adminLogin.data.accessToken;
        const created = await api('/admin/classes', {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({
                courseId: 'crs_phy101',
                semesterId: 'sem_1',
                section: 'B',
                capacity: 30,
            }),
        });
        assert.equal(created.status, 201);
        const classId = created.data.classOffering.id;
        const allocated = await api(`/admin/classes/${classId}/allocate`, {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({ membershipId: 'mem_lecturer_unn' }),
        });
        assert.equal(allocated.status, 201);
        const lecturerLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                email: 'lecturer@unn.edu',
                password: 'SchaidDemo2026!',
                institutionId: 'inst_unn',
            }),
        });
        const lecturerToken = lecturerLogin.data.accessToken;
        const lecturerClasses = await api('/admin/classes', { token: lecturerToken });
        assert.equal(lecturerClasses.status, 200);
        assert.ok(lecturerClasses.data.items.some((item) => item.id === classId));
        const module = await api(`/lms/classes/${classId}/modules`, {
            method: 'POST',
            token: lecturerToken,
            body: JSON.stringify({ title: 'First lecture', weekNumber: 1, topics: ['Introduction'], status: 'PUBLISHED' }),
        });
        assert.equal(module.status, 201);
    }
    finally {
        await new Promise((resolve) => server.close(() => resolve()));
    }
});
test('Learning Workspace: private notes, quiz attempts, and assignment state remain owner scoped', async () => {
    const { server, api } = await startTestServer();
    try {
        const studentLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                email: 'student@unn.edu',
                password: 'SchaidDemo2026!',
                institutionId: 'inst_unn',
            }),
        });
        assert.equal(studentLogin.status, 200);
        const studentToken = studentLogin.data.accessToken;
        const createdNote = await api('/lms/classes/cls_cs301_a/notes', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({ title: 'Review notes', content: 'Initial content' }),
        });
        assert.equal(createdNote.status, 201);
        const noteId = createdNote.data.note.id;
        const updatedNote = await api(`/lms/notes/${noteId}`, {
            method: 'PATCH',
            token: studentToken,
            body: JSON.stringify({ title: 'Updated review', content: 'Updated content' }),
        });
        assert.equal(updatedNote.status, 200);
        assert.equal(updatedNote.data.note.title, 'Updated review');
        const deletedNote = await api(`/lms/notes/${noteId}`, {
            method: 'DELETE',
            token: studentToken,
        });
        assert.equal(deletedNote.status, 204);
        const startedQuiz = await api('/lms/quizzes/qz_1/attempts', {
            method: 'POST',
            token: studentToken,
        });
        assert.ok(startedQuiz.status === 200 || startedQuiz.status === 201);
        const attemptId = startedQuiz.data.attempt.id;
        const savedAnswers = await api(`/lms/attempts/${attemptId}/answers`, {
            method: 'PUT',
            token: studentToken,
            body: JSON.stringify({ answers: { qn_1: ['Linear'] } }),
        });
        assert.equal(savedAnswers.status, 200);
        const submittedQuiz = await api(`/lms/attempts/${attemptId}/submit`, {
            method: 'POST',
            token: studentToken,
        });
        assert.equal(submittedQuiz.status, 200);
        assert.equal(typeof submittedQuiz.data.attempt.score, 'number');
        const assignments = await api('/lms/classes/cls_cs301_a/assignments', {
            token: studentToken,
        });
        assert.equal(assignments.status, 200);
        assert.ok(Array.isArray(assignments.data.items));
    }
    finally {
        await new Promise((resolve) => server.close(() => resolve()));
    }
});
test('Text extraction layer: extracts TXT and literal PDF text cleanly', async () => {
    const txt = await extractTextFromDocument({
        buffer: Buffer.from('Hello Schaid\r\n\r\nLine two.', 'utf8'),
        fileName: 'notes.txt',
        mimeType: 'text/plain',
    });
    assert.equal(txt.format, 'txt');
    assert.equal(txt.wordCount, 4);
    assert.equal(txt.text, 'Hello Schaid\n\nLine two.');
    const fakePdf = Buffer.from('%PDF-1.4\nBT (Course Syllabus Overview) Tj ET\n', 'latin1');
    const pdf = await extractTextFromDocument({
        buffer: fakePdf,
        fileName: 'syllabus.pdf',
        mimeType: 'application/pdf',
    });
    assert.equal(pdf.format, 'pdf');
    assert.match(pdf.text, /Course Syllabus Overview/);
});
test('Domain geolocation: Haversine distance, geofence matching, and accuracy guard', () => {
    const samePoint = haversineDistanceMeters(6.8429, 7.3733, 6.8429, 7.3733);
    assert.equal(samePoint, 0);
    const nearby = haversineDistanceMeters(6.8429, 7.3733, 6.8435, 7.3740);
    assert.ok(nearby > 95 && nearby < 110, `expected ~102m, got ${nearby}`);
    const locations = [
        {
            id: 'loc_1',
            institutionId: 'inst_unn',
            name: 'Main Campus',
            code: 'MAIN',
            latitude: 6.8429,
            longitude: 7.3733,
            radiusMeters: 150,
            isDefault: true,
            active: true,
        },
    ];
    const inside = verifyAgainstAdminLocations({
        coords: { latitude: 6.8435, longitude: 7.3740, accuracyMeters: 20 },
        locations,
    });
    assert.equal(inside.status, 'VERIFIED');
    assert.equal(inside.withinGeofence, true);
    assert.equal(inside.matchedLocationId, 'loc_1');
    const outside = verifyAgainstAdminLocations({
        coords: { latitude: 5.6200, longitude: -0.2000, accuracyMeters: 15 },
        locations,
    });
    assert.equal(outside.status, 'UNVERIFIED');
    assert.equal(outside.withinGeofence, false);
    const poorAccuracy = verifyAgainstAdminLocations({
        coords: { latitude: 6.8429, longitude: 7.3733, accuracyMeters: 300 },
        locations,
        maxAccuracyMeters: 100,
        requireHighAccuracy: true,
    });
    assert.equal(poorAccuracy.status, 'UNVERIFIED');
    assert.match(poorAccuracy.reason, /GPS accuracy/);
    const missingCoords = verifyAgainstAdminLocations({
        coords: null,
        locations,
    });
    assert.equal(missingCoords.status, 'UNAVAILABLE');
});
test('API Acceptance: unified geolocation attendance for staff and students', async () => {
    const { server, api } = await startTestServer();
    try {
        const adminLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'admin@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        assert.equal(adminLogin.status, 200);
        const adminToken = adminLogin.data.accessToken;
        const lecturerLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'lecturer@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        const lecturerToken = lecturerLogin.data.accessToken;
        const studentLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'student@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        const studentToken = studentLogin.data.accessToken;
        // Admin creates a new geofence location
        const createLoc = await api('/attendance/locations', {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({
                name: 'Engineering Block',
                code: 'ENG',
                address: 'South Wing, Nsukka',
                latitude: 5.6050,
                longitude: -0.1880,
                radiusMeters: 100,
                isDefault: false,
            }),
        });
        assert.equal(createLoc.status, 201);
        const engId = createLoc.data.location.id;
        // Cross-tenant admin cannot modify UNN location
        const sbsSwitch = await api('/auth/switch-institution', {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({ institutionId: 'inst_sbs' }),
        });
        const sbsToken = sbsSwitch.data.accessToken;
        const crossTenantLoc = await api(`/attendance/locations/${engId}`, {
            method: 'PATCH',
            token: sbsToken,
            body: JSON.stringify({ radiusMeters: 500 }),
        });
        assert.equal(crossTenantLoc.status, 404);
        // Enable strict geofence enforcement for both staff and students
        const policyRes = await api('/attendance/settings', {
            method: 'PATCH',
            token: adminToken,
            body: JSON.stringify({
                enforceGeofenceForStaff: true,
                enforceGeofenceForStudents: true,
            }),
        });
        assert.equal(policyRes.status, 200);
        assert.equal(policyRes.data.policy.enforceGeofenceForStaff, true);
        // Lecturer cannot clock in from outside geofence
        const staffOutOfRange = await api('/attendance/staff/clock', {
            method: 'POST',
            token: lecturerToken,
            body: JSON.stringify({
                eventType: 'CLOCK_IN',
                latitude: 5.6500,
                longitude: -0.2500,
                accuracyMeters: 15,
            }),
        });
        assert.equal(staffOutOfRange.status, 403);
        assert.equal(staffOutOfRange.data.error.code, 'OUTSIDE_GEOFENCE');
        // Lecturer opens a geo-fenced class session bound to Engineering Block
        const openSession = await api('/attendance/sessions', {
            method: 'POST',
            token: lecturerToken,
            body: JSON.stringify({
                classId: 'cls_cs301_a',
                title: 'CS-301 Lab Geolocation Check',
                locationId: engId,
                lateGraceMinutes: 15,
            }),
        });
        assert.equal(openSession.status, 201);
        const sessionId = openSession.data.session.id;
        // Student blocked when checking in outside Engineering Block
        const stuBlocked = await api('/attendance/student/check-in', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({
                sessionId,
                latitude: 6.8429,
                longitude: 7.3733,
                accuracyMeters: 12,
            }),
        });
        assert.equal(stuBlocked.status, 403);
        assert.equal(stuBlocked.data.error.code, 'OUTSIDE_GEOFENCE');
        // Student succeeds inside Engineering Block
        const stuOk = await api('/attendance/student/check-in', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({
                sessionId,
                latitude: 5.6051,
                longitude: -0.1881,
                accuracyMeters: 10,
            }),
        });
        assert.equal(stuOk.status, 201);
        assert.equal(stuOk.data.verification.status, 'VERIFIED');
        assert.equal(stuOk.data.record.status, 'PRESENT');
        // Duplicate check-in is rejected
        const stuDup = await api('/attendance/student/check-in', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({
                sessionId,
                latitude: 5.6051,
                longitude: -0.1881,
                accuracyMeters: 10,
            }),
        });
        assert.equal(stuDup.status, 409);
        // Location in use cannot be deleted
        const delInUse = await api(`/attendance/locations/${engId}`, {
            method: 'DELETE',
            token: adminToken,
        });
        assert.equal(delInUse.status, 409);
        // Unified overview includes both staff and student rows for today
        const today = new Date().toISOString().slice(0, 10);
        const overview = await api(`/attendance/overview?date=${today}&subjectType=all`, { token: adminToken });
        assert.equal(overview.status, 200);
        assert.ok(overview.data.items.some((row) => row.subjectType === 'STAFF'));
        assert.ok(overview.data.items.some((row) => row.subjectType === 'STUDENT'));
        // Student submits an excuse request for session att_1 and admin approves it -> applies to session record
        const excuse = await api('/attendance/corrections', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({
                subjectType: 'STUDENT',
                sessionId: 'att_1',
                requestDate: '2026-12-12',
                correctionType: 'STUNNS',
                originalValue: 'PRESENT',
                requestedValue: 'EXCUSED',
                reason: 'Medical appointment note attached',
            }),
        });
        assert.equal(excuse.status, 201);
        const approveExcuse = await api(`/attendance/corrections/${excuse.data.correction.id}/approve`, {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({ reason: 'Approved medical excuse' }),
        });
        assert.equal(approveExcuse.status, 200);
        const sessionsAfter = await api('/attendance/sessions', { token: adminToken });
        const att1 = sessionsAfter.data.items.find((s) => s.id === 'att_1');
        assert.equal(att1.records.find((r) => r.studentId === 'mem_student_unn').status, 'EXCUSED');
        // CSV export returns text/csv header row
        const csv = await api(`/attendance/reports/export.csv?date=${today}&subjectType=all`, { token: adminToken });
        assert.equal(csv.status, 200);
        assert.match(String(csv.data), /^Date,Type,Name,ID\/Course/);
        const filteredCsv = await api(`/attendance/reports/export.csv?date=${today}&subjectType=all&search=DefinitivelyMissingMember`, { token: adminToken });
        assert.equal(filteredCsv.status, 200);
        assert.doesNotMatch(String(filteredCsv.data), /,STAFF,|,STUDENT,/);
    }
    finally {
        await new Promise((resolve) => {
            server.closeAllConnections?.();
            server.close(() => resolve());
        });
    }
});
test('API Acceptance: academic policy settings are admin-only, validated, tenant-scoped, and audited', async () => {
    const { server, store, api } = await startTestServer();
    try {
        const login = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'admin@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        const token = login.data.accessToken;
        const originalSbsPolicy = structuredClone(store.institutions.find((item) => item.id === 'inst_sbs').academicPolicy);
        const initial = await api('/institution/academic-settings', { token });
        assert.equal(initial.status, 200);
        assert.equal(initial.data.policy.minCredits, 15);
        assert.equal(initial.data.policy.maxCredits, 24);
        const updated = {
            ...initial.data.policy,
            minCredits: 12,
            maxCredits: 21,
            continuousAssessmentPercent: 40,
            gradeScale: [
                { grade: 'A', minimumScore: 80, gradePoint: 5 },
                { grade: 'B', minimumScore: 70, gradePoint: 4 },
                { grade: 'C', minimumScore: 60, gradePoint: 3 },
                { grade: 'D', minimumScore: 50, gradePoint: 2 },
                { grade: 'F', minimumScore: 0, gradePoint: 0 },
            ],
        };
        const save = await api('/institution/academic-settings', {
            method: 'PATCH',
            token,
            body: JSON.stringify(updated),
        });
        assert.equal(save.status, 200);
        assert.equal(save.data.policy.continuousAssessmentPercent, 40);
        assert.equal(store.institutions.find((item) => item.id === 'inst_unn').academicPolicy.maxCredits, 21);
        assert.deepEqual(store.institutions.find((item) => item.id === 'inst_sbs').academicPolicy, originalSbsPolicy);
        assert.equal(store.auditEntries[0].action, 'ACADEMIC_POLICY_UPDATED');
        const invalid = await api('/institution/academic-settings', {
            method: 'PATCH',
            token,
            body: JSON.stringify({ ...updated, minCredits: 30, maxCredits: 20 }),
        });
        assert.equal(invalid.status, 400);
        const studentLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'student@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        const forbidden = await api('/institution/academic-settings', {
            method: 'PATCH',
            token: studentLogin.data.accessToken,
            body: JSON.stringify(updated),
        });
        assert.equal(forbidden.status, 403);
    }
    finally {
        await new Promise((resolve) => {
            server.closeAllConnections?.();
            server.close(() => resolve());
        });
    }
});
test('API Acceptance: course registration enforces fee clearance, credit rules, and duplicate enrollment', async () => {
    const { server, store, api } = await startTestServer();
    try {
        const adminLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'admin@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        const adminToken = adminLogin.data.accessToken;
        const studentLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'student@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_unn' }),
        });
        const studentToken = studentLogin.data.accessToken;
        const policy = store.institutions.find((item) => item.id === 'inst_unn').academicPolicy;
        const policyUpdate = await api('/institution/academic-settings', {
            method: 'PATCH',
            token: adminToken,
            body: JSON.stringify({
                ...policy,
                minCredits: 3,
                registrationOpensAt: '2020-01-01T00:00:00.000Z',
                registrationClosesAt: '2099-12-31T23:59:59.999Z',
            }),
        });
        assert.equal(policyUpdate.status, 200);
        const feeBlock = await api('/admin/student-fee-accounts/mem_student_unn', {
            method: 'PATCH',
            token: adminToken,
            body: JSON.stringify({ sessionId: 'ses_2026', totalDue: 10000, amountPaid: 7000 }),
        });
        assert.equal(feeBlock.status, 200);
        const deniedByFees = await api('/student/courses/register', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({ classIds: ['cls_phy101_a'] }),
        });
        assert.equal(deniedByFees.status, 403);
        const feeUpdate = await api('/admin/student-fee-accounts/mem_student_unn', {
            method: 'PATCH',
            token: adminToken,
            body: JSON.stringify({ sessionId: 'ses_2026', totalDue: 7000, amountPaid: 7000 }),
        });
        assert.equal(feeUpdate.status, 200);
        const available = await api('/student/courses/available', { token: studentToken });
        assert.equal(available.status, 200);
        assert.equal(available.data.items.find((item) => item.classId === 'cls_phy101_a').eligible, true);
        const registered = await api('/student/courses/register', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({ classIds: ['cls_phy101_a'] }),
        });
        assert.equal(registered.status, 201);
        assert.equal(registered.data.registrations.length, 1);
        assert.equal(registered.data.totalCredits, 6);
        const duplicate = await api('/student/courses/register', {
            method: 'POST',
            token: studentToken,
            body: JSON.stringify({ classIds: ['cls_phy101_a'] }),
        });
        assert.equal(duplicate.status, 409);
        const otherTenantLogin = await api('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: 'admin@unn.edu', password: 'SchaidDemo2026!', institutionId: 'inst_sbs' }),
        });
        const otherTenantPolicy = await api('/institution/academic-settings', { token: otherTenantLogin.data.accessToken });
        assert.equal(otherTenantPolicy.status, 200);
        assert.equal(otherTenantPolicy.data.policy.minCredits, 15);
    }
    finally {
        await new Promise((resolve) => {
            server.closeAllConnections?.();
            server.close(() => resolve());
        });
    }
});
test('API Acceptance: grade sheets lock on submission and release only after configured approvals', async () => {
    const { server, api } = await startTestServer();
    try {
        const loginAs = async (email, institutionId = 'inst_unn') => {
            const login = await api('/auth/login', {
                method: 'POST',
                body: JSON.stringify({ email, password: 'SchaidDemo2026!', institutionId }),
            });
            assert.equal(login.status, 200);
            return login.data.accessToken;
        };
        const adminToken = await loginAs('admin@unn.edu');
        const lecturerToken = await loginAs('lecturer@unn.edu');
        const studentToken = await loginAs('student@unn.edu');
        const submit = await api('/teach/classes/cls_cs301_a/finalize-grades', {
            method: 'POST',
            token: lecturerToken,
            body: JSON.stringify({}),
        });
        assert.equal(submit.status, 200);
        assert.equal(submit.data.workflowStatus, 'SUBMITTED');
        const hidden = await api('/student/results', { token: studentToken });
        assert.equal(hidden.status, 200);
        assert.equal(hidden.data.items.length, 0);
        const locked = await api('/teach/components/cmp_1/scores', {
            method: 'PUT',
            token: lecturerToken,
            body: JSON.stringify({ studentId: 'mem_student_unn', numericScore: 15, status: 'DRAFT' }),
        });
        assert.equal(locked.status, 409);
        const hodApproved = await api('/admin/classes/cls_cs301_a/grades/hod-approve', {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({}),
        });
        assert.equal(hodApproved.status, 200);
        assert.equal(hodApproved.data.gradeSheet.workflowStatus, 'HOD_APPROVED');
        const stillHidden = await api('/student/results', { token: studentToken });
        assert.equal(stillHidden.data.items.length, 0);
        const senateApproved = await api('/admin/classes/cls_cs301_a/grades/senate-approve', {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({}),
        });
        assert.equal(senateApproved.status, 200);
        const published = await api('/student/results', { token: studentToken });
        assert.equal(published.data.items.length, 1);
        assert.equal(published.data.items[0].grade, 'C');
        assert.equal(published.data.items[0].gradePoint, 2);
        const requested = await api('/teach/scores/gs_1/amendment-requests', {
            method: 'POST',
            token: lecturerToken,
            body: JSON.stringify({ newScore: 20, reason: 'Verified scoring transcription error' }),
        });
        assert.equal(requested.status, 201);
        const approved = await api(`/admin/grade-amendments/${requested.data.amendment.id}/approve`, {
            method: 'POST',
            token: adminToken,
            body: JSON.stringify({ reason: 'Source script confirms the corrected score' }),
        });
        assert.equal(approved.status, 200);
        const amended = await api('/student/results', { token: studentToken });
        assert.equal(amended.data.items[0].grade, 'B');
        assert.equal(amended.data.items[0].gradePoint, 3);
    }
    finally {
        await new Promise((resolve) => {
            server.closeAllConnections?.();
            server.close(() => resolve());
        });
    }
});
