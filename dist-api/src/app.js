import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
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
        const frontendPath = resolve(process.cwd(), 'dist');
        app.use(express.static(frontendPath));
        app.use((request, response, next) => {
            if (request.method !== 'GET' ||
                request.path === '/api' ||
                request.path.startsWith('/api/')) {
                next();
                return;
            }
            response.sendFile(resolve(frontendPath, 'index.html'), (error) => {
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
