import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const hasCurrentModels = (client?: PrismaClient) =>
  Boolean(
    client &&
      "person" in client &&
      "taskAssignment" in client &&
      "lineMessageLog" in client &&
      "meeting" in client
  );

export const prisma = hasCurrentModels(globalForPrisma.prisma)
  ? globalForPrisma.prisma!
  : new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
