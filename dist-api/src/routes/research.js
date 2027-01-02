import { Router } from 'express';
import { z } from 'zod';
import { createHash, randomUUID } from 'node:crypto';
import { ApiError, notFound } from '../errors.js';
import { getRequestId, pushNotification, requireAnyPerm, requireAuthMiddleware, requireTenant, } from '../context.js';
import { formatBibliography, formatCitation } from '../domain/rules.js';
export function createResearchRouter(store) {
    const router = Router();
    const requireAuth = requireAuthMiddleware(store);
    function isActiveSupervisor(project, membershipId, now = Date.now()) {
        return project.supervisors.some((s) => {
            if (s.membershipId !== membershipId)
                return false;
            const starts = Date.parse(s.startsAt);
            const ends = s.endsAt ? Date.parse(s.endsAt) : Infinity;
            return now >= starts && now <= ends;
        });
    }
    function assertProjectAccess(request, projectId, requireWrite = false) {
        const { institutionId, membershipId } = request.appAuth;
        const project = store.researchProjects.find((p) => p.id === projectId && p.institutionId === institutionId);
        if (!project)
            throw notFound(getRequestId(request));
        const member = project.members.find((m) => m.membershipId === membershipId);
        const supervisor = isActiveSupervisor(project, membershipId);
        if (!member && !supervisor) {
            throw notFound(getRequestId(request));
        }
        if (requireWrite && member?.role === 'VIEWER') {
            throw new ApiError(403, 'FORBIDDEN', 'Viewers cannot modify project records.');
        }
        return { project, member, supervisor };
    }
    // List projects (AC-RES-001: admins see metadata only; non-members do not see others' projects)
    router.get('/research/projects', requireAuth, requireTenant, requireAnyPerm(['research.create', 'research.supervise', 'research.metadata.read']), (request, response) => {
        const { institutionId, membershipId, permissions } = request.appAuth;
        const isAdminOnly = permissions.includes('research.metadata.read') && !permissions.includes('research.create');
        const visible = store.researchProjects.filter((p) => {
            if (p.institutionId !== institutionId)
                return false;
            if (isAdminOnly)
                return true;
            return p.members.some((m) => m.membershipId === membershipId) || isActiveSupervisor(p, membershipId);
        });
        const items = visible.map((p) => {
            const isParticipant = p.members.some((m) => m.membershipId === membershipId) || isActiveSupervisor(p, membershipId);
            if (!isParticipant) {
                return { id: p.id, title: p.title, status: p.status, memberCount: p.members.length };
            }
            return p;
        });
        response.json({ items });
    });
    router.get('/research/projects/:id', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project, member, supervisor } = assertProjectAccess(request, String(request.params.id));
            const now = Date.now();
            const milestones = project.milestones.map((m) => ({
                ...m,
                overdue: m.status !== 'APPROVED' && Date.parse(m.dueDate) < now,
            }));
            const notes = project.notes.filter((n) => !n.isPrivate || n.authorId === request.appAuth.userId);
            response.json({
                project: {
                    ...project,
                    milestones,
                    notes,
                    capabilities: {
                        canManageProject: member?.role === 'OWNER',
                        canManageTeam: member?.role === 'OWNER',
                        canCreateMilestones: member?.role === 'OWNER' || member?.role === 'CONTRIBUTOR',
                        canReviewMilestones: Boolean(supervisor),
                        canMutate: member?.role !== 'VIEWER',
                    },
                },
            });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/research/projects', requireAuth, requireTenant, requireAnyPerm(['research.create']), (request, response, next) => {
        try {
            const input = z.object({
                title: z.string().trim().min(2),
                description: z.string().optional(),
            }).parse(request.body);
            const project = {
                id: `proj_${randomUUID().slice(0, 8)}`,
                institutionId: request.appAuth.institutionId,
                title: input.title,
                description: input.description,
                status: 'ACTIVE',
                members: [{ membershipId: request.appAuth.membershipId, role: 'OWNER' }],
                supervisors: [],
                milestones: [],
                tasks: [],
                papers: [],
                notes: [],
                references: [],
            };
            store.researchProjects.push(project);
            response.status(201).json({ project });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/research/projects/:id', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project, member } = assertProjectAccess(request, String(request.params.id), true);
            if (member?.role !== 'OWNER') {
                throw new ApiError(403, 'FORBIDDEN', 'Only the project owner may edit project settings.');
            }
            const input = z.object({
                title: z.string().trim().min(2).optional(),
                description: z.string().optional(),
                status: z.enum(['DRAFT', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'ARCHIVED']).optional(),
            }).parse(request.body);
            if (input.title !== undefined)
                project.title = input.title;
            if (input.description !== undefined)
                project.description = input.description;
            if (input.status !== undefined)
                project.status = input.status;
            response.json({ project });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/research/projects/:id', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project, member } = assertProjectAccess(request, String(request.params.id), true);
            if (member?.role !== 'OWNER') {
                throw new ApiError(403, 'FORBIDDEN', 'Only the project owner may archive a project.');
            }
            project.status = 'ARCHIVED';
            response.json({ project });
        }
        catch (error) {
            next(error);
        }
    });
    // Team collaboration
    router.get('/research/projects/:id/members', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id));
            response.json({ items: project.members });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/research/projects/:id/members', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project, member } = assertProjectAccess(request, String(request.params.id), true);
            if (member?.role !== 'OWNER') {
                throw new ApiError(403, 'FORBIDDEN', 'Only the project owner may manage team members.');
            }
            const input = z.object({
                membershipId: z.string().trim().min(1),
                role: z.enum(['CONTRIBUTOR', 'VIEWER']).default('CONTRIBUTOR'),
            }).parse(request.body);
            const membership = store.memberships.find((m) => m.id === input.membershipId && m.institutionId === project.institutionId);
            if (!membership)
                throw notFound(getRequestId(request));
            if (project.members.some((m) => m.membershipId === input.membershipId)) {
                throw new ApiError(409, 'MEMBER_EXISTS', 'This membership is already on the project.');
            }
            const teamMember = { membershipId: input.membershipId, role: input.role };
            project.members.push(teamMember);
            response.status(201).json({ member: teamMember });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/research/projects/:id/members/:membershipId', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project, member } = assertProjectAccess(request, String(request.params.id), true);
            if (member?.role !== 'OWNER') {
                throw new ApiError(403, 'FORBIDDEN', 'Only the project owner may manage team roles.');
            }
            const input = z.object({
                role: z.enum(['CONTRIBUTOR', 'VIEWER']),
            }).parse(request.body);
            const teamMember = project.members.find((m) => m.membershipId === request.params.membershipId);
            if (!teamMember)
                throw notFound(getRequestId(request));
            if (teamMember.role === 'OWNER') {
                throw new ApiError(409, 'OWNER_ROLE_IMMUTABLE', 'The project owner role cannot be changed.');
            }
            teamMember.role = input.role;
            response.json({ member: teamMember });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/research/projects/:id/members/:membershipId', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project, member } = assertProjectAccess(request, String(request.params.id), true);
            if (member?.role !== 'OWNER') {
                throw new ApiError(403, 'FORBIDDEN', 'Only the project owner may manage team members.');
            }
            const index = project.members.findIndex((m) => m.membershipId === request.params.membershipId);
            if (index === -1)
                throw notFound(getRequestId(request));
            if (project.members[index].role === 'OWNER') {
                throw new ApiError(409, 'OWNER_CANNOT_BE_REMOVED', 'The project owner cannot be removed.');
            }
            project.members.splice(index, 1);
            response.json({ removed: true });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/research/projects/:id/supervisor', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id), true);
            if (!request.appAuth.permissions.includes('research.supervisor.assign')) {
                throw new ApiError(403, 'FORBIDDEN', 'The current user cannot assign supervisors.');
            }
            const input = z.object({
                membershipId: z.string().trim().min(1),
                startsAt: z.string().min(10),
                endsAt: z.string().min(10).optional(),
            }).parse(request.body);
            const membership = store.memberships.find((m) => m.id === input.membershipId && m.institutionId === project.institutionId);
            if (!membership)
                throw notFound(getRequestId(request));
            project.supervisors = [{
                    membershipId: input.membershipId,
                    startsAt: input.startsAt,
                    endsAt: input.endsAt,
                }];
            for (const teamMember of project.members) {
                const mem = store.memberships.find((m) => m.id === teamMember.membershipId);
                if (mem) {
                    pushNotification(store, {
                        institutionId: project.institutionId,
                        userId: mem.userId,
                        category: 'research_supervision',
                        title: `Supervisor assigned to "${project.title}"`,
                        body: 'A supervisor is now assigned to this research project.',
                    });
                }
            }
            response.status(201).json({ supervisor: project.supervisors[0] });
        }
        catch (error) {
            next(error);
        }
    });
    // Milestones & Supervisor Review (RES-003, RES-005, AC-RES-004, AC-RES-005)
    router.post('/research/projects/:id/milestones', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id), true);
            const input = z.object({ title: z.string().trim().min(1), dueDate: z.string().min(10) }).parse(request.body);
            const milestone = {
                id: `ms_${randomUUID().slice(0, 8)}`,
                title: input.title,
                dueDate: input.dueDate,
                status: 'IN_PROGRESS',
            };
            project.milestones.push(milestone);
            response.status(201).json({ milestone });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/research/projects/:id/milestones/:milestoneId/review', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project, supervisor } = assertProjectAccess(request, String(request.params.id));
            if (!supervisor) {
                throw new ApiError(403, 'FORBIDDEN', 'Only an actively assigned supervisor may approve or review milestones.');
            }
            const milestone = project.milestones.find((m) => m.id === request.params.milestoneId);
            if (!milestone)
                throw notFound(getRequestId(request));
            const input = z.object({
                outcome: z.enum(['APPROVED', 'CHANGES_REQUESTED']),
                comment: z.string().optional(),
            }).parse(request.body);
            milestone.status = input.outcome;
            milestone.reviewComment = input.comment;
            response.json({ milestone });
        }
        catch (error) {
            next(error);
        }
    });
    // Notes with privacy & optimistic concurrency conflict detection (RES-013, AC-RES-014, AC-RES-017)
    router.get('/research/projects/:id/notes', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id));
            const notes = project.notes.filter((n) => !n.isPrivate || n.authorId === request.appAuth.userId);
            response.json({ items: notes });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/research/projects/:id/notes', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id), true);
            const input = z.object({
                title: z.string().trim().min(1),
                content: z.string().min(1),
                isPrivate: z.boolean().default(false),
            }).parse(request.body);
            const note = {
                id: `rnote_${randomUUID().slice(0, 8)}`,
                authorId: request.appAuth.userId,
                title: input.title,
                content: input.content,
                isPrivate: input.isPrivate,
                version: 1,
                updatedAt: new Date().toISOString(),
            };
            project.notes.push(note);
            response.status(201).json({ note });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/research/projects/:id/notes/:noteId', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id), true);
            const note = project.notes.find((n) => n.id === request.params.noteId);
            if (!note || (note.isPrivate && note.authorId !== request.appAuth.userId)) {
                throw notFound(getRequestId(request));
            }
            const input = z.object({
                title: z.string().trim().min(1).optional(),
                content: z.string().min(1).optional(),
                isPrivate: z.boolean().optional(),
                expectedVersion: z.number().int().min(1),
            }).parse(request.body);
            if (input.expectedVersion !== note.version) {
                response.status(409).json({
                    error: {
                        code: 'VERSION_CONFLICT',
                        message: 'Note was modified by another user. Merge your changes.',
                        details: [],
                        requestId: getRequestId(request),
                    },
                    currentNote: note,
                    submittedContent: input.content,
                });
                return;
            }
            if (input.title !== undefined)
                note.title = input.title;
            if (input.content !== undefined)
                note.content = input.content;
            if (input.isPrivate !== undefined)
                note.isPrivate = input.isPrivate;
            note.version += 1;
            note.updatedAt = new Date().toISOString();
            response.json({ note });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/research/projects/:id/notes/:noteId', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id), true);
            const note = project.notes.find((n) => n.id === request.params.noteId);
            if (!note || (note.isPrivate && note.authorId !== request.appAuth.userId)) {
                throw notFound(getRequestId(request));
            }
            const index = project.notes.findIndex((n) => n.id === request.params.noteId);
            project.notes.splice(index, 1);
            response.json({ removed: true });
        }
        catch (error) {
            next(error);
        }
    });
    // Papers & Versioned Reviews (RES-008, RES-014, RES-015, AC-RES-007, AC-RES-015, AC-RES-016)
    router.post('/research/projects/:id/papers', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id), true);
            const input = z.object({
                title: z.string().trim().min(1),
                fileId: z.string().min(1),
                keepDuplicate: z.boolean().default(false),
            }).parse(request.body);
            const file = store.files.find((f) => f.id === input.fileId && f.institutionId === project.institutionId);
            if (!file || file.mimeType !== 'application/pdf') {
                throw new ApiError(400, 'PDF_REQUIRED', 'Research library accepts scanned PDF files only.');
            }
            const duplicate = project.papers.find((p) => p.versions.some((v) => v.checksumSha === file.checksumSha));
            if (duplicate && !input.keepDuplicate) {
                response.status(409).json({
                    error: {
                        code: 'DUPLICATE_CHECKSUM',
                        message: `A paper with matching checksum already exists: "${duplicate.title}".`,
                        details: [],
                        requestId: getRequestId(request),
                    },
                    existingPaperId: duplicate.id,
                });
                return;
            }
            const paper = {
                id: `pap_${randomUUID().slice(0, 8)}`,
                title: input.title,
                readingStatus: 'TO_READ',
                versions: [
                    {
                        id: `pv_${randomUUID().slice(0, 8)}`,
                        versionNumber: 1,
                        fileId: file.id,
                        checksumSha: file.checksumSha,
                        reviews: [],
                    },
                ],
            };
            project.papers.push(paper);
            response.status(201).json({ paper });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/research/projects/:id/papers/:paperId/versions/:versionId/review', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project, supervisor } = assertProjectAccess(request, String(request.params.id));
            const paper = project.papers.find((p) => p.id === request.params.paperId);
            const version = paper?.versions.find((v) => v.id === request.params.versionId);
            if (!paper || !version)
                throw notFound(getRequestId(request));
            const input = z.object({
                action: z.enum(['REQUEST', 'APPROVE', 'CHANGES_REQUESTED']),
                feedback: z.string().optional(),
            }).parse(request.body);
            if (input.action === 'REQUEST') {
                const review = {
                    id: `prv_${randomUUID().slice(0, 8)}`,
                    reviewerId: project.supervisors[0]?.membershipId ?? '',
                    status: 'REQUESTED',
                    createdAt: new Date().toISOString(),
                };
                version.reviews.push(review);
                response.status(201).json({ review });
                return;
            }
            if (!supervisor) {
                throw new ApiError(403, 'FORBIDDEN', 'Only an assigned supervisor may record review outcomes.');
            }
            const review = {
                id: `prv_${randomUUID().slice(0, 8)}`,
                reviewerId: request.appAuth.membershipId,
                status: input.action === 'APPROVE' ? 'APPROVED' : 'CHANGES_REQUESTED',
                feedback: input.feedback,
                createdAt: new Date().toISOString(),
            };
            version.reviews.push(review);
            for (const member of project.members) {
                const mem = store.memberships.find((m) => m.id === member.membershipId);
                if (mem) {
                    pushNotification(store, {
                        institutionId: project.institutionId,
                        userId: mem.userId,
                        category: 'research_review',
                        title: `Review outcome on "${paper.title}" v${version.versionNumber}`,
                        body: input.feedback ?? review.status,
                    });
                }
            }
            response.status(201).json({ review });
        }
        catch (error) {
            next(error);
        }
    });
    // References & Verified Citations (RES-009..011, AC-RES-008..013)
    router.post('/research/projects/:id/references', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id), true);
            const input = z.object({
                refType: z.enum(['journal_article', 'book', 'chapter', 'conference_paper', 'thesis', 'website', 'report']),
                title: z.string().trim().min(1),
                authors: z.array(z.string()).default([]),
                year: z.number().int().nullable().optional(),
                containerTitle: z.string().nullable().optional(),
                publisher: z.string().nullable().optional(),
                volume: z.string().nullable().optional(),
                issue: z.string().nullable().optional(),
                pages: z.string().nullable().optional(),
                doi: z.string().trim().nullable().optional(),
                url: z.string().nullable().optional(),
                verificationState: z.enum(['UNCONFIRMED', 'CONFIRMED', 'IMPORTED']).default('UNCONFIRMED'),
            }).parse(request.body);
            if (input.doi) {
                const existing = project.references.find((r) => r.doi?.toLowerCase() === input.doi.toLowerCase());
                if (existing) {
                    throw new ApiError(409, 'DUPLICATE_DOI', `Reference with DOI ${input.doi} already exists in this project.`);
                }
            }
            const ref = {
                id: `ref_${randomUUID().slice(0, 8)}`,
                ...input,
                provenance: { sourceProvider: 'MANUAL', importedAt: new Date().toISOString() },
            };
            project.references.push(ref);
            response.status(201).json({ reference: ref });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/research/projects/:id/references/:refId', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id), true);
            const ref = project.references.find((r) => r.id === request.params.refId);
            if (!ref)
                throw notFound(getRequestId(request));
            const input = z.object({
                refType: z.enum(['journal_article', 'book', 'chapter', 'conference_paper', 'thesis', 'website', 'report']).optional(),
                title: z.string().trim().min(1).optional(),
                authors: z.array(z.string()).optional(),
                year: z.number().int().nullable().optional(),
                containerTitle: z.string().nullable().optional(),
                publisher: z.string().nullable().optional(),
                volume: z.string().nullable().optional(),
                issue: z.string().nullable().optional(),
                pages: z.string().nullable().optional(),
                doi: z.string().trim().nullable().optional(),
                url: z.string().nullable().optional(),
            }).parse(request.body);
            if (input.doi !== undefined && input.doi) {
                const duplicate = project.references.find((r) => r.id !== ref.id && r.doi?.toLowerCase() === input.doi.toLowerCase());
                if (duplicate) {
                    throw new ApiError(409, 'DUPLICATE_DOI', `Reference with DOI ${input.doi} already exists in this project.`);
                }
            }
            Object.assign(ref, input);
            // Editing a Confirmed or Imported reference resets it to Unconfirmed (AC-RES-011)
            ref.verificationState = 'UNCONFIRMED';
            response.json({ reference: ref });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/research/projects/:id/references/:refId', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id), true);
            const index = project.references.findIndex((r) => r.id === request.params.refId);
            if (index === -1)
                throw notFound(getRequestId(request));
            project.references.splice(index, 1);
            response.json({ removed: true });
        }
        catch (error) {
            next(error);
        }
    });
    // Zotero connection metadata is institution-scoped. API credentials remain server-side.
    router.get('/research/zotero/status', requireAuth, requireTenant, (request, response) => {
        const connection = store.zoteroConnections.find((c) => c.institutionId === request.appAuth.institutionId && c.userId === request.appAuth.userId);
        if (!connection) {
            response.json({ connected: false });
            return;
        }
        response.json({
            connected: true,
            accountName: connection.accountName,
            zoteroUserId: connection.zoteroUserId,
            libraries: connection.libraries,
            collections: connection.collections,
            lastSyncedAt: connection.lastSyncedAt,
            lastSyncStatus: connection.lastSyncStatus,
            lastSyncError: connection.lastSyncError,
        });
    });
    router.post('/research/zotero/connect', requireAuth, requireTenant, (request, response, next) => {
        try {
            const input = z.object({
                zoteroUserId: z.string().trim().min(1),
                apiKey: z.string().trim().min(1),
                accountName: z.string().trim().optional(),
            }).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const userId = request.appAuth.userId;
            let connection = store.zoteroConnections.find((c) => c.institutionId === institutionId && c.userId === userId);
            if (!connection) {
                connection = {
                    id: `zot_${randomUUID().slice(0, 8)}`,
                    institutionId,
                    userId,
                    zoteroUserId: input.zoteroUserId,
                    credentialDigest: createHash('sha256').update(input.apiKey).digest('hex'),
                    accountName: input.accountName,
                    libraries: [{ id: input.zoteroUserId, name: 'My Library', type: 'user', version: 0 }],
                    collections: [],
                    lastSyncStatus: 'CONNECTED',
                };
                store.zoteroConnections.push(connection);
            }
            else {
                connection.zoteroUserId = input.zoteroUserId;
                connection.credentialDigest = createHash('sha256').update(input.apiKey).digest('hex');
                connection.accountName = input.accountName;
                connection.lastSyncStatus = 'CONNECTED';
                connection.lastSyncError = undefined;
            }
            response.status(201).json({
                connected: true,
                accountName: connection.accountName,
                zoteroUserId: connection.zoteroUserId,
                libraries: connection.libraries,
                collections: connection.collections,
                lastSyncStatus: connection.lastSyncStatus,
            });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/research/zotero/disconnect', requireAuth, requireTenant, (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const userId = request.appAuth.userId;
        const index = store.zoteroConnections.findIndex((c) => c.institutionId === institutionId && c.userId === userId);
        if (index >= 0)
            store.zoteroConnections.splice(index, 1);
        response.json({ connected: false });
    });
    router.post('/research/projects/:id/zotero/import', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id), true);
            const connection = store.zoteroConnections.find((c) => c.institutionId === request.appAuth.institutionId && c.userId === request.appAuth.userId);
            if (!connection)
                throw new ApiError(409, 'ZOTERO_NOT_CONNECTED', 'Connect Zotero before importing references.');
            const input = z.object({
                references: z.array(z.object({
                    itemKey: z.string().trim().min(1),
                    libraryId: z.string().trim().optional(),
                    libraryVersion: z.number().int().nonnegative().optional(),
                    refType: z.enum(['journal_article', 'book', 'chapter', 'conference_paper', 'thesis', 'website', 'report']).default('journal_article'),
                    title: z.string().trim().min(1),
                    authors: z.array(z.string()).default([]),
                    year: z.number().int().nullable().optional(),
                    containerTitle: z.string().nullable().optional(),
                    publisher: z.string().nullable().optional(),
                    doi: z.string().trim().nullable().optional(),
                    url: z.string().nullable().optional(),
                })).min(1),
            }).parse(request.body);
            let imported = 0;
            let duplicates = 0;
            for (const importedRef of input.references) {
                const normalizedTitle = importedRef.title.trim().toLowerCase().replace(/\s+/g, ' ');
                const duplicate = project.references.find((r) => {
                    if (r.provenance?.sourceProvider === 'ZOTERO'
                        && r.provenance.externalLibraryId === (importedRef.libraryId ?? connection.zoteroUserId)
                        && r.provenance.externalItemId === importedRef.itemKey)
                        return true;
                    if (importedRef.doi && r.doi?.toLowerCase() === importedRef.doi.toLowerCase())
                        return true;
                    const metadataTitle = r.title.trim().toLowerCase().replace(/\s+/g, ' ');
                    const sameAuthors = importedRef.authors.length > 0
                        && r.authors.some((author) => importedRef.authors.map((a) => a.toLowerCase()).includes(author.toLowerCase()));
                    return metadataTitle === normalizedTitle && sameAuthors && r.year === importedRef.year;
                });
                if (duplicate) {
                    duplicates += 1;
                    continue;
                }
                project.references.push({
                    id: `ref_${randomUUID().slice(0, 8)}`,
                    refType: importedRef.refType,
                    title: importedRef.title,
                    authors: importedRef.authors,
                    year: importedRef.year,
                    containerTitle: importedRef.containerTitle,
                    publisher: importedRef.publisher,
                    doi: importedRef.doi,
                    url: importedRef.url,
                    verificationState: 'IMPORTED',
                    provenance: {
                        sourceProvider: 'ZOTERO',
                        externalLibraryId: importedRef.libraryId ?? connection.zoteroUserId,
                        externalItemId: importedRef.itemKey,
                        importedAt: new Date().toISOString(),
                        lastSyncedAt: new Date().toISOString(),
                        libraryVersion: importedRef.libraryVersion,
                    },
                });
                imported += 1;
            }
            connection.lastSyncedAt = new Date().toISOString();
            connection.lastSyncStatus = 'SYNCED';
            connection.lastSyncError = undefined;
            response.status(201).json({ imported, duplicates, lastSyncedAt: connection.lastSyncedAt });
        }
        catch (error) {
            next(error);
        }
    });
    router.post('/research/projects/:id/bibliography', requireAuth, requireTenant, (request, response, next) => {
        try {
            const { project } = assertProjectAccess(request, String(request.params.id));
            const input = z.object({
                style: z.enum(['APA', 'MLA', 'Chicago', 'Harvard', 'IEEE']),
                referenceIds: z.array(z.string()).optional(),
            }).parse(request.body);
            const refs = input.referenceIds
                ? project.references.filter((r) => input.referenceIds.includes(r.id))
                : project.references;
            if (refs.length === 1 && input.referenceIds?.length === 1) {
                const single = formatCitation(refs[0], input.style, 1);
                if (!single.ok) {
                    throw new ApiError(422, 'MISSING_CITATION_FIELDS', `Cannot generate citation for "${refs[0].title}": missing ${single.missingFields.join(', ')}.`, single.missingFields.map((field) => ({ field, code: 'REQUIRED_FIELD_MISSING', message: `Missing ${field}` })));
                }
                response.json({ style: input.style, entries: [{ id: refs[0].id, text: single.text, unverified: single.unverified }] });
                return;
            }
            const bib = formatBibliography(refs, input.style);
            if (!bib.ok) {
                throw new ApiError(422, 'MISSING_CITATION_FIELDS', `Generation blocked: ${bib.errors.map((e) => `"${e.title}" is missing ${e.missingFields.join(', ')}`).join('; ')}.`, bib.errors.flatMap((e) => e.missingFields.map((field) => ({ field, code: 'REQUIRED_FIELD_MISSING', message: `${e.title}: missing ${field}` }))));
            }
            response.json({ style: input.style, entries: bib.entries });
        }
        catch (error) {
            next(error);
        }
    });
    return router;
}
