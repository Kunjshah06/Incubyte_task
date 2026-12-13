import { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { authorize } from '../../src/middleware/auth';
import { ForbiddenError, UnauthorizedError } from '../../src/utils/errors';

describe('Role-based authorization middleware (TDD)', () => {
  it('calls next() when user has an allowed role', () => {
    const middleware = authorize('ADMIN');
    const req = {
      user: { id: 'u1', email: 'admin@test.com', name: 'Admin', role: 'ADMIN' },
    } as Request;
    const res = {} as Response;
    const next = vi.fn() as unknown as NextFunction;

    middleware(req, res, next);
    expect(next).toHaveBeenCalledWith();
  });

  it('passes ForbiddenError when regular USER hits ADMIN route', () => {
    const middleware = authorize('ADMIN');
    const req = {
      user: { id: 'u2', email: 'user@test.com', name: 'User', role: 'USER' },
    } as Request;
    const res = {} as Response;
    const next = vi.fn();

    middleware(req, res, next as unknown as NextFunction);
    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(ForbiddenError);
    expect(err.statusCode).toBe(403);
  });

  it('passes UnauthorizedError when req.user is missing', () => {
    const middleware = authorize('ADMIN');
    const req = {} as Request;
    const res = {} as Response;
    const next = vi.fn();

    middleware(req, res, next as unknown as NextFunction);
    expect(next).toHaveBeenCalledTimes(1);
    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(UnauthorizedError);
    expect(err.statusCode).toBe(401);
  });
});
