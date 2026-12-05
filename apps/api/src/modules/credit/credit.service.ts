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
import { CreatePaymentDto, CreditReasonDto, ListCreditDto } from "./dto/credit-actions.dto";
import { CreatePayableDto, CreateReceivableDto } from "./dto/create-credit.dto";

type Tx = Prisma.TransactionClient;
type CreditStatus = "OPEN" | "PARTIAL" | "OVERDUE" | "SETTLED" | "CANCELLED";

const receivableInclude = {
  customer: { select: { id: true, name: true, phone: true, email: true } },
  category: { select: { id: true, name: true, kind: true } },
  createdBy: { select: { id: true, displayName: true } },
  payments: {
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    include: {
      account: { select: { id: true, name: true, type: true, currency: true } },
      transaction: { select: { id: true, occurredAt: true, type: true } },
      reversalTransaction: { select: { id: true, occurredAt: true } },
    },
  },
} satisfies Prisma.ReceivableInclude;

const payableInclude = {
  supplier: { select: { id: true, name: true, phone: true, email: true } },
  category: { select: { id: true, name: true, kind: true } },
  createdBy: { select: { id: true, displayName: true } },
  payments: {
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    include: {
      account: { select: { id: true, name: true, type: true, currency: true } },
      transaction: { select: { id: true, occurredAt: true, type: true } },
      reversalTransaction: { select: { id: true, occurredAt: true } },
    },
  },
} satisfies Prisma.PayableInclude;

const receivableListInclude = {
  customer: { select: { id: true, name: true, phone: true } },
  category: { select: { id: true, name: true, kind: true } },
  _count: { select: { payments: true } },
} satisfies Prisma.ReceivableInclude;

const payableListInclude = {
  supplier: { select: { id: true, name: true, phone: true } },
  category: { select: { id: true, name: true, kind: true } },
  _count: { select: { payments: true } },
} satisfies Prisma.PayableInclude;

