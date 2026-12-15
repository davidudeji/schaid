import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
import { prisma } from './prisma.js';
import { ApiError, errorHandler, notFound } from './errors.js';
import { requireAuth, requireInstitution, requirePermission } from './auth.js';
const app = express();
const port = Number(process.env.PORT ?? 3001);
const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use((request, _response, next) => {
    const requestId = request.headers['x-request-id']?.toString() || randomUUID();
    request.headers['x-request-id'] = requestId;
    next();
});
app.get('/api/v1/health', (_request, response) => {
    response.json({ status: 'ok', service: 'schaid-api' });
});
app.get('/api/v1/ready', async (_request, response) => {
    try {
        await prisma.$queryRaw `SELECT 1`;
        response.json({ status: 'ready', database: 'ok' });
    }
    catch {
        response.status(503).json({
            error: {
                code: 'NOT_READY',
                message: 'A required dependency is unavailable.',
                details: [],
                requestId: randomUUID(),
            },
        });
    }
});
const institutionSchema = z.object({
    name: z.string().trim().min(1).max(160),
    shortCode: z.string().trim().min(1).max(12).regex(/^[A-Z0-9-]+$/),
    country: z.string().trim().min(1).max(80),
    timeZone: z.string().trim().min(1).default('UTC'),
    firstAdministratorEmail: z.email().max(254),
});
app.post('/api/v1/platform/institutions', requireAuth, requirePermission('institution.manage'), async (request, response, next) => {
    try {
        const input = institutionSchema.parse(request.body);
        const institution = await prisma.institution.create({
            data: {
                name: input.name,
                shortCode: input.shortCode,
                country: input.country,
                timeZone: input.timeZone,
                status: 'PENDING',
                auditEntries: {
                    create: {
                        actorId: request.auth?.userId,
                        action: 'INSTITUTION_CREATED',
                        entityType: 'Institution',
                        entityId: 'pending',
                        requestId: request.headers['x-request-id']?.toString() || randomUUID(),
                        summary: { name: input.name, shortCode: input.shortCode },
                    },
                },
            },
        });
        await prisma.auditEntry.updateMany({
            where: { institutionId: institution.id, entityId: 'pending' },
            data: { entityId: institution.id },
        });
        response.status(201).json({ institution });
    }
    catch (error) {
        if (error instanceof PrismaClientKnownRequestError && error.code === 'P2002') {
            next(new ApiError(409, 'CONFLICT', 'The institution short code is already in use.'));
            return;
        }
        next(error);
    }
});
app.get('/api/v1/platform/institutions', requireAuth, requirePermission('institution.read'), async (_request, response) => {
    const institutions = await prisma.institution.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
            id: true,
            name: true,
            shortCode: true,
            country: true,
            timeZone: true,
            status: true,
            createdAt: true,
        },
    });
    response.json({ items: institutions, page: { defaultSize: 25, size: institutions.length } });
});
app.get('/api/v1/audit-logs', requireAuth, requireInstitution, requirePermission('audit.read'), async (request, response) => {
    const institutionId = request.auth?.institutionId;
    if (!institutionId) {
        throw new ApiError(400, 'TENANT_REQUIRED', 'Select an active institution before this request.');
    }
    const query = z.object({
        limit: z.coerce.number().int().min(1).max(100).default(25),
        cursor: z.string().optional(),
    }).parse(request.query);
    const entries = await prisma.auditEntry.findMany({
        where: { institutionId },
        take: query.limit + 1,
        ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
        orderBy: { createdAt: 'desc' },
    });
    const nextCursor = entries.length > query.limit ? entries[query.limit].id : null;
    response.json({ items: entries.slice(0, query.limit), nextCursor });
});
app.get('/api/v1/memberships', requireAuth, requireInstitution, async (request, response) => {
    const institutionId = request.auth?.institutionId;
    const userId = request.auth?.userId;
    const membership = await prisma.membership.findUnique({
        where: { institutionId_userId: { institutionId: institutionId, userId: userId } },
        include: { roles: { include: { role: true } }, institution: true },
    });
    if (!membership) {
        throw notFound(request.headers['x-request-id']?.toString() || randomUUID());
    }
    response.json({
        membership: {
            id: membership.id,
            status: membership.status,
            institution: membership.institution,
            roles: membership.roles.map((assignment) => assignment.role),
        },
    });
});
app.use((_request, _response, next) => {
    next(notFound(randomUUID()));
});
app.use(errorHandler);
app.listen(port, () => {
    console.log(`Schaid API listening on http://localhost:${port}`);
});
