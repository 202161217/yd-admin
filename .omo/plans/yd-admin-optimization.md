# yd-admin v0.1.46 Optimization Implementation Plan

## TL;DR (For humans)

**What**: Implement 25 optimization fixes for yd-admin component library across P0-P3 priorities
**Why**: Production issues in mis3.0-yd project revealed critical bugs (CSS variables missing, dark theme visibility, table pagination control) and DX improvements needed
**When**: Immediate execution - P0 blockers first, then P1-P3 in batches
**Risk**: Medium - CSS changes affect all components, require careful theme testing

---

## Context

### Source Document

The optimization proposal was analyzed from yd-admin v0.1.45 production usage in mis3.0-yd project. All 25 issues have been verified against source code with specific root causes identified.

### Key Findings from Exploration

1. **CSS Token System Exists**: `src/styles/tokens/` has complete :root definitions but they're NOT included in `dist/style.css` build output
2. **Build Process Gap**: `vp pack` compiles TypeScript/Vue but doesn't bundle CSS tokens into output
3. **Table currentPage Hardcoded**: `use-table-data-pipeline.ts:66` has `const currentPage = ref(1)` - no external control
4. **YdLayout Missing Prop Pass-through**: `layout.vue` doesn't pass `userInfoMapping` to `layout-header.vue`
5. **generateInitialIcon Uses CSS Variables**: SVG presentation attributes with `var()` have inconsistent browser support

### Files to Modify

- `src/styles/` - Token system integration
- `src/components/data-display/table/` - Table pagination
- `src/components/navigation/menu/` - Icon rendering
- `src/components/layout/layout/` - Layout props and CSS
- `vite.config.ts` - Build configuration
- `package.json` - sideEffects cleanup

---

## Work Objectives

### Core Objective

Eliminate all P0 blockers and P1 issues that require consumer workarounds, then address P2-P3 improvements.

### Concrete Deliverables

1. `dist/style.css` includes `:root` CSS variable definitions
2. YdTable `currentPage` prop accepted and externally controllable
3. Dark theme menu text and icons visible
4. All P1 CSS bugs fixed (sidebar width, z-index, overflow, drawer padding)
5. Missing API props added (userInfoMapping, tabType, captcha events)
6. sideEffects cleaned up in package.json

### Definition of Done

- [ ] `vp check` passes (type check + lint)
- [ ] `vp test` passes (128+ tests)
- [ ] `vp build` succeeds
- [ ] `dist/style.css` contains `:root` block with all `--yd-*` variables
- [ ] Manual verification: light/dark/corporate themes render correctly

### Must Have

- P0-1: `:root` CSS variables in dist/style.css
- P0-2: YdTable accepts `currentPage` prop
- P0-3: Menu text visible in dark/corporate themes
- P0-4: Initial icon visible in dark themes
- P1-1 to P1-5: CSS bug fixes
- P1-6: userInfoMapping pass-through
- P3-2: sideEffects cleanup

### Must NOT Have

- No breaking changes to existing API
- No removal of existing props or events
- No changes to component names or file structure
- No new peer dependencies

---

## Verification Strategy

### Test Decision

- **Infrastructure exists**: YES (vitest + happy-dom)
- **Automated tests**: YES (TDD for P0-2 table fix)
- **Agent-executed QA**: YES (visual verification for themes)
- **Framework**: vitest

### QA Policy

Every task includes agent-executed QA scenarios.
Evidence saved to `.qa-artifacts/`.

- **Frontend/UI work**: Use Playwright (via skill) to capture screenshots, compare before/after
- **Library/API work**: Run `vp test` and `vp check`

---

## Execution Strategy

### Parallel Execution Waves

```
Wave 1 (Start Immediately - CSS Foundation):
├── Task 1: P0-1 - Generate :root CSS variables in dist [quick]
├── Task 2: P3-2 - Fix sideEffects in package.json [quick]
└── Task 3: P2-7 - Remove console.log residuals [quick]

Wave 2 (After Wave 1 - Component Fixes):
├── Task 4: P0-2 - Fix YdTable currentPage control [quick]
├── Task 5: P0-3 + P0-4 - Fix dark theme visibility [quick]
├── Task 6: P1-1 - Fix sidebar collapsed width CSS [quick]
├── Task 7: P1-2 - Fix sidebar z-index [quick]
├── Task 8: P1-3 - Fix header tabs overflow [quick]
└── Task 9: P1-4 - Add YdDrawer body padding [quick]

Wave 3 (After Wave 2 - API Additions):
├── Task 10: P1-5 - Fix renderIcon scoped attribute [quick]
├── Task 11: P1-6 - Pass userInfoMapping to header [quick]
├── Task 12: P1-7 - Fix YdSplit overflow [quick]
├── Task 13: P1-8 - Add YdLogin captcha event [quick]
└── Task 14: P1-9 - Add tabType prop [quick]

Wave 4 (After Wave 3 - Improvements):
├── Task 15: P2-1 - Add menuAdapter caching [unspecified-high]
├── Task 16: P2-2 - Add mobile responsive breakpoint [unspecified-high]
├── Task 17: P2-3 - Add tab context menu customization [unspecified-high]
├── Task 18: P2-4 - Implement tab drag reorder [unspecified-high]
└── Task 19: P2-5 - Add corporate sidebar background image [quick]

Wave 5 (After Wave 4 - Package Structure):
├── Task 20: P3-1 - Evaluate component entry splitting [unspecified-high]
├── Task 21: P3-3 - Split locale files [unspecified-high]
├── Task 22: P3-4 - Clean up type declarations [unspecified-high]
└── Task 23: P3-5 - Evaluate sub-component exports [unspecified-high]

Wave FINAL (After ALL tasks - Review):
├── Task F1: Goal verification (oracle)
├── Task F2: Code quality review (unspecified-high)
├── Task F3: Real manual QA (unspecified-high)
└── Task F4: Scope fidelity check (unspecified-high)

Critical Path: Task 1 → Task 4 → Task 10 → Task 15 → Task 20 → F1-F4
Parallel Speedup: ~60% faster than sequential
Max Concurrent: 6 (Waves 1-2)
```

