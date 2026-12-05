-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TransactionType" ADD VALUE 'CUSTOMER_RECEIPT';
ALTER TYPE "TransactionType" ADD VALUE 'SUPPLIER_PAYMENT';

-- CreateTable
CREATE TABLE "Customer" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(40),
    "email" VARCHAR(320),
    "notes" VARCHAR(500),
    "archivedAt" TIMESTAMPTZ(3),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(40),
    "email" VARCHAR(320),
    "notes" VARCHAR(500),
    "archivedAt" TIMESTAMPTZ(3),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Receivable" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "categoryId" UUID,
    "currency" CHAR(3) NOT NULL DEFAULT 'ETB',
    "amount" DECIMAL(18,2) NOT NULL,
    "amountSettled" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "saleDate" TIMESTAMPTZ(3) NOT NULL,
    "dueDate" TIMESTAMPTZ(3),
    "description" VARCHAR(500),
    "reference" VARCHAR(100),
    "createRequestKey" VARCHAR(100) NOT NULL,
    "createRequestHash" CHAR(64) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "cancelledAt" TIMESTAMPTZ(3),
    "cancelReason" VARCHAR(300),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Receivable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReceivablePayment" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "receivableId" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL,
    "transactionId" UUID NOT NULL,
    "idempotencyKey" VARCHAR(100) NOT NULL,
    "requestHash" CHAR(64) NOT NULL,
    "reversedAt" TIMESTAMPTZ(3),
    "reversalTransactionId" UUID,
    "reversalReason" VARCHAR(300),
    "createdById" UUID NOT NULL,
    "reversedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReceivablePayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payable" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "supplierId" UUID NOT NULL,
    "categoryId" UUID,
    "currency" CHAR(3) NOT NULL DEFAULT 'ETB',
    "amount" DECIMAL(18,2) NOT NULL,
    "amountSettled" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "obligationDate" TIMESTAMPTZ(3) NOT NULL,
    "dueDate" TIMESTAMPTZ(3),
    "description" VARCHAR(500),
    "reference" VARCHAR(100),
    "createRequestKey" VARCHAR(100) NOT NULL,
    "createRequestHash" CHAR(64) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "cancelledAt" TIMESTAMPTZ(3),
    "cancelReason" VARCHAR(300),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Payable_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PayablePayment" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "payableId" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL,
    "transactionId" UUID NOT NULL,
    "idempotencyKey" VARCHAR(100) NOT NULL,
    "requestHash" CHAR(64) NOT NULL,
    "reversedAt" TIMESTAMPTZ(3),
    "reversalTransactionId" UUID,
    "reversalReason" VARCHAR(300),
    "createdById" UUID NOT NULL,
    "reversedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PayablePayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Customer_workspaceId_archivedAt_name_idx" ON "Customer"("workspaceId", "archivedAt", "name");

-- CreateIndex
CREATE INDEX "Customer_workspaceId_createdAt_idx" ON "Customer"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "Supplier_workspaceId_archivedAt_name_idx" ON "Supplier"("workspaceId", "archivedAt", "name");

-- CreateIndex
CREATE INDEX "Supplier_workspaceId_createdAt_idx" ON "Supplier"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "Receivable_workspaceId_cancelledAt_dueDate_idx" ON "Receivable"("workspaceId", "cancelledAt", "dueDate");

-- CreateIndex
CREATE INDEX "Receivable_workspaceId_customerId_saleDate_idx" ON "Receivable"("workspaceId", "customerId", "saleDate");

-- CreateIndex
CREATE INDEX "Receivable_workspaceId_currency_cancelledAt_idx" ON "Receivable"("workspaceId", "currency", "cancelledAt");

-- CreateIndex
CREATE UNIQUE INDEX "Receivable_workspaceId_createRequestKey_key" ON "Receivable"("workspaceId", "createRequestKey");

-- CreateIndex
CREATE UNIQUE INDEX "ReceivablePayment_transactionId_key" ON "ReceivablePayment"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "ReceivablePayment_reversalTransactionId_key" ON "ReceivablePayment"("reversalTransactionId");

-- CreateIndex
CREATE INDEX "ReceivablePayment_receivableId_occurredAt_idx" ON "ReceivablePayment"("receivableId", "occurredAt");

