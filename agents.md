<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Running Scripts

Run TypeScript and JavaScript files with `vpx <file>`, for example `vpx ./scripts/seed.ts --dry-run`. It handles enums, decorators, JSX, and tsconfig `paths`, so do not add `tsx` or `ts-node` to run scripts. `vpx --watch <file>` reruns the file when a file it uses changes, in place of `tsx watch`. `vp node <file>` runs plain Node.js.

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
- `vp check` — lint + format check（**不含类型检查**；类型只有 `pnpm validate:types*` 拦得住，`tests/**` 不在其 include 内）。The staged hook is `vp check --fix` — always run this before committing.
- `vp test` — Vitest (happy-dom). Coverage thresholds in `vite.config.ts`: lines / functions / statements 80%, branches 79%.
- `pnpm test:related` — `vp test related <changed-src-file>`: runs only the test files whose import graph reaches the given source file (verified 2026-10-24: `avatar.vue` → 35 of 439 files / 926 tests / ~2.5 min; a leaf component is much faster). For a single known file, `vp test tests/<name>` is faster (~20 s incl. env startup). **Workflow: inner loop = related / targeted; full `pnpm test` before every commit remains the only gate — related green ≠ full green.**
- `pnpm test:coverage` — `vp test --coverage`. **A local, on-demand tool — NOT a gate.** There is no `enabled: true`, so the thresholds apply only under this explicit flag; `pnpm test` does not collect coverage and nothing in the repo enforces the numbers. Measured baseline (2026-10-25 re-measure after the shiki engine switch, 452 files / 8909 tests green; earlier same day pre-switch: 88.65/81.57/86.85/90.25; 2026-10-20 → 81.40 branches, 2026-10-13 first): statements **90.19%** · branches **81.58%** · functions **86.58%** · lines **90.19%** — all four pass, with **branches holding +2.58pp of headroom**, so re-measure after adding branch-heavy code. Note `shiki-render.ts` reads low (~56% statements) because its 49 language-loader arrows are data declarations — only languages exercised by tests are counted. On Windows the sandbox blocks the coverage provider's own cleanup of `coverage/`; run `./node_modules/.bin/vp test --coverage --coverage.reportsDirectory=<new-dir>`, and note that the exit code 1 that follows is the blocked cleanup — **not** a test failure. Wall-clock timing assertions (e.g. `table-audit-b3`) must budget for the ~1.7× v8-instrumentation slowdown.
- `vp fmt` — format fix.
- `vp pack` — build the library to `dist/` (npm `build` script). `vp pack --watch` is the npm `dev` script (library watch, not the demo).
- `pnpm validate:types` — `vue-tsc --noEmit` (tsconfig covers `src` + `docs/.vitepress/theme` only).
- `pnpm validate:types:demo` — `vue-tsc -p apps/demo/tsconfig.json --noEmit`. Closes the long-standing gap where `apps/demo/**` was in NO type-check scope (a wrong `Yd*` tag or a bad prop there passed every gate).
- `pnpm guard:demo-tags` — text-level check that every `Yd*` tag used in `apps/demo/**/*.vue` is resolvable (imported, or declared in `components.d.ts`), and reports imported-but-unused `Yd*` (which `noUnusedLocals` would reject). Pure Node, no `vp` needed. Part of `pnpm guard`.
- `pnpm validate:types:docs` — `vue-tsc -p docs/tsconfig.demos.json --noEmit`. Type-checks `docs/components/demos/**/*.vue` (the demos rendered inside `:::demo` blocks) plus `.vitepress` sources. Closes the gap where a doc demo could pass wrong shapes (e.g. `Table`'s `Column` needs `{ key, title }` — the CrudPage demos used `{ field, label }` for four files / 16 columns, so their tables rendered blank headers and read `row[undefined]`).
- `pnpm guard:docs-sidebar` — every `docs/components/*.md` must have a sidebar entry in `docs/.vitepress/config.ts`, **and** every registered `/components/*` link must point at a file that exists. Both directions: a page with no entry is unreachable from the nav; an entry with no page is a 404. Pure Node, no `vp` needed. Part of `pnpm guard`.
- `pnpm validate:exports` — checks `package.json` `exports` targets exist in `dist/`; must run AFTER `vp pack`.
- `pnpm docs:dev` / `docs:build` — Vitepress docs under `docs/`.

Verification order: `pnpm check` (incl. the 19 guards) → `pnpm test` → `pnpm build` (= `vp pack`) → `pnpm validate:exports` → `pnpm validate:types` → `ls dist/*.d.ts`. The full local chain additionally runs `pnpm validate:types:demo`, `pnpm validate:types:docs`, `pnpm validate:size`.

> ⚠️ **This repo has no CI pipeline.** The only remote is Gitee (`origin = gitee.com/yuandingjyd/yd-admin`) and there is no Gitee Go pipeline (`.workflow/`). The former GitHub Actions file (`.github/workflows/ci.yml`) never triggered on Gitee and was **deleted on 2026-10-13** (`.github/ISSUE_TEMPLATE/` is kept). **Never treat "CI will catch it" as a guarantee** — the local chain above is the verified gate set. Node version declarations (`package.json` `engines.node`, `.nvmrc`, the getting-started guide) are now aligned with the toolchain: `^22.18.0 || ^24.11.0 || >=26.0.0` (copied from `vite-plus@1.1.0`'s own `engines`, so it cannot drift). **Decided 2026-10-13: CI is not being wired up** (recorded in `CODING_STANDARDS.md` §6.3).

- **`pnpm guard` is 19 checks**: naming · locales · docs · prop-drift · unused-props · event-listeners · demo-tags · registration · tokens · contrast · icons · docs-sidebar · config-consumers · instance-expose · emits · matrix-citations · doc-slots-methods · test-inventory · z-index. The `guard` script in `package.json` is the executable source of truth — when adding a check, update that script and this list together.
- **Single-source rule**: command lists, guard inventory, and measured baselines (test counts, coverage numbers, bundle sizes) are maintained **only in this file**. README and CODING_STANDARDS must link here instead of copying numbers — copied data drifts (this exact drift happened: guard count said 15 while the script ran 17; coverage headroom said +1.76pp while the 2026-10-20 re-measure produced +2.40pp).
- **Bundle size baseline** (measured via `pnpm size-report`, re-save with `pnpm size-report:save` → `scripts/size-baseline.json`, gated by `pnpm validate:size`): as of 2026-10-26 (post-0.5.0-removals build) — **84 output files · 3712.54 kB raw · 874.66 kB gzip**. Largest chunks: `base-*.js` 538.69 kB / gzip 106.61 kB, `table-column-*.js` 346.94 kB / gzip 98.39 kB, `flow-chart-*.js` 404.14 kB / gzip 92.17 kB, `style.css` 517.87 kB / gzip 62.61 kB. README must link here instead of restating these numbers.
- **`check-instance-expose` covers what the compiler cannot.** Hand-written `*Instance` interfaces in `src/components/types.ts` can drift from the real `defineExpose` in **two** directions. The _declared-but-not-exposed_ direction (consumer calls a method that does not exist → `undefined`) is caught by the compile-time contracts `src/types/table-instance-contract.ts` + `src/types/instance-contracts.ts` (`DriftedKeys` over `keyof Declared`). The reverse — _exposed-but-not-declared_ (consumer gets no type) — **cannot be done in the type system**, because `keyof InstanceType<typeof Comp>` also carries `$attrs` / `$props` / `DefaultKeys<…>` / `keyof ComponentCustomProperties`. So this text-level guard does a bidirectional key-set diff. It derives the interface↔component map **from the contract files**, so a new `*Instance` with no contract is itself an error. Its forward result must agree with `vue-tsc` — if the two ever disagree, **suspect this guard**.
- **`check-prop-drift` has two channels, and the second one is the important one.** ① bound props (`:foo="…"`) are compared against the component's `Props`. ② **bare/static attributes** (`foo`, `foo="…"`) are also checked — an unmatched static attribute silently becomes a **fallthrough attr on the root element** and `vue-tsc` does **not** complain unless `strictTemplates` is on. Real cases found this way: `<YdButton type="danger">` (real prop `variant`) rendered an invalid `<button type="danger">` with no danger styling; `<YdResult description>` (real prop `subTitle`) dropped the text entirely; `<YdColorPicker alpha>` (real prop `showAlpha`) hid the alpha slider. Channel ② also scans `src/**`, because the library steps on this too.
- **A prop name can be right while its _value_ is still wrong.** `check-prop-drift` only compares names; a value outside the declared union (`variant="danger"` — `ComponentVariant` has `error`, not `danger`) needs `vue-tsc`. So a green `prop-drift` is not proof the call site is correct.

## Tests

- Import test APIs from `vite-plus/test`, NOT `vitest`: `import { describe, test, expect, vi } from "vite-plus/test"`.
- `tests/**/*.test.ts` (incl. `base/`, `composables/`, `data-display/`, `helpers/` subdirectories); component tests use `@vue/test-utils` `mount`. New behavior needs tests — a review requirement, not an enforced gate (see `pnpm test:coverage` above).
- **The branch-push legacy series may only shrink.** `scripts/check-test-inventory.js` (in `pnpm guard`) freezes the 17 domain-less coverage-sprint files (`branch-push-*` / `ts-branch-push-*` / `branch-ts-push` / `ts-branch-exhaustive`; 24,164 lines ≈ 20% of test code as of 2026-10-24). New test files must use domain-semantic names (`use-table-keyboard.test.ts`, not `branch-push-12.test.ts`). When you touch a legacy file, split its describes into domain-named files and delete the remainder — the guard prints the shrinkage; never use `--update-baseline` to paper over growth (the flag errors on count increase).

## Architecture

- `src/index.ts` is the package entry, aggregating `components/`, `composables/`, `utils/`, `types/`, `styles/`, `constants/`, `stores/`, `locales/`, `resolver/`, plus the `YdAdmin` plugin (`src/plugin.ts`) and `YdRouter` namespace. (The former `directives/` category was removed in v0.5.0 together with the deprecated `vClickOutside` directive; click-outside detection lives on as the public `isClickOutside` util and the internal `useDropdown` / `usePopper` composables.)
- Components live in `src/components/{base,form,layout,data-display,navigation,feedback,config-provider}/<name>/` as `<name>.vue` + `index.ts`, usually with a co-located `<name>.css`. `types.ts` exists **only when the component has consumer-facing types** (about a third of the 114 component directories; simple components keep prop/emit types inline in the SFC) — do not "fix" its absence. Two known exceptions: `layout/layout/` has no own `index.ts` (exported via the category barrel) and `data-display/chart/` is a multi-component directory with no single `chart.vue`. A new component must be exported from its category `index.ts` — category subpaths are packed as separate entries (`vite.config.ts` `pack.entry`) and silently drop from `dist/` if unexported.
- `package.json` `exports` maps subpaths (`./base`, `./form`, `./resolver`, `./style.css`, ...) to `dist/`; update it when categories/entries change (then re-run `validate:exports` after building).
- `src/resolver/index.ts` (`YdAdminResolver`) maps `YdXxx` component names for unplugin auto-import; update when adding components.
- **Type exports are a separate gate from component exports.** A `.vue` file can be exported from a category `index.ts` while its `types.ts` types are NOT — so `import type { X } from "yd-admin"` fails even though `<YdXxx>` works. Two collisions to watch: (a) two categories exporting the same type name via `export *` makes it **silently unavailable** at the root barrel (TS does not error) — give the newer one a distinct name instead; (b) types defined in a `.vue`'s `<script>` block (e.g. `SuggestionItem` in `suggestion.vue`, `UploadFile` in `upload.vue`) must be re-exported by hand. When adding a type that consumers need, export it from the owning category `index.ts` **and** verify it survives `export *`.
- **When two components share a menu-item shape, don't duplicate the interface.** `components/layout/layout/types.ts` `MenuItem` and `navigation/menu/use-menu-renderer.ts` `MenuItem` are distinct types with the same name; `layout-sidebar.vue` bridges them with an `as` cast, so the runtime works but the compiler sees two disjoint types. Adding a field to only one side produces "renders fine at runtime, TS2353 at the call site" — that is how `badge` / `badgeType` were missing from the layout type even though `menu-item-content.vue` renders them. Before adding a field to one, check whether the other already declares it.
- **A field that a discriminated union makes optional must not be passed as `""`.** `ContextMenuItem` is `ContextMenuActionItem | ContextMenuSeparatorItem` (discriminated on `separator`), so `{ separator: true }` is valid but `{ separator: true, label: "" }` is an excess-property error. Keep separator literals bare.
- **A discriminated union whose discriminant is `?: false` does NOT narrow inside `v-if/v-else`.** TypeScript only narrows a union by a discriminant that is **required**; `separator?: false` is optional, so `v-else` blocks and any code outside the `v-if` scope still see the full union. Do **not** patch this by sprinkling `asActionItem(item)!` through the template (the same expression repeated a dozen times, each one a hand-written non-null promise). Normalize once in a `computed` instead — `context-menu.vue` maps `ContextMenuItem[]` to `{ key, separator: boolean, action?: ContextMenuActionItem }[]` and the template only ever touches the normalized `action`, whose inner fields are all concretely typed. Derive everything else (`interactableItems`, keyboard handling) from that same normalized list so indices cannot drift.
  - Corollary — **when you unify an index basis, check the old code really used the same base.** `ArrowRight` used to read `props.items.filter(i => !i.separator)` (disabled items **included**) while `focusedIndex` advanced over `interactableItems` (disabled items **excluded**) — two different bases, so ArrowRight picked the wrong item whenever a disabled entry preceded the target.
- **A pure intermediate layer needs an end-to-end wiring assertion that fails without it.** `renderItems` is a plain `computed`; delete it and go back to iterating `props.items` and **no existing test turns red** (the rendered output happens to be identical, and type errors only surface in `src/**`). `tests/context-menu-render-items-wiring.test.ts` pins the one observable that actually differs — `ArrowRight` reads `interactableItems[focusedIndex].children`, so a corrupted base shifts the index and the submenu silently stops opening — plus a negative contrast case. Two false-green traps to avoid when writing that kind of assertion: (1) `document.activeElement` after `ArrowDown` is **not** usable to validate `interactableItems`, because `focusItem()` re-filters the DOM, hiding a polluted base; (2) never wrap the assertion in `if (active) { ... }` — a failed focus skips it entirely and the test passes vacuously.

## Conventions

- **Component naming**: Must use `Yd` prefix via `defineOptions({ name: "YdButton" })`. See full details in [CODING_STANDARDS.md](./CODING_STANDARDS.md#9-组件命名规范).
- **File naming**: Directories and `.vue` files use kebab-case (`button.vue`, `chat-message.vue`). Type files use `types.ts`. Composables use kebab-case with `use` prefix (`use-chat.ts`).
- **Strict TypeScript**: `any` is an oxlint error; `verbatimModuleSyntax` is on, so type-only imports must be `import type`.
- **Styles**: Use `useNamespace("yd-button")` for BEM classes or `--yd-*` design tokens from `src/styles/tokens.css`; add dark-mode overrides under `[data-theme="dark"]`. See [Design Tokens architecture](./CODING_STANDARDS.md#21-design-tokens-分层架构). **Layering**: CSS `z-index` must use the `--yd-z-index-*` tokens — hardcoded numeric z-index is frozen by `check-z-index.js` (76 legacy sites in the baseline, shrink-only; new ones fail the guard).
- **Internationalization**: User-facing strings go in BOTH `src/locales/langs/zh-CN.json` and `en-US.json` (vue-i18n).
- **Commits**: Conventional format `<type>(<scope>): <subject>`; changelog entries are written in Chinese (see `CHANGELOG.md`). Full conventions in [CODING_STANDARDS.md](./CODING_STANDARDS.md).
- **Tests**: Import from `vite-plus/test`, NOT `vitest`. Coverage thresholds (80% lines/functions/branches/statements) can fail the run.

## Notes

- All scripts live in `scripts/`: guards are `check-*.js` / `audit-*.mjs`, real-browser probes are `browser-verify-*.mjs`, plus one-off `_probe-*.mjs` diagnostics (tracked; only the currently-active ones are kept — as of 2026-10-25 `_probe-locale` and `_probe-treeshake`; stale probes are deleted once their question is answered). There are no ad-hoc scripts at the repo root anymore.
- Root `.env` holds secure-storage keys (`VITE_STORAGE_KEY`, `VITE_CRYPTO_SALT`, `VITE_SESSION_STORAGE_KEY`) used by `src/utils/secure-storage`; the demo loads it via `envDir` in `vite.config.ts`.
- **`apps/demo/components.d.ts` is auto-generated and only declares UN-prefixed names** (`Button`, `Table`, …) — it does NOT declare `YdButton`. Demo templates therefore only type-check for `Yd*` tags that are explicitly imported in `<script setup>`. If you add a `<YdXxx>` tag to a demo file, add it to that file's import list too, or `pnpm validate:types:demo` / `pnpm guard:demo-tags` will fail. Note the resolver (`apps/demo/vite.config.ts` → `YdAdminResolver`) maps _any_ `Yd*` name at runtime, so a missing import does **not** break the demo in the browser — it only silently loses type checking. That is exactly why the guard exists.
- `apps/demo/src/AIComponentsDemo.vue` is rendered by `App.vue` as the `#aicomponents` section — it is the **only** demo coverage for `YdArtifactsPanel`, `YdThoughtChain`, `YdMermaid`, `YdFileManager`, and `YdGenerativeUi`. Do not delete it without moving those showcases elsewhere.
