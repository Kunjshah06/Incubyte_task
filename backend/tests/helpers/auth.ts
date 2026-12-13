import { Role } from '@prisma/client';
import { prisma } from '../../src/config/prisma';
import { signAuthToken } from '../../src/utils/jwt';
import { hashPassword } from '../../src/utils/password';

export async function createTestUser(overrides?: {
  name?: string;
  email?: string;
  password?: string;
  role?: Role;
}) {
  const email = (
    overrides?.email ?? `user-${Date.now()}-${Math.random()}@test.local`
  ).toLowerCase();
  const passwordHash = await hashPassword(overrides?.password ?? 'Password123!');
  const user = await prisma.user.create({
    data: {
      name: overrides?.name ?? 'Test User',
      email,
      passwordHash,
      role: overrides?.role ?? Role.USER,
    },
  });

  const token = signAuthToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  return { user, token };
}
