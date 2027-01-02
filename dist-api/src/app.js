import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { errorHandler, notFound } from './errors.js';
import { createSeededStore } from './store.js';
import { createAuthRouter } from './routes/auth.js';
import { createAdminRouter } from './routes/admin.js';
import { createLmsTeachRouter } from './routes/lmsTeach.js';
import { createResearchRouter } from './routes/research.js';
import { createHrAttendanceRouter } from './routes/hrAttendance.js';
import { createAttendanceRouter } from './routes/attendance.js';
import { createPersonalTasksRouter } from './routes/personalTasks.js';
import { createAcademicRouter } from './routes/academic.js';
import { createManualAttendanceRouter } from './routes/manualAttendance.js';
export function createApp(store = createSeededStore()) {
    const app = express();
    const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
    const lmsSnapshotPath = process.env.SCHAID_LMS_STORE_PATH
        ?? resolvePath(process.cwd(), '.data', 'learning-workspace.json');
    const lmsSnapshotKeys = [
        'courses',
        'classes',
        'allocations',
        'enrollments',
        'semesters',
        'modules',
        'lessons',
        'lessonProgress',
        'materials',
        'materialProgress',
        'cognitiveRoadmaps',
        'discussions',
        'assignments',
        'submissions',
        'quizzes',
        'quizAttempts',
        'studentNotes',
        'announcements',
    ];
    if (process.env.NODE_ENV !== 'test') {
        try {
            const snapshot = JSON.parse(readFileSync(lmsSnapshotPath, 'utf8'));
            for (const key of lmsSnapshotKeys) {
                if (Array.isArray(snapshot[key])) {
                    store[key] = snapshot[key];
                }
            }
        }
        catch (error) {
            if (error.code !== 'ENOENT') {
                console.error('Unable to restore Learning Workspace state', error);
            }
        }
    }
    app.disable('x-powered-by');
    app.use(helmet());
    app.use(cors({ origin: corsOrigin, credentials: true }));
    app.use(cookieParser());
    app.use(express.json({ limit: '10mb' }));
    app.use((request, _response, next) => {
        const requestId = request.headers['x-request-id']?.toString() || randomUUID();
        request.headers['x-request-id'] = requestId;
        next();
    });
    app.get('/api/v1/health', (_request, response) => {
        response.json({ status: 'ok', service: 'schaid-api' });
    });
    app.get('/api/v1/ready', (_request, response) => {
        response.json({ status: 'ready', store: 'ok', institutions: store.institutions.length });
    });
    app.use('/api/v1', (request, response, next) => {
        const mutatesLms = request.path.startsWith('/lms/') ||
            request.path.startsWith('/admin/classes') ||
            request.path.startsWith('/admin/courses') ||
            request.path.startsWith('/student/assignments/') ||
            request.path.startsWith('/lecturer/courses/');
        if (!mutatesLms || request.method === 'GET' || process.env.NODE_ENV === 'test') {
            next();
            return;
        }
        response.on('finish', () => {
            if (response.statusCode < 200 || response.statusCode >= 300)
                return;
            try {
                const snapshot = Object.fromEntries(lmsSnapshotKeys.map((key) => [key, store[key] ?? []]));
                mkdirSync(dirname(lmsSnapshotPath), { recursive: true });
                writeFileSync(lmsSnapshotPath, JSON.stringify(snapshot, null, 2), 'utf8');
            }
            catch (error) {
                console.error('Unable to persist Learning Workspace state', error);
            }
        });
        next();
    });
    app.use('/api/v1', createAuthRouter(store));
    app.use('/api/v1', createAdminRouter(store));
    app.use('/api/v1', createLmsTeachRouter(store));
    app.use('/api/v1', createResearchRouter(store));
    app.use('/api/v1', createHrAttendanceRouter(store));
    app.use('/api/v1', createAttendanceRouter(store));
    app.use('/api/v1', createPersonalTasksRouter(store));
    app.use('/api/v1', createAcademicRouter(store));
    app.use('/api/v1', createManualAttendanceRouter(store));
    if (process.env.NODE_ENV === 'production') {
        const frontendPath = resolvePath(process.cwd(), 'dist');
        app.use(express.static(frontendPath));
        app.use((request, response, next) => {
            if (request.method !== 'GET' ||
                request.path === '/api' ||
                request.path.startsWith('/api/')) {
                next();
                return;
            }
            response.sendFile(resolvePath(frontendPath, 'index.html'), (error) => {
                if (error)
                    next(error);
            });
        });
    }
    app.use((request, _response, next) => {
        next(notFound(request.headers['x-request-id']?.toString() || randomUUID()));
    });
    app.use(errorHandler);
    return { app, store };
}
