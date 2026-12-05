import { createHash } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  EntryDirection,
  Prisma,
  TransactionCategoryKind,
  TransactionType,
} from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { AuthenticatedUser } from "../../common/types/authenticated-user";
import { WorkspaceAccessService } from "../workspaces/workspace-access.service";
import { CreateIncomeExpenseDto } from "./dto/create-income-expense.dto";
import { CreateTransferDto } from "./dto/create-transfer.dto";
import { ListTransactionsDto } from "./dto/list-transactions.dto";
import { ReverseTransactionDto } from "./dto/reverse-transaction.dto";
import { UpdateTransactionDto } from "./dto/update-transaction.dto";

const transactionInclude = {
  account: { select: { id: true, name: true, type: true } },
  sourceAccount: { select: { id: true, name: true, type: true } },
  destinationAccount: { select: { id: true, name: true, type: true } },
  category: { select: { id: true, name: true, kind: true } },
  entries: { include: { account: { select: { id: true, name: true } } } },
  reversalOf: { select: { id: true, type: true } },
  reversedBy: { select: { id: true, createdAt: true } },
} satisfies Prisma.TransactionInclude;

type Tx = Prisma.TransactionClient;
type TransactionRecord = Prisma.TransactionGetPayload<{
  include: typeof transactionInclude;
}>;

