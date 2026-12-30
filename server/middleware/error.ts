import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError, sendError } from '../utils/http.ts';

export function notFoundHandler(_req: Request, res: Response): void {
  sendError(res, 404, 'NOT_FOUND', 'Endpoint not found');
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  void _next;
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    sendError(
      res,
      400,
      'VALIDATION_ERROR',
      firstIssue ? `${firstIssue.path.join('.') || 'field'}: ${firstIssue.message}` : 'Invalid request payload',
      err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    );
    return;
  }

  if (err instanceof SyntaxError && 'status' in err) {
    sendError(res, 400, 'INVALID_JSON', 'Malformed JSON body');
    return;
  }

  console.error('[FlowBoard API error]', err);
  sendError(res, 500, 'INTERNAL_SERVER_ERROR', 'An unexpected server error occurred');
}
