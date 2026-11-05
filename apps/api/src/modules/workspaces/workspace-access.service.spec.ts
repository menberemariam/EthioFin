import { ForbiddenException } from "@nestjs/common";
import { MembershipRole } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { roleCan } from "./permissions";
import { WorkspaceAccessService } from "./workspace-access.service";

describe("workspace role policy", () => {
  it("grants only the documented permissions to each role", () => {
    expect(roleCan(MembershipRole.OWNER, "members.manage")).toBe(true);
    expect(roleCan(MembershipRole.MANAGER, "financial.write")).toBe(true);
    expect(roleCan(MembershipRole.MANAGER, "members.manage")).toBe(false);
    expect(roleCan(MembershipRole.CASHIER, "financial.write")).toBe(true);
    expect(roleCan(MembershipRole.CASHIER, "reports.read")).toBe(false);
    expect(roleCan(MembershipRole.ACCOUNTANT, "reports.read")).toBe(true);
    expect(roleCan(MembershipRole.ACCOUNTANT, "workspace.update")).toBe(false);
    expect(roleCan(MembershipRole.VIEWER, "financial.read")).toBe(true);
    expect(roleCan(MembershipRole.VIEWER, "financial.write")).toBe(false);
  });
});

describe("WorkspaceAccessService", () => {
  it("denies access when the user is not a member of the requested workspace", async () => {
    const prisma = {
      workspaceMember: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const service = new WorkspaceAccessService(
      prisma as unknown as PrismaService,
    );

    await expect(
      service.requirePermission(
        "other-workspace-id",
        "user-id",
        "workspace.read",
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("denies operations outside a member role permissions", async () => {
    const prisma = {
      workspaceMember: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ role: MembershipRole.VIEWER }),
      },
    };
    const service = new WorkspaceAccessService(
      prisma as unknown as PrismaService,
    );

    await expect(
      service.requirePermission("workspace-id", "user-id", "financial.write"),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
