import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { AuthenticatedUser } from "../../common/types/authenticated-user";
import { WorkspaceAccessService } from "../workspaces/workspace-access.service";
import { CreateCategoryDto } from "./dto/create-category.dto";
import { UpdateCategoryDto } from "./dto/update-category.dto";

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: WorkspaceAccessService,
  ) {}

  async list(
    workspaceId: string,
    user: AuthenticatedUser,
    kind?: "INCOME" | "EXPENSE",
  ) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    return this.prisma.transactionCategory.findMany({
      where: {
        archivedAt: null,
        ...(kind ? { kind } : {}),
        OR: [{ workspaceId: null }, { workspaceId }],
      },
      orderBy: [{ kind: "asc" }, { isSystem: "desc" }, { name: "asc" }],
    });
  }

  async create(
    workspaceId: string,
    user: AuthenticatedUser,
    dto: CreateCategoryDto,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    const name = dto.name.trim();
    const sharedCategory = await this.prisma.transactionCategory.findFirst({
      where: { workspaceId: null, kind: dto.kind, name, archivedAt: null },
      select: { id: true },
    });
    if (sharedCategory)
      throw new ConflictException("A category with this name already exists");
    try {
      return await this.prisma.transactionCategory.create({
        data: { workspaceId, kind: dto.kind, name, isSystem: false },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException("A category with this name already exists");
      }
      throw error;
    }
  }

  async update(
    workspaceId: string,
    categoryId: string,
    user: AuthenticatedUser,
    dto: UpdateCategoryDto,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    const result = await this.prisma.transactionCategory.updateMany({
      where: { id: categoryId, workspaceId, isSystem: false, archivedAt: null },
      data: { name: dto.name?.trim() },
    });
    if (!result.count)
      throw new NotFoundException("Workspace category not found");
    return this.prisma.transactionCategory.findUniqueOrThrow({
      where: { id: categoryId },
    });
  }

  async archive(
    workspaceId: string,
    categoryId: string,
    user: AuthenticatedUser,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    const result = await this.prisma.transactionCategory.updateMany({
      where: { id: categoryId, workspaceId, isSystem: false, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    if (!result.count)
      throw new NotFoundException("Workspace category not found");
    return { success: true };
  }
}
