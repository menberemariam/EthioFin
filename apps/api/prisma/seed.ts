import { MembershipRole, PrismaClient, WorkspaceType } from "@prisma/client";
import * as argon2 from "argon2";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const displayName = process.env.SEED_ADMIN_NAME?.trim();
  if (!email || !password || !displayName) {
    console.info(
      "Seed skipped: set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, and SEED_ADMIN_NAME to opt in.",
    );
    return;
  }
  if (password.length < 12) {
    throw new Error("SEED_ADMIN_PASSWORD must be at least 12 characters");
  }

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await prisma.$transaction(async (tx) => {
    let user = await tx.user.findUnique({ where: { email } });
    if (!user) {
      user = await tx.user.create({
        data: { email, displayName, passwordHash },
      });
    }

    let workspace = await tx.workspace.findUnique({
      where: { personalOwnerId: user.id },
    });
    if (!workspace) {
      workspace = await tx.workspace.create({
        data: {
          name: `${user.displayName}'s Personal`,
          type: WorkspaceType.PERSONAL,
          createdById: user.id,
          personalOwnerId: user.id,
        },
      });
    }

    await tx.workspaceMember.upsert({
      where: {
        workspaceId_userId: { workspaceId: workspace.id, userId: user.id },
      },
      update: {},
      create: {
        workspaceId: workspace.id,
        userId: user.id,
        role: MembershipRole.OWNER,
      },
    });
  });
  console.info(`Seed user ensured: ${email}`);
}

main()
  .catch((error: unknown) => {
    console.error("Database seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
