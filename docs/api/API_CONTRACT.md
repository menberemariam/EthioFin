# API contract plan

## Conventions

- Base path: `/api/v1`
- Transport: HTTPS with JSON.
- Authentication: short-lived JWT access token and rotating refresh token.
- Validation: class-validator DTOs; reject malformed input at the boundary.
- Lists: pagination, stable ordering, search, and applicable date/type/account/category filters.
- Errors: consistent safe response structure; do not expose stack traces or internal database details.
- API reference: Swagger/OpenAPI in development and controlled deployment environments.

## Planned resource groups

| Group | Initial route families |
| --- | --- |
| Auth | `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/change-password`, `/auth/me` |
| Workspaces | `/workspaces`, `/workspaces/:id`, workspace members and invitations |
| Accounts | workspace account list/create; account details/update/archive |
| Transactions | workspace list/create; transaction details/update and documented reversal operation |
| Customers and suppliers | workspace list/create; resource details/update |
| Receivables | workspace list/create; details and payment history/payment creation |
| Payables | workspace list/create; details and payment history/payment creation |
| Budgets and savings | workspace list/create; details/update/archive as applicable |
| Reports | income, expenses, profit-loss, cash-flow, accounts, receivables, payables |
| Notifications/activity | workspace-scoped lists and notification read state; authorized activity history |

## Security and tenant rules

Protected routes derive the user identity from validated credentials. Every workspace operation verifies active membership and permission. Resource IDs supplied by clients are always resolved within an authorized workspace. Role permissions are centralized, documented, and tested. Sensitive operations are rate-limited as part of the security phase.

## Financial operation semantics

Transfers, customer receipts, and supplier payments are explicit operations with validated account and obligation references. They execute atomically and return authoritative post-operation balances/outstanding amounts. Transfers are not income/expense; customer repayment does not recognize revenue a second time; payable settlement does not repeat the original expense.

Implemented: auth registration/login/refresh/logout/password change/profile; workspace list/create/read/update; member listing, invitation creation/acceptance, role update, and removal; financial account create/list/read/update/archive; workspace category list/create/update/archive; income and expense posting; internal transfers; transaction list/detail; metadata correction with revision history; transaction reversal; and a currency-separated period summary. Invitation creation returns a one-time, seven-day token for out-of-band sharing; only its hash is stored. There is no email delivery integration. DTOs are validated with a global whitelist and reject unknown properties. Access-protected endpoints use bearer JWTs. Refresh tokens are rotated and only SHA-256 token hashes are stored. Swagger is available at `/api/docs` in development.

### Accounts and ledger routes

All routes are under `/api/v1`; workspace routes require membership and the matching `financial.read` or `financial.write` permission. Account creation, income, expense, transfer, and reversal require an `Idempotency-Key` header.

| Method and route | Behavior |
| --- | --- |
| `GET /workspaces/:workspaceId/accounts` | Active account list, authoritative balances, and recorded totals by currency (archived accounts are included in totals) |
| `POST /workspaces/:workspaceId/accounts` | Create account and post its opening balance as a ledger entry |
| `GET /workspaces/:workspaceId/accounts/:accountId` | Account details and current recorded balance |
| `PATCH /workspaces/:workspaceId/accounts/:accountId` | Update account metadata |
| `POST /workspaces/:workspaceId/accounts/:accountId/archive` | Archive account while retaining history and balance |
| `GET /workspaces/:workspaceId/categories?kind=INCOME%7CEXPENSE` | Shared system and workspace categories |
| `POST /workspaces/:workspaceId/categories` | Create workspace category |
| `PATCH /workspaces/:workspaceId/categories/:categoryId` | Update workspace category |
| `POST /workspaces/:workspaceId/categories/:categoryId/archive` | Archive workspace category |
| `GET /workspaces/:workspaceId/transactions` | Paginated search and type/account/category/date-filtered history |
| `POST /workspaces/:workspaceId/transactions/income` | Post income and account inflow |
| `POST /workspaces/:workspaceId/transactions/expense` | Post expense and account outflow |
| `POST /workspaces/:workspaceId/transactions/transfers` | Atomically post source outflow and destination inflow |
| `GET /workspaces/:workspaceId/transactions/summary` | Current recorded balances and period cash income, expense, and net flow by currency |
| `GET /workspaces/:workspaceId/transactions/:transactionId` | Transaction, account labels, reversal link, and metadata revision history |
| `PATCH /workspaces/:workspaceId/transactions/:transactionId` | Correct description/reference/category/date with a required reason; does not alter amount or account |
| `POST /workspaces/:workspaceId/transactions/:transactionId/reverse` | Append a correcting entry and preserve the original transaction |

Credit sales, supplier obligations/payments, budgets, savings goals, and dedicated reports remain future phases.
