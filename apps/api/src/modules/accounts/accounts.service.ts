import { createHash } from "node:crypto";
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  AccountType,
  EntryDirection,
  Prisma,
  TransactionType,
} from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { WorkspaceAccessService } from "../workspaces/workspace-access.service";
import { AuthenticatedUser } from "../../common/types/authenticated-user";
import { CreateAccountDto } from "./dto/create-account.dto";
import { UpdateAccountDto } from "./dto/update-account.dto";

@Injectable()
export class AccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: WorkspaceAccessService,
  ) {}

  private async balances(accountIds: string[]) {
    const result = new Map<string, Prisma.Decimal>();
    for (const id of accountIds) result.set(id, new Prisma.Decimal(0));
    if (accountIds.length === 0) return result;
    const groups = await this.prisma.accountEntry.groupBy({
      by: ["accountId", "direction"],
      where: { accountId: { in: accountIds } },
      _sum: { amount: true },
    });
    for (const group of groups) {
      const amount = group._sum.amount ?? new Prisma.Decimal(0);
      const current = result.get(group.accountId) ?? new Prisma.Decimal(0);
      result.set(
        group.accountId,
        group.direction === EntryDirection.INFLOW
          ? current.plus(amount)
          : current.minus(amount),
      );
    }
    return result;
  }

  async list(workspaceId: string, user: AuthenticatedUser) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    const allAccounts = await this.prisma.financialAccount.findMany({
      where: { workspaceId },
      orderBy: [{ archivedAt: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    });
    const balances = await this.balances(
      allAccounts.map((account) => account.id),
    );
    const accounts = allAccounts.filter(
      (account) => account.archivedAt === null,
    );
    const totals = new Map<string, Prisma.Decimal>();
    for (const account of allAccounts) {
      totals.set(
        account.currency,
        (totals.get(account.currency) ?? new Prisma.Decimal(0)).plus(
          balances.get(account.id)!,
        ),
      );
    }
    return {
      accounts: accounts.map((account) => ({
        ...account,
        balance: balances.get(account.id)!.toFixed(2),
      })),
      totalsByCurrency: [...totals].map(([currency, amount]) => ({
        currency,
        amount: amount.toFixed(2),
      })),
    };
  }

  async create(
    workspaceId: string,
    user: AuthenticatedUser,
    dto: CreateAccountDto,
    requestKey: string,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    this.validateRequestKey(requestKey);
    const normalized = {
      name: dto.name.trim(),
      type: dto.type,
      currency: dto.currency ?? "ETB",
      institution: dto.institution?.trim() || null,
      openingBalance: dto.openingBalance ?? "0.00",
    };
    const requestHash = this.hash(normalized);
    const existing = await this.prisma.financialAccount.findUnique({
      where: {
        workspaceId_createRequestKey: {
          workspaceId,
          createRequestKey: requestKey,
        },
      },
    });
    if (existing) {
      if (existing.createRequestHash !== requestHash)
        throw new ConflictException(
          "Idempotency key was used for a different request",
        );
      const balance = (await this.balances([existing.id])).get(existing.id)!;
      return { ...existing, balance: balance.toFixed(2) };
    }

    const openingBalance = new Prisma.Decimal(normalized.openingBalance);
    try {
      const account = await this.prisma.$transaction(async (tx) => {
        const created = await tx.financialAccount.create({
          data: {
            workspaceId,
            name: normalized.name,
            type: normalized.type as AccountType,
            currency: normalized.currency,
            institution: normalized.institution,
            createRequestKey: requestKey,
            createRequestHash: requestHash,
          },
        });
        if (!openingBalance.isZero()) {
          const openingTransaction = await tx.transaction.create({
            data: {
              workspaceId,
              type: TransactionType.OPENING_BALANCE,
              amount: openingBalance.abs(),
              currency: normalized.currency,
              description: "Opening balance",
              occurredAt: new Date(),
              idempotencyKey: requestKey,
              requestHash: this.hash({ ...normalized, transaction: "opening" }),
              accountId: created.id,
              createdById: user.id,
            },
          });
          await tx.accountEntry.create({
            data: {
              transactionId: openingTransaction.id,
              accountId: created.id,
              direction: openingBalance.isNegative()
                ? EntryDirection.OUTFLOW
                : EntryDirection.INFLOW,
              amount: openingBalance.abs(),
            },
          });
        }
        return created;
      });
      return { ...account, balance: openingBalance.toFixed(2) };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const duplicate = await this.prisma.financialAccount.findUnique({
          where: {
            workspaceId_createRequestKey: {
              workspaceId,
              createRequestKey: requestKey,
            },
          },
        });
        if (duplicate?.createRequestHash === requestHash) {
          return {
            ...duplicate,
            balance: (await this.balances([duplicate.id]))
              .get(duplicate.id)!
              .toFixed(2),
          };
        }
        throw new ConflictException(
          "Idempotency key was used for a different request",
        );
      }
      throw error;
    }
  }

  async get(workspaceId: string, accountId: string, user: AuthenticatedUser) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    const account = await this.prisma.financialAccount.findFirst({
      where: { id: accountId, workspaceId },
    });
    if (!account) throw new NotFoundException("Financial account not found");
    const balance = (await this.balances([account.id])).get(account.id)!;
    return { ...account, balance: balance.toFixed(2) };
  }

  async update(
    workspaceId: string,
    accountId: string,
    user: AuthenticatedUser,
    dto: UpdateAccountDto,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    const result = await this.prisma.financialAccount.updateMany({
      where: { id: accountId, workspaceId, archivedAt: null },
      data: {
        ...(dto.name === undefined ? {} : { name: dto.name.trim() }),
        ...(dto.institution === undefined
          ? {}
          : { institution: dto.institution?.trim() || null }),
      },
    });
    if (!result.count)
      throw new NotFoundException("Active financial account not found");
    return this.get(workspaceId, accountId, user);
  }

  async archive(
    workspaceId: string,
    accountId: string,
    user: AuthenticatedUser,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    const result = await this.prisma.financialAccount.updateMany({
      where: { id: accountId, workspaceId, archivedAt: null },
      data: { archivedAt: new Date() },
    });
    if (!result.count)
      throw new NotFoundException("Active financial account not found");
    return { success: true };
  }

  private validateRequestKey(key: string) {
    if (!key || key.length < 8 || key.length > 100)
      throw new ConflictException(
        "Idempotency-Key must contain 8 to 100 characters",
      );
  }

  private hash(value: unknown) {
    return createHash("sha256").update(JSON.stringify(value)).digest("hex");
  }
}
