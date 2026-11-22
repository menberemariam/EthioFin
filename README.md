# EthioFin

EthioFin is an Android-first personal finance and small-business bookkeeping application for Ethiopian users. It records manually maintained financial accounts, income, expenses, transfers, customer receivables, supplier payables, budgets, savings goals, and reports. It is not a bank or payment service and does not move real funds.

## Repository status

The project directory was empty at kickoff. Phases 0–3 are implemented; see the roadmap for verified scope and remaining limitations.

## Planned structure

```text
apps/
  api/       NestJS REST API, Prisma, PostgreSQL
  mobile/    Flutter Android application
infrastructure/ local development configuration
docs/
  architecture/
  api/
  design-reference/
```

## Development status

- Phase 0: repository assessment and project documentation
- Phase 1: Flutter/NestJS/PostgreSQL foundation
- Phase 2: authentication, rotating refresh tokens, workspaces, invitations, and role administration
- Phase 3: financial accounts, categories, income, expenses, transfers, transaction history/corrections, and currency-separated summaries
- Next: Phase 4 credit management, followed by budgets/reports; administration/security; QA and release preparation

See [the implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md) for phase scope and acceptance criteria.

## Intended local setup

Local PostgreSQL is configured through `infrastructure/docker-compose.yml` on host port 5433 by default. Compose uses the explicit `ethiofin` project name so moving this file does not create a second database volume. Copy `.env.example` to `.env` and replace local-only credentials before starting services. Never place production secrets in tracked files. Database migrations will be managed with Prisma; production schema changes must use reviewed migrations and must not use destructive schema synchronization.

## Tool prerequisites

Verified in the current environment: Flutter 3.47.9, Dart 3.13.7, Android SDK 36, Java 25, Node.js 22, npm 10, Docker 29, and PostgreSQL client 16. `flutter doctor -v` reports no issues. Flutter analysis/widget tests, API build/unit tests, auth/workspace checks, and ledger integration checks pass. The ledger integration suite verifies ETB/USD separation and reversals. Android arm64 debug build is verified when stated in the Phase 3 report below. No Android device or emulator is connected, so live-device launch has not been checked. iOS project files are scaffolded, but an iOS build requires macOS/Xcode.

## Start the API and database

```sh
cp .env.example .env
cp .env.example apps/api/.env
docker compose -p ethiofin --env-file .env -f infrastructure/docker-compose.yml up -d postgres
cd apps/api
npm install
npm run start:dev
```

For mobile, run `cd apps/mobile && flutter pub get && flutter run` with an Android device or emulator connected. Set a non-default API address with `--dart-define=API_BASE_URL=http://<host>:3000/api/v1`.

In local development, copy `.env.example` to both `.env` and `apps/api/.env`; keep both files untracked. Apply migrations with `cd apps/api && npm run prisma:migrate:dev`. Seed data is opt-in through `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, and `SEED_ADMIN_NAME` in the local API environment. Run API unit tests with `npm test -- --runInBand`; run `npm run test:integration:auth` while the API is running (the script creates and cleans uniquely named test users).

Swagger is served at `http://localhost:3000/api/docs`; health check at `http://localhost:3000/api/v1/health`. Prisma commands are in `apps/api/package.json`. The identity schema and migration are applied through Prisma.

## Product boundaries

- Default currency is ETB; financial values use decimal-safe representations.
- Account balances represent recorded balances, not total wealth.
- Receivables and payables are separate from cash balances.
- Transfers are internal records and are neither income nor expenses.
- Savings goals are plans; they do not create account deposits.

## Current ledger scope

Accounts and cash-basis income/expense/transfer recording are implemented. Account balances are derived from signed entries. Metadata corrections have revision history; financial corrections use reversals. Customer/supplier credit workflows and formal accrual or profit-and-loss reporting are planned for later phases and are not represented by the current summary.
