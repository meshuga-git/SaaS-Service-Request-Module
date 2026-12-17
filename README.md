# Service Request Integration Kit 1.0

A configurable source generator for an existing Next.js, React, TypeScript and Supabase JS v2 SaaS. No installer dependencies, paid services, new auth implementation or new global styling. Start with `QUICK-START.md`.

## Structure

- `INSTALL-WINDOWS.cmd`, `install.mjs`: guided installation; Windows launcher preserves terminal output. Cross-platform Node CLI supports config, dry run and explicit confirmation.
- `generate.mjs`: validates parameters, prepares source/SQL, checks file collisions and writes new files exclusively with best-effort cleanup on failure.
- `templates/`: actual form/history component, TypeScript validation and responsive CSS. The generator supplies config, host adapter, route, migration and SQL acceptance script.
- `config.example.json`: reproducible configuration; no credentials.
- `tests/`: automated installer/generator tests and TypeScript model tests.
- `ACCEPTANCE.md`, `TEST-REPORT.md`: verification procedures and actual test status.

## Design

The existing browser client provides the existing Supabase session. The feature uses only ordinary authenticated customer credentials. Its form writes subject, description, category and the captured owner's UUID; the database verifies the UUID against `auth.uid()` and assigns status, timestamp and ID. Its history query filters by owner, orders deterministically and paginates. PostgreSQL RLS and privileges are authoritative; client filtering is only defense in depth. It refuses customer status injection, edits or deletions through table grants. An authorized server-side service role may update the status if configured; the database admin can administer the table. There is no service-role secret in this kit.

No broad server-side authorization is inferred. The baseline assumes ordinary authenticated users are eligible customers and request ownership is individual, as in the brief. If your host allows Supabase anonymous sign-ins or other authenticated roles that must not submit requests, adjust both SELECT and INSERT policy predicates to require the appropriate trusted eligibility condition (e.g. server-controlled app_metadata or an existing membership table); verify in the host. Never base eligibility on user-editable metadata. Organizations, staff read access, status transitions, attachments, notifications, administrative screens, and customer edit/cancel operations are out of scope unless explicitly commissioned. Status labels are configurable but transition enforcement is not implemented: the trusted status writer may choose any configured status. Change `requests.module.css` or integrate host UI components for exact visual conformity.

## Integration boundaries

Supported: standard App Router/Pages Router root or `src/`, static route folders and App Router groups, browser client instance or zero-argument factory (sync or async), configurable migration path, individual auth UUID ownership, public schema. The client file must be safe to import into a browser bundle and return a Supabase JS v2 client with the current customer session. If the host only exposes a server client, uses a React provider/hook for access, needs arguments to construct a client, or uses a different DB schema/identity model, implement a thin adapter or integrate manually before building. The installer scans the selected file for common privileged/server-only markers but cannot prove it or transitive imports are browser-safe. The user must verify this. Never put service role or secret API keys in client code.

Not automatically modified: package.json, locks, .env, auth, navigation, layouts, middleware, global CSS, existing database objects. New page routes may need a navigation entry, existing per-page layout convention, rewrites review, or host UI adaptation. Static route collision checks do not cover custom page extensions, dynamic/catch-all routes, parallel routes or rewrites. Component-only mode is the escape hatch. Existing auth deletion behavior can change due to the chosen foreign key policy; confirm before deployment.

The source is generated against standard Supabase and Next.js conventions, not against a particular client repository. Full framework compile/runtime and Supabase integration must be verified in the actual host. No automatic remote migration: the client must deliberately select the right development project and apply its migration using their established procedure.

## Operational notes

History uses offset pagination and manual refresh; concurrent inserts may shift results between pages. Submit blocks overlapping requests on the same component but is not exactly-once across network loss, retries, tabs or refresh; user sees ambiguous-result guidance and should refresh history before retrying. Database constraints reject invalid input independently; browser trimming and PostgreSQL whitespace classification are not identical for every Unicode whitespace character. No confidential data is intentionally logged. The module does not change host session handling; it clears local state on auth account changes and ignores obsolete asynchronous results. Backend RLS remains authoritative.

## Removing the module

Before migration: revert generated files on your feature branch. After migration: remove the route/component through normal code review and plan a separate, reviewed database change. Keep existing request data unless the owner explicitly authorizes removal; no destructive rollback is included. Do not revert migration history by deleting an applied migration file.

## Technical references

- Next.js App Router: https://nextjs.org/docs/app
- Next.js Pages Router: https://nextjs.org/docs/pages/building-your-application/routing/pages-and-layouts
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase column privileges: https://supabase.com/docs/guides/database/postgres/column-level-security
