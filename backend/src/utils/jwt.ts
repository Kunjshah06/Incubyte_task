import jwt, { JsonWebTokenError, SignOptions, TokenExpiredError } from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { env } from '../config/env';
import { UnauthorizedError } from './errors';

export interface JwtTokenPayload {
  sub: string;
  email: string;
  role: Role;
}

export function signAuthToken(payload: JwtTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyAuthToken(token: string): JwtTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtTokenPayload;
    if (!decoded || typeof decoded.sub !== 'string' || !decoded.role) {
      throw new UnauthorizedError('Invalid authentication token', 'INVALID_TOKEN');
    }
    return decoded;
  } catch (err) {
    if (err instanceof TokenExpiredError) {
      throw new UnauthorizedError('Authentication token has expired', 'TOKEN_EXPIRED');
    }
    if (err instanceof JsonWebTokenError) {
      throw new UnauthorizedError('Invalid authentication token', 'INVALID_TOKEN');
    }
    throw err;
  }
}
