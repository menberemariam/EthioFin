import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { AuthenticatedUser } from "../../common/types/authenticated-user";
import { WorkspaceAccessService } from "../workspaces/workspace-access.service";
import { CreatePartyDto } from "./dto/create-party.dto";
import { ListPartiesDto } from "./dto/list-parties.dto";
import { UpdatePartyDto } from "./dto/update-party.dto";

@Injectable()
export class PartiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: WorkspaceAccessService,
  ) {}

  async listCustomers(
    workspaceId: string,
    user: AuthenticatedUser,
    query: ListPartiesDto,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    return this.prisma.customer.findMany({
      where: this.partyWhere(workspaceId, query),
      orderBy: [{ archivedAt: "asc" }, { name: "asc" }],
    });
  }

  async listSuppliers(
    workspaceId: string,
    user: AuthenticatedUser,
    query: ListPartiesDto,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    return this.prisma.supplier.findMany({
      where: this.partyWhere(workspaceId, query),
      orderBy: [{ archivedAt: "asc" }, { name: "asc" }],
    });
  }

  async createCustomer(
    workspaceId: string,
    user: AuthenticatedUser,
    dto: CreatePartyDto,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    return this.prisma.customer.create({
      data: {
        ...this.partyData(dto),
        name: dto.name.trim(),
        workspaceId,
        createdById: user.id,
      },
    });
  }

  async createSupplier(
    workspaceId: string,
    user: AuthenticatedUser,
    dto: CreatePartyDto,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    return this.prisma.supplier.create({
      data: {
        ...this.partyData(dto),
        name: dto.name.trim(),
        workspaceId,
        createdById: user.id,
      },
    });
  }

  async getCustomer(
    workspaceId: string,
    customerId: string,
    user: AuthenticatedUser,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, workspaceId },
      include: { _count: { select: { receivables: true } } },
    });
    if (!customer) throw new NotFoundException("Customer not found");
    return customer;
  }

  async getSupplier(
    workspaceId: string,
    supplierId: string,
    user: AuthenticatedUser,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    const supplier = await this.prisma.supplier.findFirst({
      where: { id: supplierId, workspaceId },
      include: { _count: { select: { payables: true } } },
    });
    if (!supplier) throw new NotFoundException("Supplier not found");
    return supplier;
  }

  async updateCustomer(
    workspaceId: string,
    customerId: string,
    user: AuthenticatedUser,
    dto: UpdatePartyDto,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    await this.requireCustomer(workspaceId, customerId);
    return this.prisma.customer.update({
      where: { id: customerId },
      data: this.partyData(dto),
    });
  }

  async updateSupplier(
    workspaceId: string,
    supplierId: string,
    user: AuthenticatedUser,
    dto: UpdatePartyDto,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    await this.requireSupplier(workspaceId, supplierId);
    return this.prisma.supplier.update({
      where: { id: supplierId },
      data: this.partyData(dto),
    });
  }

  async archiveCustomer(
    workspaceId: string,
    customerId: string,
    user: AuthenticatedUser,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    await this.requireCustomer(workspaceId, customerId);
    return this.prisma.customer.update({
      where: { id: customerId },
      data: { archivedAt: new Date() },
    });
  }

  async archiveSupplier(
    workspaceId: string,
    supplierId: string,
    user: AuthenticatedUser,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    await this.requireSupplier(workspaceId, supplierId);
    return this.prisma.supplier.update({
      where: { id: supplierId },
      data: { archivedAt: new Date() },
    });
  }

  private partyWhere(workspaceId: string, query: ListPartiesDto) {
    return {
      workspaceId,
      ...(query.includeArchived ? {} : { archivedAt: null }),
      ...(query.search?.trim()
        ? {
            OR: [
              {
                name: {
                  contains: query.search.trim(),
                  mode: Prisma.QueryMode.insensitive,
                },
              },
              {
                phone: {
                  contains: query.search.trim(),
                  mode: Prisma.QueryMode.insensitive,
                },
              },
              {
                email: {
                  contains: query.search.trim(),
                  mode: Prisma.QueryMode.insensitive,
                },
              },
            ],
          }
        : {}),
    };
  }

  private partyData(dto: CreatePartyDto | UpdatePartyDto) {
    return {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
      ...(dto.email !== undefined
        ? { email: dto.email.trim().toLowerCase() || null }
        : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes.trim() || null } : {}),
    };
  }

  private async requireCustomer(workspaceId: string, customerId: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, workspaceId },
      select: { id: true },
    });
    if (!customer) throw new NotFoundException("Customer not found");
    return customer;
  }

  private async requireSupplier(workspaceId: string, supplierId: string) {
    const supplier = await this.prisma.supplier.findFirst({
      where: { id: supplierId, workspaceId },
      select: { id: true },
    });
    if (!supplier) throw new NotFoundException("Supplier not found");
    return supplier;
  }
}
