import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../utils/errors';
import { sendError } from '../utils/apiResponse';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): Response {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.message, err.code, err.details);
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return sendError(res, 400, 'Validation failed', 'VALIDATION_ERROR', details);
  }

  if (err instanceof SyntaxError && 'body' in err) {
    return sendError(res, 400, 'Malformed JSON request body', 'INVALID_JSON');
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return sendError(
        res,
        409,
        'A record with that unique value already exists',
        'DUPLICATE_RESOURCE',
      );
    }
    if (err.code === 'P2025') {
      return sendError(res, 404, 'Requested resource was not found', 'NOT_FOUND');
    }
    if (err.code === 'P2003') {
      return sendError(
        res,
        409,
        'Operation violates referential integrity',
        'FOREIGN_KEY_CONFLICT',
      );
    }
  }

  if (env.NODE_ENV !== 'production' && env.NODE_ENV !== 'test') {
    console.error('[UnhandledError]', err);
  }

  return sendError(res, 500, 'Internal server error', 'INTERNAL_SERVER_ERROR');
}

export function notFoundHandler(_req: Request, res: Response): Response {
  return sendError(res, 404, 'Endpoint not found', 'ROUTE_NOT_FOUND');
}
