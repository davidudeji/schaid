import { randomUUID } from 'node:crypto';
import { hashPassword, hashToken } from './domain/security.js';
export const ROLE_PERMISSIONS = {
    super_admin: ['institution.read', 'institution.manage'],
    school_admin: [
        'institution.read',
        'institution.settings',
        'user.invite',
        'membership.read',
        'membership.manage',
        'role.assign',
        'audit.read',
        'academic.manage',
        'calendar.manage',
        'calendar.override',
        'teach.override',
        'research.supervisor.assign',
        'research.metadata.read',
        'file.read',
        'file.write',
    ],
    department_admin: [
        'institution.read',
        'membership.read',
        'academic.manage',
        'calendar.manage',
        'teach.override',
        'file.read',
        'file.write',
    ],
    lecturer: [
        'institution.read',
        'calendar.read',
        'calendar.availability',
        'lms.manage',
        'teach.manage',
        'research.create',
        'file.read',
        'file.write',
    ],
    student: [
        'institution.read',
        'calendar.read',
        'lms.learn',
        'teach.view_own',
        'research.create',
        'file.read',
        'file.write',
    ],
    research_supervisor: [
        'institution.read',
        'calendar.read',
        'calendar.availability',
        'research.supervise',
        'file.read',
    ],
    researcher: [
        'institution.read',
        'calendar.read',
        'research.create',
        'file.read',
        'file.write',
    ],
};
export function getPermissionsForRoles(roleKeys) {
    const set = new Set();
    for (const key of roleKeys) {
        for (const perm of ROLE_PERMISSIONS[key] ?? []) {
            set.add(perm);
        }
    }
    return Array.from(set);
}
export function createSeededStore() {
    const demoPassHash = hashPassword('SchaidDemo2026!');
    const instAtu = {
        id: 'inst_atu',
        name: 'Accra Technical University',
        shortCode: 'ATU',
        country: 'Ghana',
        timeZone: 'Africa/Accra',
        status: 'ACTIVE',
        absentPolicy: 'ZERO',
        createdAt: '2026-09-01T08:00:00.000Z',
    };
    const instSbs = {
        id: 'inst_sbs',
        name: 'Schaid Business School',
        shortCode: 'SBS',
        country: 'Ghana',
        timeZone: 'Africa/Accra',
        status: 'ACTIVE',
        absentPolicy: 'UNRESOLVED',
        createdAt: '2026-09-02T08:00:00.000Z',
    };
    const users = [
        {
            id: 'usr_super',
            email: 'super@schaid.org',
            name: 'Platform Operator',
            timeZone: 'UTC',
            isPlatformAdmin: true,
            passwordHash: demoPassHash,
            failedLoginCount: 0,
        },
        {
            id: 'usr_admin',
            email: 'admin@atu.edu',
            name: 'Dr. Amara Osei',
            timeZone: 'Africa/Accra',
            isPlatformAdmin: false,
            passwordHash: demoPassHash,
            failedLoginCount: 0,
        },
        {
            id: 'usr_lecturer',
            email: 'lecturer@atu.edu',
            name: 'Prof. Kweku Mensah',
            timeZone: 'Africa/Accra',
            isPlatformAdmin: false,
            passwordHash: demoPassHash,
            failedLoginCount: 0,
        },
        {
            id: 'usr_student',
            email: 'student@atu.edu',
            name: 'Zara Ibrahim',
            timeZone: 'Africa/Accra',
            isPlatformAdmin: false,
            passwordHash: demoPassHash,
            failedLoginCount: 0,
        },
    ];
    const memberships = [
        {
            id: 'mem_admin_atu',
            institutionId: 'inst_atu',
            userId: 'usr_admin',
            status: 'ACTIVE',
            roleKeys: ['school_admin'],
            joinedAt: '2026-09-01T08:00:00.000Z',
        },
        {
            id: 'mem_admin_sbs',
            institutionId: 'inst_sbs',
            userId: 'usr_admin',
            status: 'ACTIVE',
            roleKeys: ['school_admin'],
            joinedAt: '2026-09-02T08:00:00.000Z',
        },
        {
            id: 'mem_lecturer_atu',
            institutionId: 'inst_atu',
            userId: 'usr_lecturer',
            status: 'ACTIVE',
            roleKeys: ['lecturer', 'research_supervisor', 'researcher'],
            joinedAt: '2026-09-01T09:00:00.000Z',
        },
        {
            id: 'mem_student_atu',
            institutionId: 'inst_atu',
            userId: 'usr_student',
            status: 'ACTIVE',
            roleKeys: ['student', 'researcher'],
            joinedAt: '2026-09-01T10:00:00.000Z',
        },
    ];
    const store = {
        users,
        institutions: [instAtu, instSbs],
        memberships,
        invitations: [
            {
                id: 'inv_demo',
                institutionId: 'inst_atu',
                email: 'new.lecturer@atu.edu',
                tokenHash: hashToken('demo-invite-token'),
                roleKeys: ['lecturer'],
                expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
            },
        ],
        passwordResets: [],
        refreshSessions: [],
        auditEntries: [
            {
                id: 'aud_1',
                institutionId: 'inst_atu',
                actorId: 'usr_admin',
                action: 'INSTITUTION_CREATED',
                entityType: 'Institution',
                entityId: 'inst_atu',
                requestId: randomUUID(),
                summary: { name: 'Accra Technical University', shortCode: 'ATU' },
                createdAt: '2026-09-01T08:00:00.000Z',
            },
        ],
        notifications: [
            {
                id: 'not_1',
                institutionId: 'inst_atu',
                userId: 'usr_student',
                category: 'assignment',
                title: 'Assignment published: Institutional Systems Essay',
                body: 'Due on 2026-12-20T23:59:00Z in CS-301.',
                createdAt: '2026-12-10T09:00:00.000Z',
            },
        ],
        outboxJobs: [],
        files: [],
        sessions: [
            {
                id: 'ses_2026',
                institutionId: 'inst_atu',
                name: '2026/2027',
                startDate: '2026-09-01',
                endDate: '2027-08-31',
                status: 'ACTIVE',
            },
        ],
        semesters: [
            {
                id: 'sem_1',
                institutionId: 'inst_atu',
                sessionId: 'ses_2026',
                name: 'Semester 1',
                startDate: '2026-09-01',
                endDate: '2027-01-31',
                status: 'ACTIVE',
            },
        ],
        faculties: [
            { id: 'fac_sci', institutionId: 'inst_atu', name: 'Faculty of Applied Sciences', code: 'FAS' },
        ],
        departments: [
            { id: 'dept_cs', institutionId: 'inst_atu', facultyId: 'fac_sci', name: 'Computer Science', code: 'CS' },
            { id: 'dept_phys', institutionId: 'inst_atu', facultyId: 'fac_sci', name: 'Physics', code: 'PHY' },
        ],
        programs: [
            { id: 'prog_bsc_cs', institutionId: 'inst_atu', departmentId: 'dept_cs', name: 'BSc Computer Science', code: 'BSC-CS' },
        ],
        courses: [
            { id: 'crs_cs301', institutionId: 'inst_atu', departmentId: 'dept_cs', code: 'CS-301', title: 'Distributed Institutional Systems', credits: 3 },
            { id: 'crs_phy101', institutionId: 'inst_atu', departmentId: 'dept_phys', code: 'PHY-101', title: 'Mechanics & Thermodynamics', credits: 3 },
        ],
        classes: [
            { id: 'cls_cs301_a', institutionId: 'inst_atu', courseId: 'crs_cs301', semesterId: 'sem_1', section: 'A', capacity: 40, status: 'RUNNING' },
            { id: 'cls_phy101_a', institutionId: 'inst_atu', courseId: 'crs_phy101', semesterId: 'sem_1', section: 'A', capacity: 35, status: 'RUNNING' },
        ],
        allocations: [
            { id: 'alc_1', institutionId: 'inst_atu', classId: 'cls_cs301_a', membershipId: 'mem_lecturer_atu' },
        ],
        enrollments: [
            { id: 'enr_1', institutionId: 'inst_atu', classId: 'cls_cs301_a', membershipId: 'mem_student_atu', status: 'ENROLLED', enrolledAt: '2026-09-05T10:00:00.000Z' },
        ],
        timetableSlots: [
            {
                id: 'tt_1',
                institutionId: 'inst_atu',
                classId: 'cls_cs301_a',
                lecturerId: 'mem_lecturer_atu',
                room: 'LT-101',
                dayOfWeek: 1,
                startTimeLocal: '10:00',
                endTimeLocal: '12:00',
                timeZone: 'Africa/Accra',
            },
        ],
        calendarEvents: [
            {
                id: 'cal_1',
                institutionId: 'inst_atu',
                sourceType: 'ASSIGNMENT',
                sourceId: 'asg_1',
                title: 'Deadline: Institutional Systems Essay',
                eventType: 'DEADLINE',
                startAt: '2026-12-20T23:59:00.000Z',
                endAt: '2026-12-20T23:59:00.000Z',
                isPrivate: false,
            },
        ],
        availabilitySlots: [
            { id: 'avl_1', institutionId: 'inst_atu', membershipId: 'mem_lecturer_atu', dayOfWeek: 3, startTime: '14:00', endTime: '16:00' },
        ],
        appointments: [],
        modules: [
            { id: 'mod_1', institutionId: 'inst_atu', classId: 'cls_cs301_a', title: 'Module 1: Tenancy & Isolation', sortOrder: 1, status: 'PUBLISHED' },
        ],
        lessons: [
            { id: 'les_1', institutionId: 'inst_atu', moduleId: 'mod_1', title: 'Composite Keys & Data Boundaries', body: 'Every tenant row carries institution_id and composite parent references.', status: 'PUBLISHED', sortOrder: 1 },
            { id: 'les_2', institutionId: 'inst_atu', moduleId: 'mod_1', title: 'Draft: Advanced Replication', body: 'Not yet ready for students.', status: 'DRAFT', sortOrder: 2 },
        ],
        lessonProgress: [],
        assignments: [
            {
                id: 'asg_1',
                institutionId: 'inst_atu',
                classId: 'cls_cs301_a',
                title: 'Institutional Systems Essay',
                instructions: 'Analyze tenant isolation strategies in 1,000 words.',
                maxScore: 20,
                deadlineAt: '2026-12-20T23:59:00.000Z',
                allowLateWork: true,
                status: 'PUBLISHED',
            },
        ],
        submissions: [],
        quizzes: [
            {
                id: 'qz_1',
                institutionId: 'inst_atu',
                classId: 'cls_cs301_a',
                title: 'Week 1 Tenancy Check',
                timeLimitMin: 15,
                maxAttempts: 2,
                opensAt: '2026-12-01T00:00:00.000Z',
                closesAt: '2027-01-30T23:59:00.000Z',
                status: 'PUBLISHED',
                questions: [
                    {
                        id: 'q1',
                        questionType: 'single_choice',
                        prompt: 'Which HTTP status should a cross-tenant resource lookup return?',
                        options: ['200', '404', '500'],
                        correctAnswers: ['404'],
                        points: 10,
                    },
                ],
            },
        ],
        quizAttempts: [],
        studentNotes: [],
        announcements: [
            {
                id: 'ann_1',
                institutionId: 'inst_atu',
                classId: 'cls_cs301_a',
                authorId: 'usr_lecturer',
                title: 'Welcome to CS-301',
                body: 'Please review Module 1 before Friday.',
                pinned: true,
                createdAt: '2026-09-05T08:00:00.000Z',
            },
        ],
        attendanceSessions: [
            {
                id: 'att_1',
                institutionId: 'inst_atu',
                classId: 'cls_cs301_a',
                sessionDate: '2026-12-12T10:00:00.000Z',
                recordedById: 'usr_lecturer',
                createdAt: '2026-12-12T10:00:00.000Z',
                records: [{ studentId: 'mem_student_atu', status: 'PRESENT' }],
            },
        ],
        assessmentComponents: [
            { id: 'cmp_1', institutionId: 'inst_atu', classId: 'cls_cs301_a', name: 'Coursework', maxScore: 20, weightPercent: 30 },
            { id: 'cmp_2', institutionId: 'inst_atu', classId: 'cls_cs301_a', name: 'Final Exam', maxScore: 100, weightPercent: 70 },
        ],
        gradeScores: [
            { id: 'gs_1', institutionId: 'inst_atu', componentId: 'cmp_1', studentId: 'mem_student_atu', marker: 'NUMERIC', numericScore: 12, feedback: 'Clear isolation analysis.', status: 'PUBLISHED' },
            { id: 'gs_2', institutionId: 'inst_atu', componentId: 'cmp_2', studentId: 'mem_student_atu', marker: 'NUMERIC', numericScore: 70, feedback: 'Solid exam performance.', status: 'PUBLISHED' },
        ],
        researchProjects: [
            {
                id: 'proj_1',
                institutionId: 'inst_atu',
                title: 'Verifiable Institutional Data Systems',
                description: 'Investigating tenant isolation and reproducible citation pipelines.',
                status: 'ACTIVE',
                members: [{ membershipId: 'mem_student_atu', role: 'OWNER' }],
                supervisors: [{ membershipId: 'mem_lecturer_atu', startsAt: '2026-09-01T00:00:00.000Z', endsAt: '2027-06-30T23:59:59.000Z' }],
                milestones: [
                    { id: 'ms_1', title: 'Literature verification', dueDate: '2026-12-30T23:59:00.000Z', status: 'IN_PROGRESS' },
                ],
                tasks: [
                    { id: 'tsk_1', milestoneId: 'ms_1', assigneeId: 'mem_student_atu', title: 'Verify 5 core citations', status: 'OPEN' },
                ],
                papers: [],
                notes: [
                    {
                        id: 'rnote_1',
                        authorId: 'usr_student',
                        title: 'Private Thesis Outline',
                        content: 'Only visible to Zara Ibrahim.',
                        isPrivate: true,
                        version: 1,
                        updatedAt: '2026-12-10T10:00:00.000Z',
                    },
                ],
                references: [
                    {
                        id: 'ref_1',
                        refType: 'journal_article',
                        title: 'A Framework for Verifiable Institutional Data',
                        authors: ['K. Mensah', 'A. Osei'],
                        year: 2025,
                        containerTitle: 'Journal of Institutional Systems',
                        volume: '12',
                        issue: '2',
                        pages: '45-62',
                        doi: '10.0000/schaid.2025.1',
                        verificationState: 'CONFIRMED',
                    },
                ],
            },
        ],
    };
    return store;
}
