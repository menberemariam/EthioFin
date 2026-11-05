import { ForbiddenException, Injectable } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { WorkspacePermission, roleCan } from "./permissions";

@Injectable()
export class WorkspaceAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async requirePermission(
    workspaceId: string,
    userId: string,
    permission: WorkspacePermission,
  ) {
    const membership = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!membership || !roleCan(membership.role, permission)) {
      throw new ForbiddenException("You do not have access to this workspace");
    }
    return membership;
  }
}
