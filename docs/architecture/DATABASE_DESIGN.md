# Database design

## Design goals

PostgreSQL is the durable source of truth. Use UUID identifiers, explicit foreign keys, workspace ownership on workspace records, timestamps, relevant uniqueness constraints, and indexes for workspace/date/list queries. Store money in `numeric` columns and use Prisma Decimal. Use migrations and preserve migration history.

## Planned entities

- `User`, `RefreshToken`
- `Workspace`, `WorkspaceMember`, `Invitation`
- `FinancialAccount`
- `Transaction`, `TransactionCategory`
- `Customer`, `Supplier`
- `Receivable`, `ReceivablePayment`
- `Payable`, `PayablePayment`
- `Budget`, `BudgetCategory`, `SavingsGoal`
- `Notification`, `ActivityLog`

Phase 2 migrations currently implement `User`, `Workspace`, `WorkspaceMember`, `Invitation`, and `RefreshToken`. Workspace types are PERSONAL/BUSINESS; membership roles are OWNER/MANAGER/CASHIER/ACCOUNTANT/VIEWER. A unique nullable `personalOwnerId` enforces one personal workspace per user. Refresh and invitation raw tokens are never persisted. Invitation records are single-use and expire; accepted/revoked state is retained. Remaining financial entities are introduced in subsequent phases. Every workspace-owned entity must be queried through a workspace authorization check. Consider composite foreign keys or service-level constraints where they strengthen tenant isolation.

## Monetary and ledger representation

Amounts use fixed precision (`Decimal`/`numeric`) with an explicit currency code; ETB is the default. Do not accept client-calculated balances as authoritative. Account balances must derive from validated financial operations or an auditable balance mechanism. The implementation must define how corrections/reversals preserve history before transaction editing is enabled.

Credit sale records its full sale classification and creates an outstanding receivable; only cash actually received changes an account balance. Customer payments settle receivables and are not new revenue. Supplier obligations preserve the original expense/purchase classification; later supplier payments reduce payable and account balance without repeating the expense. Transfers atomically decrease one account and increase another and are excluded from income and expense.

## Integrity and concurrency

Multi-step financial writes must run in database transactions. Balance updates need a concurrency-safe strategy, such as row locking/serializable transactions or optimistic version checks with retry. Prevent overpayment and over-settlement at the service boundary inside the same transaction. Add indexes for `(workspaceId, date)`, account/customer/supplier references, due dates, status, and common list filters as justified by query patterns.

## Migration and seed policy

Use Prisma migrations in version control. Seed only local development data, never production credentials or user records. Do not use destructive schema synchronization in production. Setup, migration, and seed commands will be documented when the API foundation is added.
