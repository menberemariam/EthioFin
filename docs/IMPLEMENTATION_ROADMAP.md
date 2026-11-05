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
- Standard Android and iOS project scaffolding has been generated with Flutter. Flutter package resolution succeeded. UI analysis and the navigation widget test passed. An Android arm64 debug APK built successfully. No Android device/emulator is connected for a live launch check; iOS build verification is unavailable on this Linux environment.
- No Stitch asset export or existing app dependencies were found in the initially empty project directory; no Stitch inspection is claimed.
- Docker PostgreSQL is healthy on host port 5433 because port 5432 is already occupied. Prisma validation and generation passed. API build, database connection, health endpoint, and Swagger were verified in the earlier foundation work.
- Android build verification is complete for the arm64 debug target. Live-device smoke checks remain outstanding because no Android device/emulator is connected. Backend feature endpoints and authentication remain Phase 2+ scope.

## Phase 1 acceptance

Flutter and NestJS start, API docs load, PostgreSQL is reachable, Prisma connects, configuration is documented, and no secret is committed. UI navigation/theme scaffolding is available. No financial feature is claimed complete in this phase.

## Phase 2 — Identity and workspaces

Implement schema/migrations/seed, password authentication, token rotation and revocation, profile, personal/business workspaces, membership and centralized authorization. Add Flutter auth/session restoration and protected routing. Test authentication, tenant isolation, and role policy.

## Phase 3 — Accounts and ledger

Implement accounts, opening balances, categories, income, expense, transfers, history, filtering, edits/reversals, and mobile flows. Verify atomic transfer behavior and summary semantics.

## Phase 4 — Business credit workflows

Implement customers, suppliers, credit sales, receivables, obligations, payments, due dates, overdue views, histories, and mobile flows. Verify sample balances and no double-counting.

## Phase 5 — Budgets, savings, and reports

Implement budget progress, planning-only savings goals, server-side reports and filters, and mobile screens/charts based on real data. Test financial calculations.

## Phase 6 — Settings and activity

Implement profile/workspace/member administration, invitations and permissions, in-app notification state, activity logs, password/security settings, and locale/date/currency preferences.

## Phase 7 — QA and release preparation

Run targeted Flutter and API unit/integration tests, security and tenant-isolation checks, small-screen usability checks, analyzers, and Android debug/release configuration. Document only checks actually executed and distinguish build readiness from production readiness.

## Progress reporting

At the end of each phase, report implementation, files, schema/API/UI changes, checks actually run and results, launch commands, limitations, and remaining work. Do not skip phases or claim incomplete features as done.