@Injectable()
export class TransactionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: WorkspaceAccessService,
  ) {}

  async createIncome(
    workspaceId: string,
    user: AuthenticatedUser,
    dto: CreateIncomeExpenseDto,
    key: string,
  ) {
    return this.createIncomeOrExpense(
      workspaceId,
      user,
      dto,
      key,
      TransactionType.INCOME,
    );
  }

  async createExpense(
    workspaceId: string,
    user: AuthenticatedUser,
    dto: CreateIncomeExpenseDto,
    key: string,
  ) {
    return this.createIncomeOrExpense(
      workspaceId,
      user,
      dto,
      key,
      TransactionType.EXPENSE,
    );
  }

  private async createIncomeOrExpense(
    workspaceId: string,
    user: AuthenticatedUser,
    dto: CreateIncomeExpenseDto,
    key: string,
    type: TransactionType,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    this.validateKey(key);
    const amount = this.positiveAmount(dto.amount);
    const occurredAt = this.validDate(dto.occurredAt);
    const kind =
      type === TransactionType.INCOME
        ? TransactionCategoryKind.INCOME
        : TransactionCategoryKind.EXPENSE;
    const request = {
      type,
      amount: amount.toFixed(2),
      accountId: dto.accountId,
      categoryId: dto.categoryId ?? null,
      description: dto.description?.trim() || null,
      reference: dto.reference?.trim() || null,
      occurredAt: occurredAt.toISOString(),
    };
    const requestHash = this.hash(request);

    return this.runIdempotent(workspaceId, key, requestHash, async (tx) => {
      const [account] = await this.lockAccounts(
        tx,
        workspaceId,
        [dto.accountId],
        true,
      );
      if (dto.categoryId)
        await this.requireCategory(tx, workspaceId, dto.categoryId, kind);
      const transaction = await tx.transaction.create({
        data: {
          workspaceId,
          type,
          amount,
          currency: account.currency,
          description: request.description,
          reference: request.reference,
          occurredAt,
          idempotencyKey: key,
          requestHash,
          accountId: account.id,
          categoryId: dto.categoryId ?? null,
          createdById: user.id,
        },
      });
      await tx.accountEntry.create({
        data: {
          transactionId: transaction.id,
          accountId: account.id,
          direction:
            type === TransactionType.INCOME
              ? EntryDirection.INFLOW
              : EntryDirection.OUTFLOW,
          amount,
        },
      });
      return tx.transaction.findUniqueOrThrow({
        where: { id: transaction.id },
        include: transactionInclude,
      });
    });
  }

  async createTransfer(
    workspaceId: string,
    user: AuthenticatedUser,
    dto: CreateTransferDto,
    key: string,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    this.validateKey(key);
    if (dto.sourceAccountId === dto.destinationAccountId)
      throw new BadRequestException("Choose two different accounts");
    const amount = this.positiveAmount(dto.amount);
    const occurredAt = this.validDate(dto.occurredAt);
    const request = {
      type: TransactionType.TRANSFER,
      amount: amount.toFixed(2),
      sourceAccountId: dto.sourceAccountId,
      destinationAccountId: dto.destinationAccountId,
      description: dto.description?.trim() || null,
      reference: dto.reference?.trim() || null,
      occurredAt: occurredAt.toISOString(),
    };
    const requestHash = this.hash(request);

    return this.runIdempotent(workspaceId, key, requestHash, async (tx) => {
      const accounts = await this.lockAccounts(
        tx,
        workspaceId,
        [dto.sourceAccountId, dto.destinationAccountId],
        true,
      );
      const source = accounts.find(
        (account) => account.id === dto.sourceAccountId,
      )!;
      const destination = accounts.find(
        (account) => account.id === dto.destinationAccountId,
      )!;
      if (source.currency !== destination.currency)
        throw new BadRequestException(
          "Transfers require accounts with the same currency",
        );
      const sourceBalance = await this.balanceFor(tx, source.id);
      if (sourceBalance.lessThan(amount))
        throw new BadRequestException(
          "The source account has insufficient recorded balance",
        );

      const transaction = await tx.transaction.create({
        data: {
          workspaceId,
          type: TransactionType.TRANSFER,
          amount,
          currency: source.currency,
          description: request.description,
          reference: request.reference,
          occurredAt,
          idempotencyKey: key,
          requestHash,
          sourceAccountId: source.id,
          destinationAccountId: destination.id,
          createdById: user.id,
        },
      });
      await tx.accountEntry.createMany({
        data: [
          {
            transactionId: transaction.id,
            accountId: source.id,
            direction: EntryDirection.OUTFLOW,
            amount,
          },
          {
            transactionId: transaction.id,
            accountId: destination.id,
            direction: EntryDirection.INFLOW,
            amount,
          },
        ],
      });
      return tx.transaction.findUniqueOrThrow({
        where: { id: transaction.id },
        include: transactionInclude,
      });
    });
  }

  async list(
    workspaceId: string,
    user: AuthenticatedUser,
    query: ListTransactionsDto,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    const where = this.listWhere(workspaceId, query);
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where,
        include: transactionInclude,
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.transaction.count({ where }),
    ]);
    return { items, page, limit, total, hasMore: page * limit < total };
  }

  async get(
    workspaceId: string,
    transactionId: string,
    user: AuthenticatedUser,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    const transaction = await this.prisma.transaction.findFirst({
      where: { id: transactionId, workspaceId },
      include: {
        ...transactionInclude,
        revisions: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!transaction) throw new NotFoundException("Transaction not found");
    return transaction;
  }

  async update(
    workspaceId: string,
    transactionId: string,
    user: AuthenticatedUser,
    dto: UpdateTransactionDto,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    const fields = [
      dto.description,
      dto.reference,
      dto.categoryId,
      dto.occurredAt,
    ];
    if (fields.every((value) => value === undefined))
      throw new BadRequestException("Provide at least one editable field");
    if (!dto.reason?.trim())
      throw new BadRequestException(
        "A reason is required when editing a posted transaction",
      );
    const revisionReason = dto.reason.trim();

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.transaction.findFirst({
        where: { id: transactionId, workspaceId },
        include: { reversedBy: { select: { id: true } } },
      });
      if (!current) throw new NotFoundException("Transaction not found");
      if (
        current.type === TransactionType.OPENING_BALANCE ||
        current.type === TransactionType.REVERSAL ||
        current.type === TransactionType.CUSTOMER_RECEIPT ||
        current.type === TransactionType.SUPPLIER_PAYMENT ||
        current.reversedBy
      ) {
        throw new BadRequestException(
          "This transaction cannot be edited; reverse it and record a replacement",
        );
      }
      const nextCategoryId =
        dto.categoryId === undefined ? current.categoryId : dto.categoryId;
      if (nextCategoryId && current.type !== TransactionType.TRANSFER) {
        const kind =
          current.type === TransactionType.INCOME
            ? TransactionCategoryKind.INCOME
            : TransactionCategoryKind.EXPENSE;
        await this.requireCategory(tx, workspaceId, nextCategoryId, kind);
      } else if (nextCategoryId) {
        throw new BadRequestException("Transfers cannot have a category");
      }
      const before = {
        description: current.description,
        reference: current.reference,
        categoryId: current.categoryId,
        occurredAt: current.occurredAt.toISOString(),
      };
      const after = {
        description:
          dto.description === undefined
            ? current.description
            : dto.description?.trim() || null,
        reference:
          dto.reference === undefined
            ? current.reference
            : dto.reference?.trim() || null,
        categoryId: nextCategoryId,
        occurredAt:
          dto.occurredAt === undefined
            ? current.occurredAt
            : this.validDate(dto.occurredAt),
      };
      const updated = await tx.transaction.update({
        where: { id: current.id },
        data: after,
      });
      await tx.transactionRevision.create({
        data: {
          transactionId: current.id,
          changedById: user.id,
          before,
          after: { ...after, occurredAt: after.occurredAt.toISOString() },
          reason: revisionReason,
        },
      });
      return tx.transaction.findUniqueOrThrow({
        where: { id: updated.id },
        include: transactionInclude,
      });
    });
  }

  async reverse(
    workspaceId: string,
    transactionId: string,
    user: AuthenticatedUser,
    dto: ReverseTransactionDto,
    key: string,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    this.validateKey(key);
    const requestHash = this.hash({ transactionId, reason: dto.reason.trim() });
    return this.runIdempotent(workspaceId, key, requestHash, async (tx) => {
      const original = await tx.transaction.findFirst({
        where: { id: transactionId, workspaceId },
        include: { entries: true, reversedBy: { select: { id: true } } },
      });
      if (!original) throw new NotFoundException("Transaction not found");
      if (
        original.type === TransactionType.CUSTOMER_RECEIPT ||
        original.type === TransactionType.SUPPLIER_PAYMENT
      )
        throw new BadRequestException(
          "Credit payments are reversed from the receivable or payable",
        );
      if (original.type === TransactionType.REVERSAL || original.reversedBy)
        throw new ConflictException("Transaction has already been reversed");
      await this.lockAccounts(
        tx,
        workspaceId,
        original.entries.map((entry) => entry.accountId),
        false,
      );
      const reversal = await tx.transaction.create({
        data: {
          workspaceId,
          type: TransactionType.REVERSAL,
          amount: original.amount,
          currency: original.currency,
          description: `Reversal of ${original.id}`,
          occurredAt: new Date(),
          idempotencyKey: key,
          requestHash,
          reversalOfId: original.id,
          reversalReason: dto.reason.trim(),
          createdById: user.id,
        },
      });
      await tx.accountEntry.createMany({
        data: original.entries.map((entry) => ({
          transactionId: reversal.id,
          accountId: entry.accountId,
          direction:
            entry.direction === EntryDirection.INFLOW
              ? EntryDirection.OUTFLOW
              : EntryDirection.INFLOW,
          amount: entry.amount,
        })),
      });
      return tx.transaction.findUniqueOrThrow({
        where: { id: reversal.id },
        include: transactionInclude,
      });
    });
  }

  async summary(
    workspaceId: string,
    user: AuthenticatedUser,
    from?: string,
    to?: string,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    const dateWhere: Prisma.TransactionWhereInput = {};
    if (from || to)
      dateWhere.occurredAt = {
        ...(from ? { gte: this.validDate(from) } : {}),
        ...(to ? { lte: this.validDate(to) } : {}),
      };
    const [accounts, amounts, recent] = await Promise.all([
      this.prisma.financialAccount.findMany({
        where: { workspaceId },
        orderBy: [{ archivedAt: "asc" }, { createdAt: "asc" }],
      }),
      this.prisma.transaction.groupBy({
        by: ["type", "currency"],
        where: {
          workspaceId,
          type: {
            in: [
              TransactionType.INCOME,
              TransactionType.EXPENSE,
              TransactionType.CUSTOMER_RECEIPT,
              TransactionType.SUPPLIER_PAYMENT,
            ],
          },
          reversedBy: { is: null },
          ...dateWhere,
        },
        _sum: { amount: true },
      }),
      this.prisma.transaction.findMany({
        where: { workspaceId },
        include: transactionInclude,
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        take: 5,
      }),
    ]);
    const entries = accounts.length
      ? await this.prisma.accountEntry.groupBy({
          by: ["accountId", "direction"],
          where: { accountId: { in: accounts.map((account) => account.id) } },
          _sum: { amount: true },
        })
      : [];
    const balance = new Map(
      accounts.map((account) => [account.id, new Prisma.Decimal(0)]),
    );
    for (const entry of entries) {
      const prior = balance.get(entry.accountId) ?? new Prisma.Decimal(0);
      const amount = entry._sum.amount ?? new Prisma.Decimal(0);
      balance.set(
        entry.accountId,
        entry.direction === EntryDirection.INFLOW
          ? prior.plus(amount)
          : prior.minus(amount),
      );
    }
    const totals = new Map<string, Prisma.Decimal>();
    for (const account of accounts)
      totals.set(
        account.currency,
        (totals.get(account.currency) ?? new Prisma.Decimal(0)).plus(
          balance.get(account.id)!,
        ),
      );
    const incomeByCurrency = new Map<string, Prisma.Decimal>();
    const expenseByCurrency = new Map<string, Prisma.Decimal>();
    const creditReceiptsByCurrency = new Map<string, Prisma.Decimal>();
    const supplierPaymentsByCurrency = new Map<string, Prisma.Decimal>();
    for (const row of amounts) {
      const target =
        row.type === TransactionType.INCOME
          ? incomeByCurrency
          : row.type === TransactionType.EXPENSE
            ? expenseByCurrency
            : row.type === TransactionType.CUSTOMER_RECEIPT
              ? creditReceiptsByCurrency
              : supplierPaymentsByCurrency;
      target.set(row.currency, row._sum.amount ?? new Prisma.Decimal(0));
    }
    const periodCurrencies = new Set([
      ...incomeByCurrency.keys(),
      ...expenseByCurrency.keys(),
      ...creditReceiptsByCurrency.keys(),
      ...supplierPaymentsByCurrency.keys(),
    ]);
    return {
      balancesByCurrency: [...totals].map(([currency, amount]) => ({
        currency,
        amount: amount.toFixed(2),
      })),
      period: { from: from ?? null, to: to ?? null },
      incomeByCurrency: [...incomeByCurrency].map(([currency, amount]) => ({
        currency: currency.trim(),
        amount: amount.toFixed(2),
      })),
      expenseByCurrency: [...expenseByCurrency].map(([currency, amount]) => ({
        currency: currency.trim(),
        amount: amount.toFixed(2),
      })),
      creditReceiptsByCurrency: [...creditReceiptsByCurrency].map(
        ([currency, amount]) => ({
          currency: currency.trim(),
          amount: amount.toFixed(2),
        }),
      ),
      supplierPaymentsByCurrency: [...supplierPaymentsByCurrency].map(
        ([currency, amount]) => ({
          currency: currency.trim(),
          amount: amount.toFixed(2),
        }),
      ),
      netCashFlowByCurrency: [...periodCurrencies].map((currency) => ({
        currency: currency.trim(),
        amount: (incomeByCurrency.get(currency) ?? new Prisma.Decimal(0))
          .plus(
            creditReceiptsByCurrency.get(currency) ?? new Prisma.Decimal(0),
          )
          .minus(expenseByCurrency.get(currency) ?? new Prisma.Decimal(0))
          .minus(
            supplierPaymentsByCurrency.get(currency) ?? new Prisma.Decimal(0),
          )
          .toFixed(2),
      })),
      recentTransactions: recent,
    };
  }

  private listWhere(
    workspaceId: string,
    query: ListTransactionsDto,
  ): Prisma.TransactionWhereInput {
    const from = query.from ? this.validDate(query.from) : undefined;
    const to = query.to ? this.validDate(query.to) : undefined;
    if (from && to && from > to)
      throw new BadRequestException("from must be before or equal to to");
    return {
      workspaceId,
      ...(query.type ? { type: query.type } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.accountId
        ? { entries: { some: { accountId: query.accountId } } }
        : {}),
      ...(from || to
        ? {
            occurredAt: {
              ...(from ? { gte: from } : {}),
              ...(to ? { lte: to } : {}),
            },
          }
        : {}),
      ...(query.search?.trim()
        ? {
            OR: [
              {
                description: {
                  contains: query.search.trim(),
                  mode: "insensitive",
                },
              },
              {
                reference: {
                  contains: query.search.trim(),
                  mode: "insensitive",
                },
              },
            ],
          }
        : {}),
    };
  }

  private async runIdempotent(
    workspaceId: string,
    key: string,
    requestHash: string,
    operation: (tx: Tx) => Promise<TransactionRecord>,
  ): Promise<TransactionRecord> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const existing = await tx.transaction.findUnique({
            where: {
              workspaceId_idempotencyKey: { workspaceId, idempotencyKey: key },
            },
          });
          if (existing) {
            if (existing.requestHash !== requestHash)
              throw new ConflictException(
                "Idempotency key was used for a different request",
              );
            return tx.transaction.findUniqueOrThrow({
              where: { id: existing.id },
              include: transactionInclude,
            });
          }
          return operation(tx);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const existing = await this.prisma.transaction.findUnique({
          where: {
            workspaceId_idempotencyKey: { workspaceId, idempotencyKey: key },
          },
        });
        if (existing?.requestHash === requestHash)
          return this.prisma.transaction.findUniqueOrThrow({
            where: { id: existing.id },
            include: transactionInclude,
          });
        if (existing)
          throw new ConflictException(
            "Idempotency key was used for a different request",
          );
      }
      throw error;
    }
  }

  private async lockAccounts(
    tx: Tx,
    workspaceId: string,
    ids: string[],
    requireActive: boolean,
  ) {
    const uniqueIds = [...new Set(ids)].sort();
    if (uniqueIds.length === 0)
      throw new BadRequestException("Transaction has no account entries");
    await tx.$queryRaw(Prisma.sql`
      SELECT "id" FROM "FinancialAccount"
      WHERE "workspaceId" = ${workspaceId}::uuid AND "id" IN (${Prisma.join(uniqueIds.map((id) => Prisma.sql`${id}::uuid`))})
      ORDER BY "id" FOR UPDATE
    `);
    const accounts = await tx.financialAccount.findMany({
      where: { id: { in: uniqueIds }, workspaceId },
      orderBy: { id: "asc" },
    });
    if (accounts.length !== uniqueIds.length)
      throw new NotFoundException(
        "Financial account not found in this workspace",
      );
    if (requireActive && accounts.some((account) => account.archivedAt))
      throw new BadRequestException(
        "Archived accounts cannot receive new transactions",
      );
    for (const account of accounts) {
      await tx.financialAccount.update({
        where: { id: account.id },
        data: { balanceVersion: { increment: 1 } },
      });
    }
    return accounts;
  }

  private async balanceFor(tx: Tx, accountId: string) {
    const groups = await tx.accountEntry.groupBy({
      by: ["direction"],
      where: { accountId },
      _sum: { amount: true },
    });
    let balance = new Prisma.Decimal(0);
    for (const group of groups) {
      const amount = group._sum.amount ?? new Prisma.Decimal(0);
      balance =
        group.direction === EntryDirection.INFLOW
          ? balance.plus(amount)
          : balance.minus(amount);
    }
    return balance;
  }

  private async requireCategory(
    tx: Tx,
    workspaceId: string,
    categoryId: string,
    kind: TransactionCategoryKind,
  ) {
    const category = await tx.transactionCategory.findFirst({
      where: {
        id: categoryId,
        kind,
        archivedAt: null,
        OR: [{ workspaceId: null }, { workspaceId }],
      },
      select: { id: true },
    });
    if (!category)
      throw new BadRequestException(
        "Category is unavailable for this transaction type and workspace",
      );
  }

  private positiveAmount(value: string) {
    const amount = new Prisma.Decimal(value);
    if (!amount.isFinite() || amount.lessThanOrEqualTo(0))
      throw new BadRequestException("Amount must be greater than zero");
    return amount;
  }

  private validDate(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
      throw new BadRequestException("A valid transaction date is required");
    return date;
  }

  private validateKey(key: string) {
    if (!key || key.length < 8 || key.length > 100)
      throw new BadRequestException(
        "Idempotency-Key must contain 8 to 100 characters",
      );
  }

  private hash(value: unknown) {
    return createHash("sha256").update(JSON.stringify(value)).digest("hex");
  }
}
