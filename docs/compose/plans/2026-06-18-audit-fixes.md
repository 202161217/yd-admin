# Audit Fixes Implementation Plan

> **For agentic workers:** Use compose:subagent or compose:execute to implement this plan task-by-task.

**Goal:** Fix confirmed code quality, performance, and规范 issues from the project audit.

**Architecture:** Targeted fixes to existing files — no new files except one shared utility.

**Tech Stack:** Vue 3, TypeScript, CSS Variables

---

## Task 1: Table duplicate onUnmounted cleanup

**Files:**

- Modify: `src/components/data-display/table/table.vue:631-633, 917-921`

Merge two `onUnmounted` hooks into one. Remove the first (line 631) and keep the second (line 917) which already cleans up all three unsubscribe functions.

- [ ] Remove the first `onUnmounted` block at lines 631-633
- [ ] Verify the second `onUnmounted` at lines 917-921 covers all three: `unsubscribeFilterOutside`, `unsubscribeContextMenu`, `unsubscribeContextKeydown`
- [ ] Run `vp check` to verify no lint/type errors

---

## Task 2: tree-utils — includes() → Set lookup

**Files:**

- Modify: `src/utils/tree-utils.ts:187-201`

Change `flattenTree` parameter from `string[]` to `Set<string>` for O(1) lookups.

- [ ] Change `expandedKeys` parameter type from `string[]` to `Set<string>`
- [ ] Replace `expandedKeys.includes(node.key)` with `expandedKeys.has(node.key)`
- [ ] Update any callers of `flattenTree` to pass `new Set(keys)` instead of `keys` array
- [ ] Run `vp check`

---

## Task 3: Virtual scroll — add rAF throttle

**Files:**

- Modify: `src/composables/use-table-virtual.ts:54-66`

Add `requestAnimationFrame` throttling to `handleScroll` to avoid redundant computed recalculations.

- [ ] Add `let rafId: number | null = null` before `handleScroll`
- [ ] Wrap `scrollTop.value` update in `requestAnimationFrame` with guard
- [ ] Clean up rafId in the callback
- [ ] Run `vp check`

---

## Task 4: Icon registry — ref → plain frozen object

**Files:**

- Modify: `src/components/base/icon/registry.ts:1-4, 144-153`

Replace `ref<Record<string, string>>` with a plain frozen object. Adjust `registerIcon` to use spread replacement since `Object.freeze` is immutable.

- [ ] Remove `import { ref } from "vue"`
- [ ] Change `const iconRegistry = ref<Record<string, string>>({...})` to `const iconRegistry: Record<string, string> = {...}`
- [ ] Wrap the object with `Object.freeze()` at the end (or freeze inline)
- [ ] Update `getIcon` to read `iconRegistry[name]` instead of `iconRegistry.value[name]`
- [ ] Update `getIconRegistry` to return `iconRegistry` instead of `iconRegistry.value`
- [ ] Update `registerIcon` to reassign: `iconRegistry[name] = svg` (frozen objects can still have properties set if not deeply frozen, but to be safe use a mutable copy pattern)
- [ ] Actually: since `registerIcon` needs mutation, use a non-frozen object and skip `Object.freeze`, OR use a `Map` instead
- [ ] Run `vp check`

---

## Task 5: code-block hardcoded colors → CSS variables

**Files:**

- Modify: `src/styles/tokens/component.css` — add code-block tokens
- Modify: `src/components/base/code-block/code-block.vue` — replace hardcoded colors

Define semantic CSS variables for code blocks and replace 11 hardcoded color values.

- [ ] Add to `component.css`: `--yd-code-bg`, `--yd-code-header-bg`, `--yd-code-border`, `--yd-code-lang-bg`, `--yd-code-fg`, `--yd-code-muted`, `--yd-code-line-number` with dark theme defaults
- [ ] Add `[data-theme="dark"]` overrides if needed (or make the defaults work for dark since code blocks are typically dark-themed)
- [ ] Replace all `#1e1e1e`, `#2d2d2d`, `#3d3d3d`, `#4a4a4a`, `#9d9d9d`, `#d4d4d4` in code-block.vue with the new CSS variables
- [ ] Run `vp check`

---

## Task 6: Markdown hardcoded colors → CSS variables

**Files:**

- Modify: `src/components/base/markdown/markdown.vue` — replace 3 hardcoded colors

Replace `#1e1e1e`, `#d4d4d4`, `#fff` with CSS variables (reuse code-block tokens or define markdown-specific ones).

- [ ] Replace `background-color: #1e1e1e` (pre block) with `var(--yd-code-bg)`
- [ ] Replace `color: #d4d4d4` (pre code) with `var(--yd-code-fg)`
- [ ] Replace `color: #fff` (active toolbar button) with a semantic variable or keep as-is since it's a deliberate white-on-primary contrast
- [ ] Run `vp check`

---

## Task 7: Extract shared compression utility

**Files:**

- Create: `src/utils/compress.ts`
- Modify: `src/utils/secure-storage/storage.ts` — use shared utility

Extract the duplicated gzip compress/decompress logic (~40 lines each, appearing twice) into a shared module.

- [ ] Create `src/utils/compress.ts` with `compressString(json: string): Promise<string>` and `decompressString(data: string): Promise<string | null>`
- [ ] Replace compression code in `SecureStorage.setItem` with call to `compressString`
- [ ] Replace decompression code in `SecureStorage.getItem` with call to `decompressString`
- [ ] Replace compression code in `SecureIndexedDB.setItem` with call to `compressString`
- [ ] Replace decompression code in `SecureIndexedDB.getItem` with call to `decompressString`
- [ ] Run `vp check`

---

## Task 8: defineExpose — remove internal state refs

**Files:**

- Modify: `src/components/data-display/table/table.vue:1271-1321`

Remove internal state refs from `defineExpose`, keep only methods.

- [ ] Remove `editingCell`, `editingRow`, `modifiedCells`, `insertedRows` from `defineExpose`
- [ ] Keep all methods: `exportToCSV`, `clearSelection`, `validateAll`, `sortBy`, etc.
- [ ] Run `vp check`

---

## Task 9: Document table non-scoped styles exception

**Files:**

- Modify: `CODING_STANDARDS.md` — add exception note

Document why table.vue uses non-scoped styles (Teleported context menu, complex sub-component styling).

- [ ] Add a note in section 2.2 explaining the exception for complex components with Teleport
- [ ] Run `vp check`

---

## Out of Scope (documented for future)

- **Upload customRequest**: API design change requiring user input on interface
- **Select virtual scrolling**: Significant complexity, defer to next iteration
- **Test coverage**: Long-term effort, separate initiative
