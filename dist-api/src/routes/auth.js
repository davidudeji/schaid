import { Router } from 'express';
import { z } from 'zod';
import { randomUUID, createHash } from 'node:crypto';
import { ApiError, notFound } from '../errors.js';
import { generateOpaqueToken, hashPassword, hashToken, signDownloadUrl, validatePasswordStrength, verifyDownloadUrl, verifyPassword, } from '../domain/security.js';
import { getJwtSecret, getRequestId, issueAccessToken, pushNotification, recordAudit, requireAuthMiddleware, requirePerm, requireTenant, } from '../context.js';
import { getPermissionsForRoles } from '../store.js';
import { DEFAULT_ATTENDANCE_POLICY } from '../domain/geolocation.js';
import { getAcademicPolicy } from '../domain/academicPolicy.js';
export function createAuthRouter(store) {
    const router = Router();
    const requireAuth = requireAuthMiddleware(store);
    // POST /api/v1/auth/login (AUTH-003, AC-AUTH-004)
    router.post('/auth/login', (request, response, next) => {
        try {
            const input = z.object({
                email: z.string().trim().toLowerCase().email().max(254),
                password: z.string().min(1),
                institutionId: z.string().optional(),
            }).parse(request.body);
            const user = store.users.find((u) => u.email === input.email);
            if (!user) {
                throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
            }
            if (user.lockedUntil && user.lockedUntil > Date.now()) {
                throw new ApiError(423, 'ACCOUNT_LOCKED', 'Invalid email or password. Account temporarily locked.');
            }
            if (!verifyPassword(input.password, user.passwordHash)) {
                user.failedLoginCount += 1;
                if (user.failedLoginCount >= 5) {
                    user.lockedUntil = Date.now() + 15 * 60 * 1000;
                    user.failedLoginCount = 0;
                }
                throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
            }
            user.failedLoginCount = 0;
            user.lockedUntil = undefined;
            const activeMemberships = store.memberships.filter((m) => m.userId === user.id && m.status === 'ACTIVE');
            const selected = input.institutionId
                ? activeMemberships.find((m) => m.institutionId === input.institutionId)
                : activeMemberships[0];
            const roleKeys = selected?.roleKeys ?? [];
            const permissions = Array.from(new Set([
                ...(user.isPlatformAdmin ? getPermissionsForRoles(['super_admin']) : []),
                ...getPermissionsForRoles(roleKeys),
            ]));
            const refreshToken = generateOpaqueToken();
            const familyId = randomUUID();
            store.refreshSessions.push({
                id: `ref_${randomUUID().slice(0, 8)}`,
                userId: user.id,
                familyId,
                tokenHash: hashToken(refreshToken),
                expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
            });
            const accessToken = issueAccessToken({
                userId: user.id,
                institutionId: selected?.institutionId,
                membershipId: selected?.id,
                roleKeys,
                permissions,
                isPlatformAdmin: user.isPlatformAdmin,
            });
            if (selected) {
                recordAudit(store, {
                    institutionId: selected.institutionId,
                    actorId: user.id,
                    action: 'AUTH_LOGIN',
                    entityType: 'User',
                    entityId: user.id,
                    requestId: getRequestId(request),
                    summary: { email: user.email },
                });
            }
            response.json({
                accessToken,
                refreshToken,
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    preferredName: user.preferredName,
                    timeZone: user.timeZone,
                    isPlatformAdmin: user.isPlatformAdmin,
                },
                activeInstitutionId: selected?.institutionId ?? null,
                memberships: activeMemberships.map((m) => ({
                    id: m.id,
                    institutionId: m.institutionId,
                    institution: store.institutions.find((i) => i.id === m.institutionId),
                    roleKeys: m.roleKeys,
                })),
            });
        }
        catch (error) {
            next(error);
        }
    });
    // POST /api/v1/auth/refresh (AUTH-011)
    router.post('/auth/refresh', (request, response, next) => {
        try {
            const input = z.object({ refreshToken: z.string().min(1) }).parse(request.body);
            const tokenHash = hashToken(input.refreshToken);
            const session = store.refreshSessions.find((s) => s.tokenHash === tokenHash);
            if (!session || session.revokedAt || session.expiresAt < Date.now()) {
                throw new ApiError(401, 'INVALID_REFRESH', 'Refresh token is invalid or expired.');
            }
            if (session.rotatedAt) {
                // Reuse of rotated token revokes entire family (AUTH-011)
                for (const item of store.refreshSessions) {
                    if (item.familyId === session.familyId) {
                        item.revokedAt = Date.now();
                    }
                }
                throw new ApiError(401, 'TOKEN_REUSE_DETECTED', 'Session revoked due to token reuse.');
            }
            session.rotatedAt = Date.now();
            const nextRefresh = generateOpaqueToken();
            store.refreshSessions.push({
                id: `ref_${randomUUID().slice(0, 8)}`,
                userId: session.userId,
                familyId: session.familyId,
                tokenHash: hashToken(nextRefresh),
                expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
            });
            const user = store.users.find((u) => u.id === session.userId);
            if (!user) {
                throw new ApiError(401, 'UNAUTHENTICATED', 'User no longer exists.');
            }
            const activeMembership = store.memberships.find((m) => m.userId === user.id && m.status === 'ACTIVE');
            const roleKeys = activeMembership?.roleKeys ?? [];
            const permissions = Array.from(new Set([
                ...(user.isPlatformAdmin ? getPermissionsForRoles(['super_admin']) : []),
                ...getPermissionsForRoles(roleKeys),
            ]));
            const accessToken = issueAccessToken({
                userId: user.id,
                institutionId: activeMembership?.institutionId,
                membershipId: activeMembership?.id,
                roleKeys,
                permissions,
                isPlatformAdmin: user.isPlatformAdmin,
            });
            response.json({ accessToken, refreshToken: nextRefresh });
        }
        catch (error) {
            next(error);
        }
    });
    // POST /api/v1/auth/logout
    router.post('/auth/logout', (request, response, next) => {
        try {
            const input = z.object({ refreshToken: z.string().optional() }).parse(request.body ?? {});
            if (input.refreshToken) {
                const tokenHash = hashToken(input.refreshToken);
                const session = store.refreshSessions.find((s) => s.tokenHash === tokenHash);
                if (session) {
                    session.revokedAt = Date.now();
                }
            }
            response.json({ ok: true });
        }
        catch (error) {
            next(error);
        }
    });
    // POST /api/v1/auth/password-reset/request (AUTH-004, AC-AUTH-005)
    router.post('/auth/password-reset/request', (request, response, next) => {
        try {
            const input = z.object({ email: z.string().trim().toLowerCase().email().max(254) }).parse(request.body);
            const user = store.users.find((u) => u.email === input.email);
            let devToken;
            if (user) {
                const token = generateOpaqueToken();
                store.passwordResets.push({
                    id: `rst_${randomUUID().slice(0, 8)}`,
                    userId: user.id,
                    tokenHash: hashToken(token),
                    expiresAt: Date.now() + 30 * 60 * 1000,
                });
                if (process.env.NODE_ENV !== 'production') {
                    devToken = token;
                }
            }
            // Indistinguishable response for existing and absent emails (AC-AUTH-005)
            response.json({
                message: 'If an account matches that email, a password reset link has been sent.',
                ...(devToken ? { devResetToken: devToken } : {}),
            });
        }
        catch (error) {
            next(error);
        }
    });
    // POST /api/v1/auth/password-reset/confirm (AUTH-004, AC-AUTH-003, AC-AUTH-006)
    router.post('/auth/password-reset/confirm', (request, response, next) => {
        try {
            const input = z.object({
                token: z.string().min(1),
                newPassword: z.string(),
            }).parse(request.body);
            const passwordError = validatePasswordStrength(input.newPassword);
            if (passwordError) {
                throw new ApiError(400, 'WEAK_PASSWORD', passwordError, [
                    { field: 'newPassword', code: 'PASSWORD_POLICY', message: passwordError },
                ]);
            }
            const tokenHash = hashToken(input.token);
            const reset = store.passwordResets.find((r) => r.tokenHash === tokenHash);
            if (!reset || reset.usedAt || reset.expiresAt < Date.now()) {
                throw new ApiError(400, 'INVALID_TOKEN', 'Password reset token is invalid or expired.');
            }
            const user = store.users.find((u) => u.id === reset.userId);
            if (!user) {
                throw new ApiError(400, 'INVALID_TOKEN', 'Password reset token is invalid.');
            }
            reset.usedAt = Date.now();
            user.passwordHash = hashPassword(input.newPassword);
            user.failedLoginCount = 0;
            user.lockedUntil = undefined;
            // Revoke all existing sessions on reset (AC-AUTH-006)
            for (const session of store.refreshSessions) {
                if (session.userId === user.id) {
                    session.revokedAt = Date.now();
                }
            }
            response.json({ ok: true });
        }
        catch (error) {
            next(error);
        }
    });
    // POST /api/v1/invitations/accept (AUTH-001, AC-AUTH-001, AC-AUTH-002)
    router.post('/invitations/accept', (request, response, next) => {
        try {
            const input = z.object({
                token: z.string().min(1),
                name: z.string().trim().min(1).max(100),
                password: z.string(),
            }).parse(request.body);
            const passwordError = validatePasswordStrength(input.password);
            if (passwordError) {
                throw new ApiError(400, 'WEAK_PASSWORD', passwordError, [
                    { field: 'password', code: 'PASSWORD_POLICY', message: passwordError },
                ]);
            }
            const tokenHash = hashToken(input.token);
            const invite = store.invitations.find((i) => i.tokenHash === tokenHash);
            if (!invite || invite.acceptedAt || invite.expiresAt < Date.now()) {
                throw new ApiError(400, 'INVALID_INVITATION', 'This invitation link is invalid or has expired.');
            }
            let user = store.users.find((u) => u.email === invite.email);
            if (!user) {
                user = {
                    id: `usr_${randomUUID().slice(0, 8)}`,
                    email: invite.email,
                    name: input.name,
                    timeZone: 'UTC',
                    isPlatformAdmin: false,
                    passwordHash: hashPassword(input.password),
                    failedLoginCount: 0,
                };
                store.users.push(user);
            }
            let membership = store.memberships.find((m) => m.institutionId === invite.institutionId && m.userId === user.id);
            if (!membership) {
                membership = {
                    id: `mem_${randomUUID().slice(0, 8)}`,
                    institutionId: invite.institutionId,
                    userId: user.id,
                    status: 'ACTIVE',
                    roleKeys: invite.roleKeys,
                    joinedAt: new Date().toISOString(),
                };
                store.memberships.push(membership);
            }
            else {
                membership.status = 'ACTIVE';
                membership.roleKeys = Array.from(new Set([...membership.roleKeys, ...invite.roleKeys]));
            }
            invite.acceptedAt = Date.now();
            recordAudit(store, {
                institutionId: invite.institutionId,
                actorId: user.id,
                action: 'INVITATION_ACCEPTED',
                entityType: 'Membership',
                entityId: membership.id,
                requestId: getRequestId(request),
                summary: { email: user.email, roles: membership.roleKeys },
            });
            response.status(201).json({ userId: user.id, membershipId: membership.id, institutionId: invite.institutionId });
        }
        catch (error) {
            next(error);
        }
    });
    // GET /api/v1/auth/me
    router.get('/auth/me', requireAuth, (request, response) => {
        const auth = request.appAuth;
        const user = store.users.find((u) => u.id === auth.userId);
        const memberships = store.memberships
            .filter((m) => m.userId === user.id && m.status === 'ACTIVE')
            .map((m) => ({
            id: m.id,
            institutionId: m.institutionId,
            institution: store.institutions.find((i) => i.id === m.institutionId),
            roleKeys: m.roleKeys,
        }));
        response.json({
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                preferredName: user.preferredName,
                phone: user.phone,
                timeZone: user.timeZone,
                isPlatformAdmin: user.isPlatformAdmin,
            },
            activeInstitutionId: auth.institutionId ?? null,
            roleKeys: auth.roleKeys,
            permissions: auth.permissions,
            memberships,
        });
    });
    // POST /api/v1/auth/switch-institution (AUTH-005, AC-AUTH-007)
    router.post('/auth/switch-institution', requireAuth, (request, response, next) => {
        try {
            const input = z.object({ institutionId: z.string().min(1) }).parse(request.body);
            const auth = request.appAuth;
            const user = store.users.find((u) => u.id === auth.userId);
            const membership = store.memberships.find((m) => m.userId === user.id && m.institutionId === input.institutionId && m.status === 'ACTIVE');
            if (!membership) {
                throw notFound(getRequestId(request));
            }
            const institution = store.institutions.find((i) => i.id === input.institutionId);
            if (!institution || institution.status === 'SUSPENDED') {
                throw new ApiError(403, 'INSTITUTION_SUSPENDED', 'This institution is unavailable.');
            }
            const permissions = Array.from(new Set([
                ...(user.isPlatformAdmin ? getPermissionsForRoles(['super_admin']) : []),
                ...getPermissionsForRoles(membership.roleKeys),
            ]));
            const accessToken = issueAccessToken({
                userId: user.id,
                institutionId: institution.id,
                membershipId: membership.id,
                roleKeys: membership.roleKeys,
                permissions,
                isPlatformAdmin: user.isPlatformAdmin,
            });
            response.json({
                accessToken,
                activeInstitutionId: institution.id,
                roleKeys: membership.roleKeys,
                permissions,
            });
        }
        catch (error) {
            next(error);
        }
    });
    // PATCH /api/v1/profile (AUTH-012)
    router.patch('/profile', requireAuth, (request, response, next) => {
        try {
            const input = z.object({
                name: z.string().trim().min(1).max(100).optional(),
                preferredName: z.string().trim().max(100).optional(),
                phone: z.string().trim().max(40).optional(),
                timeZone: z.string().trim().min(1).optional(),
            }).parse(request.body);
            const user = store.users.find((u) => u.id === request.appAuth.userId);
            if (input.name !== undefined)
                user.name = input.name;
            if (input.preferredName !== undefined)
                user.preferredName = input.preferredName;
            if (input.phone !== undefined)
                user.phone = input.phone;
            if (input.timeZone !== undefined)
                user.timeZone = input.timeZone;
            response.json({
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    preferredName: user.preferredName,
                    phone: user.phone,
                    timeZone: user.timeZone,
                },
            });
        }
        catch (error) {
            next(error);
        }
    });
    // POST /api/v1/platform/institutions (TEN-001, TEN-002)
    router.post('/platform/institutions', requireAuth, requirePerm('institution.manage'), (request, response, next) => {
        try {
            const input = z.object({
                name: z.string().trim().min(1).max(160),
                shortCode: z.string().trim().min(1).max(12).regex(/^[A-Z0-9-]+$/),
                country: z.string().trim().min(1).max(80),
                timeZone: z.string().trim().min(1).default('UTC'),
                firstAdministratorEmail: z.string().trim().toLowerCase().email().max(254),
            }).parse(request.body);
            if (store.institutions.some((i) => i.shortCode === input.shortCode)) {
                throw new ApiError(409, 'CONFLICT', 'The institution short code is already in use.');
            }
            const institution = {
                id: `inst_${randomUUID().slice(0, 8)}`,
                name: input.name,
                shortCode: input.shortCode,
                country: input.country,
                timeZone: input.timeZone,
                status: 'ACTIVE',
                absentPolicy: 'UNRESOLVED',
                attendancePolicy: { ...DEFAULT_ATTENDANCE_POLICY },
                academicPolicy: getAcademicPolicy(),
                createdAt: new Date().toISOString(),
            };
            store.institutions.push(institution);
            const inviteToken = generateOpaqueToken();
            store.invitations.push({
                id: `inv_${randomUUID().slice(0, 8)}`,
                institutionId: institution.id,
                email: input.firstAdministratorEmail,
                tokenHash: hashToken(inviteToken),
                roleKeys: ['school_admin'],
                expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
            });
            recordAudit(store, {
                institutionId: institution.id,
                actorId: request.appAuth.userId,
                action: 'INSTITUTION_CREATED',
                entityType: 'Institution',
                entityId: institution.id,
                requestId: getRequestId(request),
                summary: { name: institution.name, shortCode: institution.shortCode },
            });
            response.status(201).json({ institution, devInviteToken: inviteToken });
        }
        catch (error) {
            next(error);
        }
    });
    // GET /api/v1/platform/institutions
    router.get('/platform/institutions', requireAuth, requirePerm('institution.read'), (_request, response) => {
        response.json({ items: store.institutions, page: { defaultSize: 25, size: store.institutions.length } });
    });
    // POST /api/v1/platform/institutions/:id/suspend & reactivate (AUTH-010, AC-TEN-005)
    router.post('/platform/institutions/:id/suspend', requireAuth, requirePerm('institution.manage'), (request, response, next) => {
        const institution = store.institutions.find((i) => i.id === request.params.id);
        if (!institution) {
            next(notFound(getRequestId(request)));
            return;
        }
        institution.status = 'SUSPENDED';
        recordAudit(store, {
            institutionId: institution.id,
            actorId: request.appAuth.userId,
            action: 'INSTITUTION_SUSPENDED',
            entityType: 'Institution',
            entityId: institution.id,
            requestId: getRequestId(request),
            summary: { status: 'SUSPENDED' },
        });
        response.json({ institution });
    });
    router.post('/platform/institutions/:id/reactivate', requireAuth, requirePerm('institution.manage'), (request, response, next) => {
        const institution = store.institutions.find((i) => i.id === request.params.id);
        if (!institution) {
            next(notFound(getRequestId(request)));
            return;
        }
        institution.status = 'ACTIVE';
        recordAudit(store, {
            institutionId: institution.id,
            actorId: request.appAuth.userId,
            action: 'INSTITUTION_REACTIVATED',
            entityType: 'Institution',
            entityId: institution.id,
            requestId: getRequestId(request),
            summary: { status: 'ACTIVE' },
        });
        response.json({ institution });
    });
    // POST /api/v1/invitations (AUTH-001, SYS-003)
    router.post('/invitations', requireAuth, requireTenant, requirePerm('user.invite'), (request, response, next) => {
        try {
            const input = z.object({
                email: z.string().trim().toLowerCase().email().max(254),
                roleKeys: z.array(z.string()).min(1),
            }).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const token = generateOpaqueToken();
            const invite = {
                id: `inv_${randomUUID().slice(0, 8)}`,
                institutionId,
                email: input.email,
                tokenHash: hashToken(token),
                roleKeys: input.roleKeys,
                expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
            };
            store.invitations.push(invite);
            // Enqueue outbox email job (AC-SYS-001)
            store.outboxJobs.push({
                id: `job_${randomUUID().slice(0, 8)}`,
                institutionId,
                principalType: 'USER',
                principalId: request.appAuth.userId,
                jobType: 'SEND_INVITATION_EMAIL',
                payload: { email: input.email, invitationId: invite.id },
                attempts: 0,
                maxAttempts: 3,
                status: 'PENDING',
            });
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'INVITATION_CREATED',
                entityType: 'Invitation',
                entityId: invite.id,
                requestId: getRequestId(request),
                summary: { email: input.email, roleKeys: input.roleKeys },
            });
            response.status(201).json({
                invitation: { id: invite.id, email: invite.email, roleKeys: invite.roleKeys, expiresAt: invite.expiresAt },
                devInviteToken: token,
            });
        }
        catch (error) {
            next(error);
        }
    });
    // GET /api/v1/memberships
    router.get('/memberships', requireAuth, requireTenant, requirePerm('membership.read'), (request, response) => {
        const institutionId = request.appAuth.institutionId;
        const items = store.memberships
            .filter((m) => m.institutionId === institutionId)
            .map((m) => {
            const user = store.users.find((u) => u.id === m.userId);
            return {
                id: m.id,
                userId: m.userId,
                status: m.status,
                roleKeys: m.roleKeys,
                joinedAt: m.joinedAt,
                user: user ? { id: user.id, email: user.email, name: user.name } : null,
            };
        });
        response.json({ items, page: { defaultSize: 25, size: items.length } });
    });
    // PUT /api/v1/memberships/:id/roles (AUTH-007, AC-AUTH-010)
    router.put('/memberships/:id/roles', requireAuth, requireTenant, requirePerm('role.assign'), (request, response, next) => {
        try {
            const input = z.object({ roleKeys: z.array(z.string()).min(1) }).parse(request.body);
            const institutionId = request.appAuth.institutionId;
            const membership = store.memberships.find((m) => m.id === request.params.id && m.institutionId === institutionId);
            if (!membership) {
                throw notFound(getRequestId(request));
            }
            const wasSchoolAdmin = membership.roleKeys.includes('school_admin') && membership.status === 'ACTIVE';
            const willBeSchoolAdmin = input.roleKeys.includes('school_admin');
            if (wasSchoolAdmin && !willBeSchoolAdmin) {
                const activeAdmins = store.memberships.filter((m) => m.institutionId === institutionId && m.status === 'ACTIVE' && m.roleKeys.includes('school_admin'));
                if (activeAdmins.length <= 1) {
                    throw new ApiError(409, 'LAST_ADMIN_PROTECTED', 'An institution must retain at least one active School Administrator.');
                }
            }
            const previous = [...membership.roleKeys];
            membership.roleKeys = input.roleKeys;
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'ROLE_CHANGED',
                entityType: 'Membership',
                entityId: membership.id,
                requestId: getRequestId(request),
                summary: { previous, next: input.roleKeys },
            });
            response.json({ membership });
        }
        catch (error) {
            next(error);
        }
    });
    // POST /api/v1/memberships/:id/deactivate (AUTH-009, AC-AUTH-009, AC-AUTH-010)
    router.post('/memberships/:id/deactivate', requireAuth, requireTenant, requirePerm('membership.manage'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const membership = store.memberships.find((m) => m.id === request.params.id && m.institutionId === institutionId);
            if (!membership) {
                throw notFound(getRequestId(request));
            }
            if (membership.status === 'ACTIVE' && membership.roleKeys.includes('school_admin')) {
                const activeAdmins = store.memberships.filter((m) => m.institutionId === institutionId && m.status === 'ACTIVE' && m.roleKeys.includes('school_admin'));
                if (activeAdmins.length <= 1) {
                    throw new ApiError(409, 'LAST_ADMIN_PROTECTED', 'Cannot deactivate the last active School Administrator.');
                }
            }
            membership.status = 'INACTIVE';
            // Revoke refresh sessions for user (AC-AUTH-009)
            for (const session of store.refreshSessions) {
                if (session.userId === membership.userId) {
                    session.revokedAt = Date.now();
                }
            }
            recordAudit(store, {
                institutionId,
                actorId: request.appAuth.userId,
                action: 'MEMBERSHIP_CHANGED',
                entityType: 'Membership',
                entityId: membership.id,
                requestId: getRequestId(request),
                summary: { status: 'INACTIVE' },
            });
            response.json({ membership });
        }
        catch (error) {
            next(error);
        }
    });
    // GET /api/v1/audit-logs (SYS-008, SYS-009, AC-SYS-002)
    router.get('/audit-logs', requireAuth, requireTenant, requirePerm('audit.read'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const query = z.object({
                limit: z.coerce.number().int().min(1).default(25),
                cursor: z.string().optional(),
                action: z.string().optional(),
            }).parse(request.query);
            const cap = Math.min(query.limit, 100);
            let list = store.auditEntries.filter((e) => e.institutionId === institutionId);
            if (query.action) {
                list = list.filter((e) => e.action === query.action);
            }
            const startIndex = query.cursor ? Math.max(0, list.findIndex((e) => e.id === query.cursor) + 1) : 0;
            const slice = list.slice(startIndex, startIndex + cap);
            const nextCursor = startIndex + cap < list.length ? slice[slice.length - 1]?.id ?? null : null;
            response.json({ items: slice, nextCursor, page: { defaultSize: 25, maxSize: 100, size: slice.length } });
        }
        catch (error) {
            next(error);
        }
    });
    // GET /api/v1/notifications & POST /api/v1/notifications/:id/read
    router.get('/notifications', requireAuth, requireTenant, (request, response) => {
        const { institutionId, userId } = request.appAuth;
        const items = store.notifications.filter((n) => n.institutionId === institutionId && n.userId === userId);
        response.json({ items });
    });
    router.post('/notifications/:id/read', requireAuth, requireTenant, (request, response, next) => {
        const { institutionId, userId } = request.appAuth;
        const notif = store.notifications.find((n) => n.id === request.params.id && n.institutionId === institutionId && n.userId === userId);
        if (!notif) {
            next(notFound(getRequestId(request)));
            return;
        }
        notif.readAt = new Date().toISOString();
        response.json({ notification: notif });
    });
    // Files & Signed URLs (SYS-004, SYS-005, AC-LMS-006, AC-RES-006, AC-SYS-006, AC-TEN-003)
    router.post('/files', requireAuth, requireTenant, requirePerm('file.write'), (request, response, next) => {
        try {
            const input = z.object({
                ownerType: z.string().min(1),
                ownerId: z.string().min(1),
                fileName: z.string().min(1),
                mimeType: z.string().min(1),
                sizeBytes: z.number().int().positive(),
                contentText: z.string().optional(),
            }).parse(request.body);
            const allowedMimes = new Set(['application/pdf', 'text/plain', 'image/png', 'image/jpeg']);
            if (!allowedMimes.has(input.mimeType) || /\.(exe|bat|sh|js|msi)$/i.test(input.fileName)) {
                throw new ApiError(400, 'UNSUPPORTED_FILE', 'File type is rejected by content validation.');
            }
            if (input.sizeBytes > 10 * 1024 * 1024) {
                throw new ApiError(400, 'FILE_TOO_LARGE', 'File exceeds the 10 MB limit.');
            }
            const institutionId = request.appAuth.institutionId;
            const id = `fil_${randomUUID().slice(0, 8)}`;
            const checksumSha = createHash('sha256')
                .update(input.contentText ?? `${input.fileName}:${input.sizeBytes}`)
                .digest('hex');
            const record = {
                id,
                institutionId,
                ownerType: input.ownerType,
                ownerId: input.ownerId,
                storageKey: `${institutionId}/${input.ownerType}/${id}-${input.fileName}`,
                fileName: input.fileName,
                mimeType: input.mimeType,
                sizeBytes: input.sizeBytes,
                checksumSha,
                scanStatus: 'AVAILABLE',
                contentText: input.contentText,
            };
            store.files.push(record);
            response.status(201).json({ file: record });
        }
        catch (error) {
            next(error);
        }
    });
    router.get('/files/:id/signed-url', requireAuth, requireTenant, requirePerm('file.read'), (request, response, next) => {
        const institutionId = request.appAuth.institutionId;
        const file = store.files.find((f) => f.id === request.params.id && f.institutionId === institutionId);
        if (!file) {
            next(notFound(getRequestId(request)));
            return;
        }
        if (file.scanStatus !== 'AVAILABLE') {
            next(new ApiError(403, 'FILE_UNAVAILABLE', 'File has not passed security scanning.'));
            return;
        }
        const { expiresAt, signature } = signDownloadUrl(file.id, institutionId, getJwtSecret(), 300);
        response.json({
            url: `/api/v1/files/${file.id}/download?expiresAt=${expiresAt}&sig=${signature}`,
            expiresAt,
            signature,
        });
    });
    router.get('/files/:id/download', requireAuth, requireTenant, requirePerm('file.read'), (request, response, next) => {
        try {
            const institutionId = request.appAuth.institutionId;
            const file = store.files.find((f) => f.id === request.params.id && f.institutionId === institutionId);
            if (!file) {
                throw notFound(getRequestId(request));
            }
            const query = z.object({
                expiresAt: z.coerce.number().int(),
                sig: z.string().min(1),
            }).parse(request.query);
            if (!verifyDownloadUrl(file.id, institutionId, query.expiresAt, query.sig, getJwtSecret())) {
                throw new ApiError(403, 'SIGNED_URL_INVALID', 'Signed download URL is invalid or expired.');
            }
            response.json({
                fileName: file.fileName,
                mimeType: file.mimeType,
                storageKey: file.storageKey,
                contentText: file.contentText ?? '',
            });
        }
        catch (error) {
            next(error);
        }
    });
    // Expose helper for testing/demo notification push
    void pushNotification;
    return router;
}
