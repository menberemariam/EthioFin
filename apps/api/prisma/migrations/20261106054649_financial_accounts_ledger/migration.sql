-- CreateEnum
CREATE TYPE "AccountType" AS ENUM ('BANK', 'MOBILE_MONEY', 'CASH');

-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('OPENING_BALANCE', 'INCOME', 'EXPENSE', 'TRANSFER', 'REVERSAL');

-- CreateEnum
CREATE TYPE "TransactionCategoryKind" AS ENUM ('INCOME', 'EXPENSE');

-- CreateEnum
CREATE TYPE "EntryDirection" AS ENUM ('INFLOW', 'OUTFLOW');

-- CreateTable
CREATE TABLE "FinancialAccount" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "type" "AccountType" NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'ETB',
    "institution" VARCHAR(120),
    "createRequestKey" VARCHAR(100) NOT NULL,
    "createRequestHash" CHAR(64) NOT NULL,
    "balanceVersion" INTEGER NOT NULL DEFAULT 0,
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "FinancialAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransactionCategory" (
    "id" UUID NOT NULL,
    "workspaceId" UUID,
    "kind" "TransactionCategoryKind" NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TransactionCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "type" "TransactionType" NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "description" VARCHAR(500),
    "reference" VARCHAR(100),
    "occurredAt" TIMESTAMPTZ(3) NOT NULL,
    "idempotencyKey" VARCHAR(100) NOT NULL,
    "requestHash" CHAR(64) NOT NULL,
    "accountId" UUID,
    "sourceAccountId" UUID,
    "destinationAccountId" UUID,
    "categoryId" UUID,
    "reversalOfId" UUID,
    "reversalReason" VARCHAR(300),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccountEntry" (
    "id" UUID NOT NULL,
    "transactionId" UUID NOT NULL,
    "accountId" UUID NOT NULL,
    "direction" "EntryDirection" NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccountEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransactionRevision" (
    "id" UUID NOT NULL,
    "transactionId" UUID NOT NULL,
    "changedById" UUID NOT NULL,
    "before" JSONB NOT NULL,
    "after" JSONB NOT NULL,
    "reason" VARCHAR(300) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TransactionRevision_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FinancialAccount_workspaceId_archivedAt_createdAt_idx" ON "FinancialAccount"("workspaceId", "archivedAt", "createdAt");

-- CreateIndex
CREATE INDEX "FinancialAccount_workspaceId_currency_idx" ON "FinancialAccount"("workspaceId", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialAccount_workspaceId_createRequestKey_key" ON "FinancialAccount"("workspaceId", "createRequestKey");

-- CreateIndex
CREATE INDEX "TransactionCategory_kind_archivedAt_name_idx" ON "TransactionCategory"("kind", "archivedAt", "name");

-- CreateIndex
CREATE INDEX "TransactionCategory_workspaceId_kind_archivedAt_idx" ON "TransactionCategory"("workspaceId", "kind", "archivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "TransactionCategory_workspaceId_kind_name_key" ON "TransactionCategory"("workspaceId", "kind", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_reversalOfId_key" ON "Transaction"("reversalOfId");

-- CreateIndex
CREATE INDEX "Transaction_workspaceId_occurredAt_id_idx" ON "Transaction"("workspaceId", "occurredAt", "id");

-- CreateIndex
CREATE INDEX "Transaction_workspaceId_type_occurredAt_idx" ON "Transaction"("workspaceId", "type", "occurredAt");

-- CreateIndex
CREATE INDEX "Transaction_accountId_occurredAt_idx" ON "Transaction"("accountId", "occurredAt");

-- CreateIndex
CREATE INDEX "Transaction_sourceAccountId_occurredAt_idx" ON "Transaction"("sourceAccountId", "occurredAt");

-- CreateIndex
CREATE INDEX "Transaction_destinationAccountId_occurredAt_idx" ON "Transaction"("destinationAccountId", "occurredAt");

-- CreateIndex
CREATE INDEX "Transaction_categoryId_occurredAt_idx" ON "Transaction"("categoryId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_workspaceId_idempotencyKey_key" ON "Transaction"("workspaceId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "AccountEntry_accountId_createdAt_idx" ON "AccountEntry"("accountId", "createdAt");

-- CreateIndex
CREATE INDEX "AccountEntry_transactionId_idx" ON "AccountEntry"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "AccountEntry_transactionId_accountId_key" ON "AccountEntry"("transactionId", "accountId");

-- CreateIndex
CREATE INDEX "TransactionRevision_transactionId_createdAt_idx" ON "TransactionRevision"("transactionId", "createdAt");

-- AddForeignKey
ALTER TABLE "FinancialAccount" ADD CONSTRAINT "FinancialAccount_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionCategory" ADD CONSTRAINT "TransactionCategory_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FinancialAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_sourceAccountId_fkey" FOREIGN KEY ("sourceAccountId") REFERENCES "FinancialAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_destinationAccountId_fkey" FOREIGN KEY ("destinationAccountId") REFERENCES "FinancialAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "TransactionCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_reversalOfId_fkey" FOREIGN KEY ("reversalOfId") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountEntry" ADD CONSTRAINT "AccountEntry_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccountEntry" ADD CONSTRAINT "AccountEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "FinancialAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionRevision" ADD CONSTRAINT "TransactionRevision_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionRevision" ADD CONSTRAINT "TransactionRevision_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Keep posted amounts positive; direction carries the sign of an account posting.
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "AccountEntry" ADD CONSTRAINT "AccountEntry_amount_positive" CHECK ("amount" > 0);

-- Shared starter categories. Workspace-specific categories may be added by users.
INSERT INTO "TransactionCategory" ("id", "workspaceId", "kind", "name", "isSystem", "createdAt", "updatedAt") VALUES
('a0000000-0000-4000-8000-000000000001', NULL, 'INCOME', 'Sales', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('a0000000-0000-4000-8000-000000000002', NULL, 'INCOME', 'Services', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('a0000000-0000-4000-8000-000000000003', NULL, 'INCOME', 'Other income', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('a0000000-0000-4000-8000-000000000004', NULL, 'EXPENSE', 'Purchases', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('a0000000-0000-4000-8000-000000000005', NULL, 'EXPENSE', 'Rent', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('a0000000-0000-4000-8000-000000000006', NULL, 'EXPENSE', 'Transport', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('a0000000-0000-4000-8000-000000000007', NULL, 'EXPENSE', 'Utilities', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('a0000000-0000-4000-8000-000000000008', NULL, 'EXPENSE', 'Salaries', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('a0000000-0000-4000-8000-000000000009', NULL, 'EXPENSE', 'Supplies', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('a0000000-0000-4000-8000-000000000010', NULL, 'EXPENSE', 'Other expense', true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
