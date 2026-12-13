import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { env } from '../../src/config/env';
import { prisma } from '../../src/config/prisma';
import { hashPassword } from '../../src/utils/password';

const app = createApp();

describe('POST /api/auth/login & GET /api/auth/me (TDD)', () => {
  it('logs in a registered user with valid credentials and returns JWT', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Smith',
      email: 'bob@example.com',
      password: 'Password123!',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'BOB@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.token).toBe('string');
    expect(res.body.data.token.split('.')).toHaveLength(3);
    expect(res.body.data.user).toMatchObject({
      name: 'Bob Smith',
      email: 'bob@example.com',
      role: 'USER',
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects incorrect password with 401', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Smith',
      email: 'bob@example.com',
      password: 'Password123!',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects non-existent email with generic 401 error', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects invalid login payload with 400', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'invalid-email',
      password: '',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns current user on GET /api/auth/me with valid bearer token', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Charlie',
      email: 'charlie@example.com',
      password: 'Password123!',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'charlie@example.com',
      password: 'Password123!',
    });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user).toMatchObject({
      name: 'Charlie',
      email: 'charlie@example.com',
      role: 'USER',
    });
  });

  it('rejects missing bearer token on GET /api/auth/me', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects malformed or tampered JWT token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  it('rejects expired JWT token', async () => {
    const passwordHash = await hashPassword('Password123!');
    const user = await prisma.user.create({
      data: {
        name: 'Expired User',
        email: 'expired@example.com',
        passwordHash,
        role: 'USER',
      },
    });

    const expiredToken = jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      env.JWT_SECRET,
      { expiresIn: -10 },
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });
});
