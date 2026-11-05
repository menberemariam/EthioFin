# EthioFin

EthioFin is an Android-first personal finance and small-business bookkeeping application for Ethiopian users. It records manually maintained financial accounts, income, expenses, transfers, customer receivables, supplier payables, budgets, savings goals, and reports. It is not a bank or payment service and does not move real funds.

## Repository status

The project directory was empty at kickoff. Phase 0 documentation is complete. Phase 1 is scaffolded; see the roadmap and setup notes below for tooling limitations and verification status.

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
- Phase 1: application and local environment foundation
- Later phases: authentication/workspaces; core ledger; credit management; budgets/reports; administration/security; QA and release preparation

See [the implementation roadmap](docs/IMPLEMENTATION_ROADMAP.md) for phase scope and acceptance criteria.

## Intended local setup

Local PostgreSQL is configured through `infrastructure/docker-compose.yml` on host port 5433 by default to avoid colliding with a system PostgreSQL service. Copy `.env.example` to `.env` and replace local-only credentials before starting services. Never place production secrets in tracked files. Database migrations will be managed with Prisma; production schema changes must use reviewed migrations and must not use destructive schema synchronization.

## Tool prerequisites

Verified in the current environment: Flutter 3.47.9, Dart 3.13.7, Android SDK 36, Java 25, Node.js 22, npm 10, Docker 29, and PostgreSQL client 16. `flutter doctor -v` reports no issues. Flutter analysis and the navigation widget test pass. An arm64 debug APK builds at `apps/mobile/build/app/outputs/flutter-apk/app-debug.apk`. No Android device or emulator is connected, so live-device launch has not been checked. iOS project files are scaffolded, but an iOS build requires macOS/Xcode.

## Start the API and database

```sh
cp .env.example .env
cp .env.example apps/api/.env
docker compose --env-file .env -f infrastructure/docker-compose.yml up -d postgres
cd apps/api
npm install
npm run start:dev
```

For mobile, run `cd apps/mobile && flutter pub get && flutter run` with an Android device or emulator connected. Set a non-default API address with `--dart-define=API_BASE_URL=http://<host>:3000/api/v1`.

Swagger is served at `http://localhost:3000/api/docs`; health check at `http://localhost:3000/api/v1/health`. Prisma commands are in `apps/api/package.json`. The initial schema is only a connection-ready baseline; product entities are introduced in Phase 2.

## Product boundaries

- Default currency is ETB; financial values use decimal-safe representations.
- Account balances represent recorded balances, not total wealth.
- Receivables and payables are separate from cash balances.
- Transfers are internal records and are neither income nor expenses.
- Savings goals are plans; they do not create account deposits.
