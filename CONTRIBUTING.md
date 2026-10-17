# Contributing

Thanks for helping build GhoreSheba Mobile. Please follow this workflow so PRs stay smooth.

## Local Setup

See the [`README.md`](./README.md) for install and run instructions. Verify your environment with:

```bash
npm run typecheck
npm run lint
npm test
```

All three must be green before opening a PR.

## Branching

- Branch from `main` (or the active release branch).
- Use short prefixes: `feature/`, `fix/`, `chore/`, `docs/`, `refactor/`.
- Example: `feature/attendance-list`, `fix/login-rate-limiter-reset`.

## Commit Messages — Conventional Commits

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional scope>): <short summary>

<optional body>

<optional footer>
```

Allowed types:

- `feat` — new user-visible feature
- `fix` — bug fix
- `refactor` — non-user-visible restructuring
- `perf` — performance-only change
- `docs` — docs / comments only
- `test` — tests only
- `chore` — tooling, config, deps
- `build` — build system / native project changes
- `ci` — CI pipeline

Examples:

```
feat(partners): add pull-to-refresh
fix(auth): clear query cache on session expiry
chore(deps): bump react-navigation to 7.4
```

## Pull Requests

- Keep PRs focused. Prefer many small PRs over one huge one.
- If the PR touches shared code, add or update tests.
- Update `CHANGELOG.md` under the `Unreleased` section.
- Update `ARCHITECTURE.md` if the module layout changes.
- Screenshots for UI changes are appreciated.
- Ensure `npm run typecheck && npm run lint && npm test` all pass locally.

## Code Style

- TypeScript strict is on — no `any`. Use `unknown` + narrowing.
- Do not use `console.log` directly in app code. Use `@shared/lib` `logger` — it redacts sensitive keys and drops debug/info in release.
- Prefer `Pressable` over `TouchableOpacity`.
- Prefer feature hooks / TanStack Query over `useEffect` fetching.
- Prefer registered `StyleSheet` styles over inline objects (lint enforces).
- Use theme tokens via `useTheme()` — no raw hex colors in new code.

## Adding Dependencies

- Prefer maintained, widely-used libraries.
- Any dependency that requires native linking must be justified in the PR description and documented in `README.md` under "Requirements" if it adds a build step.

## Reporting Issues

Open a Jira ticket (or GitHub issue if the repo is public) with:

- Steps to reproduce
- Expected vs actual behavior
- Device / OS / build variant
- Redacted logs (never paste tokens or credentials)
