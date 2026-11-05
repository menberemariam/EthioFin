# Architecture

## System shape

```text
Flutter Android client -- HTTPS/JSON REST --> NestJS API -- Prisma --> PostgreSQL
```

The API is the authority for authentication, authorization, financial rules, and persisted calculations. Flutter handles presentation, local form validation, navigation, and API integration. The client must never connect directly to PostgreSQL or contain backend secrets.

## Repository layout

```text
apps/mobile/                 Flutter application
apps/mobile/lib/app/         app bootstrap, routing, theme, configuration
apps/mobile/lib/core/        networking, storage, errors, shared components
apps/mobile/lib/features/    feature-first data/domain/presentation modules
apps/api/src/common/         shared guards, filters, pipes, decorators
apps/api/src/config/         validated configuration
apps/api/src/database/       Prisma service/module
apps/api/src/modules/        focused NestJS feature modules
apps/api/prisma/             schema, migrations, seed
docs/                        product and engineering documentation
infrastructure/              local services and deployment support
```

Each backend module owns its controller, service, DTOs, and tests. Controllers stay thin; services enforce business rules. Flutter features use Riverpod providers and repositories to keep HTTP operations out of widgets. GoRouter centralizes navigation and authenticated route handling.

## Cross-cutting requirements

- REST routes use `/api/v1` and are documented with Swagger.
- DTOs are validated at the API boundary; errors use a consistent response shape.
- Workspace membership and permission checks are required for every workspace-scoped read or write.
- Monetary persistence uses PostgreSQL `numeric` / Prisma `Decimal`; calculations must avoid binary floating point.
- Multi-record money movements use database transactions and appropriate concurrency controls.
- Access and refresh credentials are handled separately; mobile secrets use secure storage.
- Environment configuration is validated at startup, with only safe examples committed.

## Authorization approach

Roles are OWNER, MANAGER, CASHIER, ACCOUNTANT, and VIEWER. A centralized policy in `apps/api/src/modules/workspaces/permissions.ts` maps roles to `workspace.read`, `workspace.update`, `members.read`, `members.manage`, `financial.read`, `financial.write`, and `reports.read`. Every implemented workspace operation checks active membership and its required permission. Client-supplied IDs are not proof of access. Membership invitations and role changes remain future Phase 6 scope.

## Planned Flutter feature boundaries

Authentication, onboarding, dashboard, workspaces, accounts, transactions, customers, suppliers, receivables, payables, budgets, savings, reports, notifications, and settings are separate feature areas. Shared controls live in `core/widgets` only when they have consistent behavior and presentation.

## Operational configuration

Local PostgreSQL is planned through Docker Compose, with credentials supplied through an ignored `.env` and a tracked `.env.example`. Prisma migrations are the schema change mechanism. Production deployments must apply reviewed migrations without destructive synchronization.
