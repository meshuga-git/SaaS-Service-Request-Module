# Service request module — quick start

**What this kit does:** adds a service-request form, personal request history with statuses, a SQL migration, and database acceptance tests to an existing Next.js/TypeScript/Supabase application. It does not replace your authentication or layout. It is a source-code integration kit, not a hosted service or a standalone SaaS.

## Before starting

Have a local checkout of your existing application, access to its **development** Supabase project, Node.js 20 or later (and the version your host app requires), and two development test accounts. Make sure the existing app runs successfully first. You need to know the location/export of the existing **browser** Supabase client (the one signed-in customers use). No new secret or database password is needed by the installer.

## 1. Install the source files

1. Extract the ZIP into a folder, for example `C:\Projects\service-request-kit` on Windows. Do not extract over your existing app.
2. Create a clean branch in the existing app repository (e.g. `git switch -c feature/service-requests`) and commit or stash unrelated work.
3. Windows: double-click `INSTALL-WINDOWS.cmd` in the extracted kit. macOS/Linux: open a terminal in the extracted folder and run `node install.mjs`.
4. Enter the full path of your existing Next.js project (the folder containing `package.json`). Press Enter to accept a displayed default. Enter file paths relative to the app using `/` separators. See the table below.
5. Review the displayed file list and business rules. Type `INSTALL` exactly to create the files; any other response cancels. An invalid configuration stops without writing anything; restart the installer to correct it.
6. Open `service-request-install/<table-name>/INSTALLATION.md` inside your app for exact generated file paths. Review your Git changes. The kit adds new files only, does not install npm packages, and does not access your database.

| Prompt | Typical answer / meaning |
|---|---|
| Existing project folder | `C:\Projects\my-saas` |
| Browser client file | `src/lib/supabase/client.ts` (actual path in your app) |
| Client export kind | `factory` if you call a function, `instance` if you import a client object |
| Export name | `createClient`, `supabase`, or `default` for a default export |
| Install mode | `page` to add a page; `component` for a component mounted manually |
| Router | `auto` if only one router; `app` or `pages` if both exist |
| Existing route parent | Blank or `(dashboard)` in an App Router route group; use an actual existing folder |
| New route path | `service-requests` or `support/requests` |
| Table name | `service_requests` (must be a new table in public schema) |
| Page title | `Service requests` |
| Categories | `General, Technical, Billing` (example only) |
| Statuses | `Submitted, In progress, Resolved, Closed` (example only) |
| Initial status | `Submitted` (must match a listed status) |
| Subject/description max | `150`, `5000` characters |
| History items per page | `20` |
| Account deletion | `restrict` blocks account deletion until requests are dealt with; `cascade` deletes its requests. Confirm existing retention/deletion policy. |
| Status writer | `service_role` allows a trusted backend to update status; `database-admin` allows no explicit service-role grant. Neither enables a customer-facing status edit. |
| Migration folder | `supabase/migrations` or your existing migration directory |

Choose `component` if the application uses a custom shell, unusual routing or wants to integrate the form into an existing page. Your developer then imports `ServiceRequests` from the generated feature directory and renders it within the desired page. If you choose `page`, the existing Next.js layout hierarchy wraps it automatically; you may still need to add a navigation link or use an existing Pages Router per-page layout convention.

## 2. Apply the migration in development

1. Review the generated SQL migration referenced in `INSTALLATION.md`. Verify the table name does not already exist and the deletion rule matches your policy.
2. Apply it using your team's existing Supabase migration procedure. For a disposable development project without a migration workflow, you can use Supabase Dashboard → SQL Editor → New query, paste the entire migration, and run it. Do not mix manual and CLI migration workflows for the same database; your team must track migrations correctly. Never run it against production first.
3. If the migration fails, stop and resolve the cause. The transaction prevents a partially created table. Do not drop an existing table to make this migration fit.
4. Regenerate your generated Supabase types if your repository requires it. The adapter casts the existing typed client to the general SupabaseClient type because the new table was not known when the host types were generated; adopt the regenerated types later if desired.

## 3. Start and check the app

1. From the app folder run its existing lint/typecheck and build commands (often `npm run build`). Do not change package managers or dependencies solely for this module.
2. Start the app using its usual development command (often `npm run dev`). Sign in with a development customer account.
3. Visit the generated route (e.g. `/service-requests`) on your existing app's development URL. If your app has a base path, prepend it. Complete the tests in `ACCEPTANCE.md`, including the two-account database and browser checks.
4. Only after a successful review and acceptance run, commit the migration and module, then deploy using your existing release process. The installer does not deploy remotely or alter your production database.

## Repeatable installation / preview

Copy `config.example.json`, edit it, and run from the kit folder:

```sh
node install.mjs --config my-config.json --dry-run
node install.mjs --config my-config.json
```

The `project` path in a JSON configuration is relative to the configuration file itself unless absolute. Use `--yes` only with `--config` to skip the final confirmation in an approved automated installation. The installer refuses an existing feature directory, existing static route conflicts, symlinks along selected paths and existing files; it does not detect every possible custom route/rewriting conflict. Keep the original installation on a clean branch. To reinstall different settings before migration, revert only the generated files or use a fresh branch. Do not reinstall over an existing module.

## Need to change requirements later?

For a not-yet-applied installation, regenerate with a corrected configuration on a clean branch. Once a migration has been applied, create a new migration to change categories, statuses, limits or deletion policy; update the generated `config.ts` at the same time. Do not edit an already-applied migration or silently discard existing records.
