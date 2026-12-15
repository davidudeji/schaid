import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { randomUUID } from 'node:crypto';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details: Array<{ field?: string; code: string; message: string }> = [],
  ) {
    super(message);
  }
}

export function notFound(requestId: string): ApiError {
  return new ApiError(404, 'NOT_FOUND', 'The resource was not found.', [
    { code: 'NOT_FOUND', message: `Request ${requestId} returned no tenant-scoped resource.` },
  ]);
}

export function errorHandler(error: unknown, request: Request, response: Response, _next: NextFunction) {
  const requestId = request.headers['x-request-id']?.toString() || randomUUID();
  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The request is invalid.',
        details: error.issues.map((issue) => ({
          field: issue.path.join('.'),
          code: 'INVALID_VALUE',
          message: issue.message,
        })),
        requestId,
      },
    });
    return;
  }
  if (error instanceof ApiError) {
    response.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
        requestId,
      },
    });
    return;
  }
  console.error(JSON.stringify({ requestId, method: request.method, path: request.path, error: 'Unhandled server error' }));
  response.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'The request could not be completed.',
      details: [],
      requestId,
    },
  });
}
