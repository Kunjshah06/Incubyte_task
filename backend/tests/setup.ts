import dotenv from 'dotenv';
import path from 'path';

// Load test environment before any module reads process.env
dotenv.config({ path: path.resolve(__dirname, '../.env.test'), override: true });

import { afterAll, beforeEach } from 'vitest';
import { prisma } from '../src/config/prisma';
import { resetDatabase } from './helpers/db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await resetDatabase();
  await prisma.$disconnect();
});
