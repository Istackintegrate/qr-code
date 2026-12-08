import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
export const db = globalForPrisma.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export const databaseReady = () => Boolean(process.env.DATABASE_URL);

export const audit = (userId: string, action: string, detail = "") =>
  db.auditLog.create({ data: { userId, action, detail: detail.slice(0, 200) } });
