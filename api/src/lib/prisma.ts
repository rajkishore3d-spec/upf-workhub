import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/hrcworkhub?schema=public';
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || new PrismaClient({
  adapter,
  // Never return PIN hashes in any query result; opt in explicitly with omit: { pinHash: false } (login only)
  omit: { user: { pinHash: true } },
});

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
