# Takaful Sales CRM Database

## Provider

The database foundation is designed for Neon PostgreSQL and Prisma ORM.

Environment variables:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"
# Optional for future direct migration workflows if you keep DATABASE_URL pooled.
DIRECT_URL="postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require"
```

`DATABASE_URL` is required by the current Prisma schema. `DIRECT_URL` is documented as an optional future migration variable, but the schema currently uses `DATABASE_URL` only so local setup works with the configured Neon value.

Secrets must live in `.env.local`, Vercel environment variables, or another secret store. Do not prefix database secrets with `NEXT_PUBLIC_`.

## Main Models

- `User`, `Role`, `Permission`, `UserRole`, `RolePermission`
- `Customer`, `Company`, `Contact`
- `LeadSource`, `InsuranceType`
- `Lead`, `Opportunity`, `Quotation`
- `FollowUp`, `Visit`, `Task`
- `Note`, `Activity`, `Notification`, `Attachment`, `AuditLog`

## Customer Architecture

The schema includes a lightweight `Customer` model. It supports the future Customer 360 path without forcing every CRM record through a premature policy/claims design. `Customer` can represent an individual or company, while `Company` remains the main B2B account model.

This keeps current CRM workflows practical and leaves room for:

`Customer -> Policy -> Claim -> Payment`

in a later phase.

## Relationships

- Users can own companies, leads, opportunities, follow-ups, visits, tasks, quotations, notes, notifications, attachments, and audit logs.
- Users receive roles through `UserRole`.
- Roles receive permissions through `RolePermission`.
- Companies have many contacts, leads, opportunities, quotations, follow-ups, visits, tasks, notes, activities, and attachments.
- Leads can convert to opportunities while preserving `leadId` history.
- Opportunities can have quotations, follow-ups, visits, tasks, notes, activities, and attachments.
- Notes, activities, and attachments use explicit nullable foreign keys for referential integrity rather than unsafe generic entity IDs.

## Enums

Important enums include:

- `UserStatus`: `ACTIVE`, `INACTIVE`, `SUSPENDED`, `PENDING`
- `CustomerType`: `INDIVIDUAL`, `COMPANY`
- `LeadStage`: `NEW`, `CONTACTED`, `QUALIFIED`, `QUOTATION`, `NEGOTIATION`, `WON`, `LOST`, `ARCHIVED`
- `OpportunityStage`: `NEW`, `QUALIFIED`, `QUOTATION`, `NEGOTIATION`, `WON`, `LOST`, `ON_HOLD`
- `QuotationStatus`: `DRAFT`, `PENDING_APPROVAL`, `APPROVED`, `SENT`, `UNDER_REVIEW`, `ACCEPTED`, `REJECTED`, `EXPIRED`, `CANCELLED`
- `Currency`: `IQD`, `USD`
- `Priority`: `LOW`, `MEDIUM`, `HIGH`, `URGENT`

## Business Numbering

Internal relation IDs use `cuid()`.

Human-readable business numbers are stored separately:

- Lead: `LD-2026-000001`
- Opportunity: `OP-2026-000001`
- Quotation: `QT-2026-000001`
- Visit: `VS-2026-000001`

Production APIs should generate these numbers transactionally, for example with a dedicated sequence table or PostgreSQL sequence per entity/year. Avoid `count() + 1`, which is unsafe under concurrency.

## Money Handling

Money values use PostgreSQL numeric through Prisma `Decimal`:

- `estimatedSumInsured`
- `estimatedPremium`
- `sumInsured`
- `expectedPremium`
- `basePremium`
- `discountValue`
- `discountAmount`
- `finalPremium`

Currency is stored separately using the `Currency` enum. Formatted strings are not stored.

## Delete And Archive Strategy

Important business entities include `archivedAt` where appropriate. Historical CRM data should be archived instead of permanently deleted.

Foreign keys use `SetNull` or `Restrict` where history must be preserved. Broad cascading deletes are intentionally avoided.

## Audit Strategy

`AuditLog` is append-only at the application level. It stores:

- actor
- action
- entity type and ID
- old/new JSON snapshots
- IP address
- user agent
- timestamp

Do not build normal UI behavior that edits audit history.

## Follow-Up Overdue Decision

`OVERDUE` is not persisted in `FollowUpStatus`. It should be derived from:

`scheduledAt < now AND status = PENDING`

This avoids stale status data when time passes.

## Indexes

Indexes are included for common CRM query patterns:

- Lead: `stage`, `assignedToId`, `nextFollowUpAt`, `createdAt`, `companyId`
- Company: `name`, `status`, `accountManagerId`
- Contact: `companyId`, `phone`, `email`
- Opportunity: `stage`, `assignedToId`, `expectedCloseDate`, `companyId`, `leadId`
- Quotation: `status`, `validUntil`, `companyId`, `opportunityId`
- FollowUp: `scheduledAt`, `assignedToId`, `status`, `leadId`, `opportunityId`
- Task: `dueAt`, `assignedToId`, `status`
- Notification: `userId + isRead`
- Activity: entity relation plus `createdAt`
- AuditLog: `entityType + entityId`, `userId`, `createdAt`

## Migration Workflow

Local preparation:

```bash
npm run prisma:format
npm run prisma:validate
npm run prisma:generate
```

After configuring Neon credentials in `.env.local`:

```bash
npm run prisma:migrate -- --name init
npm run prisma:seed
```

In this workspace, the initial Neon database was empty but Prisma's schema engine initially failed against the pooled Neon URL. The generated SQL migration was applied safely through a guarded script that refuses to run unless `public` has no tables, and `_prisma_migrations` was recorded with the migration checksum. Afterward, `prisma migrate status` reported the schema as up to date.

For deployment environments:

```bash
npm run prisma:deploy
```

Never run `prisma migrate reset` against an unknown or non-disposable database.

## Development Seed

The seed file creates fictional development data:

- roles and permissions
- insurance types
- lead sources
- demo users
- one demo company and contact
- lead, opportunity, quotation, follow-up, visit, task
- activity and notification

No passwords or real customer secrets are seeded.

## ER Diagram

```mermaid
erDiagram
  User ||--o{ UserRole : has
  Role ||--o{ UserRole : assigned
  Role ||--o{ RolePermission : grants
  Permission ||--o{ RolePermission : included

  Customer ||--o{ Lead : owns
  Customer ||--o{ Opportunity : owns
  Customer ||--o{ Quotation : owns

  Company ||--o{ Contact : has
  Company ||--o{ Lead : receives
  Company ||--o{ Opportunity : owns
  Company ||--o{ Quotation : receives
  Company ||--o{ Visit : visited

  Contact ||--o{ Lead : contact
  Contact ||--o{ Opportunity : decision_maker
  Contact ||--o{ Quotation : recipient

  LeadSource ||--o{ Lead : source
  LeadSource ||--o{ Opportunity : source
  InsuranceType ||--o{ Lead : requested
  InsuranceType ||--o{ Opportunity : product
  InsuranceType ||--o{ Quotation : product

  Lead ||--o{ Opportunity : converts_to
  Lead ||--o{ FollowUp : has
  Lead ||--o{ Quotation : quoted
  Opportunity ||--o{ Quotation : quoted
  Opportunity ||--o{ FollowUp : has
  Opportunity ||--o{ Visit : has

  User ||--o{ FollowUp : assigned
  User ||--o{ Visit : performs
  User ||--o{ Task : assigned
  User ||--o{ Notification : receives
  User ||--o{ AuditLog : creates

  Lead ||--o{ Activity : timeline
  Company ||--o{ Activity : timeline
  Opportunity ||--o{ Activity : timeline
  Quotation ||--o{ Activity : timeline
  Visit ||--o{ Activity : timeline

  Lead ||--o{ Note : notes
  Company ||--o{ Note : notes
  Contact ||--o{ Note : notes
  Opportunity ||--o{ Note : notes
  Quotation ||--o{ Note : notes
  Visit ||--o{ Note : notes

  Lead ||--o{ Attachment : files
  Company ||--o{ Attachment : files
  Contact ||--o{ Attachment : files
  Opportunity ||--o{ Attachment : files
  Quotation ||--o{ Attachment : files
  Visit ||--o{ Attachment : files
```
