import { Router } from 'express';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { notFound } from '../errors.js';
import { getRequestId, requireAuthMiddleware, requireTenant } from '../context.js';
const taskInput = z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(5000).optional(),
    priority: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
    dueDate: z.string().datetime().nullable().optional(),
    status: z.enum(['todo', 'in_progress', 'done', 'unstaged']).optional(),
});
export function createPersonalTasksRouter(store) {
    const router = Router();
    const requireAuth = requireAuthMiddleware(store);
    function findOwnedTask(request, id) {
        const { institutionId, userId } = request.appAuth;
        const task = store.personalTasks.find((item) => item.id === id
            && item.institutionId === institutionId
            && item.ownerId === userId);
        if (!task)
            throw notFound(getRequestId(request));
        return task;
    }
    router.get('/tasks', requireAuth, requireTenant, (request, response) => {
        const { institutionId, userId } = request.appAuth;
        const completed = request.query.completed;
        const status = request.query.status;
        const items = store.personalTasks
            .filter((task) => task.institutionId === institutionId && task.ownerId === userId)
            .filter((task) => completed === undefined || task.isCompleted === (completed === 'true'))
            .filter((task) => status === undefined || task.status === status)
            .sort((a, b) => a.order - b.order || b.createdAt.localeCompare(a.createdAt));
        response.json({ items });
    });
    router.post('/tasks', requireAuth, requireTenant, (request, response, next) => {
        try {
            const input = taskInput.parse(request.body);
            const now = new Date().toISOString();
            const task = {
                id: `ptsk_${randomUUID().slice(0, 8)}`,
                institutionId: request.appAuth.institutionId,
                ownerId: request.appAuth.userId,
                title: input.title,
                description: input.description,
                priority: input.priority ?? 4,
                dueDate: input.dueDate ?? undefined,
                isCompleted: false,
                status: input.status ?? 'todo',
                order: store.personalTasks.length,
                createdAt: now,
                updatedAt: now,
            };
            store.personalTasks.push(task);
            response.status(201).json({ task });
        }
        catch (error) {
            next(error);
        }
    });
    router.patch('/tasks/:id', requireAuth, requireTenant, (request, response, next) => {
        try {
            const task = findOwnedTask(request, String(request.params.id));
            const input = z.object({
                title: z.string().trim().min(1).max(200).optional(),
                description: z.string().trim().max(5000).nullable().optional(),
                priority: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
                dueDate: z.string().datetime().nullable().optional(),
                isCompleted: z.boolean().optional(),
                status: z.enum(['todo', 'in_progress', 'done', 'unstaged']).optional(),
            }).parse(request.body);
            if (input.title !== undefined)
                task.title = input.title;
            if (input.description !== undefined)
                task.description = input.description ?? undefined;
            if (input.priority !== undefined)
                task.priority = input.priority;
            if (input.dueDate !== undefined)
                task.dueDate = input.dueDate ?? undefined;
            if (input.isCompleted !== undefined) {
                task.isCompleted = input.isCompleted;
                task.completedAt = input.isCompleted ? new Date().toISOString() : undefined;
                if (input.isCompleted)
                    task.status = 'done';
                if (!input.isCompleted && task.status === 'done')
                    task.status = 'todo';
            }
            if (input.status !== undefined) {
                task.status = input.status;
                task.isCompleted = input.status === 'done';
                task.completedAt = input.status === 'done' ? new Date().toISOString() : undefined;
            }
            task.updatedAt = new Date().toISOString();
            response.json({ task });
        }
        catch (error) {
            next(error);
        }
    });
    router.delete('/tasks/:id', requireAuth, requireTenant, (request, response, next) => {
        try {
            findOwnedTask(request, String(request.params.id));
            store.personalTasks.splice(store.personalTasks.findIndex((task) => task.id === String(request.params.id)), 1);
            response.json({ deleted: true });
        }
        catch (error) {
            next(error);
        }
    });
    return router;
}
