import { Prisma, Role, User } from '@prisma/client';
import { userRepository, UserRepository } from '../repositories/user.repository';
import { ConflictError } from '../utils/errors';
import { hashPassword } from '../utils/password';
import { RegisterInput } from '../validators/auth.validator';

export interface PublicUserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
}

export function toPublicUser(user: User): PublicUserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export class AuthService {
  constructor(private readonly users: UserRepository = userRepository) {}

  async register(input: RegisterInput): Promise<{ user: PublicUserDto }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.users.findByEmail(normalizedEmail);

    if (existing) {
      throw new ConflictError(
        'An account with this email already exists',
        'EMAIL_ALREADY_EXISTS',
      );
    }

    const passwordHash = await hashPassword(input.password);

    try {
      const created = await this.users.create({
        name: input.name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: Role.USER,
      });

      return { user: toPublicUser(created) };
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictError(
          'An account with this email already exists',
          'EMAIL_ALREADY_EXISTS',
        );
      }
      throw err;
    }
  }
}

export const authService = new AuthService();
