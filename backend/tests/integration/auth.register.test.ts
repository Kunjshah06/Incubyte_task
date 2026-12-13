import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';
import { prisma } from '../../src/config/prisma';

const app = createApp();

describe('POST /api/auth/register (TDD)', () => {
  it('registers a regular user with normalized email, hashed password, and no exposed hash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '  Alice Johnson  ',
      email: 'Alice.Johnson@Example.COM ',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({
      name: 'Alice Johnson',
      email: 'alice.johnson@example.com',
      role: 'USER',
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.password).toBeUndefined();

    const stored = await prisma.user.findUnique({
      where: { email: 'alice.johnson@example.com' },
    });
    expect(stored).not.toBeNull();
    expect(stored?.role).toBe('USER');
    expect(stored?.passwordHash).not.toBe('Password123!');
    expect(stored?.passwordHash.startsWith('$2')).toBe(true);
  });

  it('rejects duplicate email registration case-insensitively', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    const duplicate = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: 'ALICE@example.com',
      password: 'Password456!',
    });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.success).toBe(false);
    expect(duplicate.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('rejects invalid email format', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'not-an-email',
      password: 'Password123!',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects weak password shorter than 8 characters', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'short',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects missing or empty name', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: '   ',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('prevents public registration from elevating role to ADMIN', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Sneaky User',
      email: 'sneaky@example.com',
      password: 'Password123!',
      role: 'ADMIN',
    });

    if (res.status === 201) {
      expect(res.body.data.user.role).toBe('USER');
      const stored = await prisma.user.findUnique({ where: { email: 'sneaky@example.com' } });
      expect(stored?.role).toBe('USER');
    } else {
      expect(res.status).toBe(400);
    }
  });
});