-- CreateIndex
CREATE INDEX "ReceivablePayment_workspaceId_occurredAt_idx" ON "ReceivablePayment"("workspaceId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReceivablePayment_workspaceId_idempotencyKey_key" ON "ReceivablePayment"("workspaceId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "Payable_workspaceId_cancelledAt_dueDate_idx" ON "Payable"("workspaceId", "cancelledAt", "dueDate");

-- CreateIndex
CREATE INDEX "Payable_workspaceId_supplierId_obligationDate_idx" ON "Payable"("workspaceId", "supplierId", "obligationDate");

-- CreateIndex
CREATE INDEX "Payable_workspaceId_currency_cancelledAt_idx" ON "Payable"("workspaceId", "currency", "cancelledAt");

-- CreateIndex
CREATE UNIQUE INDEX "Payable_workspaceId_createRequestKey_key" ON "Payable"("workspaceId", "createRequestKey");

-- CreateIndex
CREATE UNIQUE INDEX "PayablePayment_transactionId_key" ON "PayablePayment"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "PayablePayment_reversalTransactionId_key" ON "PayablePayment"("reversalTransactionId");

-- CreateIndex
CREATE INDEX "PayablePayment_payableId_occurredAt_idx" ON "PayablePayment"("payableId", "occurredAt");

-- CreateIndex
CREATE INDEX "PayablePayment_workspaceId_occurredAt_idx" ON "PayablePayment"("workspaceId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "PayablePayment_workspaceId_idempotencyKey_key" ON "PayablePayment"("workspaceId", "idempotencyKey");

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Receivable" ADD CONSTRAINT "Receivable_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Receivable" ADD CONSTRAINT "Receivable_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Receivable" ADD CONSTRAINT "Receivable_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "TransactionCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Receivable" ADD CONSTRAINT "Receivable_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivablePayment" ADD CONSTRAINT "ReceivablePayment_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivablePayment" ADD CONSTRAINT "ReceivablePayment_receivableId_fkey" FOREIGN KEY ("receivableId") REFERENCES "Receivable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivablePayment" ADD CONSTRAINT "ReceivablePayment_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FinancialAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivablePayment" ADD CONSTRAINT "ReceivablePayment_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivablePayment" ADD CONSTRAINT "ReceivablePayment_reversalTransactionId_fkey" FOREIGN KEY ("reversalTransactionId") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivablePayment" ADD CONSTRAINT "ReceivablePayment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivablePayment" ADD CONSTRAINT "ReceivablePayment_reversedById_fkey" FOREIGN KEY ("reversedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payable" ADD CONSTRAINT "Payable_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payable" ADD CONSTRAINT "Payable_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payable" ADD CONSTRAINT "Payable_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "TransactionCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payable" ADD CONSTRAINT "Payable_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayablePayment" ADD CONSTRAINT "PayablePayment_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayablePayment" ADD CONSTRAINT "PayablePayment_payableId_fkey" FOREIGN KEY ("payableId") REFERENCES "Payable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayablePayment" ADD CONSTRAINT "PayablePayment_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FinancialAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayablePayment" ADD CONSTRAINT "PayablePayment_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayablePayment" ADD CONSTRAINT "PayablePayment_reversalTransactionId_fkey" FOREIGN KEY ("reversalTransactionId") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayablePayment" ADD CONSTRAINT "PayablePayment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PayablePayment" ADD CONSTRAINT "PayablePayment_reversedById_fkey" FOREIGN KEY ("reversedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Credit amounts are positive and settlement never exceeds the original amount.
ALTER TABLE "Receivable" ADD CONSTRAINT "Receivable_amounts_valid"
CHECK ("amount" > 0 AND "amountSettled" >= 0 AND "amountSettled" <= "amount");
ALTER TABLE "Payable" ADD CONSTRAINT "Payable_amounts_valid"
CHECK ("amount" > 0 AND "amountSettled" >= 0 AND "amountSettled" <= "amount");
ALTER TABLE "ReceivablePayment" ADD CONSTRAINT "ReceivablePayment_amount_positive"
CHECK ("amount" > 0);
ALTER TABLE "PayablePayment" ADD CONSTRAINT "PayablePayment_amount_positive"
CHECK ("amount" > 0);
