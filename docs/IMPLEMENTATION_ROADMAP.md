# Implementation roadmap

## Phase 0 — Repository inspection and planning

Record repository state, existing code, dependencies, tools, environment files, design assets, and assumptions. Deliver the project overview, architecture, database design, API contract, roadmap, design system, accounting rules, and README. The project directory was confirmed empty. It is nested under a parent Git working tree that reports unrelated sibling paths; no sibling paths were modified. No Stitch exports were present and the design itself has not been inspected.

## Phase 1 — Foundation

1. Verify Flutter, Dart, Node/npm, Docker, and PostgreSQL availability and repository state.
2. Establish the monorepo structure while preserving any files discovered.
3. Scaffold Flutter Android app with Material 3 theme, Riverpod, GoRouter, Dio configuration, secure storage boundaries, and shared states/components.
4. Scaffold NestJS API with `/api/v1`, configuration validation, global DTO validation, centralized errors, Swagger, and module conventions.
5. Add Prisma/PostgreSQL service and non-secret `.env.example`.
6. Add local PostgreSQL Compose configuration and migration/launch instructions.
7. Run only the setup/build checks required to establish that the apps start and Prisma can connect; report any unavailable prerequisite.

### Phase 0 findings and Phase 1 status

- Project directory began empty; only the project documents and foundation files now exist.
- Detected: Flutter 3.47.9, Dart 3.13.7, Android SDK 36, Java 25, Node.js v22.23.1, npm 10.9.8, Docker 29.8.1, PostgreSQL client 16.15. `flutter doctor -v` reported no issues.
- Standard Android and iOS project scaffolding has been generated with Flutter. Flutter package resolution succeeded. UI analysis and widget tests passed. An Android arm64 debug APK built successfully. No Android device/emulator is connected for a live launch check; iOS build verification is unavailable on this Linux environment.
- No Stitch asset export or existing app dependencies were found in the initially empty project directory; no Stitch inspection is claimed.
- Docker PostgreSQL is healthy on host port 5433. Compose is invoked with project name `ethiofin` to reuse its existing named volume. Prisma validation/generation, API build, database connection, health endpoint, and Swagger were verified.
- Flutter uses Material 3, Riverpod, GoRouter, Dio, secure token storage, session restoration, protected routes, authentication screens, and workspace switching/creation. Debug Android cleartext HTTP is enabled only for local development.
- No Stitch asset export was present; no exact visual match is claimed. Live-device smoke checks remain outstanding because no Android device/emulator is connected.

## Phase 1 acceptance — complete

Flutter and NestJS start, API docs load, PostgreSQL is reachable, Prisma connects, configuration is documented, and no secret is committed. UI navigation/theme scaffolding is available. No financial feature is claimed complete in this phase.

## Phase 2 — Identity and workspaces — complete

Implemented Prisma migrations for User, Workspace, WorkspaceMember, Invitation, and RefreshToken; an opt-in Argon2id local seed; email/password registration and login; short-lived access tokens; hashed, rotating refresh tokens with replay rejection and revocation; logout; profile; password change; personal/business workspace create/list/read/update; membership listing, invitations/acceptance, role updates, and removal; and centralized role permissions. Flutter supports secure token persistence, auth restoration, login/register/logout, protected routing, session-expiry handling, workspace selection/creation, and member invitation/role/removal screens. Integration checks verify workspace isolation, token rotation/revocation, password changes, invitation acceptance/reuse rejection, role updates, and member removal.

Role policy: OWNER has all current workspace permissions; MANAGER may read/update workspace, read members, read/write financial data and read reports; CASHIER may read workspace and read/write financial data; ACCOUNTANT may read workspace/members, read/write financial data and read reports; VIEWER may read workspace, members, financial data and reports. Only OWNER can currently invite, change roles, or remove members. Ownership cannot be assigned by invitation, changed, or removed through member administration.

Implemented endpoints: `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/change-password`; `GET /auth/me`; `GET/POST /workspaces`; `GET/PATCH /workspaces/:workspaceId`; `GET /workspaces/:workspaceId/members`; `POST /workspaces/:workspaceId/invitations`; `PATCH/DELETE /workspaces/:workspaceId/members/:memberId`; `POST /invitations/accept`. Invitation tokens are random, single-use, expire after seven days, and only their hashes are persisted. No email delivery integration exists yet; an owner shares the one-time token out of band.

## Phase 3 — Accounts and ledger — complete

Implemented financial accounts with opening ledger entries, starter and workspace categories, income/expense posting, internal transfers, transaction history/search/filters, metadata revisions, reversals, and currency-separated summaries. Flutter Overview, Accounts, Account Details, Ledger, entry, and transaction detail flows use the API. Balances derive from decimal-safe account entries; transfer writes lock both account rows; account and posting creation use idempotency keys. API integration coverage verifies retries, category validation, account isolation, transfers, reversals, correction history, balances, and that USD and ETB summaries remain distinct. Builds, analyzers, widget tests, API unit tests, and ledger integration checks were executed successfully. Full proof for financial work needs additional concurrency/load and device testing in the QA phase.

## Next — Phase 4 — Business credit workflows

Implement customers, suppliers, credit sales, receivables, obligations, payments, due dates, overdue views, histories, and mobile flows. Verify sample balances and no double-counting.

## Phase 5 — Budgets, savings, and reports

Implement budget progress, planning-only savings goals, server-side reports and filters, and mobile screens/charts based on real data. Test financial calculations.

## Phase 6 — Settings and activity

Implement profile/workspace settings, invitation delivery and management (revoke/list), in-app notification state, activity logs, password/security settings, and locale/date/currency preferences.

## Phase 7 — QA and release preparation

Run targeted Flutter and API unit/integration tests, security and tenant-isolation checks, small-screen usability checks, analyzers, and Android debug/release configuration. Document only checks actually executed and distinguish build readiness from production readiness.

## Progress reporting

At the end of each phase, report implementation, files, schema/API/UI changes, checks actually run and results, launch commands, limitations, and remaining work. Do not skip phases or claim incomplete features as done.
