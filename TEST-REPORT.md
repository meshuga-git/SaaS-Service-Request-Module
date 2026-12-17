# Preparation test report

Date: 17 December 2026. Environment: Linux, Node.js v22.16.0, locally installed TypeScript compiler.

| Suite | Result | Scope |
|---|---:|---|
| Installer/generator | 20/20 passed | Actual temporary fixture file writes, App/Pages router generation, route groups, component mode, configurable options, CLI dry run/confirmation, interactive input, collision rollback, symlink guard, SQL and UI static invariants. |
| Model/TSX | 7/7 passed | Actual execution of compiled validation/normalization; TypeScript TSX transpilation syntax check. |
| PostgreSQL execution | Not run | Generated role-based transactional test must be executed in Supabase development. |
| Real Next.js typecheck/build | Not run | No host repository/dependencies. npm registry unavailable in preparation environment. |
| Browser/E2E and HTTP API | Not run | Requires running host and development Supabase accounts. |
| Windows launcher | Not run | Node installer tested on Linux, Windows command wrapper inspected only. |

Total executed automated tests: **27/27 passed**. This is the pass rate of executed local tests only, not of final client acceptance or security tests. See raw TAP logs in `tests/`. No live client database was accessed; no host project was modified. See `ACCEPTANCE.md` for required deployment checks.