### Dependency Matrix

| Task                    | Depends On | Blocks        |
| ----------------------- | ---------- | ------------- |
| 1 (P0-1 CSS vars)       | None       | 5, 6, 7, 8, 9 |
| 2 (P3-2 sideEffects)    | None       | None          |
| 3 (P2-7 console.log)    | None       | None          |
| 4 (P0-2 table)          | None       | None          |
| 5 (P0-3 dark theme)     | 1          | None          |
| 6-9 (P1 CSS bugs)       | 1          | None          |
| 10-14 (P1 API)          | None       | None          |
| 15-19 (P2 improvements) | None       | None          |
| 20-23 (P3 package)      | None       | None          |
| F1-F4 (Review)          | ALL        | None          |

### Agent Dispatch Summary

- **Wave 1**: 3 tasks, all `quick`
- **Wave 2**: 6 tasks, all `quick`
- **Wave 3**: 5 tasks, all `quick`
- **Wave 4**: 5 tasks, 4 `unspecified-high`, 1 `quick`
- **Wave 5**: 4 tasks, all `unspecified-high`
- **FINAL**: 4 tasks - F1 `oracle`, F2-F4 `unspecified-high`

---

## TODOs

### Wave 1: CSS Foundation (Start Immediately)

- [ ] 1. P0-1: Generate :root CSS variables in dist/style.css

  **What to do**:
  - Modify `vite.config.ts` to include CSS token files in build output
  - Ensure `src/styles/tokens/color.css` (and other token files) are bundled into `dist/style.css`
  - Verify `:root` block appears in `dist/style.css` with all `--yd-*` variables
  - Check that component styles still reference variables correctly

  **Must NOT do**:
  - Do not modify existing token definitions
  - Do not change component style files
  - Do not add new CSS variables

  **References**:
  - `src/styles/tokens/color.css:8-97` - :root definitions exist but not in dist
  - `src/styles/tokens.css:1-38` - Import structure
  - `vite.config.ts:43-89` - Build configuration
  - `dist/style.css:1-100` - Current output missing :root

  **Acceptance Criteria**:
  - [ ] `grep -n ":root" dist/style.css` returns multiple matches
  - [ ] `grep -n "--yd-color-primary" dist/style.css` shows variable definition
  - [ ] `vp build` completes successfully
  - [ ] Component styles still work (variables resolve)

  **QA Scenarios**:

  ```
  Scenario: CSS variables included in build output
    Tool: Bash
    Steps:
      1. Run `vp build`
      2. Run `grep -n ":root" dist/style.css`
      3. Verify output contains `:root {` block
      4. Run `grep -c "var(--yd-" dist/style.css` to count variable references
      5. Verify references > 200 (existing component usage)
    Expected Result: :root block present with 240+ variable definitions
    Evidence: .qa-artifacts/task-1-css-variables.txt

  Scenario: Component styles still resolve variables
    Tool: Playwright (optional - for visual verification)
    Steps:
      1. Run `vp dev` to start dev server
      2. Open browser to demo page
      3. Verify buttons render with primary color
      4. Verify spacing and typography look correct
    Expected Result: Components render with correct colors and spacing
    Evidence: .qa-artifacts/task-1-visual-verification.png
  ```

  **Commit**: YES
  - Message: `fix(styles): include :root CSS variables in build output`
  - Files: `vite.config.ts`, `dist/style.css` (generated)
  - Pre-commit: `vp check && vp build`

- [ ] 2. P3-2: Fix sideEffects in package.json

  **What to do**:
  - Remove non-existent glob patterns from `sideEffects` in `package.json`
  - Keep only `./dist/style.css` which actually exists
  - Verify tree-shaking still works correctly

  **Must NOT do**:
  - Do not add new sideEffects entries
  - Do not modify build configuration
  - Do not change exports

  **References**:
  - `package.json:29-33` - Current sideEffects with non-existent patterns
  - `dist/` directory - Only contains index.js, index.d.ts, resolver.js, resolver.d.ts, style.css, rolldown-runtime-*.js

  **Acceptance Criteria**:
  - [ ] `package.json` sideEffects only references existing files
  - [ ] `vp build` succeeds
  - [ ] Tree-shaking still works (test with minimal import)

  **QA Scenarios**:

  ```
  Scenario: sideEffects cleaned up
    Tool: Bash
    Steps:
      1. Read package.json sideEffects field
      2. Verify only "./dist/style.css" remains
      3. Run `vp build`
      4. Verify build succeeds
    Expected Result: sideEffects array contains only valid file patterns
    Evidence: .qa-artifacts/task-2-sideeffects.txt

  Scenario: Tree-shaking still works
    Tool: Bash
    Steps:
      1. Create minimal test file: `import { YdButton } from 'yd-admin'`
      2. Run build with tree-shaking
      3. Verify only YdButton and dependencies included
    Expected Result: Bundle size reflects tree-shaking
    Evidence: .qa-artifacts/task-2-treeshaking.txt
  ```

  **Commit**: YES (groups with Task 1)
  - Message: `fix(build): clean up sideEffects in package.json`
  - Files: `package.json`

- [ ] 3. P2-7: Remove console.log residuals

  **What to do**:
  - Search for `console.log` statements in `src/` directory
  - Remove or convert to `console.warn`/`console.error` where appropriate
  - Add build-time drop for console.log in production

  **Must NOT do**:
  - Do not remove `console.warn` or `console.error`
  - Do not remove logging in test files
  - Do not remove intentional debug logging behind flags

  **References**:
  - `src/` - All source files
  - `vite.config.ts` - Build configuration

  **Acceptance Criteria**:
  - [ ] `grep -r "console.log" src/` returns no matches (or only in comments)
  - [ ] `vp build` output has no console.log statements
  - [ ] `vp check` passes

  **QA Scenarios**:

  ```
  Scenario: No console.log in production build
    Tool: Bash
    Steps:
      1. Run `grep -r "console.log" src/ --include="*.ts" --include="*.vue"`
      2. Verify no matches (or only in test files)
      3. Run `vp build`
      4. Run `grep -n "console.log" dist/index.js`
      5. Verify no matches
    Expected Result: No console.log in source or build output
    Evidence: .qa-artifacts/task-3-console-cleanup.txt
  ```

  **Commit**: YES (groups with Tasks 1-2)
  - Message: `chore: remove console.log residuals`
  - Files: `src/**/*.ts`, `src/**/*.vue`

---

### Wave 2: Component Fixes (After Wave 1)

- [ ] 4. P0-2: Fix YdTable currentPage control

  **What to do**:
  - Modify `use-table-data-pipeline.ts` to accept `currentPage` as optional parameter
  - If provided, use external ref; if not, create internal ref
  - Update `table.vue` to pass currentPage prop to composable
  - Add `currentPage` prop to table props interface
  - Ensure backward compatibility (default behavior unchanged)

  **Must NOT do**:
  - Do not break existing API
  - Do not change default page size behavior
  - Do not modify pagination component

  **References**:
  - `src/composables/use-table-data-pipeline.ts:66` - Current hardcoded `ref(1)`
  - `src/composables/use-table-data-pipeline.ts:17-36` - Options interface
  - `src/components/data-display/table/table.vue:265` - Current currentPage usage
  - `src/components/data-display/table/table.vue:614` - getCurrentPage function

  **Acceptance Criteria**:
  - [ ] YdTable accepts `currentPage` prop
  - [ ] External ref controls pagination
  - [ ] Default behavior unchanged (currentPage starts at 1)
  - [ ] `vp test` passes
  - [ ] `vp check` passes

  **QA Scenarios**:

  ```
  Scenario: External currentPage control
    Tool: Bash (test)
    Steps:
      1. Create test file with YdTable using v-model:current-page
      2. Set initial page to 3
      3. Verify table shows page 3 data
      4. Change page to 1 programmatically
      5. Verify table updates
    Expected Result: External ref controls pagination
    Evidence: .qa-artifacts/task-4-table-pagination.txt

  Scenario: Backward compatibility
    Tool: Bash (test)
    Steps:
      1. Use YdTable without currentPage prop
      2. Verify pagination works as before
      3. Verify page starts at 1
    Expected Result: No breaking changes
    Evidence: .qa-artifacts/task-4-backward-compat.txt
  ```

  **Commit**: YES
  - Message: `fix(table): accept currentPage prop for external control`
  - Files: `src/composables/use-table-data-pipeline.ts`, `src/components/data-display/table/table.vue`
  - Pre-commit: `vp test && vp check`

- [ ] 5. P0-3 + P0-4: Fix dark theme visibility

  **What to do**:
  - **P0-3**: Audit all YdMenu scoped styles, ensure `.yd-menu__label` uses `--yd-layout-sidebar-fg` in sidebar context
  - **P0-4**: Modify `generateInitialIcon()` to use `currentColor` instead of CSS variables
  - Test in light, dark, and corporate themes

  **Must NOT do**:
  - Do not change menu structure
  - Do not modify theme definitions
  - Do not break light theme rendering

  **References**:
  - `src/components/navigation/menu/use-menu-renderer.ts:32-74` - generateInitialIcon function
  - `src/components/navigation/menu/menu.vue` - Menu component styles
  - `src/styles/tokens/themes.css` - Theme definitions
  - `src/styles/tokens/semantic.css` - Semantic token definitions

  **Acceptance Criteria**:
  - [ ] Menu text visible in dark theme
  - [ ] Menu text visible in corporate theme
  - [ ] Initial icon visible in dark theme
  - [ ] Initial icon visible in corporate theme
  - [ ] Light theme still works correctly

  **QA Scenarios**:

  ```
  Scenario: Dark theme menu visibility
    Tool: Playwright
    Steps:
      1. Set theme to 'dark' via data-theme attribute
      2. Render YdLayout with menu items
      3. Capture screenshot of sidebar menu
      4. Verify text color contrasts with background
    Expected Result: Menu text clearly visible (white on dark)
    Evidence: .qa-artifacts/task-5-dark-theme-menu.png

  Scenario: Corporate theme menu visibility
    Tool: Playwright
    Steps:
      1. Set theme to 'corporate' via data-theme attribute
      2. Render YdLayout with menu items
      3. Capture screenshot of sidebar menu
      4. Verify text color contrasts with background
    Expected Result: Menu text clearly visible
    Evidence: .qa-artifacts/task-5-corporate-theme-menu.png

  Scenario: Initial icon visibility
    Tool: Playwright
    Steps:
      1. Set theme to 'dark'
      2. Render menu items without icons (triggers generateInitialIcon)
      3. Capture screenshot of initial icons
      4. Verify icons visible against dark background
    Expected Result: Initial letter icons clearly visible
    Evidence: .qa-artifacts/task-5-initial-icon.png
  ```

  **Commit**: YES
  - Message: `fix(menu): improve dark theme visibility for text and icons`
  - Files: `src/components/navigation/menu/use-menu-renderer.ts`, `src/components/navigation/menu/menu.vue`

- [ ] 6. P1-1: Fix sidebar collapsed width CSS

  **What to do**:
  - Replace hardcoded `width: 64px` with CSS variable `var(--yd-layout-sidebar-collapsed-width, 64px)`
  - Add CSS variable definition in layout styles
  - Ensure JS prop `siderCollapsedWidth` sets this variable

  **Must NOT do**:
  - Do not change default width (64px)
  - Do not break existing sidebar behavior

  **References**:
  - `dist/style.css:11188` - Current hardcoded `width: 64px`
  - `src/components/layout/layout/layout-sidebar.vue` - Sidebar component

  **Acceptance Criteria**:
  - [ ] Sidebar collapsed width configurable via CSS variable
  - [ ] Default width remains 64px
  - [ ] JS prop still works

  **QA Scenarios**:

  ```
  Scenario: CSS variable controls collapsed width
    Tool: Bash
    Steps:
      1. Set `--yd-layout-sidebar-collapsed-width: 48px` in CSS
      2. Collapse sidebar
      3. Verify width is 48px
    Expected Result: CSS variable overrides default
    Evidence: .qa-artifacts/task-6-sidebar-width.txt
  ```

  **Commit**: YES
  - Message: `fix(layout): use CSS variable for sidebar collapsed width`
  - Files: `src/components/layout/layout/layout-sidebar.vue`, `src/styles/`

- [ ] 7. P1-2: Fix sidebar z-index

  **What to do**:
  - Reduce sidebar z-index from 100 to 10
  - Use CSS variable `var(--yd-z-index-sidebar, 10)` for flexibility
  - Ensure tooltip/popover z-index remains higher

  **Must NOT do**:
  - Do not break tooltip/popover visibility
  - Do not change sidebar stacking behavior significantly

  **References**:
  - `dist/style.css:7095,10576,11182` - Current z-index: 100

  **Acceptance Criteria**:
  - [ ] Sidebar z-index reduced to 10
  - [ ] Tooltips still appear above sidebar
  - [ ] Popovers still work correctly

  **QA Scenarios**:

  ```
  Scenario: Tooltip not hidden by sidebar
    Tool: Playwright
    Steps:
      1. Render YdLayout with sidebar
      2. Add button near sidebar edge with tooltip
      3. Hover over button
      4. Verify tooltip appears above sidebar
    Expected Result: Tooltip visible, not clipped by sidebar
    Evidence: .qa-artifacts/task-7-z-index-tooltip.png
  ```

  **Commit**: YES
  - Message: `fix(layout): reduce sidebar z-index to avoid blocking tooltips`
  - Files: `src/components/layout/layout/layout-sidebar.vue`

- [ ] 8. P1-3: Fix header tabs overflow

  **What to do**:
  - Change `.yd-layout-header__tabs` from `overflow: hidden` to `overflow: visible`
  - Or use `overflow: clip` if horizontal scrolling needed
  - Ensure tab tooltips can escape container

  **Must NOT do**:
  - Do not break tab scrolling if implemented
  - Do not change tab layout significantly

  **References**:
  - `dist/style.css:11713` - Current `overflow: hidden`

  **Acceptance Criteria**:
  - [ ] Tab tooltips visible when tab is near edge
  - [ ] Tabs still layout correctly

  **QA Scenarios**:

  ```
  Scenario: Tab tooltip visible
    Tool: Playwright
    Steps:
      1. Render YdLayoutHeader with many tabs
      2. Hover over tab near right edge
      3. Verify tooltip appears and is not clipped
    Expected Result: Tooltip fully visible
    Evidence: .qa-artifacts/task-8-tab-tooltip.png
  ```

  **Commit**: YES
  - Message: `fix(layout): allow header tabs overflow for tooltips`
  - Files: `src/components/layout/layout/layout-header.vue`

- [ ] 9. P1-4: Add YdDrawer body padding

  **What to do**:
  - Add `.yd-drawer__body` CSS rule with padding
  - Use CSS variables for spacing
  - Ensure loading state still works

  **Must NOT do**:
  - Do not break existing drawer usage
  - Do not change drawer header/footer styling

  **References**:
  - `dist/style.css` - Missing `.yd-drawer__body` base rule

  **Acceptance Criteria**:
  - [ ] Drawer body has padding
  - [ ] Content not touching edges
  - [ ] Loading state still centered

  **QA Scenarios**:

  ```
  Scenario: Drawer body has padding
    Tool: Playwright
    Steps:
      1. Open YdDrawer with content
      2. Verify content has padding from edges
    Expected Result: Content not touching drawer edges
    Evidence: .qa-artifacts/task-9-drawer-padding.png
  ```

  **Commit**: YES
  - Message: `fix(drawer): add body padding for better content spacing`
  - Files: `src/components/feedback/drawer/drawer.vue`

---

### Wave 3: API Additions (After Wave 2)

- [ ] 10. P1-5: Fix renderIcon scoped attribute

  **What to do**:
  - Modify `renderIcon()` to inject scoped attribute when creating `<img>` elements
  - Use `useId()` or component instance scopeId
  - Alternative: Move `.yd-menu-icon-image` styles to global

  **Must NOT do**:
  - Do not break existing icon rendering
  - Do not remove scoped styles

  **References**:
  - `src/components/navigation/menu/use-menu-renderer.ts:94-105` - renderIcon img creation

  **Acceptance Criteria**:
  - [ ] Image icons styled correctly
  - [ ] Scoped styles apply to dynamic images

  **QA Scenarios**:

  ```
  Scenario: Image icon styled correctly
    Tool: Playwright
    Steps:
      1. Render menu with image icon URL
      2. Verify image has correct size (18px)
      3. Verify image aligned properly
    Expected Result: Image icon styled per CSS
    Evidence: .qa-artifacts/task-10-image-icon.png
  ```

  **Commit**: YES
  - Message: `fix(menu): add scoped attribute to renderIcon images`
  - Files: `src/components/navigation/menu/use-menu-renderer.ts`

- [ ] 11. P1-6: Pass userInfoMapping to header

  **What to do**:
  - Add `userInfoMapping` prop to YdLayout
  - Pass it through to YdLayoutHeader in template
  - Update layout-types.ts if needed

  **Must NOT do**:
  - Do not change header component interface
  - Do not break existing userInfo handling

  **References**:
  - `src/components/layout/layout/layout.vue:77-120` - YdLayoutHeader usage
  - `src/components/layout/layout/layout-header.vue:141` - userInfoMapping prop exists

  **Acceptance Criteria**:
  - [ ] YdLayout accepts userInfoMapping prop
  - [ ] Prop passed to YdLayoutHeader
  - [ ] User info displays correctly with custom mapping

  **QA Scenarios**:

  ```
  Scenario: Custom userInfoMapping works
    Tool: Bash (test)
    Steps:
      1. Create YdLayout with userInfoMapping: { name: 'personName', avatar: 'imgUrl' }
      2. Pass userInfo with personName and imgUrl fields
      3. Verify name and avatar display correctly
    Expected Result: Custom field mapping applied
    Evidence: .qa-artifacts/task-11-userinfo-mapping.txt
  ```

  **Commit**: YES
  - Message: `fix(layout): pass userInfoMapping to YdLayoutHeader`
  - Files: `src/components/layout/layout/layout.vue`

- [ ] 12. P1-7: Fix YdSplit overflow

  **What to do**:
  - Replace inline `style="overflow: auto"` with CSS class
  - Or add `paneOverflow` prop for control
  - Or use CSS variable

  **Must NOT do**:
  - Do not break split pane scrolling
  - Do not change default behavior

  **References**:
  - `src/components/layout/split/split.vue` - Split component

  **Acceptance Criteria**:
  - [ ] Split pane overflow configurable
  - [ ] Default behavior unchanged
  - [ ] CSS override possible without !important

  **QA Scenarios**:

  ```
  Scenario: Split pane overflow configurable
    Tool: Bash (test)
    Steps:
      1. Render YdSplit with paneOverflow="hidden"
      2. Verify pane not scrollable
      3. Render with paneOverflow="auto"
      4. Verify pane scrollable
    Expected Result: Overflow prop controls behavior
    Evidence: .qa-artifacts/task-12-split-overflow.txt
  ```

  **Commit**: YES
  - Message: `feat(split): add paneOverflow prop for overflow control`
  - Files: `src/components/layout/split/split.vue`

- [ ] 13. P1-8: Add YdLogin captcha event

  **What to do**:
  - Add `@captcha-click` emit to YdLogin
  - Expose captchaImgRef for external access
  - Emit event when captcha clicked in server mode

  **Must NOT do**:
  - Do not break existing captcha behavior
  - Do not change captcha modes

  **References**:
  - `src/components/base/login/login.vue` - Login component

  **Acceptance Criteria**:
  - [ ] YdLogin emits captcha-click event
  - [ ] Consumer can refresh captcha on click
  - [ ] Default behavior unchanged

  **QA Scenarios**:

  ```
  Scenario: Captcha click event emitted
    Tool: Bash (test)
    Steps:
      1. Render YdLogin with captcha-mode="server"
      2. Listen for captcha-click event
      3. Click captcha image
      4. Verify event emitted
    Expected Result: Event fires on captcha click
    Evidence: .qa-artifacts/task-13-captcha-event.txt
  ```

  **Commit**: YES
  - Message: `feat(login): add captcha-click event for server mode`
  - Files: `src/components/base/login/login.vue`

- [ ] 14. P1-9: Add tabType prop

  **What to do**:
  - Add `tabType` prop to YdLayoutHeader
  - Pass to YdTabs `type` prop
  - Default to 'line'

  **Must NOT do**:
  - Do not change default tab style
  - Do not break existing tab behavior

  **References**:
  - `src/components/layout/layout/layout-header.vue:13-29` - YdTabs usage

  **Acceptance Criteria**:
  - [ ] YdLayoutHeader accepts tabType prop
  - [ ] Tabs render with specified type
  - [ ] Default is 'line'

  **QA Scenarios**:

  ```
  Scenario: tabType prop works
    Tool: Bash (test)
    Steps:
      1. Render YdLayoutHeader with tabType="card"
      2. Verify tabs render as cards
      3. Render with tabType="line"
      4. Verify tabs render as lines
    Expected Result: Tab type prop controls rendering
    Evidence: .qa-artifacts/task-14-tab-type.txt
  ```

  **Commit**: YES
  - Message: `feat(layout): add tabType prop for tab style control`
  - Files: `src/components/layout/layout/layout-header.vue`

---

### Wave 4: Improvements (After Wave 3)

- [ ] 15. P2-1: Add menuAdapter caching

  **What to do**:
  - Add memoization to `buildMenuTree()` or `findMenuItem()`
  - Use WeakMap for cache
  - Ensure cache invalidates on menuItems change

  **Must NOT do**:
  - Do not break menu reactivity
  - Do not increase memory significantly

  **References**:
  - `src/components/layout/layout/layout.vue:514-524` - resolvedMenuItems computed
  - `src/utils/menu-adapter.ts` - Menu utility functions

  **Acceptance Criteria**:
  - [ ] Menu build performance improved for 100+ items
  - [ ] Reactivity preserved
  - [ ] No memory leaks

  **QA Scenarios**:

  ```
  Scenario: Menu performance with large dataset
    Tool: Bash (benchmark)
    Steps:
      1. Create menu with 500 items
      2. Measure build time before optimization
      3. Apply caching
      4. Measure build time after
      5. Verify >50% improvement
    Expected Result: Significant performance improvement
    Evidence: .qa-artifacts/task-15-menu-perf.txt
  ```

  **Commit**: YES
  - Message: `perf(menu): add memoization to menuAdapter`
  - Files: `src/utils/menu-adapter.ts`

- [ ] 16. P2-2: Add mobile responsive breakpoint

  **What to do**:
  - Add `breakpoint` prop to YdLayout (already exists)
  - Ensure automatic collapse on mobile
  - Document breakpoint behavior

  **Must NOT do**:
  - Do not break existing isMobile prop
  - Do not change default breakpoint values

  **References**:
  - `src/components/layout/layout/layout.vue:288` - breakpoint prop exists
  - `src/composables/use-breakpoint.ts` - Breakpoint composable

  **Acceptance Criteria**:
  - [ ] Breakpoint prop works correctly
  - [ ] Auto-collapse on mobile
  - [ ] Manual isMobile still works

  **QA Scenarios**:

  ```
  Scenario: Breakpoint auto-collapse
    Tool: Playwright
    Steps:
      1. Set viewport to mobile width (<768px)
      2. Render YdLayout with breakpoint="md"
      3. Verify sidebar collapsed
      4. Resize to desktop
      5. Verify sidebar expanded
    Expected Result: Responsive to viewport changes
    Evidence: .qa-artifacts/task-16-breakpoint.png
  ```

  **Commit**: YES
  - Message: `docs(layout): document breakpoint responsive behavior`
  - Files: `docs/layout.md` (if exists)

- [ ] 17. P2-3: Add tab context menu customization

  **What to do**:
  - Add `contextMenuItems` prop or `#tab-context-menu` slot
  - Allow custom menu items alongside defaults
  - Maintain existing close/refresh actions

  **Must NOT do**:
  - Do not break existing context menu
  - Do not remove default actions

  **References**:
  - `src/components/navigation/tabs/tabs.vue` - Tab component

  **Acceptance Criteria**:
  - [ ] Custom menu items can be added
  - [ ] Default actions still work
  - [ ] Slot provides tab context

  **QA Scenarios**:

  ```
  Scenario: Custom context menu items
    Tool: Bash (test)
    Steps:
      1. Render YdTabs with custom contextMenuItems
      2. Right-click on tab
      3. Verify custom items appear
      4. Verify default items still present
    Expected Result: Custom items merged with defaults
    Evidence: .qa-artifacts/task-17-context-menu.txt
  ```

  **Commit**: YES
  - Message: `feat(tabs): add contextMenuItems prop for customization`
  - Files: `src/components/navigation/tabs/tabs.vue`

- [ ] 18. P2-4: Implement tab drag reorder

  **What to do**:
  - Integrate existing `useTabBarDrag()` composable
  - Enable HTML5 Drag API on tab bar
  - Emit `tab-reorder` event with payload

  **Must NOT do**:
  - Do not break existing tab functionality
  - Do not add external dependencies

  **References**:
  - `src/composables/use-tab-bar-drag.ts` - Existing composable
  - `src/components/layout/layout/layout-header.vue:99` - tab-reorder event declared

  **Acceptance Criteria**:
  - [ ] Tabs draggable
  - [ ] tab-reorder event emitted
  - [ ] Visual feedback during drag

  **QA Scenarios**:

  ```
  Scenario: Tab drag reorder
    Tool: Playwright
    Steps:
      1. Render YdLayoutHeader with multiple tabs
      2. Drag tab to new position
      3. Verify tab order changes
      4. Verify tab-reorder event emitted
    Expected Result: Tabs reorderable via drag
    Evidence: .qa-artifacts/task-18-tab-drag.png
  ```

  **Commit**: YES
  - Message: `feat(layout): implement tab drag reorder`
  - Files: `src/components/layout/layout/layout-header.vue`

- [ ] 19. P2-5: Add corporate sidebar background image

  **What to do**:
  - Add `--yd-layout-sidebar-bg-image` CSS variable
  - Apply to corporate theme sidebar
  - Support linear-gradient and url()

  **Must NOT do**:
  - Do not break existing corporate theme
  - Do not require background image

  **References**:
  - `src/styles/tokens/themes.css` - Theme definitions

  **Acceptance Criteria**:
  - [ ] CSS variable accepted
  - [ ] Background image renders
  - [ ] Fallback to solid color works

  **QA Scenarios**:

  ```
  Scenario: Corporate sidebar background image
    Tool: Playwright
    Steps:
      1. Set `--yd-layout-sidebar-bg-image: url('pattern.png')`
      2. Render corporate theme
      3. Verify background image visible
    Expected Result: Background image applied
    Evidence: .qa-artifacts/task-19-bg-image.png
  ```

  **Commit**: YES
  - Message: `feat(layout): add sidebar background image CSS variable`
  - Files: `src/styles/tokens/themes.css`

---

### Wave 5: Package Structure (After Wave 4)

- [ ] 20. P3-1: Evaluate component entry splitting

  **What to do**:
  - Analyze current bundle structure
  - Evaluate feasibility of subpath exports per component
  - Document recommendations (may not implement full splitting)

  **Must NOT do**:
  - Do not implement without careful analysis
  - Do not break existing imports

  **References**:
  - `package.json:35-40` - Current exports
  - `dist/index.js` - Current bundle

  **Acceptance Criteria**:
  - [ ] Analysis document created
  - [ ] Recommendations provided
  - [ ] No breaking changes

  **QA Scenarios**:

  ```
  Scenario: Bundle analysis
    Tool: Bash
    Steps:
      1. Run `vp build`
      2. Analyze dist/index.js size
      3. Identify large components
      4. Document splitting recommendations
    Expected Result: Clear recommendations for bundle optimization
    Evidence: .qa-artifacts/task-20-bundle-analysis.txt
  ```

  **Commit**: NO (analysis only)

- [ ] 21. P3-3: Split locale files

  **What to do**:
  - Create `dist/locales/zh-CN.js`, `dist/locales/en-US.js`
  - Update `registerLazyLocale()` to use dynamic import
  - Add subpath exports for locales

  **Must NOT do**:
  - Do not break existing i18n usage
  - Do not remove bundled locales

  **References**:
  - `src/locales/` - Locale files
  - `src/locales/index.ts` - Locale exports

  **Acceptance Criteria**:
  - [ ] Locale files split into separate chunks
  - [ ] Dynamic import works
  - [ ] Backward compatible

  **QA Scenarios**:

  ```
  Scenario: Lazy locale loading
    Tool: Bash (test)
    Steps:
      1. Import yd-admin without locales
      2. Verify base bundle smaller
      3. Call registerLazyLocale('zh-CN')
      4. Verify locale loaded dynamically
    Expected Result: Locales load on demand
    Evidence: .qa-artifacts/task-21-locale-split.txt
  ```

  **Commit**: YES
  - Message: `feat(i18n): split locale files for lazy loading`
  - Files: `src/locales/`, `package.json`

- [ ] 22. P3-4: Clean up type declarations

  **What to do**:
  - Review `dist/index.d.ts` for internal names
  - Use `--stripInternal` or manual cleanup
  - Ensure public API types clean

  **Must NOT do**:
  - Do not remove necessary types
  - Do not break TypeScript inference

  **References**:
  - `dist/index.d.ts` - Current type declarations

  **Acceptance Criteria**:
  - [ ] No `Props$`, `__VLS_` prefixes in public types
  - [ ] IDE autocomplete works
  - [ ] `vue-tsc --noEmit` passes

  **QA Scenarios**:

  ```
  Scenario: Clean type declarations
    Tool: Bash
    Steps:
      1. Run `grep -n "Props\$" dist/index.d.ts`
      2. Verify no matches
      3. Run `grep -n "__VLS_" dist/index.d.ts`
      4. Verify no matches
    Expected Result: No internal type names in public API
    Evidence: .qa-artifacts/task-22-type-cleanup.txt
  ```

  **Commit**: YES
  - Message: `fix(types): clean up type declarations`
  - Files: `vite.config.ts`, `dist/index.d.ts`

- [ ] 23. P3-5: Evaluate sub-component exports

  **What to do**:
  - List all YdXxx components in index.d.ts
  - Identify missing exports
  - Export appropriate sub-components

  **Must NOT do**:
  - Do not export internal-only components
  - Do not break existing imports

  **References**:
  - `dist/index.d.ts` - Current exports
  - `src/components/` - All components

  **Acceptance Criteria**:
  - [ ] All public components exported
  - [ ] Internal components remain private
  - [ ] TypeScript compilation succeeds

  **QA Scenarios**:

  ```
  Scenario: Component exports complete
    Tool: Bash
    Steps:
      1. List all components in src/components/
      2. Check exports in dist/index.d.ts
      3. Identify missing exports
      4. Add appropriate exports
    Expected Result: All public components available
    Evidence: .qa-artifacts/task-23-component-exports.txt
  ```

  **Commit**: YES
  - Message: `fix(exports): add missing sub-component exports`
  - Files: `src/components/index.ts`, `dist/index.d.ts`

---

## Final Verification Wave (MANDATORY - after ALL implementation tasks)

> 4 review agents run in PARALLEL. ALL must APPROVE. Rejection → fix → re-run.

- [ ] F1. **Goal verification** — `oracle`
      Read the original brief. For each "Must Have": verify implementation exists (read file, run command, check output). For each "Must NOT Have": search codebase for forbidden patterns — reject with file:line if found. Check delivered files match estimate.
      Output: `Must Have [N/N] | Must NOT Have [N/N] | VERDICT: APPROVE/REJECT`

- [ ] F2. **Code quality review** — `unspecified-high`
      Run `vp check` + `vp test`. Review all changed files for: `as any`/`@ts-ignore`, empty `catch {}`, `console.log` in prod, commented-out code, unused imports. Check AI slop: excessive comments, over-abstraction, generic names.
      Output: `Build [PASS/FAIL] | Tests [N pass/N fail] | Files [N clean/N issues] | VERDICT`

- [ ] F3. **Real manual QA** — `unspecified-high` (+ `playwright` skill if UI)
      Build app (`vp build`). Launch dev server. Execute EVERY agent-executed QA scenario from ALL tasks — follow exact steps, capture evidence. Test cross-cutting: run through app flows touching modified areas. Save to `.qa-artifacts/final-qa/`.
      Output: `Scenarios [N/N pass] | Cross-cutting [N/N] | VERDICT`

- [ ] F4. **Scope fidelity check** — `unspecified-high`
      For each task: read "What to do", read actual diff (git log/diff). Verify 1:1 — everything in spec was built (no missing), nothing beyond spec was built (no creep). Check "Must NOT do" compliance. Detect cross-task contamination.
      Output: `Tasks [N/N compliant] | Contamination [CLEAN/N issues] | VERDICT`

---

## Commit Strategy

- **Wave 1**: `fix(styles): include :root CSS variables in build output` + `fix(build): clean up sideEffects in package.json` + `chore: remove console.log residuals`
- **Wave 2**: `fix(table): accept currentPage prop for external control` + `fix(menu): improve dark theme visibility for text and icons` + `fix(layout): resolve CSS bugs in sidebar, header, drawer`
- **Wave 3**: `feat(menu): add scoped attribute to renderIcon images` + `fix(layout): pass userInfoMapping to header` + `feat(layout): add tabType prop` + `feat(login): add captcha-click event`
- **Wave 4**: `perf(menu): add memoization to menuAdapter` + `feat(layout): add mobile responsive breakpoint` + `feat(layout): add tab context menu customization` + `feat(layout): implement tab drag reorder`
- **Wave 5**: `docs(types): clean up type declarations` + `feat(i18n): split locale files for lazy loading`

---

## Success Criteria

### Verification Commands

```bash
vp check        # Expected: PASS (0 errors)
vp test         # Expected: 128+ tests pass
vp build        # Expected: PASS
grep -n ":root" dist/style.css  # Expected: multiple :root blocks with --yd-* variables
```

### Final Checklist

- [ ] All P0 blockers resolved
- [ ] All P1 issues resolved
- [ ] No breaking changes to existing API
- [ ] Dark theme renders correctly
- [ ] Corporate theme renders correctly
- [ ] Light theme renders correctly
- [ ] YdTable pagination externally controllable
- [ ] Consumer workarounds can be removed
