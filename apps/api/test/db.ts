import type { PrismaService } from '../src/prisma/prisma.service';

export async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "RefreshToken",
      "WorkspaceMember",
      "Message",
      "Task",
      "Notification",
      "File",
      "Workspace",
      "User"
    RESTART IDENTITY CASCADE
  `);
}