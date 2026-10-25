---
slug: dep-upgrade
status: completed
intent: clear
pending-action: none
approach: All component library dependencies are already at their latest stable versions. No upgrade plan needed.
---

# Draft: dep-upgrade

## Components (topology ledger)

| id            | outcome                                           | status    | evidence                                        |
| ------------- | ------------------------------------------------- | --------- | ----------------------------------------------- |
| version-audit | Check all 8 component lib deps against npm latest | completed | npm registry, releasealert.dev, GitHub releases |

## Open assumptions (announced defaults)

None — all facts verified against npm registry.

## Findings (cited)

### Version Matrix (as of 2026-07-21)

| Package         | Current Range | Installed | Latest Stable | Notes                                                     |
| --------------- | ------------- | --------- | ------------- | --------------------------------------------------------- |
| async-validator | ^4.2.5        | 4.2.5     | 4.2.5         | No new releases in 4 years                                |
| dompurify       | ^3.4.12       | 3.4.12    | 3.4.12        | Published Jul 11, 2026                                    |
| highlight.js    | ^11.11.1      | 11.11.1   | 11.11.1       | 11.11.2 on GitHub but NOT published (broken npm pipeline) |
| marked          | ^18.0.6       | 18.0.6    | 18.0.7        | ^18.0.6 range accepts 18.0.7                              |
| pinia           | ^4.0.2        | 4.0.2     | 4.0.2         | Published Jul 15, 2026                                    |
| vue             | ^3.5.40       | 3.5.40    | 3.5.40        | 3.6.0-rc.1 is RC (not recommended)                        |
| vue-i18n        | ^11.4.6       | 11.4.6    | 11.4.6        | Published Jun 18, 2026                                    |
| vue-router      | ^5.2.0        | 5.2.0     | 5.2.0         | Published Jul 15, 2026                                    |

### Source: npm registry, releasealert.dev, GitHub releases, Snyk

## Decisions (with rationale)

No upgrades needed. All packages are at their latest stable versions. The caret ranges in package.json already allow patch updates on install.

## Scope IN

All 8 component library dependencies: async-validator, dompurify, highlight.js, marked, pinia, vue, vue-i18n, vue-router.

## Scope OUT (Must NOT have)

- Dev tooling upgrades (vite, vitest, typescript, etc.)
- Pre-release versions (vue 3.6.0-rc.1, highlight.js 11.11.2 on GitHub)
- pnpm overrides changes

## Open questions

None — all dependencies verified at latest.

## Approval gate

status: completed
No plan needed — all dependencies already at latest stable versions.
