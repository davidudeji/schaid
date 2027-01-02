import { Router } from 'express';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { ApiError, notFound } from '../errors.js';
import { getRequestId, pushNotification, recordAudit, requireAnyPerm, requireAuthMiddleware, requirePerm, requireTenant, } from '../context.js';
import { computeClassStatistics, computeFinalGrade, validateComponentWeights, validateScoreRange, } from '../domain/rules.js';
import { gradeForScore } from '../domain/academicPolicy.js';
import { neutralizeCsvCell } from '../domain/security.js';
import { extractTextFromDocument } from '../domain/textExtractor.js';
import { buildDailyPlan } from '../services/paceEngine.js';
import { initNewFsrsCard, reviewFsrsCard } from '../services/fsrsService.js';
export function createLmsTeachRouter(store) {
    const router = Router();
    const requireAuth = requireAuthMiddleware(store);
    function assertClassAccess(request, classId, mode) {
        const { institutionId, membershipId, roleKeys } = request.appAuth;
        const cls = store.classes.find((c) => c.id === classId && c.institutionId === institutionId);
        if (!cls) {
            throw notFound(getRequestId(request));
        }
        const isAdmin = roleKeys.includes('school_admin') || roleKeys.includes('department_admin');
        if (isAdmin)
            return cls;
        if (mode === 'teach') {
            const allocated = store.allocations.some((a) => a.classId === cls.id && a.membershipId === membershipId);
            if (!allocated) {
                throw notFound(getRequestId(request));
            }
            return cls;
        }
        const allocated = store.allocations.some((a) => a.classId === cls.id && a.membershipId === membershipId);
        const enrolled = store.enrollments.some((e) => e.classId === cls.id && e.membershipId === membershipId && e.status === 'ENROLLED');
        if (!allocated && !enrolled) {
            throw notFound(getRequestId(request));
        }
        return cls;
    }
    // Modules & Lessons (LMS-001..003, AC-LMS-001, AC-LMS-002)
    router.get('/lms/classes/:classId/modules', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'learn');
            const isLecturerOrAdmin = request.appAuth.permissions.includes('lms.manage') ||
                request.appAuth.roleKeys.includes('school_admin');
            const modules = store.modules
                .filter((m) => m.classId === cls.id && (isLecturerOrAdmin || m.status === 'PUBLISHED'))
                .map((m) => ({
                ...m,
                lessons: store.lessons.filter((l) => l.moduleId === m.id && (isLecturerOrAdmin || l.status === 'PUBLISHED')),
            }));
            response.json({ items: modules });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/lms/lessons/:id', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const lesson = store.lessons.find((l) => l.id === request.params.id && l.institutionId === institutionId);
            if (!lesson)
                throw notFound(getRequestId(request));
            const mod = store.modules.find((m) => m.id === lesson.moduleId);
            if (!mod)
                throw notFound(getRequestId(request));
            assertClassAccess(request, mod.classId, 'learn');
            const isLecturerOrAdmin = request.appAuth.permissions.includes('lms.manage') ||
                request.appAuth.roleKeys.includes('school_admin');
            if (!isLecturerOrAdmin && lesson.status !== 'PUBLISHED') {
                throw notFound(getRequestId(request));
            }
            response.json({ lesson });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/classes/:classId/modules', requireAuth, requireTenant, requirePerm('lms.manage'), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'teach');
            const input = z.object({
                title: z.string().trim().min(1),
                weekNumber: z.number().int().min(1).max(52).optional(),
                topics: z.array(z.string().trim().min(1)).optional(),
                status: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
            }).parse(request.body);
            const mod = {
                id: `mod_${randomUUID().slice(0, 8)}`,
                institutionId: cls.institutionId,
                classId: cls.id,
                title: input.title,
                weekNumber: input.weekNumber,
                topics: input.topics ?? [],
                sortOrder: store.modules.filter((m) => m.classId === cls.id).length + 1,
                status: input.status,
            };
            store.modules.push(mod);
            response.status(201).json({ module: mod });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/lms/modules/:moduleId', requireAuth, requireTenant, requirePerm('lms.manage'), (request, response, next) => {
        try {
            const mod = store.modules.find((m) => m.id === request.params.moduleId && m.institutionId === request.appAuth.institutionId);
            if (!mod)
                throw notFound(getRequestId(request));
            assertClassAccess(request, mod.classId, 'teach');
            const input = z.object({
                title: z.string().trim().min(1).optional(),
                weekNumber: z.number().int().min(1).max(52).optional(),
                topics: z.array(z.string().trim().min(1)).optional(),
                status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
            }).parse(request.body);
            if (input.title !== undefined)
                mod.title = input.title;
            if (input.weekNumber !== undefined)
                mod.weekNumber = input.weekNumber;
            if (input.topics !== undefined)
                mod.topics = input.topics;
            if (input.status !== undefined)
                mod.status = input.status;
            response.json({ module: mod });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/lms/modules/:moduleId', requireAuth, requireTenant, requirePerm('lms.manage'), (request, response, next) => {
        try {
            const mod = store.modules.find((m) => m.id === request.params.moduleId && m.institutionId === request.appAuth.institutionId);
            if (!mod)
                throw notFound(getRequestId(request));
            assertClassAccess(request, mod.classId, 'teach');
            const lessonIds = new Set(store.lessons.filter((l) => l.moduleId === mod.id).map((l) => l.id));
            store.lessons = store.lessons.filter((l) => l.moduleId !== mod.id);
            store.lessonProgress = store.lessonProgress.filter((p) => !lessonIds.has(p.lessonId));
            store.materials = store.materials.filter((m) => m.moduleId !== mod.id);
            store.modules = store.modules.filter((m) => m.id !== mod.id);
            response.status(204).send();
        }
        catch (error) {
            next(error);
        }
    });
    // Learning Material Repository & Text Extraction for Read Aloud
    router.get('/lms/classes/:classId/materials', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'learn');
            const isLecturerOrAdmin = request.appAuth.permissions.includes('lms.manage') ||
                request.appAuth.roleKeys.includes('school_admin');
            const publishedModuleIds = new Set(store.modules.filter((m) => m.classId === cls.id && (isLecturerOrAdmin || m.status === 'PUBLISHED')).map((m) => m.id));
            const membershipId = request.appAuth.membershipId;
            const items = store.materials
                .filter((mat) => mat.classId === cls.id && publishedModuleIds.has(mat.moduleId))
                .map((mat) => ({
                ...mat,
                completed: membershipId
                    ? store.materialProgress.some((p) => p.materialId === mat.id && p.membershipId === membershipId)
                    : false,
            }));
            response.json({ items });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/lms/materials/:id', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const material = store.materials.find((m) => m.id === request.params.id && m.institutionId === institutionId);
            if (!material)
                throw notFound(getRequestId(request));
            assertClassAccess(request, material.classId, 'learn');
            const membershipId = request.appAuth.membershipId;
            const completed = membershipId
                ? store.materialProgress.some((p) => p.materialId === material.id && p.membershipId === membershipId)
                : false;
            response.json({ material, completed });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/modules/:moduleId/materials', requireAuth, requireTenant, requirePerm('lms.manage'), async (request, response, next) => {
        try {
            const mod = store.modules.find((m) => m.id === request.params.moduleId && m.institutionId === request.appAuth.institutionId);
            if (!mod)
                throw notFound(getRequestId(request));
            assertClassAccess(request, mod.classId, 'teach');
            const input = z.object({
                title: z.string().trim().min(1).max(160),
                fileName: z.string().trim().min(1).max(200),
                mimeType: z.string().trim().default('text/plain'),
                contentBase64: z.string().optional(),
                plainText: z.string().optional(),
            }).parse(request.body);
            let buffer;
            if (input.contentBase64) {
                const cleaned = input.contentBase64.includes(',')
                    ? input.contentBase64.split(',')[1] ?? ''
                    : input.contentBase64;
                buffer = Buffer.from(cleaned, 'base64');
            }
            else if (input.plainText !== undefined) {
                buffer = Buffer.from(input.plainText, 'utf8');
            }
            else {
                throw new ApiError(400, 'MISSING_FILE_CONTENT', 'Provide contentBase64 or plainText to upload a material.');
            }
            const extracted = await extractTextFromDocument({
                buffer,
                fileName: input.fileName,
                mimeType: input.mimeType,
            });
            const material = {
                id: `mat_${randomUUID().slice(0, 8)}`,
                institutionId: mod.institutionId,
                classId: mod.classId,
                moduleId: mod.id,
                title: input.title,
                fileName: input.fileName,
                mimeType: input.mimeType,
                sizeBytes: buffer.byteLength,
                extractedText: extracted.text,
                wordCount: extracted.wordCount,
                format: extracted.format,
                uploadedById: request.appAuth.userId,
                createdAt: new Date().toISOString(),
            };
            store.materials.push(material);
            response.status(201).json({ material, extracted });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/lms/materials/:id', requireAuth, requireTenant, requirePerm('lms.manage'), (request, response, next) => {
        try {
            const idx = store.materials.findIndex((m) => m.id === request.params.id && m.institutionId === request.appAuth.institutionId);
            if (idx === -1)
                throw notFound(getRequestId(request));
            assertClassAccess(request, store.materials[idx].classId, 'teach');
            store.materials.splice(idx, 1);
            response.json({ deleted: true });
        }
        catch (error) {
            next(error);
        }
    });
    // Study Progress Tracking (Materials & Lessons)
    router.get('/lms/classes/:classId/progress', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'learn');
            const membershipId = request.appAuth.membershipId;
            const classModuleIds = new Set(store.modules.filter((m) => m.classId === cls.id).map((m) => m.id));
            const classLessonIds = new Set(store.lessons.filter((l) => classModuleIds.has(l.moduleId)).map((l) => l.id));
            const classMaterialIds = new Set(store.materials.filter((m) => m.classId === cls.id).map((m) => m.id));
            response.json({
                completedLessonIds: store.lessonProgress
                    .filter((p) => p.membershipId === membershipId && classLessonIds.has(p.lessonId))
                    .map((p) => p.lessonId),
                completedMaterialIds: store.materialProgress
                    .filter((p) => p.membershipId === membershipId && classMaterialIds.has(p.materialId))
                    .map((p) => p.materialId),
            });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/materials/:id/progress', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const material = store.materials.find((m) => m.id === request.params.id && m.institutionId === request.appAuth.institutionId);
            if (!material)
                throw notFound(getRequestId(request));
            assertClassAccess(request, material.classId, 'learn');
            const membershipId = request.appAuth.membershipId;
            const body = z.object({ completed: z.boolean().default(true) }).parse(request.body ?? {});
            const existingIdx = store.materialProgress.findIndex((p) => p.materialId === material.id && p.membershipId === membershipId);
            if (body.completed && existingIdx === -1) {
                store.materialProgress.push({
                    materialId: material.id,
                    membershipId,
                    completedAt: new Date().toISOString(),
                });
            }
            else if (!body.completed && existingIdx !== -1) {
                store.materialProgress.splice(existingIdx, 1);
            }
            response.json({ materialId: material.id, completed: body.completed });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/lessons/:id/progress', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const lesson = store.lessons.find((l) => l.id === request.params.id && l.institutionId === request.appAuth.institutionId);
            if (!lesson)
                throw notFound(getRequestId(request));
            const mod = store.modules.find((m) => m.id === lesson.moduleId);
            if (!mod)
                throw notFound(getRequestId(request));
            assertClassAccess(request, mod.classId, 'learn');
            const membershipId = request.appAuth.membershipId;
            const body = z.object({ completed: z.boolean().default(true) }).parse(request.body ?? {});
            const existingIdx = store.lessonProgress.findIndex((p) => p.lessonId === lesson.id && p.membershipId === membershipId);
            if (body.completed && existingIdx === -1) {
                store.lessonProgress.push({
                    lessonId: lesson.id,
                    membershipId,
                    completedAt: new Date().toISOString(),
                });
            }
            else if (!body.completed && existingIdx !== -1) {
                store.lessonProgress.splice(existingIdx, 1);
            }
            response.json({ lessonId: lesson.id, completed: body.completed });
        }
        catch (error) {
            next(error);
        }
    });
    // Cognitive study roadmaps, active recall cards, and adaptive pacing
    router.get('/lms/classes/:classId/roadmaps', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'learn');
            const membershipId = request.appAuth.membershipId;
            const items = store.cognitiveRoadmaps.filter((roadmap) => roadmap.institutionId === cls.institutionId
                && roadmap.classId === cls.id
                && (roadmap.ownerMembershipId === membershipId || request.appAuth.permissions.includes('lms.manage')));
            response.json({ items });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/materials/:id/roadmap', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const material = store.materials.find((item) => item.id === request.params.id && item.institutionId === request.appAuth.institutionId);
            if (!material)
                throw notFound(getRequestId(request));
            assertClassAccess(request, material.classId, 'learn');
            const input = z.object({
                targetDeadline: z.string().min(10),
                dailyBudgetMinutes: z.number().int().min(10).max(480).default(30),
                maxCapacityMinutes: z.number().int().min(10).max(720).default(90),
            }).parse(request.body);
            if (Date.parse(input.targetDeadline) <= Date.now()) {
                throw new ApiError(422, 'INVALID_DEADLINE', 'The study deadline must be in the future.');
            }
            const existing = store.cognitiveRoadmaps.find((roadmap) => roadmap.materialId === material.id
                && roadmap.ownerMembershipId === request.appAuth.membershipId);
            if (existing) {
                existing.targetDeadline = input.targetDeadline;
                existing.dailyBudgetMinutes = input.dailyBudgetMinutes;
                existing.maxCapacityMinutes = input.maxCapacityMinutes;
                response.json({ roadmap: existing, regenerated: false });
                return;
            }
            const paragraphs = material.extractedText
                .split(/\n{2,}|(?<=[.!?])\s+(?=[A-Z])/)
                .map((part) => part.replace(/\s+/g, ' ').trim())
                .filter((part) => part.length >= 30)
                .slice(0, 12);
            const chunks = paragraphs.length > 0
                ? paragraphs
                : material.extractedText.trim()
                    ? [material.extractedText.trim().slice(0, 4500)]
                    : ['This learning material does not contain extractable text.'];
            const roadmapId = `road_${randomUUID().slice(0, 8)}`;
            const nodes = chunks.map((chunk, index) => {
                const firstSentence = chunk.split(/[.!?]/)[0]?.trim();
                const title = firstSentence
                    ? firstSentence.slice(0, 72)
                    : `Study section ${index + 1}`;
                const priorityWeight = index === 0 ? 3 : index < 3 ? 2 : 1;
                return {
                    id: `rnode_${randomUUID().slice(0, 8)}`,
                    orderIndex: index + 1,
                    title,
                    content: chunk,
                    estimatedMinutes: Math.max(5, Math.min(15, Math.ceil(chunk.length / 700 * 5))),
                    priorityWeight,
                    completed: false,
                };
            });
            const cards = nodes.flatMap((node, nodeIndex) => {
                const sentences = node.content.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [];
                const anchor = sentences[0]?.slice(0, 220) ?? node.content.slice(0, 220);
                const cardState = initNewFsrsCard();
                return [
                    {
                        id: `rcard_${randomUUID().slice(0, 8)}`,
                        nodeId: node.id,
                        question: `In your own words, explain the key point in "${node.title}".`,
                        answer: anchor,
                        ...cardState,
                    },
                    {
                        id: `rcard_${randomUUID().slice(0, 8)}`,
                        nodeId: node.id,
                        question: `What is one application or consequence of this section? (Section ${nodeIndex + 1})`,
                        answer: anchor,
                        ...cardState,
                    },
                ];
            });
            const roadmap = {
                id: roadmapId,
                institutionId: material.institutionId,
                classId: material.classId,
                materialId: material.id,
                ownerMembershipId: request.appAuth.membershipId,
                title: material.title,
                sourceType: material.format === 'docx' ? 'docx' : material.format === 'pdf' ? 'pdf' : 'txt',
                targetDeadline: input.targetDeadline,
                dailyBudgetMinutes: input.dailyBudgetMinutes,
                maxCapacityMinutes: input.maxCapacityMinutes,
                status: 'ON_TRACK',
                nodes,
                cards,
            };
            store.cognitiveRoadmaps.push(roadmap);
            response.status(201).json({ roadmap, regenerated: true });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/lms/roadmaps/:id/daily', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const roadmap = store.cognitiveRoadmaps.find((item) => item.id === request.params.id && item.institutionId === request.appAuth.institutionId);
            if (!roadmap)
                throw notFound(getRequestId(request));
            assertClassAccess(request, roadmap.classId, 'learn');
            if (roadmap.ownerMembershipId !== request.appAuth.membershipId
                && !request.appAuth.permissions.includes('lms.manage')) {
                throw notFound(getRequestId(request));
            }
            const dueReviewCount = roadmap.cards.filter((card) => Date.parse(card.due) <= Date.now()).length;
            const plan = buildDailyPlan({
                nodes: roadmap.nodes,
                dueReviewCount,
                targetDeadline: new Date(roadmap.targetDeadline),
                dailyBudgetMinutes: roadmap.dailyBudgetMinutes,
                maxCapacityMinutes: roadmap.maxCapacityMinutes,
            });
            roadmap.status = plan.mode;
            response.json({ plan, roadmapStatus: roadmap.status });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/roadmap-nodes/:nodeId/complete', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const roadmap = store.cognitiveRoadmaps.find((item) => item.institutionId === request.appAuth.institutionId
                && item.nodes.some((node) => node.id === request.params.nodeId));
            if (!roadmap)
                throw notFound(getRequestId(request));
            assertClassAccess(request, roadmap.classId, 'learn');
            if (roadmap.ownerMembershipId !== request.appAuth.membershipId)
                throw notFound(getRequestId(request));
            const node = roadmap.nodes.find((item) => item.id === request.params.nodeId);
            if (!node)
                throw notFound(getRequestId(request));
            const input = z.object({ completed: z.boolean().default(true) }).parse(request.body ?? {});
            node.completed = input.completed;
            response.json({ node });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/reviews/:cardId', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const roadmap = store.cognitiveRoadmaps.find((item) => item.institutionId === request.appAuth.institutionId
                && item.cards.some((card) => card.id === request.params.cardId));
            if (!roadmap)
                throw notFound(getRequestId(request));
            assertClassAccess(request, roadmap.classId, 'learn');
            if (roadmap.ownerMembershipId !== request.appAuth.membershipId)
                throw notFound(getRequestId(request));
            const card = roadmap.cards.find((item) => item.id === request.params.cardId);
            if (!card)
                throw notFound(getRequestId(request));
            const input = z.object({ rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]) }).parse(request.body);
            const reviewed = reviewFsrsCard(card, input.rating);
            Object.assign(card, reviewed);
            card.lastReview = reviewed.lastReview;
            response.json({ card });
        }
        catch (error) {
            next(error);
        }
    });
    // Course Discussions & Questions
    router.get('/lms/classes/:classId/discussions', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'learn');
            const items = store.discussions.filter((d) => d.classId === cls.id && d.institutionId === cls.institutionId);
            response.json({ items });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/classes/:classId/discussions', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'learn');
            const input = z.object({
                title: z.string().trim().min(1).max(160),
                body: z.string().trim().min(1).max(4000),
                moduleId: z.string().optional(),
                materialId: z.string().optional(),
                parentId: z.string().optional(),
            }).parse(request.body);
            const user = store.users.find((u) => u.id === request.appAuth.userId);
            const discussion = {
                id: `disc_${randomUUID().slice(0, 8)}`,
                institutionId: cls.institutionId,
                classId: cls.id,
                moduleId: input.moduleId,
                materialId: input.materialId,
                parentId: input.parentId,
                authorUserId: request.appAuth.userId,
                authorName: user?.name ?? 'Member',
                authorRole: request.appAuth.roleKeys[0] ?? 'member',
                title: input.title,
                body: input.body,
                createdAt: new Date().toISOString(),
            };
            store.discussions.push(discussion);
            response.status(201).json({ discussion });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/lms/discussions/:id', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const discussion = store.discussions.find((item) => item.id === request.params.id && item.institutionId === request.appAuth.institutionId);
            if (!discussion)
                throw notFound(getRequestId(request));
            const isManager = request.appAuth.permissions.includes('lms.manage');
            if (!isManager && discussion.authorUserId !== request.appAuth.userId) {
                throw notFound(getRequestId(request));
            }
            assertClassAccess(request, discussion.classId, 'learn');
            store.discussions = store.discussions.filter((item) => item.id !== discussion.id);
            response.status(204).send();
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/modules/:moduleId/lessons', requireAuth, requireTenant, requirePerm('lms.manage'), (request, response, next) => {
        try {
            const mod = store.modules.find((m) => m.id === request.params.moduleId && m.institutionId === request.appAuth.institutionId);
            if (!mod)
                throw notFound(getRequestId(request));
            assertClassAccess(request, mod.classId, 'teach');
            const input = z.object({
                title: z.string().trim().min(1),
                body: z.string().min(1),
                externalUrl: z.string().url().optional(),
                status: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
            }).parse(request.body);
            const lesson = {
                id: `les_${randomUUID().slice(0, 8)}`,
                institutionId: mod.institutionId,
                moduleId: mod.id,
                title: input.title,
                body: input.body,
                externalUrl: input.externalUrl,
                status: input.status,
                sortOrder: store.lessons.filter((l) => l.moduleId === mod.id).length + 1,
            };
            store.lessons.push(lesson);
            response.status(201).json({ lesson });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/lms/lessons/:id', requireAuth, requireTenant, requirePerm('lms.manage'), (request, response, next) => {
        try {
            const lesson = store.lessons.find((l) => l.id === request.params.id && l.institutionId === request.appAuth.institutionId);
            if (!lesson)
                throw notFound(getRequestId(request));
            const mod = store.modules.find((m) => m.id === lesson.moduleId);
            if (!mod)
                throw notFound(getRequestId(request));
            assertClassAccess(request, mod.classId, 'teach');
            const input = z.object({
                title: z.string().trim().min(1).optional(),
                body: z.string().min(1).optional(),
                status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
            }).parse(request.body);
            if (input.title !== undefined)
                lesson.title = input.title;
            if (input.body !== undefined)
                lesson.body = input.body;
            if (input.status !== undefined)
                lesson.status = input.status;
            response.json({ lesson });
        }
        catch (error) {
            next(error);
        }
    });
    // Assignments & Submissions (LMS-004..007, AC-LMS-003..008)
    router.get('/lms/classes/:classId/assignments', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'learn');
            const isLecturerOrAdmin = request.appAuth.permissions.includes('lms.manage') ||
                request.appAuth.roleKeys.includes('school_admin');
            const membershipId = request.appAuth.membershipId;
            const items = store.assignments
                .filter((a) => a.classId === cls.id && (isLecturerOrAdmin || a.status !== 'DRAFT'))
                .map((assignment) => {
                const versions = store.submissions.filter((submission) => submission.assignmentId === assignment.id);
                const mySubmission = membershipId
                    ? versions
                        .filter((submission) => submission.membershipId === membershipId)
                        .sort((a, b) => b.version - a.version)[0]
                    : undefined;
                return {
                    ...assignment,
                    submissionCount: versions.length,
                    mySubmission: mySubmission
                        ? {
                            version: mySubmission.version,
                            submittedAt: mySubmission.submittedAt,
                            fileName: mySubmission.fileName,
                            textContent: mySubmission.textContent ?? '',
                        }
                        : undefined,
                };
            });
            response.json({ items });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/classes/:classId/assignments', requireAuth, requireTenant, requirePerm('lms.manage'), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'teach');
            const input = z.object({
                title: z.string().trim().min(1),
                instructions: z.string().min(1),
                maxScore: z.number().positive(),
                deadlineAt: z.string().min(10),
                allowLateWork: z.boolean().default(false),
                status: z.enum(['DRAFT', 'PUBLISHED']).default('PUBLISHED'),
            }).parse(request.body);
            const assignment = {
                id: `asg_${randomUUID().slice(0, 8)}`,
                institutionId: cls.institutionId,
                classId: cls.id,
                ...input,
            };
            store.assignments.push(assignment);
            if (assignment.status === 'PUBLISHED') {
                store.calendarEvents.push({
                    id: `cal_${randomUUID().slice(0, 8)}`,
                    institutionId: cls.institutionId,
                    sourceType: 'ASSIGNMENT',
                    sourceId: assignment.id,
                    title: `Deadline: ${assignment.title}`,
                    eventType: 'DEADLINE',
                    startAt: assignment.deadlineAt,
                    endAt: assignment.deadlineAt,
                    isPrivate: false,
                });
                for (const enr of store.enrollments.filter((e) => e.classId === cls.id && e.status === 'ENROLLED')) {
                    const mem = store.memberships.find((m) => m.id === enr.membershipId);
                    if (mem) {
                        pushNotification(store, {
                            institutionId: cls.institutionId,
                            userId: mem.userId,
                            category: 'assignment',
                            title: `Assignment published: ${assignment.title}`,
                            body: `Deadline: ${assignment.deadlineAt}`,
                        });
                    }
                }
            }
            response.status(201).json({ assignment });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/lms/assignments/:id', requireAuth, requireTenant, requirePerm('lms.manage'), (request, response, next) => {
        try {
            const assignment = store.assignments.find((a) => a.id === request.params.id && a.institutionId === request.appAuth.institutionId);
            if (!assignment)
                throw notFound(getRequestId(request));
            assertClassAccess(request, assignment.classId, 'teach');
            const input = z.object({
                title: z.string().trim().min(1).optional(),
                instructions: z.string().trim().min(1).optional(),
                maxScore: z.number().positive().optional(),
                deadlineAt: z.string().min(10).optional(),
                allowLateWork: z.boolean().optional(),
                status: z.enum(['DRAFT', 'PUBLISHED', 'CLOSED']).optional(),
            }).parse(request.body);
            if (input.title !== undefined)
                assignment.title = input.title;
            if (input.instructions !== undefined)
                assignment.instructions = input.instructions;
            if (input.maxScore !== undefined)
                assignment.maxScore = input.maxScore;
            if (input.deadlineAt && input.deadlineAt !== assignment.deadlineAt) {
                const oldDeadline = assignment.deadlineAt;
                assignment.deadlineAt = input.deadlineAt;
                const cal = store.calendarEvents.find((e) => e.institutionId === assignment.institutionId && e.sourceType === 'ASSIGNMENT' && e.sourceId === assignment.id);
                if (cal) {
                    cal.startAt = input.deadlineAt;
                    cal.endAt = input.deadlineAt;
                }
                for (const enr of store.enrollments.filter((e) => e.classId === assignment.classId && e.status === 'ENROLLED')) {
                    const mem = store.memberships.find((m) => m.id === enr.membershipId);
                    if (mem) {
                        pushNotification(store, {
                            institutionId: assignment.institutionId,
                            userId: mem.userId,
                            category: 'assignment',
                            title: `Deadline updated: ${assignment.title}`,
                            body: `New deadline: ${input.deadlineAt}`,
                        });
                    }
                }
                recordAudit(store, {
                    institutionId: assignment.institutionId,
                    actorId: request.appAuth.userId,
                    action: 'MEMBERSHIP_CHANGED',
                    entityType: 'Assignment',
                    entityId: assignment.id,
                    requestId: getRequestId(request),
                    summary: { oldDeadline, newDeadline: input.deadlineAt },
                });
            }
            if (input.allowLateWork !== undefined)
                assignment.allowLateWork = input.allowLateWork;
            if (input.status !== undefined)
                assignment.status = input.status;
            response.json({ assignment });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/lms/assignments/:id', requireAuth, requireTenant, requirePerm('lms.manage'), (request, response, next) => {
        try {
            const assignment = store.assignments.find((a) => a.id === request.params.id && a.institutionId === request.appAuth.institutionId);
            if (!assignment)
                throw notFound(getRequestId(request));
            assertClassAccess(request, assignment.classId, 'teach');
            store.submissions = store.submissions.filter((submission) => submission.assignmentId !== assignment.id);
            store.calendarEvents = store.calendarEvents.filter((event) => !(event.sourceType === 'ASSIGNMENT' && event.sourceId === assignment.id));
            store.assignments = store.assignments.filter((item) => item.id !== assignment.id);
            response.status(204).send();
        }
        catch (error) {
            next(error);
        }
    });
    router.post(['/lms/assignments/:id/submissions', '/student/assignments/:assignmentId/submit'], requireAuth, requireTenant, requirePerm('lms.learn'), (request, response, next) => {
        try {
            const assignmentId = request.params.id ?? request.params.assignmentId;
            const assignment = store.assignments.find((a) => a.id === assignmentId && a.institutionId === request.appAuth.institutionId);
            if (!assignment || assignment.status === 'DRAFT') {
                throw notFound(getRequestId(request));
            }
            assertClassAccess(request, assignment.classId, 'learn');
            const input = z.object({
                textContent: z.string().min(1),
                fileName: z.string().trim().max(200).optional(),
                mimeType: z.string().trim().max(120).optional(),
                sizeBytes: z.number().int().nonnegative().optional(),
            }).parse(request.body);
            const now = Date.now();
            const deadlineMs = Date.parse(assignment.deadlineAt);
            const isLate = now > deadlineMs;
            if (isLate && !assignment.allowLateWork) {
                throw new ApiError(409, 'DEADLINE_PASSED', 'The submission deadline has passed and late work is disabled.');
            }
            const membershipId = request.appAuth.membershipId;
            const priorVersions = store.submissions.filter((s) => s.assignmentId === assignment.id && s.membershipId === membershipId);
            const submission = {
                id: `sub_${randomUUID().slice(0, 8)}`,
                institutionId: assignment.institutionId,
                assignmentId: assignment.id,
                membershipId,
                version: priorVersions.length + 1,
                textContent: input.textContent,
                fileName: input.fileName,
                mimeType: input.mimeType,
                sizeBytes: input.sizeBytes,
                isLate,
                submittedAt: new Date(now).toISOString(),
            };
            store.submissions.push(submission);
            response.status(201).json({
                submission,
                receipt: { submissionId: submission.id, version: submission.version, submittedAt: submission.submittedAt, isLate },
            });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/lms/assignments/:id/submissions', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const assignment = store.assignments.find((a) => a.id === request.params.id && a.institutionId === request.appAuth.institutionId);
            if (!assignment)
                throw notFound(getRequestId(request));
            assertClassAccess(request, assignment.classId, 'learn');
            const isLecturer = request.appAuth.permissions.includes('lms.manage');
            const items = store.submissions
                .filter((s) => s.assignmentId === assignment.id && (isLecturer || s.membershipId === request.appAuth.membershipId))
                .map((s) => {
                const mem = store.memberships.find((m) => m.id === s.membershipId);
                const user = mem ? store.users.find((u) => u.id === mem.userId) : null;
                return { ...s, studentName: user?.name ?? 'Student' };
            });
            response.json({ items });
        }
        catch (error) {
            next(error);
        }
    });
    // Quizzes (LMS-008, LMS-009, AC-LMS-009..011)
    router.get('/lms/classes/:classId/quizzes', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'learn');
            const isLecturer = request.appAuth.permissions.includes('lms.manage');
            const items = store.quizzes
                .filter((q) => q.classId === cls.id && (isLecturer || q.status === 'PUBLISHED'))
                .map((q) => ({
                ...q,
                questions: q.questions.map((qn) => ({
                    id: qn.id,
                    questionType: qn.questionType,
                    prompt: qn.prompt,
                    options: qn.options,
                    points: qn.points,
                    ...(isLecturer ? { correctAnswers: qn.correctAnswers } : {}),
                })),
            }));
            response.json({ items });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/quizzes/:id/attempts', requireAuth, requireTenant, requirePerm('lms.learn'), (request, response, next) => {
        try {
            const quiz = store.quizzes.find((q) => q.id === request.params.id && q.institutionId === request.appAuth.institutionId);
            if (!quiz || quiz.status !== 'PUBLISHED')
                throw notFound(getRequestId(request));
            assertClassAccess(request, quiz.classId, 'learn');
            const membershipId = request.appAuth.membershipId;
            const existing = store.quizAttempts.filter((a) => a.quizId === quiz.id && a.membershipId === membershipId);
            const active = existing.find((a) => a.status === 'IN_PROGRESS' && a.expiresAt > Date.now());
            if (active) {
                response.json({ attempt: active });
                return;
            }
            if (existing.length >= quiz.maxAttempts) {
                throw new ApiError(409, 'ATTEMPT_LIMIT_REACHED', 'Maximum number of quiz attempts has been reached.');
            }
            const now = Date.now();
            const attempt = {
                id: `qat_${randomUUID().slice(0, 8)}`,
                institutionId: quiz.institutionId,
                quizId: quiz.id,
                membershipId,
                startedAt: now,
                expiresAt: now + quiz.timeLimitMin * 60 * 1000,
                answers: {},
                status: 'IN_PROGRESS',
            };
            store.quizAttempts.push(attempt);
            response.status(201).json({ attempt });
        }
        catch (error) {
            next(error);
        }
    });
    router.put('/lms/attempts/:attemptId/answers', requireAuth, requireTenant, requirePerm('lms.learn'), (request, response, next) => {
        try {
            const attempt = store.quizAttempts.find((a) => a.id === request.params.attemptId &&
                a.institutionId === request.appAuth.institutionId &&
                a.membershipId === request.appAuth.membershipId);
            if (!attempt)
                throw notFound(getRequestId(request));
            if (attempt.status !== 'IN_PROGRESS') {
                throw new ApiError(409, 'ATTEMPT_CLOSED', 'Quiz attempt is already submitted.');
            }
            if (Date.now() > attempt.expiresAt) {
                attempt.status = 'AUTO_SUBMITTED';
                attempt.submittedAt = attempt.expiresAt;
                throw new ApiError(409, 'QUIZ_EXPIRED', 'Quiz timer expired; attempt was auto-submitted.');
            }
            const input = z.object({ answers: z.record(z.string(), z.array(z.string())) }).parse(request.body);
            attempt.answers = { ...attempt.answers, ...input.answers };
            response.json({ attempt });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/attempts/:attemptId/submit', requireAuth, requireTenant, requirePerm('lms.learn'), (request, response, next) => {
        try {
            const attempt = store.quizAttempts.find((a) => a.id === request.params.attemptId &&
                a.institutionId === request.appAuth.institutionId &&
                a.membershipId === request.appAuth.membershipId);
            if (!attempt)
                throw notFound(getRequestId(request));
            const quiz = store.quizzes.find((q) => q.id === attempt.quizId);
            let total = 0;
            for (const question of quiz.questions) {
                const given = [...(attempt.answers[question.id] ?? [])].sort();
                const expected = [...question.correctAnswers].sort();
                if (given.length === expected.length && given.every((v, idx) => v === expected[idx])) {
                    total += question.points;
                }
            }
            attempt.score = total;
            attempt.submittedAt = Date.now();
            attempt.status = 'SCORED';
            response.json({ attempt });
        }
        catch (error) {
            next(error);
        }
    });
    // Course Announcements
    router.get('/lms/classes/:classId/announcements', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'learn');
            const items = store.announcements
                .filter((announcement) => announcement.institutionId === cls.institutionId && announcement.classId === cls.id)
                .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt));
            response.json({ items });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/classes/:classId/announcements', requireAuth, requireTenant, requirePerm('lms.manage'), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'teach');
            const input = z.object({
                title: z.string().trim().min(1).max(160),
                body: z.string().trim().min(1).max(5000),
                pinned: z.boolean().default(false),
            }).parse(request.body);
            const announcement = {
                id: `ann_${randomUUID().slice(0, 8)}`,
                institutionId: cls.institutionId,
                classId: cls.id,
                authorId: request.appAuth.userId,
                title: input.title,
                body: input.body,
                pinned: input.pinned,
                createdAt: new Date().toISOString(),
            };
            store.announcements.push(announcement);
            response.status(201).json({ announcement });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/lms/announcements/:id', requireAuth, requireTenant, requirePerm('lms.manage'), (request, response, next) => {
        try {
            const announcement = store.announcements.find((item) => item.id === request.params.id && item.institutionId === request.appAuth.institutionId);
            if (!announcement)
                throw notFound(getRequestId(request));
            assertClassAccess(request, announcement.classId, 'teach');
            const input = z.object({
                title: z.string().trim().min(1).max(160).optional(),
                body: z.string().trim().min(1).max(5000).optional(),
                pinned: z.boolean().optional(),
            }).parse(request.body);
            if (input.title !== undefined)
                announcement.title = input.title;
            if (input.body !== undefined)
                announcement.body = input.body;
            if (input.pinned !== undefined)
                announcement.pinned = input.pinned;
            response.json({ announcement });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/lms/announcements/:id', requireAuth, requireTenant, requirePerm('lms.manage'), (request, response, next) => {
        try {
            const announcement = store.announcements.find((item) => item.id === request.params.id && item.institutionId === request.appAuth.institutionId);
            if (!announcement)
                throw notFound(getRequestId(request));
            assertClassAccess(request, announcement.classId, 'teach');
            store.announcements = store.announcements.filter((item) => item.id !== announcement.id);
            response.status(204).send();
        }
        catch (error) {
            next(error);
        }
    });
    // Private Student Notes (LMS-010, AC-LMS-012)
    router.get('/lms/classes/:classId/notes', requireAuth, requireTenant, requireAnyPerm(['lms.learn', 'lms.manage']), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'learn');
            const notes = store.studentNotes.filter((n) => n.institutionId === cls.institutionId && n.classId === cls.id && n.ownerUserId === request.appAuth.userId);
            response.json({ items: notes });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/lms/classes/:classId/notes', requireAuth, requireTenant, requirePerm('lms.learn'), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'learn');
            const input = z.object({ title: z.string().trim().min(1), content: z.string().min(1) }).parse(request.body);
            const note = {
                id: `snote_${randomUUID().slice(0, 8)}`,
                institutionId: cls.institutionId,
                ownerUserId: request.appAuth.userId,
                classId: cls.id,
                title: input.title,
                content: input.content,
                updatedAt: new Date().toISOString(),
            };
            store.studentNotes.push(note);
            response.status(201).json({ note });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/lms/notes/:id', requireAuth, requireTenant, (request, response, next) => {
        const note = store.studentNotes.find((n) => n.id === request.params.id &&
            n.institutionId === request.appAuth.institutionId &&
            n.ownerUserId === request.appAuth.userId);
        if (!note) {
            next(notFound(getRequestId(request)));
            return;
        }
        response.json({ note });
    });
    router.patch('/lms/notes/:id', requireAuth, requireTenant, requirePerm('lms.learn'), (request, response, next) => {
        try {
            const note = store.studentNotes.find((item) => item.id === request.params.id &&
                item.institutionId === request.appAuth.institutionId &&
                item.ownerUserId === request.appAuth.userId);
            if (!note)
                throw notFound(getRequestId(request));
            const input = z.object({
                title: z.string().trim().min(1).optional(),
                content: z.string().trim().min(1).optional(),
            }).parse(request.body);
            if (input.title !== undefined)
                note.title = input.title;
            if (input.content !== undefined)
                note.content = input.content;
            note.updatedAt = new Date().toISOString();
            response.json({ note });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/lms/notes/:id', requireAuth, requireTenant, requirePerm('lms.learn'), (request, response, next) => {
        try {
            const note = store.studentNotes.find((item) => item.id === request.params.id &&
                item.institutionId === request.appAuth.institutionId &&
                item.ownerUserId === request.appAuth.userId);
            if (!note)
                throw notFound(getRequestId(request));
            store.studentNotes = store.studentNotes.filter((item) => item.id !== note.id);
            response.status(204).send();
        }
        catch (error) {
            next(error);
        }
    });
    // Teaching: Roster, Attendance, Gradebook, Statistics, CSV Export (TEACH-001..011, AC-TEACH-001..010)
    router.get('/teach/classes/:classId/roster', requireAuth, requireTenant, requirePerm('teach.manage'), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'teach');
            const students = store.enrollments
                .filter((e) => e.classId === cls.id && e.status === 'ENROLLED')
                .map((e) => {
                const mem = store.memberships.find((m) => m.id === e.membershipId);
                const user = mem ? store.users.find((u) => u.id === mem.userId) : null;
                return { enrollmentId: e.id, membershipId: e.membershipId, name: user?.name ?? 'Unknown', email: user?.email ?? '' };
            });
            response.json({ items: students });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/teach/classes/:classId/attendance', requireAuth, requireTenant, requireAnyPerm(['teach.manage', 'teach.view_own']), (request, response, next) => {
        try {
            const isTeacher = request.appAuth.permissions.includes('teach.manage');
            const cls = assertClassAccess(request, String(request.params.classId), isTeacher ? 'teach' : 'learn');
            const sessions = store.attendanceSessions.filter((s) => s.classId === cls.id);
            if (isTeacher) {
                response.json({ items: sessions });
                return;
            }
            const myId = request.appAuth.membershipId;
            response.json({
                items: sessions.map((s) => ({
                    id: s.id,
                    sessionDate: s.sessionDate,
                    records: s.records.filter((r) => r.studentId === myId),
                })),
            });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/teach/attendance/:sessionId', requireAuth, requireTenant, requireAnyPerm(['teach.manage', 'teach.override']), (request, response, next) => {
        try {
            const session = store.attendanceSessions.find((s) => s.id === request.params.sessionId && s.institutionId === request.appAuth.institutionId);
            if (!session)
                throw notFound(getRequestId(request));
            const ageDays = (Date.now() - Date.parse(session.createdAt)) / (1000 * 60 * 60 * 24);
            const isAdmin = request.appAuth.permissions.includes('teach.override');
            if (ageDays > 7 && !isAdmin) {
                throw new ApiError(403, 'ATTENDANCE_LOCKED', 'Attendance older than seven days requires administrator override.');
            }
            const input = z.object({
                records: z.array(z.object({ studentId: z.string(), status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']) })),
                reason: z.string().optional(),
            }).parse(request.body);
            session.records = input.records;
            if (ageDays > 7) {
                recordAudit(store, {
                    institutionId: session.institutionId,
                    actorId: request.appAuth.userId,
                    action: 'ATTENDANCE_OVERRIDE',
                    entityType: 'AttendanceSession',
                    entityId: session.id,
                    requestId: getRequestId(request),
                    reason: input.reason ?? 'Administrator edit after 7-day window',
                    summary: { recordCount: input.records.length },
                });
            }
            response.json({ session });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/teach/classes/:classId/grades', requireAuth, requireTenant, requireAnyPerm(['teach.manage', 'teach.view_own']), (request, response, next) => {
        try {
            const isTeacher = request.appAuth.permissions.includes('teach.manage');
            const cls = assertClassAccess(request, String(request.params.classId), isTeacher ? 'teach' : 'learn');
            const components = store.assessmentComponents.filter((c) => c.classId === cls.id);
            const componentIds = new Set(components.map((c) => c.id));
            let scores = store.gradeScores.filter((s) => componentIds.has(s.componentId));
            if (!isTeacher) {
                const senateApproved = store.academicResults.some((result) => result.institutionId === cls.institutionId
                    && result.membershipId === request.appAuth.membershipId && result.courseId === cls.courseId
                    && result.workflowStatus === 'SENATE_APPROVED');
                scores = scores.filter((score) => score.studentId === request.appAuth.membershipId
                    && (score.status === 'PUBLISHED' || (score.status === 'FINALIZED' && senateApproved)));
            }
            response.json({ components, scores });
        }
        catch (error) {
            next(error);
        }
    });
    router.put('/teach/components/:componentId/scores', requireAuth, requireTenant, requirePerm('teach.manage'), (request, response, next) => {
        try {
            const component = store.assessmentComponents.find((c) => c.id === request.params.componentId && c.institutionId === request.appAuth.institutionId);
            if (!component)
                throw notFound(getRequestId(request));
            assertClassAccess(request, component.classId, 'teach');
            if (store.gradeSheets.some((sheet) => sheet.classId === component.classId && sheet.workflowStatus !== 'DRAFT')) {
                throw new ApiError(409, 'GRADE_LOCKED', 'Submitted grade sheets can only be changed through an approved amendment request.');
            }
            const input = z.object({
                studentId: z.string().min(1),
                marker: z.enum(['NUMERIC', 'ABSENT', 'EXCUSED']).default('NUMERIC'),
                numericScore: z.number().nullable(),
                feedback: z.string().optional(),
                status: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
            }).parse(request.body);
            if (input.marker === 'NUMERIC') {
                if (input.numericScore === null || !validateScoreRange(input.numericScore, component.maxScore)) {
                    throw new ApiError(400, 'SCORE_OUT_OF_RANGE', `Score must be between 0 and ${component.maxScore}.`);
                }
            }
            let score = store.gradeScores.find((s) => s.componentId === component.id && s.studentId === input.studentId);
            if (score?.status === 'FINALIZED') {
                throw new ApiError(409, 'GRADE_LOCKED', 'Finalized grades require an authorized administrator override.');
            }
            if (!score) {
                score = {
                    id: `gs_${randomUUID().slice(0, 8)}`,
                    institutionId: component.institutionId,
                    componentId: component.id,
                    studentId: input.studentId,
                    marker: input.marker,
                    numericScore: input.marker === 'NUMERIC' ? input.numericScore : null,
                    feedback: input.feedback,
                    status: input.status,
                };
                store.gradeScores.push(score);
            }
            else {
                score.marker = input.marker;
                score.numericScore = input.marker === 'NUMERIC' ? input.numericScore : null;
                score.feedback = input.feedback;
                score.status = input.status;
            }
            response.json({ score });
        }
        catch (error) {
            next(error);
        }
    });
    router.post(['/teach/classes/:classId/finalize-grades', '/lecturer/courses/:allocationId/grades/submit'], requireAuth, requireTenant, requirePerm('teach.manage'), (request, response, next) => {
        try {
            let classId = request.params.classId ? String(request.params.classId) : '';
            if (!classId && request.params.allocationId) {
                const allocation = store.allocations.find((item) => item.id === request.params.allocationId
                    && item.institutionId === request.appAuth.institutionId
                    && item.membershipId === request.appAuth.membershipId);
                if (!allocation)
                    throw notFound(getRequestId(request));
                classId = allocation.classId;
            }
            if (!classId)
                throw notFound(getRequestId(request));
            const cls = assertClassAccess(request, classId, 'teach');
            const institution = store.institutions.find((i) => i.id === cls.institutionId);
            const components = store.assessmentComponents.filter((c) => c.classId === cls.id);
            const currentSheet = store.gradeSheets.find((sheet) => sheet.institutionId === cls.institutionId && sheet.classId === cls.id);
            if (currentSheet && currentSheet.workflowStatus !== 'DRAFT') {
                throw new ApiError(409, 'GRADE_SHEET_ALREADY_SUBMITTED', 'This grade sheet has already been submitted.');
            }
            const weightCheck = validateComponentWeights(components);
            if (!weightCheck.valid) {
                throw new ApiError(409, 'INVALID_WEIGHTS', `Component weights total ${weightCheck.total}; required total is 100.`);
            }
            const namedExamComponents = components.filter((component) => /exam|final/i.test(component.name));
            const examComponents = namedExamComponents.length > 0 ? namedExamComponents : components.slice(-1);
            const caComponents = components.filter((component) => !examComponents.includes(component));
            const caWeight = caComponents.reduce((sum, component) => sum + component.weightPercent, 0);
            const examWeight = examComponents.reduce((sum, component) => sum + component.weightPercent, 0);
            const caPolicy = institution.academicPolicy.continuousAssessmentPercent;
            if (Math.abs(caWeight - caPolicy) > 0.001 || Math.abs(examWeight - (100 - caPolicy)) > 0.001) {
                throw new ApiError(409, 'INVALID_ASSESSMENT_SPLIT', `Assessment weights must be ${caPolicy}% CA and ${100 - caPolicy}% exam.`);
            }
            const enrolled = store.enrollments.filter((e) => e.classId === cls.id && e.status === 'ENROLLED');
            const pendingResults = [];
            for (const enr of enrolled) {
                const studentScores = components.map((comp) => {
                    const found = store.gradeScores.find((s) => s.componentId === comp.id && s.studentId === enr.membershipId);
                    return (found ?? {
                        componentId: comp.id,
                        marker: 'ABSENT',
                        numericScore: null,
                    });
                });
                const computed = computeFinalGrade(components, studentScores, institution.absentPolicy);
                if (!computed.ok) {
                    throw new ApiError(409, 'FINALIZATION_BLOCKED', computed.reason);
                }
                const mapped = gradeForScore(institution.academicPolicy, computed.finalScore);
                pendingResults.push({
                    studentId: enr.membershipId,
                    score: computed.finalScore,
                    grade: mapped.grade,
                    gradePoint: mapped.gradePoint,
                });
            }
            const workflowStatus = institution.academicPolicy.requireHodApproval
                ? 'SUBMITTED'
                : institution.academicPolicy.requireSenateApproval ? 'HOD_APPROVED' : 'SENATE_APPROVED';
            const now = new Date().toISOString();
            const sheet = currentSheet ?? {
                id: `grs_${randomUUID().slice(0, 8)}`,
                institutionId: cls.institutionId,
                classId: cls.id,
                workflowStatus: 'DRAFT',
            };
            sheet.workflowStatus = workflowStatus;
            sheet.submittedById = request.appAuth.userId;
            sheet.submittedAt = now;
            if (!institution.academicPolicy.requireHodApproval) {
                sheet.hodApprovedById = request.appAuth.userId;
                sheet.hodApprovedAt = now;
            }
            if (!institution.academicPolicy.requireSenateApproval) {
                sheet.senateApprovedById = request.appAuth.userId;
                sheet.senateApprovedAt = now;
            }
            if (!currentSheet)
                store.gradeSheets.push(sheet);
            for (const comp of components) {
                for (const score of store.gradeScores.filter((s) => s.componentId === comp.id)) {
                    score.status = 'FINALIZED';
                }
            }
            const semester = store.semesters.find((item) => item.id === cls.semesterId);
            if (!semester)
                throw notFound(getRequestId(request));
            for (const result of pendingResults) {
                store.academicResults.push({
                    id: `res_${randomUUID().slice(0, 8)}`,
                    institutionId: cls.institutionId,
                    membershipId: result.studentId,
                    courseId: cls.courseId,
                    sessionId: semester.sessionId,
                    score: result.score,
                    grade: result.grade,
                    gradePoint: result.gradePoint,
                    workflowStatus,
                    createdAt: now,
                });
            }
            recordAudit(store, {
                institutionId: cls.institutionId,
                actorId: request.appAuth.userId,
                action: 'GRADE_SHEET_SUBMITTED',
                entityType: 'GradeSheet',
                entityId: sheet.id,
                requestId: getRequestId(request),
                summary: { classId: cls.id, workflowStatus, studentCount: pendingResults.length },
            });
            response.json({ finalized: true, workflowStatus, results: pendingResults });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/teach/scores/:scoreId/override', requireAuth, requireTenant, requirePerm('teach.override'), (request, response, next) => {
        try {
            const score = store.gradeScores.find((s) => s.id === request.params.scoreId && s.institutionId === request.appAuth.institutionId);
            if (!score)
                throw notFound(getRequestId(request));
            const component = store.assessmentComponents.find((c) => c.id === score.componentId);
            const input = z.object({
                numericScore: z.number(),
                reason: z.string().trim().min(3),
            }).parse(request.body);
            if (!validateScoreRange(input.numericScore, component.maxScore)) {
                throw new ApiError(400, 'SCORE_OUT_OF_RANGE', `Score must be between 0 and ${component.maxScore}.`);
            }
            if (score.status !== 'FINALIZED') {
                throw new ApiError(409, 'GRADE_NOT_LOCKED', 'Only submitted grades may be amended through this workflow.');
            }
            const classOffering = store.classes.find((item) => item.id === component.classId);
            if (!classOffering)
                throw notFound(getRequestId(request));
            const amendment = {
                id: `gam_${randomUUID().slice(0, 8)}`,
                institutionId: score.institutionId,
                classId: classOffering.id,
                scoreId: score.id,
                requestedById: request.appAuth.userId,
                oldMarker: score.marker,
                oldScore: score.numericScore,
                newScore: input.numericScore,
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
                reason: input.reason,
                summary: { studentId: score.studentId, scoreId: score.id, oldValue: score.numericScore, newValue: input.numericScore },
            });
            response.status(201).json({ amendment });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/teach/classes/:classId/summary', requireAuth, requireTenant, requirePerm('teach.manage'), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'teach');
            const components = store.assessmentComponents.filter((c) => c.classId === cls.id);
            const componentIds = new Set(components.map((c) => c.id));
            const scores = store.gradeScores.filter((s) => componentIds.has(s.componentId));
            const stats = computeClassStatistics(scores);
            response.json({ classId: cls.id, statistics: stats });
        }
        catch (error) {
            next(error);
        }
    });
    // CSV export with formula-injection neutralization (SYS-010, AC-SYS-004)
    router.get('/teach/classes/:classId/export.csv', requireAuth, requireTenant, requirePerm('teach.manage'), (request, response, next) => {
        try {
            const cls = assertClassAccess(request, String(request.params.classId), 'teach');
            const components = store.assessmentComponents.filter((c) => c.classId === cls.id);
            const rows = [['Student', 'Component', 'Score', 'Status'].map(neutralizeCsvCell).join(',')];
            for (const comp of components) {
                for (const score of store.gradeScores.filter((s) => s.componentId === comp.id)) {
                    const mem = store.memberships.find((m) => m.id === score.studentId);
                    const user = mem ? store.users.find((u) => u.id === mem.userId) : null;
                    rows.push([user?.name ?? score.studentId, comp.name, score.numericScore ?? score.marker, score.status]
                        .map(neutralizeCsvCell)
                        .join(','));
                }
            }
            recordAudit(store, {
                institutionId: cls.institutionId,
                actorId: request.appAuth.userId,
                action: 'DATA_EXPORT',
                entityType: 'ClassOffering',
                entityId: cls.id,
                requestId: getRequestId(request),
                summary: { format: 'CSV', rowCount: rows.length - 1 },
            });
            response.setHeader('Content-Type', 'text/csv; charset=utf-8');
            response.send(rows.join('\n'));
        }
        catch (error) {
            next(error);
        }
    });
    return router;
}
