# Database design

## Design goals

PostgreSQL is the durable source of truth. Use UUID identifiers, explicit foreign keys, workspace ownership on workspace records, timestamps, relevant uniqueness constraints, and indexes for workspace/date/list queries. Store money in `numeric` columns and use Prisma Decimal. Use migrations and preserve migration history.

## Entities

- `User`, `RefreshToken`
- `Workspace`, `WorkspaceMember`, `Invitation`
- `FinancialAccount`
- `Transaction`, `TransactionCategory`
- `Customer`, `Supplier`
- `Receivable`, `ReceivablePayment`
- `Payable`, `PayablePayment`
- `Budget`, `BudgetCategory`, `SavingsGoal`
- `Notification`, `ActivityLog`

Migrations currently implement `User`, `Workspace`, `WorkspaceMember`, `Invitation`, `RefreshToken`, `FinancialAccount`, `TransactionCategory`, `Transaction`, `AccountEntry`, and `TransactionRevision`. Workspace types are PERSONAL/BUSINESS; membership roles are OWNER/MANAGER/CASHIER/ACCOUNTANT/VIEWER. A unique nullable `personalOwnerId` enforces one personal workspace per user. Refresh and invitation raw tokens are never persisted. Financial amounts use Decimal(18,2); account entries are the source of recorded balances. A version field supports row locking for consistent concurrent postings. Transaction/account idempotency key hashes make retries safe. Database checks require positive transaction and entry amounts. Global starter categories are seeded by migration. Remaining business-credit, budget, savings, notification, and activity entities belong to later phases. Every workspace-owned entity is queried through membership/permission checks.

## Monetary and ledger representation

Amounts use fixed precision (`Decimal`/`numeric`) with an explicit currency code; ETB is the default. Do not accept client-calculated balances as authoritative. Account balances derive from immutable signed `AccountEntry` records. Opening balance, income, expense, transfer, and reversal each create ledger entries through server-validated operations. Corrections to amount/account are made by a reversing transaction plus a new entry; metadata edits keep a before/after revision.

Credit sale records its full sale classification and creates an outstanding receivable; only cash actually received changes an account balance. Customer payments settle receivables and are not new revenue. Supplier obligations preserve the original expense/purchase classification; later supplier payments reduce payable and account balance without repeating the expense. Transfers atomically decrease one account and increase another and are excluded from income and expense.

## Integrity and concurrency

Multi-step financial writes run in database transactions. Transfers lock both account rows in deterministic ID order and advance account versions before posting both entries. Other postings lock their account row. Idempotency records prevent duplicate account/posting operations. Prevent overdrawn transfers inside the same transaction. Indexes cover workspace/date, account, transaction type, category, reversal, and idempotency lookup patterns.

## Migration and seed policy

Use Prisma migrations in version control. The current financial migration is `20261106054649_financial_accounts_ledger`. Seed only local development data, never production credentials or user records. Do not use destructive schema synchronization in production. Apply development migrations with `cd apps/api && npm run prisma:migrate:dev`; generate the client with `npm run prisma:generate`.