@Injectable()
export class CreditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: WorkspaceAccessService,
  ) {}

  async listReceivables(
    workspaceId: string,
    user: AuthenticatedUser,
    query: ListCreditDto,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const { ids, total } = await this.listCreditIds(
      "Receivable",
      "Customer",
      "customerId",
      "saleDate",
      workspaceId,
      query,
    );
    const records = ids.length
      ? await this.prisma.receivable.findMany({
          where: { id: { in: ids } },
          include: receivableListInclude,
        })
      : [];
    const byId = new Map(records.map((record) => [record.id, record]));
    const now = new Date();
    return {
      items: ids
        .map((id) => byId.get(id))
        .filter((record): record is NonNullable<typeof record> => !!record)
        .map((record) => this.serializeReceivable(record, now)),
      page,
      limit,
      total,
      hasMore: page * limit < total,
    };
  }

  async listPayables(
    workspaceId: string,
    user: AuthenticatedUser,
    query: ListCreditDto,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const { ids, total } = await this.listCreditIds(
      "Payable",
      "Supplier",
      "supplierId",
      "obligationDate",
      workspaceId,
      query,
    );
    const records = ids.length
      ? await this.prisma.payable.findMany({
          where: { id: { in: ids } },
          include: payableListInclude,
        })
      : [];
    const byId = new Map(records.map((record) => [record.id, record]));
    const now = new Date();
    return {
      items: ids
        .map((id) => byId.get(id))
        .filter((record): record is NonNullable<typeof record> => !!record)
        .map((record) => this.serializePayable(record, now)),
      page,
      limit,
      total,
      hasMore: page * limit < total,
    };
  }

  async getReceivable(
    workspaceId: string,
    receivableId: string,
    user: AuthenticatedUser,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    const record = await this.prisma.receivable.findFirst({
      where: { id: receivableId, workspaceId },
      include: receivableInclude,
    });
    if (!record) throw new NotFoundException("Receivable not found");
    return this.serializeReceivable(record, new Date());
  }

  async getPayable(
    workspaceId: string,
    payableId: string,
    user: AuthenticatedUser,
  ) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    const record = await this.prisma.payable.findFirst({
      where: { id: payableId, workspaceId },
      include: payableInclude,
    });
    if (!record) throw new NotFoundException("Payable not found");
    return this.serializePayable(record, new Date());
  }

  async createReceivable(
    workspaceId: string,
    user: AuthenticatedUser,
    dto: CreateReceivableDto,
    key: string,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    this.validateKey(key);
    const amount = this.positiveAmount(dto.amount);
    const saleDate = this.validDate(dto.saleDate);
    const dueDate = dto.dueDate ? this.validDate(dto.dueDate) : null;
    if (dueDate && dueDate < saleDate)
      throw new BadRequestException("Due date cannot be before the sale date");
    const initial = dto.initialPayment
      ? {
          accountId: dto.initialPayment.accountId,
          amount: this.positiveAmount(dto.initialPayment.amount),
          occurredAt: dto.initialPayment.occurredAt
            ? this.validDate(dto.initialPayment.occurredAt)
            : saleDate,
        }
      : null;
    if (initial && initial.amount.greaterThan(amount))
      throw new BadRequestException(
        "Initial payment cannot exceed the receivable amount",
      );
    const description = dto.description?.trim() || null;
    const reference = dto.reference?.trim() || null;
    const requestHash = this.hash({
      kind: "receivable",
      customerId: dto.customerId,
      amount: amount.toFixed(2),
      currency: dto.currency ?? null,
      saleDate: saleDate.toISOString(),
      dueDate: dueDate?.toISOString() ?? null,
      description,
      reference,
      categoryId: dto.categoryId ?? null,
      initialPayment: initial
        ? {
            accountId: initial.accountId,
            amount: initial.amount.toFixed(2),
            occurredAt: initial.occurredAt.toISOString(),
          }
        : null,
    });

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const existing = await tx.receivable.findUnique({
            where: {
              workspaceId_createRequestKey: {
                workspaceId,
                createRequestKey: key,
              },
            },
            include: receivableInclude,
          });
          if (existing) {
            if (existing.createRequestHash !== requestHash)
              throw new ConflictException(
                "Idempotency key was used for a different request",
              );
            return this.serializeReceivable(existing, new Date());
          }

          const customer = await tx.customer.findFirst({
            where: {
              id: dto.customerId,
              workspaceId,
              archivedAt: null,
            },
            select: { id: true },
          });
          if (!customer)
            throw new BadRequestException(
              "Select an active customer in this workspace",
            );
          const workspace = await tx.workspace.findUniqueOrThrow({
            where: { id: workspaceId },
            select: { currency: true },
          });
          const currency = (dto.currency ?? workspace.currency).toUpperCase();
          if (dto.categoryId)
            await this.requireCategory(
              tx,
              workspaceId,
              dto.categoryId,
              TransactionCategoryKind.INCOME,
            );

          let account: { id: string; currency: string } | null = null;
          if (initial) {
            const [locked] = await this.lockAccounts(
              tx,
              workspaceId,
              [initial.accountId],
              true,
            );
            if (locked.currency !== currency)
              throw new BadRequestException(
                "The account currency must match the receivable currency",
              );
            account = locked;
          }

          const receivable = await tx.receivable.create({
            data: {
              workspaceId,
              customerId: customer.id,
              categoryId: dto.categoryId ?? null,
              currency,
              amount,
              saleDate,
              dueDate,
              description,
              reference,
              createRequestKey: key,
              createRequestHash: requestHash,
              createdById: user.id,
            },
          });

          if (initial && account) {
            const transaction = await tx.transaction.create({
              data: {
                workspaceId,
                type: TransactionType.CUSTOMER_RECEIPT,
                amount: initial.amount,
                currency,
                description: description || "Customer receipt",
                reference,
                occurredAt: initial.occurredAt,
                idempotencyKey: key,
                requestHash,
                accountId: account.id,
                createdById: user.id,
              },
            });
            await tx.accountEntry.create({
              data: {
                transactionId: transaction.id,
                accountId: account.id,
                direction: EntryDirection.INFLOW,
                amount: initial.amount,
              },
            });
            await tx.receivablePayment.create({
              data: {
                workspaceId,
                receivableId: receivable.id,
                accountId: account.id,
                amount: initial.amount,
                occurredAt: initial.occurredAt,
                transactionId: transaction.id,
                idempotencyKey: key,
                requestHash,
                createdById: user.id,
              },
            });
            await tx.receivable.update({
              where: { id: receivable.id },
              data: {
                amountSettled: initial.amount,
                version: { increment: 1 },
              },
            });
          }

          return this.serializeReceivable(
            await tx.receivable.findUniqueOrThrow({
              where: { id: receivable.id },
              include: receivableInclude,
            }),
            new Date(),
          );
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        const existing = await this.prisma.receivable.findUnique({
          where: {
            workspaceId_createRequestKey: {
              workspaceId,
              createRequestKey: key,
            },
          },
          include: receivableInclude,
        });
        if (existing?.createRequestHash === requestHash)
          return this.serializeReceivable(existing, new Date());
        if (existing)
          throw new ConflictException(
            "Idempotency key was used for a different request",
          );
      }
      throw error;
    }
  }

  async createPayable(
    workspaceId: string,
    user: AuthenticatedUser,
    dto: CreatePayableDto,
    key: string,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    this.validateKey(key);
    const amount = this.positiveAmount(dto.amount);
    const obligationDate = this.validDate(dto.obligationDate);
    const dueDate = dto.dueDate ? this.validDate(dto.dueDate) : null;
    if (dueDate && dueDate < obligationDate)
      throw new BadRequestException(
        "Due date cannot be before the obligation date",
      );
    const initial = dto.initialPayment
      ? {
          accountId: dto.initialPayment.accountId,
          amount: this.positiveAmount(dto.initialPayment.amount),
          occurredAt: dto.initialPayment.occurredAt
            ? this.validDate(dto.initialPayment.occurredAt)
            : obligationDate,
        }
      : null;
    if (initial && initial.amount.greaterThan(amount))
      throw new BadRequestException(
        "Initial payment cannot exceed the payable amount",
      );
    const description = dto.description?.trim() || null;
    const reference = dto.reference?.trim() || null;
    const requestHash = this.hash({
      kind: "payable",
      supplierId: dto.supplierId,
      amount: amount.toFixed(2),
      currency: dto.currency ?? null,
      obligationDate: obligationDate.toISOString(),
      dueDate: dueDate?.toISOString() ?? null,
      description,
      reference,
      categoryId: dto.categoryId ?? null,
      initialPayment: initial
        ? {
            accountId: initial.accountId,
            amount: initial.amount.toFixed(2),
            occurredAt: initial.occurredAt.toISOString(),
          }
        : null,
    });

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const existing = await tx.payable.findUnique({
            where: {
              workspaceId_createRequestKey: {
                workspaceId,
                createRequestKey: key,
              },
            },
            include: payableInclude,
          });
          if (existing) {
            if (existing.createRequestHash !== requestHash)
              throw new ConflictException(
                "Idempotency key was used for a different request",
              );
            return this.serializePayable(existing, new Date());
          }

          const supplier = await tx.supplier.findFirst({
            where: {
              id: dto.supplierId,
              workspaceId,
              archivedAt: null,
            },
            select: { id: true },
          });
          if (!supplier)
            throw new BadRequestException(
              "Select an active supplier in this workspace",
            );
          const workspace = await tx.workspace.findUniqueOrThrow({
            where: { id: workspaceId },
            select: { currency: true },
          });
          const currency = (dto.currency ?? workspace.currency).toUpperCase();
          if (dto.categoryId)
            await this.requireCategory(
              tx,
              workspaceId,
              dto.categoryId,
              TransactionCategoryKind.EXPENSE,
            );

          let account: { id: string; currency: string } | null = null;
          if (initial) {
            const [locked] = await this.lockAccounts(
              tx,
              workspaceId,
              [initial.accountId],
              true,
            );
            if (locked.currency !== currency)
              throw new BadRequestException(
                "The account currency must match the payable currency",
              );
            const balance = await this.balanceFor(tx, locked.id);
            if (balance.lessThan(initial.amount))
              throw new BadRequestException(
                "The account has insufficient recorded balance",
              );
            account = locked;
          }

          const payable = await tx.payable.create({
            data: {
              workspaceId,
              supplierId: supplier.id,
              categoryId: dto.categoryId ?? null,
              currency,
              amount,
              obligationDate,
              dueDate,
              description,
              reference,
              createRequestKey: key,
              createRequestHash: requestHash,
              createdById: user.id,
            },
          });

          if (initial && account) {
            const transaction = await tx.transaction.create({
              data: {
                workspaceId,
                type: TransactionType.SUPPLIER_PAYMENT,
                amount: initial.amount,
                currency,
                description: description || "Supplier payment",
                reference,
                occurredAt: initial.occurredAt,
                idempotencyKey: key,
                requestHash,
                accountId: account.id,
                createdById: user.id,
              },
            });
            await tx.accountEntry.create({
              data: {
                transactionId: transaction.id,
                accountId: account.id,
                direction: EntryDirection.OUTFLOW,
                amount: initial.amount,
              },
            });
            await tx.payablePayment.create({
              data: {
                workspaceId,
                payableId: payable.id,
                accountId: account.id,
                amount: initial.amount,
                occurredAt: initial.occurredAt,
                transactionId: transaction.id,
                idempotencyKey: key,
                requestHash,
                createdById: user.id,
              },
            });
            await tx.payable.update({
              where: { id: payable.id },
              data: {
                amountSettled: initial.amount,
                version: { increment: 1 },
              },
            });
          }

          return this.serializePayable(
            await tx.payable.findUniqueOrThrow({
              where: { id: payable.id },
              include: payableInclude,
            }),
            new Date(),
          );
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      if (this.isUniqueViolation(error)) {
        const existing = await this.prisma.payable.findUnique({
          where: {
            workspaceId_createRequestKey: {
              workspaceId,
              createRequestKey: key,
            },
          },
          include: payableInclude,
        });
        if (existing?.createRequestHash === requestHash)
          return this.serializePayable(existing, new Date());
        if (existing)
          throw new ConflictException(
            "Idempotency key was used for a different request",
          );
      }
      throw error;
    }
  }

  async addReceivablePayment(
    workspaceId: string,
    receivableId: string,
    user: AuthenticatedUser,
    dto: CreatePaymentDto,
    key: string,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    this.validateKey(key);
    const amount = this.positiveAmount(dto.amount);
    const occurredAt = this.validDate(dto.occurredAt);
    const requestHash = this.hash({
      kind: "receivable-payment",
      receivableId,
      accountId: dto.accountId,
      amount: amount.toFixed(2),
      occurredAt: occurredAt.toISOString(),
    });

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const existing = await tx.receivablePayment.findUnique({
            where: {
              workspaceId_idempotencyKey: { workspaceId, idempotencyKey: key },
            },
            select: {
              receivableId: true,
              requestHash: true,
            },
          });
          if (existing) {
            if (
              existing.receivableId !== receivableId ||
              existing.requestHash !== requestHash
            )
              throw new ConflictException(
                "Idempotency key was used for a different request",
              );
            return this.receivableDetail(tx, workspaceId, receivableId);
          }

          const [account] = await this.lockAccounts(
            tx,
            workspaceId,
            [dto.accountId],
            true,
          );
          const receivable = await this.lockReceivable(
            tx,
            workspaceId,
            receivableId,
          );
          if (receivable.cancelledAt)
            throw new ConflictException("Receivable has been cancelled");
          if (account.currency !== receivable.currency)
            throw new BadRequestException(
              "The account currency must match the receivable currency",
            );
          const outstanding = receivable.amount.minus(
            receivable.amountSettled,
          );
          if (amount.greaterThan(outstanding))
            throw new BadRequestException(
              "Payment cannot exceed the outstanding receivable",
            );

          const transaction = await tx.transaction.create({
            data: {
              workspaceId,
              type: TransactionType.CUSTOMER_RECEIPT,
              amount,
              currency: receivable.currency,
              description:
                receivable.description ||
                `Receipt for receivable ${receivable.reference ?? receivable.id}`,
              reference: receivable.reference,
              occurredAt,
              idempotencyKey: key,
              requestHash,
              accountId: account.id,
              createdById: user.id,
            },
          });
          await tx.accountEntry.create({
            data: {
              transactionId: transaction.id,
              accountId: account.id,
              direction: EntryDirection.INFLOW,
              amount,
            },
          });
          await tx.receivablePayment.create({
            data: {
              workspaceId,
              receivableId,
              accountId: account.id,
              amount,
              occurredAt,
              transactionId: transaction.id,
              idempotencyKey: key,
              requestHash,
              createdById: user.id,
            },
          });
          await tx.receivable.update({
            where: { id: receivableId },
            data: {
              amountSettled: { increment: amount },
              version: { increment: 1 },
            },
          });
          return this.receivableDetail(tx, workspaceId, receivableId);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      return this.resolvePaymentUniqueError(
        error,
        "receivable",
        workspaceId,
        receivableId,
        key,
        requestHash,
      );
    }
  }

  async addPayablePayment(
    workspaceId: string,
    payableId: string,
    user: AuthenticatedUser,
    dto: CreatePaymentDto,
    key: string,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    this.validateKey(key);
    const amount = this.positiveAmount(dto.amount);
    const occurredAt = this.validDate(dto.occurredAt);
    const requestHash = this.hash({
      kind: "payable-payment",
      payableId,
      accountId: dto.accountId,
      amount: amount.toFixed(2),
      occurredAt: occurredAt.toISOString(),
    });

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const existing = await tx.payablePayment.findUnique({
            where: {
              workspaceId_idempotencyKey: { workspaceId, idempotencyKey: key },
            },
            select: {
              payableId: true,
              requestHash: true,
            },
          });
          if (existing) {
            if (
              existing.payableId !== payableId ||
              existing.requestHash !== requestHash
            )
              throw new ConflictException(
                "Idempotency key was used for a different request",
              );
            return this.payableDetail(tx, workspaceId, payableId);
          }

          const [account] = await this.lockAccounts(
            tx,
            workspaceId,
            [dto.accountId],
            true,
          );
          const payable = await this.lockPayable(
            tx,
            workspaceId,
            payableId,
          );
          if (payable.cancelledAt)
            throw new ConflictException("Payable has been cancelled");
          if (account.currency !== payable.currency)
            throw new BadRequestException(
              "The account currency must match the payable currency",
            );
          const outstanding = payable.amount.minus(payable.amountSettled);
          if (amount.greaterThan(outstanding))
            throw new BadRequestException(
              "Payment cannot exceed the outstanding payable",
            );
          const balance = await this.balanceFor(tx, account.id);
          if (balance.lessThan(amount))
            throw new BadRequestException(
              "The account has insufficient recorded balance",
            );

          const transaction = await tx.transaction.create({
            data: {
              workspaceId,
              type: TransactionType.SUPPLIER_PAYMENT,
              amount,
              currency: payable.currency,
              description:
                payable.description ||
                `Payment for payable ${payable.reference ?? payable.id}`,
              reference: payable.reference,
              occurredAt,
              idempotencyKey: key,
              requestHash,
              accountId: account.id,
              createdById: user.id,
            },
          });
          await tx.accountEntry.create({
            data: {
              transactionId: transaction.id,
              accountId: account.id,
              direction: EntryDirection.OUTFLOW,
              amount,
            },
          });
          await tx.payablePayment.create({
            data: {
              workspaceId,
              payableId,
              accountId: account.id,
              amount,
              occurredAt,
              transactionId: transaction.id,
              idempotencyKey: key,
              requestHash,
              createdById: user.id,
            },
          });
          await tx.payable.update({
            where: { id: payableId },
            data: {
              amountSettled: { increment: amount },
              version: { increment: 1 },
            },
          });
          return this.payableDetail(tx, workspaceId, payableId);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      return this.resolvePaymentUniqueError(
        error,
        "payable",
        workspaceId,
        payableId,
        key,
        requestHash,
      );
    }
  }

  async reverseReceivablePayment(
    workspaceId: string,
    receivableId: string,
    paymentId: string,
    user: AuthenticatedUser,
    dto: CreditReasonDto,
    key: string,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    this.validateKey(key);
    const reason = dto.reason.trim();
    if (!reason)
      throw new BadRequestException("A reversal reason is required");
    const requestHash = this.hash({
      kind: "receivable-payment-reversal",
      receivableId,
      paymentId,
      reason,
    });

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const replay = await this.reversalReplay(
            tx,
            workspaceId,
            key,
            requestHash,
            "receivable",
            receivableId,
            paymentId,
          );
          if (replay) return replay;

          const paymentPreview = await tx.receivablePayment.findFirst({
            where: { id: paymentId, receivableId, workspaceId },
            include: { transaction: { include: { entries: true } } },
          });
          if (!paymentPreview)
            throw new NotFoundException("Receivable payment not found");
          await this.lockAccounts(
            tx,
            workspaceId,
            paymentPreview.transaction.entries.map((entry) => entry.accountId),
            false,
          );
          const receivable = await this.lockReceivable(
            tx,
            workspaceId,
            receivableId,
          );
          const payment = await this.lockReceivablePayment(
            tx,
            workspaceId,
            receivableId,
            paymentId,
          );
          if (payment.reversedAt)
            throw new ConflictException(
              "Payment has already been reversed",
            );
          if (receivable.cancelledAt)
            throw new ConflictException("Receivable has been cancelled");

          const reversal = await tx.transaction.create({
            data: {
              workspaceId,
              type: TransactionType.REVERSAL,
              amount: payment.amount,
              currency: receivable.currency,
              description: `Reversal of receivable payment ${payment.id}`,
              occurredAt: new Date(),
              idempotencyKey: key,
              requestHash,
              reversalOfId: payment.transactionId,
              reversalReason: reason,
              createdById: user.id,
            },
          });
          await tx.accountEntry.createMany({
            data: paymentPreview.transaction.entries.map((entry) => ({
              transactionId: reversal.id,
              accountId: entry.accountId,
              direction:
                entry.direction === EntryDirection.INFLOW
                  ? EntryDirection.OUTFLOW
                  : EntryDirection.INFLOW,
              amount: entry.amount,
            })),
          });
          await tx.receivablePayment.update({
            where: { id: payment.id },
            data: {
              reversedAt: new Date(),
              reversalTransactionId: reversal.id,
              reversalReason: reason,
              reversedById: user.id,
            },
          });
          await tx.receivable.update({
            where: { id: receivableId },
            data: {
              amountSettled: { decrement: payment.amount },
              version: { increment: 1 },
            },
          });
          return this.receivableDetail(tx, workspaceId, receivableId);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      return this.resolveReversalUniqueError(
        error,
        "receivable",
        workspaceId,
        receivableId,
        paymentId,
        key,
        requestHash,
      );
    }
  }

  async reversePayablePayment(
    workspaceId: string,
    payableId: string,
    paymentId: string,
    user: AuthenticatedUser,
    dto: CreditReasonDto,
    key: string,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    this.validateKey(key);
    const reason = dto.reason.trim();
    if (!reason)
      throw new BadRequestException("A reversal reason is required");
    const requestHash = this.hash({
      kind: "payable-payment-reversal",
      payableId,
      paymentId,
      reason,
    });

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const replay = await this.reversalReplay(
            tx,
            workspaceId,
            key,
            requestHash,
            "payable",
            payableId,
            paymentId,
          );
          if (replay) return replay;

          const paymentPreview = await tx.payablePayment.findFirst({
            where: { id: paymentId, payableId, workspaceId },
            include: { transaction: { include: { entries: true } } },
          });
          if (!paymentPreview)
            throw new NotFoundException("Payable payment not found");
          await this.lockAccounts(
            tx,
            workspaceId,
            paymentPreview.transaction.entries.map((entry) => entry.accountId),
            false,
          );
          const payable = await this.lockPayable(
            tx,
            workspaceId,
            payableId,
          );
          const payment = await this.lockPayablePayment(
            tx,
            workspaceId,
            payableId,
            paymentId,
          );
          if (payment.reversedAt)
            throw new ConflictException(
              "Payment has already been reversed",
            );
          if (payable.cancelledAt)
            throw new ConflictException("Payable has been cancelled");

          const reversal = await tx.transaction.create({
            data: {
              workspaceId,
              type: TransactionType.REVERSAL,
              amount: payment.amount,
              currency: payable.currency,
              description: `Reversal of payable payment ${payment.id}`,
              occurredAt: new Date(),
              idempotencyKey: key,
              requestHash,
              reversalOfId: payment.transactionId,
              reversalReason: reason,
              createdById: user.id,
            },
          });
          await tx.accountEntry.createMany({
            data: paymentPreview.transaction.entries.map((entry) => ({
              transactionId: reversal.id,
              accountId: entry.accountId,
              direction:
                entry.direction === EntryDirection.INFLOW
                  ? EntryDirection.OUTFLOW
                  : EntryDirection.INFLOW,
              amount: entry.amount,
            })),
          });
          await tx.payablePayment.update({
            where: { id: payment.id },
            data: {
              reversedAt: new Date(),
              reversalTransactionId: reversal.id,
              reversalReason: reason,
              reversedById: user.id,
            },
          });
          await tx.payable.update({
            where: { id: payableId },
            data: {
              amountSettled: { decrement: payment.amount },
              version: { increment: 1 },
            },
          });
          return this.payableDetail(tx, workspaceId, payableId);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
    } catch (error) {
      return this.resolveReversalUniqueError(
        error,
        "payable",
        workspaceId,
        payableId,
        paymentId,
        key,
        requestHash,
      );
    }
  }

  async cancelReceivable(
    workspaceId: string,
    receivableId: string,
    user: AuthenticatedUser,
    dto: CreditReasonDto,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    await this.prisma.$transaction(async (tx) => {
      const receivable = await this.lockReceivable(
        tx,
        workspaceId,
        receivableId,
      );
      if (receivable.cancelledAt)
        throw new ConflictException("Receivable has already been cancelled");
      if (receivable.amountSettled.greaterThan(0))
        throw new ConflictException(
          "Only unpaid receivables can be cancelled",
        );
      await tx.receivable.update({
        where: { id: receivableId },
        data: {
          cancelledAt: new Date(),
          cancelReason: dto.reason.trim(),
          version: { increment: 1 },
        },
      });
    });
    return this.getReceivable(workspaceId, receivableId, user);
  }

  async cancelPayable(
    workspaceId: string,
    payableId: string,
    user: AuthenticatedUser,
    dto: CreditReasonDto,
  ) {
    await this.access.requirePermission(
      workspaceId,
      user.id,
      "financial.write",
    );
    await this.prisma.$transaction(async (tx) => {
      const payable = await this.lockPayable(tx, workspaceId, payableId);
      if (payable.cancelledAt)
        throw new ConflictException("Payable has already been cancelled");
      if (payable.amountSettled.greaterThan(0))
        throw new ConflictException("Only unpaid payables can be cancelled");
      await tx.payable.update({
        where: { id: payableId },
        data: {
          cancelledAt: new Date(),
          cancelReason: dto.reason.trim(),
          version: { increment: 1 },
        },
      });
    });
    return this.getPayable(workspaceId, payableId, user);
  }

  async summary(workspaceId: string, user: AuthenticatedUser) {
    await this.access.requirePermission(workspaceId, user.id, "financial.read");
    const [receivables, payables] = await Promise.all([
      this.creditTotals("Receivable", workspaceId),
      this.creditTotals("Payable", workspaceId),
    ]);
    const currencies = new Set([
      ...receivables.map((row) => row.currency),
      ...payables.map((row) => row.currency),
    ]);
    const receivableByCurrency = new Map(
      receivables.map((row) => [row.currency, row]),
    );
    const payableByCurrency = new Map(
      payables.map((row) => [row.currency, row]),
    );
    return {
      asOf: new Date().toISOString(),
      receivables: {
        outstandingByCurrency: receivables
          .filter((row) => new Prisma.Decimal(row.outstanding).greaterThan(0))
          .map((row) => ({
            currency: row.currency.trim(),
            amount: row.outstanding,
          })),
        overdueByCurrency: receivables
          .filter((row) => new Prisma.Decimal(row.overdue).greaterThan(0))
          .map((row) => ({
            currency: row.currency.trim(),
            amount: row.overdue,
          })),
        openCount: receivables.reduce((sum, row) => sum + row.openCount, 0),
        overdueCount: receivables.reduce(
          (sum, row) => sum + row.overdueCount,
          0,
        ),
      },
      payables: {
        outstandingByCurrency: payables
          .filter((row) => new Prisma.Decimal(row.outstanding).greaterThan(0))
          .map((row) => ({
            currency: row.currency.trim(),
            amount: row.outstanding,
          })),
        overdueByCurrency: payables
          .filter((row) => new Prisma.Decimal(row.overdue).greaterThan(0))
          .map((row) => ({
            currency: row.currency.trim(),
            amount: row.overdue,
          })),
        openCount: payables.reduce((sum, row) => sum + row.openCount, 0),
        overdueCount: payables.reduce(
          (sum, row) => sum + row.overdueCount,
          0,
        ),
      },
      netByCurrency: [...currencies].sort().map((currency) => {
        const receivable = new Prisma.Decimal(
          receivableByCurrency.get(currency)?.outstanding ?? 0,
        );
        const payable = new Prisma.Decimal(
          payableByCurrency.get(currency)?.outstanding ?? 0,
        );
        return {
          currency: currency.trim(),
          receivableOutstanding: receivable.toFixed(2),
          payableOutstanding: payable.toFixed(2),
          net: receivable.minus(payable).toFixed(2),
        };
      }),
    };
  }

  private async listCreditIds(
    table: "Receivable" | "Payable",
    partyTable: "Customer" | "Supplier",
    partyColumn: "customerId" | "supplierId",
    dateColumn: "saleDate" | "obligationDate",
    workspaceId: string,
    query: ListCreditDto,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const from = query.from ? this.validDate(query.from) : null;
    const to = query.to ? this.validDate(query.to) : null;
    if (from && to && from > to)
      throw new BadRequestException("from must be before or equal to to");

    const conditions: Prisma.Sql[] = [
      Prisma.sql`r."workspaceId" = ${workspaceId}::uuid`,
    ];
    const status = query.status ?? null;
    if (status !== "CANCELLED" && !query.includeCancelled)
      conditions.push(Prisma.sql`r."cancelledAt" IS NULL`);
    const partyId =
      table === "Receivable" ? query.customerId : query.supplierId;
    if (partyId)
      conditions.push(
        Prisma.sql`r.${Prisma.raw(`"${partyColumn}"`)} = ${partyId}::uuid`,
      );
    if (query.currency)
      conditions.push(Prisma.sql`r."currency" = ${query.currency}`);
    if (from)
      conditions.push(
        Prisma.sql`r.${Prisma.raw(`"${dateColumn}"`)} >= ${from}`,
      );
    if (to)
      conditions.push(
        Prisma.sql`r.${Prisma.raw(`"${dateColumn}"`)} <= ${to}`,
      );
    if (query.search?.trim()) {
      const pattern = `%${query.search.trim()}%`;
      conditions.push(
        Prisma.sql`(r."description" ILIKE ${pattern} OR r."reference" ILIKE ${pattern} OR c."name" ILIKE ${pattern})`,
      );
    }
    const statusCase = Prisma.sql`CASE
      WHEN r."cancelledAt" IS NOT NULL THEN 'CANCELLED'
      WHEN r."amountSettled" >= r."amount" THEN 'SETTLED'
      WHEN r."dueDate" IS NOT NULL AND r."dueDate" < now() THEN 'OVERDUE'
      WHEN r."amountSettled" > 0 THEN 'PARTIAL'
      ELSE 'OPEN'
    END`;
    const fromWhere = Prisma.sql`
      FROM ${Prisma.raw(`"${table}"`)} r
      JOIN ${Prisma.raw(`"${partyTable}"`)} c ON c."id" = r.${Prisma.raw(`"${partyColumn}"`)}
      WHERE ${Prisma.join(conditions, " AND ")}
    `;
    const statusFilter = Prisma.sql`(${status}::text IS NULL OR q.status = ${status})`;

    const [rows, counts] = await Promise.all([
      this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT q."id" FROM (
          SELECT r."id", r.${Prisma.raw(`"${dateColumn}"`)}, ${statusCase} AS status
          ${fromWhere}
        ) q
        WHERE ${statusFilter}
        ORDER BY q.${Prisma.raw(`"${dateColumn}"`)} DESC, q."id" DESC
        LIMIT ${limit} OFFSET ${(page - 1) * limit}
      `),
      this.prisma.$queryRaw<Array<{ count: number }>>(Prisma.sql`
        SELECT COUNT(*)::int AS count FROM (
          SELECT ${statusCase} AS status
          ${fromWhere}
        ) q
        WHERE ${statusFilter}
      `),
    ]);
    return { ids: rows.map((row) => row.id), total: counts[0]?.count ?? 0 };
  }

  private serializeReceivable(record: any, now: Date) {
    const outstanding = record.amount.minus(record.amountSettled);
    return {
      ...record,
      payments: record.payments?.map((payment: any) =>
        this.serializePayment(payment),
      ),
      outstanding: outstanding.toFixed(2),
      status: this.statusFor(record, now),
      isOverdue: this.statusFor(record, now) === "OVERDUE",
    };
  }

  private serializePayable(record: any, now: Date) {
    const outstanding = record.amount.minus(record.amountSettled);
    return {
      ...record,
      payments: record.payments?.map((payment: any) =>
        this.serializePayment(payment),
      ),
      outstanding: outstanding.toFixed(2),
      status: this.statusFor(record, now),
      isOverdue: this.statusFor(record, now) === "OVERDUE",
    };
  }

  private serializePayment(payment: any) {
    return {
      ...payment,
      status: payment.reversedAt ? "REVERSED" : "POSTED",
    };
  }

  private statusFor(
    record: {
      cancelledAt: Date | null;
      amount: Prisma.Decimal;
      amountSettled: Prisma.Decimal;
      dueDate: Date | null;
    },
    now: Date,
  ): CreditStatus {
    if (record.cancelledAt) return "CANCELLED";
    if (record.amountSettled.greaterThanOrEqualTo(record.amount))
      return "SETTLED";
    if (record.dueDate && record.dueDate < now) return "OVERDUE";
    if (record.amountSettled.greaterThan(0)) return "PARTIAL";
    return "OPEN";
  }

  private async receivableDetail(tx: Tx, workspaceId: string, id: string) {
    const record = await tx.receivable.findFirstOrThrow({
      where: { id, workspaceId },
      include: receivableInclude,
    });
    return this.serializeReceivable(record, new Date());
  }

  private async payableDetail(tx: Tx, workspaceId: string, id: string) {
    const record = await tx.payable.findFirstOrThrow({
      where: { id, workspaceId },
      include: payableInclude,
    });
    return this.serializePayable(record, new Date());
  }

  private async lockReceivable(
    tx: Tx,
    workspaceId: string,
    receivableId: string,
  ) {
    const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id" FROM "Receivable"
      WHERE "id" = ${receivableId}::uuid AND "workspaceId" = ${workspaceId}::uuid
      FOR UPDATE
    `);
    if (!rows.length) throw new NotFoundException("Receivable not found");
    return tx.receivable.findUniqueOrThrow({ where: { id: receivableId } });
  }

  private async lockPayable(
    tx: Tx,
    workspaceId: string,
    payableId: string,
  ) {
    const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id" FROM "Payable"
      WHERE "id" = ${payableId}::uuid AND "workspaceId" = ${workspaceId}::uuid
      FOR UPDATE
    `);
    if (!rows.length) throw new NotFoundException("Payable not found");
    return tx.payable.findUniqueOrThrow({ where: { id: payableId } });
  }

  private async lockReceivablePayment(
    tx: Tx,
    workspaceId: string,
    receivableId: string,
    paymentId: string,
  ) {
    const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id" FROM "ReceivablePayment"
      WHERE "id" = ${paymentId}::uuid AND "receivableId" = ${receivableId}::uuid
        AND "workspaceId" = ${workspaceId}::uuid
      FOR UPDATE
    `);
    if (!rows.length)
      throw new NotFoundException("Receivable payment not found");
    return tx.receivablePayment.findUniqueOrThrow({ where: { id: paymentId } });
  }

  private async lockPayablePayment(
    tx: Tx,
    workspaceId: string,
    payableId: string,
    paymentId: string,
  ) {
    const rows = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT "id" FROM "PayablePayment"
      WHERE "id" = ${paymentId}::uuid AND "payableId" = ${payableId}::uuid
        AND "workspaceId" = ${workspaceId}::uuid
      FOR UPDATE
    `);
    if (!rows.length) throw new NotFoundException("Payable payment not found");
    return tx.payablePayment.findUniqueOrThrow({ where: { id: paymentId } });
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
        "Category is unavailable for this credit record",
      );
  }

  private async reversalReplay(
    tx: Tx,
    workspaceId: string,
    key: string,
    requestHash: string,
    kind: "receivable" | "payable",
    creditId: string,
    paymentId: string,
  ) {
    const existing = await tx.transaction.findUnique({
      where: {
        workspaceId_idempotencyKey: { workspaceId, idempotencyKey: key },
      },
      include: {
        receivableReversal: { select: { id: true, receivableId: true } },
        payableReversal: { select: { id: true, payableId: true } },
      },
    });
    if (!existing) return null;
    if (existing.requestHash !== requestHash)
      throw new ConflictException(
        "Idempotency key was used for a different request",
      );
    const matches =
      kind === "receivable"
        ? existing.receivableReversal?.id === paymentId &&
          existing.receivableReversal.receivableId === creditId
        : existing.payableReversal?.id === paymentId &&
          existing.payableReversal.payableId === creditId;
    if (!matches)
      throw new ConflictException(
        "Idempotency key was used for a different request",
      );
    return kind === "receivable"
      ? this.receivableDetail(tx, workspaceId, creditId)
      : this.payableDetail(tx, workspaceId, creditId);
  }

  private async resolvePaymentUniqueError(
    error: unknown,
    kind: "receivable" | "payable",
    workspaceId: string,
    creditId: string,
    key: string,
    requestHash: string,
  ) {
    if (!this.isUniqueViolation(error)) throw error;
    const payment =
      kind === "receivable"
        ? await this.prisma.receivablePayment.findUnique({
            where: {
              workspaceId_idempotencyKey: {
                workspaceId,
                idempotencyKey: key,
              },
            },
            select: { receivableId: true, requestHash: true },
          })
        : await this.prisma.payablePayment.findUnique({
            where: {
              workspaceId_idempotencyKey: {
                workspaceId,
                idempotencyKey: key,
              },
            },
            select: { payableId: true, requestHash: true },
          });
    const matchedId =
      kind === "receivable"
        ? (payment as { receivableId?: string } | null)?.receivableId
        : (payment as { payableId?: string } | null)?.payableId;
    if (payment?.requestHash === requestHash && matchedId === creditId)
      return kind === "receivable"
        ? this.serializeReceivable(
            await this.prisma.receivable.findFirstOrThrow({
              where: { id: creditId, workspaceId },
              include: receivableInclude,
            }),
            new Date(),
          )
        : this.serializePayable(
            await this.prisma.payable.findFirstOrThrow({
              where: { id: creditId, workspaceId },
              include: payableInclude,
            }),
            new Date(),
          );
    throw new ConflictException(
      "Idempotency key was used for a different request",
    );
  }

  private async resolveReversalUniqueError(
    error: unknown,
    kind: "receivable" | "payable",
    workspaceId: string,
    creditId: string,
    paymentId: string,
    key: string,
    requestHash: string,
  ) {
    if (!this.isUniqueViolation(error)) throw error;
    const existing = await this.prisma.transaction.findUnique({
      where: {
        workspaceId_idempotencyKey: { workspaceId, idempotencyKey: key },
      },
      include: {
        receivableReversal: { select: { id: true, receivableId: true } },
        payableReversal: { select: { id: true, payableId: true } },
      },
    });
    const matches =
      kind === "receivable"
        ? existing?.receivableReversal?.id === paymentId &&
          existing.receivableReversal.receivableId === creditId
        : existing?.payableReversal?.id === paymentId &&
          existing.payableReversal.payableId === creditId;
    if (existing?.requestHash === requestHash && matches)
      return kind === "receivable"
        ? this.serializeReceivable(
            await this.prisma.receivable.findFirstOrThrow({
              where: { id: creditId, workspaceId },
              include: receivableInclude,
            }),
            new Date(),
          )
        : this.serializePayable(
            await this.prisma.payable.findFirstOrThrow({
              where: { id: creditId, workspaceId },
              include: payableInclude,
            }),
            new Date(),
          );
    throw new ConflictException(
      "Idempotency key was used for a different request",
    );
  }

  private async creditTotals(
    table: "Receivable" | "Payable",
    workspaceId: string,
  ) {
    return this.prisma.$queryRaw<
      Array<{
        currency: string;
        outstanding: string;
        overdue: string;
        openCount: number;
        overdueCount: number;
      }>
    >(Prisma.sql`
      SELECT
        "currency",
        COALESCE(SUM("amount" - "amountSettled"), 0)::text AS "outstanding",
        COALESCE(SUM(CASE
          WHEN "dueDate" IS NOT NULL AND "dueDate" < now() AND "amountSettled" < "amount"
          THEN "amount" - "amountSettled" ELSE 0 END), 0)::text AS "overdue",
        COUNT(*) FILTER (WHERE "amountSettled" < "amount")::int AS "openCount",
        COUNT(*) FILTER (WHERE "dueDate" IS NOT NULL AND "dueDate" < now() AND "amountSettled" < "amount")::int AS "overdueCount"
      FROM ${Prisma.raw(`"${table}"`)}
      WHERE "workspaceId" = ${workspaceId}::uuid AND "cancelledAt" IS NULL
      GROUP BY "currency"
      ORDER BY "currency"
    `);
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
      throw new BadRequestException("A valid date is required");
    return date;
  }

  private validateKey(key: string) {
    if (!key || key.length < 8 || key.length > 100)
      throw new BadRequestException(
        "Idempotency-Key must contain 8 to 100 characters",
      );
  }

  private isUniqueViolation(error: unknown) {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    );
  }

  private hash(value: unknown) {
    return createHash("sha256").update(JSON.stringify(value)).digest("hex");
  }
}
