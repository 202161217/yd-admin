<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->

# yd-admin

Vue 3 + TypeScript admin component library (published as the `yd-admin` npm package). The repo root is the library; `apps/demo` is the demo playground, served through the root `index.html` (which loads `apps/demo/src/main.ts`).

## Commands

- `vp install` — install deps. `apps/demo` is a standalone project (own `package.json` + `pnpm-lock.yaml`, not a pnpm workspace member); install/run its deps separately from `apps/demo` if the demo build breaks.
- `vp dev` — demo dev server (root `index.html`); `yd-admin` aliases to `src`.
- `vp check` — lint + typecheck + format check. The staged hook is `vp check --fix` — always run this before committing.
- `vp test` — Vitest (happy-dom). Coverage thresholds (80% lines/functions/branches/statements) are set in `vite.config.ts` and can fail the run.
- `vp fmt` — format fix.
- `vp pack` — build the library to `dist/` (npm `build` script). `vp pack --watch` is the npm `dev` script (library watch, not the demo).
- `pnpm validate:types` — `vue-tsc --noEmit` (tsconfig covers `src` + `docs/.vitepress/theme` only).
- `pnpm validate:exports` — checks `package.json` `exports` targets exist in `dist/`; must run AFTER `vp pack`.
- `pnpm docs:dev` / `docs:build` — Vitepress docs under `docs/`.

Verification order (mirrors CI): `vp check` → `vp test` → `vp pack` → `pnpm validate:exports` → `pnpm validate:types`.

## Tests

- Import test APIs from `vite-plus/test`, NOT `vitest`: `import { describe, test, expect, vi } from "vite-plus/test"`.
- Flat `tests/**/*.test.ts`; component tests use `@vue/test-utils` `mount`. New behavior needs tests or the 80% coverage gate fails.

## Architecture

- `src/index.ts` is the package entry, aggregating `components/`, `composables/`, `utils/`, `types/`, `styles/`, `constants/`, `directives/`, `stores/`, `locales/`, `resolver/`, plus the `YdAdmin` plugin (`src/plugin.ts`) and `YdRouter` namespace.
- Components live in `src/components/{base,form,layout,data-display,navigation,feedback,config-provider}/<name>/` as `<name>.vue` + `types.ts` + `index.ts`. A new component must be exported from its category `index.ts` — category subpaths are packed as separate entries (`vite.config.ts` `pack.entry`) and silently drop from `dist/` if unexported.
- `package.json` `exports` maps subpaths (`./base`, `./form`, `./resolver`, `./style.css`, ...) to `dist/`; update it when categories/entries change (then re-run `validate:exports` after building).
- `src/resolver/index.ts` (`YdAdminResolver`) maps `YdXxx` component names for unplugin auto-import; update when adding components.

## Conventions

- **Component naming**: Must use `Yd` prefix via `defineOptions({ name: "YdButton" })`. See full details in [CODING_STANDARDS.md](./CODING_STANDARDS.md#9-组件命名规范).
- **File naming**: Directories and `.vue` files use kebab-case (`button.vue`, `chat-message.vue`). Type files use `types.ts`. Composables use kebab-case with `use` prefix (`use-chat.ts`).
- **Strict TypeScript**: `any` is an oxlint error; `verbatimModuleSyntax` is on, so type-only imports must be `import type`.
- **Styles**: Use `useNamespace("yd-button")` for BEM classes or `--yd-*` design tokens from `src/styles/tokens.css`; add dark-mode overrides under `[data-theme="dark"]`. See [Design Tokens architecture](./CODING_STANDARDS.md#21-design-tokens-分层架构).
- **Internationalization**: User-facing strings go in BOTH `src/locales/langs/zh-CN.json` and `en-US.json` (vue-i18n).
- **Commits**: Conventional format `<type>(<scope>): <subject>`; changelog entries are written in Chinese (see `CHANGELOG.md`). Full conventions in [CODING_STANDARDS.md](./CODING_STANDARDS.md).
- **Tests**: Import from `vite-plus/test`, NOT `vitest`. Coverage thresholds (80% lines/functions/branches/statements) can fail the run.

## Notes

- Root-level `_test.mjs`, `check-page*.mjs`, `debug-cdp.mjs`, `test-alignment.mjs` are ad-hoc debugging scripts — not part of the build.
- Root `.env` holds secure-storage keys (`VITE_STORAGE_KEY`, `VITE_CRYPTO_SALT`, `VITE_SESSION_STORAGE_KEY`) used by `src/utils/secure-storage`; the demo loads it via `envDir` in `vite.config.ts`.
