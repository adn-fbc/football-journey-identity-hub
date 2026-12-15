# AI DEVELOPMENT & DATABASE GOVERNANCE

## Git and Deployment Safety

- GitHub is the source of truth for application source code and database migration history.
- Do not rewrite published Git history through force pushing, rebasing, amending, or squashing commits that have already been pushed.
- Keep the production branch in a deployable state.
- All changes must be traceable through Git commits.
- Production deployment must follow the project's verification and approval procedures.

## Database and Supabase Migration Ownership

GitHub Copilot is authorized to create, edit, maintain, and manage Supabase database migration files.

- Create database migrations under `supabase/migrations/`.
- Use Supabase CLI as the standard migration management interface.
- Migration files must use the timestamp-based naming convention.
- Never modify an already-applied migration to change production database history. Create a new corrective migration instead.
- Every schema change must be represented by a version-controlled migration.
- Do not make undocumented manual schema changes directly in production.
- Migration SQL must be deterministic, reviewable, and safe to execute.
- Include appropriate constraints, indexes, foreign keys, RLS policies, grants, and database functions where required by the approved design.
- Follow the principle of least privilege and default-deny security.

## Database Migration Workflow

Copilot must follow this workflow:

1. Inspect the current repository, Supabase configuration, migration history, and target database environment.
2. Identify the intended schema changes and their dependencies.
3. Create the required migration files.
4. Review migration SQL for correctness, security, data integrity, and backward compatibility.
5. Apply migrations to the local or development database.
6. Run relevant tests and database verification.
7. Check migration status and ensure there are no unintended pending migrations.
8. Prepare a deployment report describing the changes, risks, and verification results.
9. Request explicit owner approval before applying migrations to production.
10. After approval, execute the production migration using the approved Supabase CLI workflow.
11. Verify the deployed schema, policies, functions, and migration history.
12. Report the final deployment status and any outstanding issues.

## Production Deployment Authorization

- Copilot may prepare production deployment commands and deployment procedures.
- Copilot may execute production migrations only after explicit owner authorization for that deployment.
- Production database operations must target the explicitly verified production project.
- Never assume that a linked Supabase project is the intended production project.
- Never use destructive operations such as database reset, dropping tables, deleting production data, or replacing production schema without separate explicit approval.
- Never expose Supabase access tokens, database passwords, service-role keys, or other secrets.
- Production deployment must not proceed if migration validation fails or the target environment cannot be verified.

## Supabase TypeScript Definitions

- `src/integrations/supabase/types.ts` must accurately mirror the deployed database schema.
- Update TypeScript definitions when corresponding schema changes have been successfully applied.
- Never declare speculative, unmigrated, or nonexistent tables, columns, enums, or functions.
- Prefer regenerating types from the actual Supabase database schema using the Supabase CLI.

## Application and Database Consistency

- Application code must remain compatible with the deployed database schema.
- Database migrations and application changes must be coordinated.
- Avoid deploying application code that depends on schema changes that have not yet been applied.
- Use backward-compatible migration strategies when necessary to avoid production downtime.
- Document any migration that requires coordinated application deployment.

## Security and Auditability

- All database changes must be version-controlled.
- All production changes must have an identifiable owner approval.
- Preserve migration history and deployment evidence.
- Follow Supabase Row Level Security (RLS) best practices.
- Never disable security policies simply to make an application feature work.
- Never commit secrets or environment-specific credentials into the repository.

## Database Development Rules

- Supabase migrations are owned and maintained through the repository by GitHub Copilot.
- All database schema changes must be implemented through `supabase/migrations/`.
- Copilot must never assume that a migration has been deployed merely because its file exists in the repository.
- Local, development, staging, and production environments must be treated as separate deployment targets.
- Production migrations require explicit owner approval.
- Database types must be generated or verified against the actual deployed schema.
- Every migration must have a clear purpose, dependency assessment, validation evidence, and rollback or recovery strategy where applicable.
- Migration deployment and application deployment must be coordinated to prevent schema incompatibility.

## Project rules

- Future ("Coming soon") module scope lives only in `src/config/module-blueprints.ts`; `/modules` pages render it and `future-modules-baseline.md` is generated from it via `bun scripts/generate-module-baseline.ts` — never hand-edit the markdown, so app and document cannot drift.
- Navigation reads from the module registry in `src/config/modules.ts`; a module moves `soon` → `preview` (interactive prototype on mock data, keeps its blueprint, still under "Coming soon") → `live` (blueprint removed), changing only `status` and `path`, so the shell never needs redesign.
- Preview modules keep their own mock data and access in `src/data/<id>-mock.ts` + `src/data/<id>-repository.ts` and `src/lib/<id>-access.ts`, so parallel module work never collides in the shared mock files.
- Public teams are readable only when their organization is verified; members retain access to their own teams, matching organization visibility rules.
- Supabase TypeScript definitions in `src/integrations/supabase/types.ts` must mirror the deployed database schema; do not declare speculative or unmigrated tables, columns, or functions.
