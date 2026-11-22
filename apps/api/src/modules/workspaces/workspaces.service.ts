import { createHash, randomBytes } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { MembershipRole, Prisma, WorkspaceType } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { AuthenticatedUser } from "../../common/types/authenticated-user";
import { CreateWorkspaceDto } from "./dto/create-workspace.dto";
import { UpdateWorkspaceDto } from "./dto/update-workspace.dto";
import { CreateInvitationDto } from "./dto/create-invitation.dto";
import { UpdateMemberRoleDto } from "./dto/update-member-role.dto";
import { AcceptInvitationDto } from "./dto/accept-invitation.dto";
import { WorkspaceAccessService } from "./workspace-access.service";

const workspaceSelect = {
  id: true,
  name: true,
  type: true,
  currency: true,
  timezone: true,
  createdById: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.WorkspaceSelect;

@Injectable()
export class WorkspacesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: WorkspaceAccessService,
  ) {}

  async listForUser(user: AuthenticatedUser) {
    const memberships = await this.prisma.workspaceMember.findMany({
      where: { userId: user.id },
      include: { workspace: { select: workspaceSelect } },
      orderBy: { createdAt: "asc" },
    });
    return memberships.map(({ role, workspace }) => ({ ...workspace, role }));
  }

  async create(user: AuthenticatedUser, dto: CreateWorkspaceDto) {
    const name = dto.name.trim();
    if (dto.type === WorkspaceType.PERSONAL) {
      const personalWorkspace = await this.prisma.workspace.findUnique({
        where: { personalOwnerId: user.id },
        select: { id: true },
      });
      if (personalWorkspace) {
        throw new ConflictException("A personal workspace already exists");
      }
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const workspace = await tx.workspace.create({
          data: {
            name,
            type: dto.type,
            createdById: user.id,
            personalOwnerId:
              dto.type === WorkspaceType.PERSONAL ? user.id : null,
          },
          select: workspaceSelect,
        });
        await tx.workspaceMember.create({
          data: {
            workspaceId: workspace.id,
            userId: user.id,
            role: MembershipRole.OWNER,
          },
        });
        return { ...workspace, role: MembershipRole.OWNER };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        dto.type === WorkspaceType.PERSONAL
      ) {
        throw new ConflictException("A personal workspace already exists");
      }
      throw error;
    }
  }

  async get(workspaceId: string, user: AuthenticatedUser) {
    const membership = await this.access.requirePermission(
      workspaceId,
      user.id,
      "workspace.read",
    );
    const workspace = await this.prisma.workspace.findUniqueOrThrow({
      where: { id: membership.workspaceId },
      select: workspaceSelect,
    });
    return { ...workspace, role: membership.role };
  }

  async update(
    workspaceId: string,
    user: AuthenticatedUser,
    dto: UpdateWorkspaceDto,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "workspace.update",
    );
    return this.prisma.workspace.update({
      where: { id: workspaceId },
      data: { name: dto.name.trim() },
      select: workspaceSelect,
    });
  }

  async listMembers(workspaceId: string, user: AuthenticatedUser) {
    await this.access.requirePermission(workspaceId, user.id, "members.read");
    return this.prisma.workspaceMember.findMany({
      where: { workspaceId },
      select: {
        id: true,
        role: true,
        createdAt: true,
        user: { select: { id: true, email: true, displayName: true } },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  async createInvitation(
    workspaceId: string,
    user: AuthenticatedUser,
    dto: CreateInvitationDto,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "members.manage");
    if (dto.role === MembershipRole.OWNER) {
      throw new BadRequestException("Workspace ownership cannot be invited");
    }
    const email = dto.email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (
      existingUser &&
      (await this.prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId, userId: existingUser.id } },
        select: { id: true },
      }))
    ) {
      throw new ConflictException("This user is already a workspace member");
    }
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.prisma.$transaction(async (tx) => {
      await tx.invitation.updateMany({
        where: { workspaceId, email, acceptedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.invitation.create({
        data: {
          workspaceId,
          email,
          role: dto.role,
          tokenHash,
          expiresAt,
          invitedById: user.id,
        },
      });
    });
    // Delivery is intentionally left to the future email provider; the owner can securely share this one-time token.
    return { email, role: dto.role, token, expiresAt };
  }

  async acceptInvitation(user: AuthenticatedUser, dto: AcceptInvitationDto) {
    const tokenHash = createHash("sha256").update(dto.token).digest("hex");
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const invitation = await tx.invitation.findUnique({
        where: { tokenHash },
      });
      if (
        !invitation ||
        invitation.email !== user.email.toLowerCase() ||
        invitation.revokedAt ||
        invitation.acceptedAt ||
        invitation.expiresAt <= now
      ) {
        throw new NotFoundException(
          "Invitation is invalid, expired, or addressed to another account",
        );
      }
      const accepted = await tx.invitation.updateMany({
        where: {
          id: invitation.id,
          acceptedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { acceptedAt: now },
      });
      if (accepted.count !== 1)
        throw new ConflictException("Invitation has already been used");
      const member = await tx.workspaceMember.create({
        data: {
          workspaceId: invitation.workspaceId,
          userId: user.id,
          role: invitation.role,
        },
        select: {
          id: true,
          workspaceId: true,
          userId: true,
          role: true,
          createdAt: true,
        },
      });
      return member;
    });
  }

  async updateMemberRole(
    workspaceId: string,
    memberId: string,
    user: AuthenticatedUser,
    dto: UpdateMemberRoleDto,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "members.manage");
    const member = await this.prisma.workspaceMember.findFirst({
      where: { id: memberId, workspaceId },
    });
    if (!member) throw new NotFoundException("Workspace member not found");
    if (
      member.role === MembershipRole.OWNER ||
      dto.role === MembershipRole.OWNER
    ) {
      throw new BadRequestException(
        "Workspace ownership cannot be reassigned here",
      );
    }
    return this.prisma.workspaceMember.update({
      where: { id: memberId },
      data: { role: dto.role },
      select: {
        id: true,
        role: true,
        createdAt: true,
        user: { select: { id: true, email: true, displayName: true } },
      },
    });
  }

  async removeMember(
    workspaceId: string,
    memberId: string,
    user: AuthenticatedUser,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "members.manage");
    const member = await this.prisma.workspaceMember.findFirst({
      where: { id: memberId, workspaceId },
    });
    if (!member) throw new NotFoundException("Workspace member not found");
    if (member.role === MembershipRole.OWNER) {
      throw new BadRequestException("The workspace owner cannot be removed");
    }
    await this.prisma.workspaceMember.delete({ where: { id: member.id } });
  }
}
