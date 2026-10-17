# Security Policy

## Supported Versions

The most recently released version of GhoreSheba Mobile is the only version receiving security updates.

## Reporting a Vulnerability

Please **do not open a public issue** for security problems.

Instead:

1. Email `security@ghoresheba.com` with a clear description, steps to reproduce, and impact assessment.
2. Include the affected app version(s), platform (Android / iOS), and OS version.
3. If proof-of-concept is included, please redact all real credentials, tokens, and personally identifying information.

We will acknowledge receipt within **3 business days** and follow up with a triage decision within **10 business days**.

## Handling Sensitive Data in the App

- Auth tokens are stored via the `tokenStorage` abstraction (`src/shared/api/tokenStorage.ts`). Do not read/write tokens directly from AsyncStorage.
- All logging must go through `logger` (`src/shared/lib/logger.ts`) which auto-redacts common sensitive keys (`password`, `token`, `secret`, etc.) and drops `debug`/`info` in release builds.
- Client-side login rate-limit protects against basic brute-force attacks. The backend still owns the source of truth.
- Cleartext HTTP is only permitted for local dev targets (`10.0.2.2`, `127.0.0.1`, `localhost`) via the Android Network Security Config and iOS ATS exception domains.

## Deferred (Native) Follow-ups

- Real secure storage backend (`react-native-keychain` / Keystore) behind `tokenStorage`.
- SSL/TLS pinning.
- Biometric unlock.
- Jailbreak / root detection.
- Screen capture prevention on sensitive screens.

Track these in the security backlog.
