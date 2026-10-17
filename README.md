# GhoreSheba Mobile

React Native (bare workflow) client for the **Ghore Sheba** service management platform. Built on top of the Laravel back-end that lives in the `ghore-sheba` repository.

- **Runtime:** React Native `0.86` (Hermes) + React `19`
- **Language:** TypeScript (strict)
- **Navigation:** React Navigation 7 (native stack + bottom tabs)
- **Networking:** Axios + TanStack Query
- **State:** React Context (auth + theme) + TanStack Query cache
- **Storage:** AsyncStorage today, behind a swappable secure-storage abstraction

---

## Requirements

| Tool          | Version                                                      |
| ------------- | ------------------------------------------------------------ |
| Node          | `>= 22.11.0`                                                 |
| npm           | matching Node 22                                             |
| Ruby / bundler| For CocoaPods (iOS builds)                                   |
| Xcode         | Latest stable (iOS builds)                                   |
| Android SDK   | 34+ with the emulator image of your choice                   |
| JDK           | 17 (React Native 0.86 default)                               |

---

## Getting Started

```bash
# 1. Install JS deps
npm install

# 2. iOS pods (first time and after native dep changes)
bundle install
bundle exec pod install --project-directory=ios

# 3. Start Metro
npm start

# 4. In a second terminal, run the app
npm run android    # Android
npm run ios        # iOS
```

The dev API base URL is auto-detected in `src/config/env.ts`:

- Android emulator → `http://10.0.2.2:8000/api`
- iOS simulator / desktop → `http://127.0.0.1:8000/api`

Production points at `https://api.ghoresheba.com/api` — replace before shipping.

---

## Everyday Scripts

| Script                     | Purpose                                    |
| -------------------------- | ------------------------------------------ |
| `npm start`                | Metro bundler                              |
| `npm run android`          | Build & launch on Android                  |
| `npm run ios`              | Build & launch on iOS                      |
| `npm test`                 | Jest unit / component tests                |
| `npm run typecheck`        | `tsc --noEmit` (strict)                    |
| `npm run lint`             | ESLint over the project                    |
| `npm run format`           | Prettier write                             |
| `npm run format:check`     | Prettier check (CI-safe)                   |

Run all three (`typecheck`, `lint`, `test`) before opening a PR — the CI pipeline runs the same set.

---

## Project Layout

Feature-first with a shared / app / config split. See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the deep dive.

```
src/
  app/         # providers, root shell
  api/         # legacy API modules (re-exported by features)
  config/      # env, constants
  context/     # legacy contexts (re-export from features/auth)
  components/  # legacy component paths (re-export from shared/components)
  features/    # feature-first modules (auth, partners, ...)
  navigation/  # typed navigators
  screens/     # thin screen shims
  shared/      # cross-cutting api / components / hooks / lib / theme / types
```

---

## Contributing

Please read [`CONTRIBUTING.md`](./CONTRIBUTING.md) before opening a PR. TL;DR:

- Use **Conventional Commits** (`feat:`, `fix:`, `chore:`, `refactor:`, ...).
- Keep PRs focused. Prefer many small PRs over one huge one.
- Update or add tests when changing shared code.
- Run `npm run typecheck && npm run lint && npm test` locally.

For security disclosures see [`SECURITY.md`](./SECURITY.md).
Release notes live in [`CHANGELOG.md`](./CHANGELOG.md).

---

## License

Proprietary — internal use only. See [`LICENSE`](./LICENSE).
