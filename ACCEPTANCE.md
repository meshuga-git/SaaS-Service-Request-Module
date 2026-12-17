# Acceptance and test notes

## Executed kit tests

Run `node --test tests/kit.test.mjs` in the kit folder (or `TEST-WINDOWS.cmd`). No npm install required. To test the actual TypeScript validation functions and TSX transpilation, run from the host project with TypeScript installed: `node --test /absolute/path/to/service-request-kit/tests/model.test.mjs`. The second suite uses the host TypeScript compiler, not a live browser. See `TEST-REPORT.md` for tests executed during preparation.

## Database acceptance — required before release

1. Use an isolated development Supabase environment. Apply the generated migration through the normal procedure.
2. In Supabase Dashboard → Authentication → Users, obtain the UUIDs of two distinct existing development users A and B. Do not use real customer identities.
3. Open `service-request-install/<table>/database-acceptance.sql` and replace the two `REPLACE_WITH_USER_..._UUID` strings with the actual UUIDs (keep the surrounding quotes).
4. Run the entire SQL script in SQL Editor as a database administrator able to switch to `authenticated`, `anon`, and `service_role`. The script sets simulated JWT claims for each role. The assertions raise an error on failure. All test data is created inside a transaction and rolled back. If an error interrupts execution, issue `ROLLBACK;` if necessary before retrying.
5. Record the outcome; if any assertion fails, do not release. The SQL test is a database-role simulation, not a complete end-to-end test of your Supabase HTTP authentication setup. If role switching is unavailable, use a local Supabase development database or adapt the test to your authorized test harness.

Assertions: A can insert/read its own request and receives the configured default status; A cannot spoof B, supply an initial status, insert blank/oversized subject or description or an invalid category, change status or delete; B cannot see A's row, can create/read B's own row; unauthenticated role cannot read or insert; trusted status write matches configured policy. Verify the role grants also match any custom roles in your actual environment. RLS filters unauthorized reads to zero rows rather than necessarily returning an error.

## Browser acceptance — required before release

Use two test accounts and a development database. These are manual test cases; record PASS/FAIL and any evidence. Test in a private window and use your existing application sign-in mechanism.

| ID | Action | Expected |
|---|---|---|
| B01 | Open the route while signed out | Existing middleware redirects, or page shows sign-in message; no requests visible. |
| B02 | Sign in as A; open route | Existing shell preserved; form and A's history appear. |
| B03 | Submit blank form | Each invalid field has a readable error; no row inserted. |
| B04 | Enter over-limit subject/description | Validation blocks submission. |
| B05 | Submit valid text and a configured category | One row created; default status visible; form reset. |
| B06 | Reload page | Newly created request remains visible. |
| B07 | Sign in as B in separate window | A's requests are absent; B can create and see only B's requests. |
| B08 | Sign out or switch accounts while page is open | Previous account's history and draft clear; stale async results do not repopulate them. Test with slow network. |
| B09 | Attempt direct REST reads by A's row ID while signed in as B, using B's token and the project's public key in an authorized API test tool | No rows returned. Never use service-role credentials in this test. |
| B10 | Attempt direct REST INSERT with forged owner or status as a customer | Request denied; no unauthorized row. |
| B11 | Attempt direct REST UPDATE/DELETE as a customer | Denied; no change. |
| B12 | Simulate network outage during load and submit | No crash or false success; refresh/retry guidance. Check history before resubmitting an ambiguous request. |
| B13 | Double-click submit | In-flight guard suppresses overlapping submissions; refresh confirms count. |
| B14 | Test at 320px and desktop width; keyboard navigate | Controls remain usable, history wraps, focus visible. |
| B15 | Add more than pageSize requests in dev | Next/Previous/Refresh work; stable ordering by created_at and id. |
| B16 | Change status through authorized backend/admin in dev | Correct configured label appears after refresh; customer cannot change it. |
| B17 | Verify actual app routing, navigation, layout, authentication expiry and permissions | No unintended access, route conflict or application regression. |
| B18 | Test normal account-deletion workflow with a disposable account | Matches selected restrict/cascade policy, no surprise to host account management. |

Browser test requests persist in development (unlike SQL tests). Use disposable test accounts/data and authorized development cleanup; do not delete real customer records. For direct REST tests use the existing SDK/dev tools or your approved HTTP client with a normal user's access token and publishable key. Treat access tokens as credentials and do not put them in test notes.

## Release gate

All database assertions, all cross-user/authentication/security cases, and the host application's typecheck/build must pass. Run remaining browser cases and document any issues. Do not interpret the installer suite as a security certification or a live acceptance result.
