# menu-api-refactor - Work Plan

## TL;DR (For humans)

<!-- Fill this LAST, after the detailed plan below is written, so it summarizes the REAL plan. -->
<!-- Plain English for a non-engineer: NO file paths, NO todo numbers, NO wave/agent/tool names. -->

**What you'll get:** 清理 YdMenu 组件的展示层 props — 合并 2 个冗余 prop、删除 3 个死代码值、移除 3 个废弃 prop，将 7 个展示维度精简为 5 个。

**Why this approach:** 保留所有实际功能，只消除冗余：`gridStyle` + `waterfallLayout` 合并为 `layout`，`imageStyle` 删除无 CSS 规则的 `cover`/`contain`/`fill`，废弃 props 直接移除。

**What it will NOT do:** 不改变菜单的任何视觉表现、交互行为、DOM 结构。不重命名 `mode`、`waterfall`、`popupAlign`、`dropdownTheme`。不修改 CSS 选择器名称。

**Effort:** Medium
**Risk:** Low - 纯重命名/合并 prop，无功能变更
**Decisions to sanity-check:** `layout` prop 的值映射：`"auto"` = 当前 `auto` + `columns`，`"classic"` = 当前 `classic` + `columns`，`"masonry"` = `auto` + `masonry`

Your next move: approve. Full execution detail follows below.

---

> TL;DR (machine): Medium effort, Low risk — merge 2 props, remove 3 dead values + 3 deprecated props, update 6 files, verify with vue-tsc + vp check + vp build.

## Scope

### Must have

- 合并 `gridStyle` + `waterfallLayout` → 新 prop `layout: "auto" | "classic" | "masonry"`
- 清理 `imageStyle`：删除 `cover`/`contain`/`fill` 三个死代码值
- 移除 3 个废弃 props：`dropdownWidthRatio`、`dropdownSmallScreenThreshold`、`dropdownSmallScreenMargin`
- 更新 MenuInteractiveProps 接口
- 更新 menu.vue Props 接口和 template
- 更新 use-menu-interactive.ts 中所有引用
- 更新 use-menu-masonry.ts（如有引用）
- 更新 menu.css（如有需要）
- 更新 docs/components/menu.md
- 更新 src/components/types.ts 和 src/types/index.ts（如有引用）
- 向后兼容：旧 prop 名保留为 deprecated alias（可选，需用户确认）

### Must NOT have (guardrails, anti-slop, scope boundaries)

- 不改变任何 CSS 选择器名称（`.yd-menu__dropdown-grid--classic` 等保持不变）
- 不改变任何视觉表现或交互行为
- 不重命名 `mode`、`waterfall`、`popupAlign`、`dropdownTheme`、`dropdownGap`、`dropdownPadding` 等无冗余 props
- 不修改 use-menu-masonry.ts 的算法逻辑
- 不添加新功能或新 prop

## Verification strategy

> Zero human intervention - all verification is agent-executed.

- Test decision: none (纯 prop 重命名，无新逻辑)
- Evidence: .omo/evidence/task-<N>-menu-api-refactor.<ext>

## Execution strategy

### Parallel execution waves

> Target 5-8 todos per wave. Fewer than 3 (except the final) means you under-split.

### Dependency matrix

| Todo                                     | Depends on | Blocks  | Can parallelize with |
| ---------------------------------------- | ---------- | ------- | -------------------- |
| 1. 类型定义更新                          | 无         | 2, 3, 4 | 无                   |
| 2. use-menu-interactive.ts 更新          | 1          | 5       | 无                   |
| 3. menu.vue props + template 更新        | 1          | 5       | 无                   |
| 4. menu.css 选择器更新（如需）           | 1          | 5       | 无                   |
| 5. 文档更新                              | 2, 3       | 6       | 无                   |
| 6. 验证（vue-tsc + vp check + vp build） | 2, 3, 4, 5 | 无      | 无                   |

## Todos

> Implementation + Test = ONE todo. Never separate.

<!-- APPEND TASK BATCHES BELOW THIS LINE WITH edit/apply_patch - never rewrite the headers above. -->

- [ ] 1. 更新类型定义：MenuInteractiveProps 合并 layout prop、清理 imageStyle、移除废弃 props
      What to do / Must NOT do:
  - 在 `src/composables/use-menu-interactive.ts` 的 `MenuInteractiveProps` 接口中：
    - 删除 `gridStyle` prop
    - 删除 `waterfallLayout` prop
    - 添加 `layout?: "auto" | "classic" | "masonry"` prop（默认值 `"columns"` → `"auto"`）
    - 清理 `imageStyle`：删除 `cover`/`contain`/`fill`，保留 `"default" | "category" | "elegant"`
    - 删除 3 个废弃 props：`dropdownWidthRatio`、`dropdownSmallScreenThreshold`、`dropdownSmallScreenMargin`
  - 在 `src/components/navigation/menu/menu.vue` 的 `Props` 接口中做相同更新
  - 不修改任何 CSS 选择器名称
  - 不修改任何算法逻辑
    Parallelization: Wave 1 | Blocked by: 无 | Blocks: 2, 3, 4
    References: src/composables/use-menu-interactive.ts:49-87, src/components/navigation/menu/menu.vue:365-436
    Acceptance criteria (agent-executable): `npx vue-tsc --noEmit` 无新增错误
    QA scenarios: 运行 `npx vue-tsc --noEmit` 检查类型安全，Evidence .omo/evidence/task-1-menu-api-refactor.txt
    Commit: Y | refactor(menu): merge gridStyle+waterfallLayout into layout prop, clean imageStyle, remove deprecated props

- [ ] 2. 更新 use-menu-interactive.ts：适配新 layout prop 的所有引用
      What to do / Must NOT do:
  - 搜索 `use-menu-interactive.ts` 中所有 `gridStyle` 和 `waterfallLayout` 引用
  - 将 `props.gridStyle === "auto"` 映射为 `props.layout === "auto"`
  - 将 `props.gridStyle === "classic"` 映射为 `props.layout === "classic"`
  - 将 `props.waterfallLayout === "masonry"` 映射为 `props.layout === "masonry"`
  - 将 `props.waterfallLayout !== "masonry"` 映射为 `props.layout !== "masonry"`
  - 更新 `dropdownGridClasses` computed 中的 BEM 类名逻辑
  - 更新 `dropdownGridStyle` computed 中的 masonry 判断
  - 更新 `getDropdownStyle` 中的宽度计算逻辑
  - 删除所有对 `gridStyle` 和 `waterfallLayout` 的直接引用
  - 不修改 `use-menu-masonry.ts` 的算法逻辑
    Parallelization: Wave 2 | Blocked by: 1 | Blocks: 5
    References: src/composables/use-menu-interactive.ts:297,304-315,323-334,517-534
    Acceptance criteria (agent-executable): grep 确认文件中无 `gridStyle` 和 `waterfallLayout` 引用
    QA scenarios: grep 检查旧 prop 名是否完全移除，Evidence .omo/evidence/task-2-menu-api-refactor.txt
    Commit: N (will be part of task 1 commit)

- [ ] 3. 更新 menu.vue：适配新 layout prop 的 template 和 props 默认值
      What to do / Must NOT do:
  - 在 menu.vue 的 `withDefaults` 中将 `gridStyle: "auto"` 替换为 `layout: "auto"`
  - 删除 `gridStyle` 和 `waterfallLayout` 的默认值
  - 确保 template 中所有 `gridStyle` 和 `waterfallLayout` 引用已更新
  - 确保 `useMenuInteractive` 调用传入的是新 props
    Parallelization: Wave 2 | Blocked by: 1 | Blocks: 5
    References: src/components/navigation/menu/menu.vue:438-458,503-522
    Acceptance criteria (agent-executable): grep 确认文件中无 `gridStyle` 和 `waterfallLayout` 引用
    QA scenarios: grep 检查旧 prop 名是否完全移除，Evidence .omo/evidence/task-3-menu-api-refactor.txt
    Commit: N (will be part of task 1 commit)

- [ ] 4. 更新 menu.css（如需）：确认 CSS 选择器无需变更
      What to do / Must NOT do:
  - 检查 menu.css 中所有 `.yd-menu__dropdown-grid--*` 选择器
  - 确认 `.yd-menu__dropdown-grid--classic`、`.yd-menu__dropdown-grid--masonry` 等选择器名称不变
  - 如有 CSS 规则引用了 `cover`/`contain`/`fill` 相关样式，删除这些规则
  - 不修改任何实际布局 CSS
    Parallelization: Wave 2 | Blocked by: 1 | Blocks: 5
    References: src/components/navigation/menu/menu.css:158-169,556-753
    Acceptance criteria (agent-executable): 确认无 `cover`/`contain`/`fill` 相关 CSS 规则
    QA scenarios: grep 检查 CSS 文件中无 dead code，Evidence .omo/evidence/task-4-menu-api-refactor.txt
    Commit: N (will be part of task 1 commit)

- [ ] 5. 更新文档：menu.md props 表格和使用说明
      What to do / Must NOT do:
  - 更新 `docs/components/menu.md` 的 props 表格：
    - 删除 `gridStyle` 行
    - 删除 `waterfallLayout` 行
    - 添加 `layout` 行：`'auto' | 'classic' | 'masonry'`，默认 `auto`
    - 清理 `imageStyle` 行：删除 `cover`/`contain`/`fill`
    - 删除 3 个废弃 props 行
  - 更新 tip 说明：将 `waterfall-layout` 布局算法选择改为 `layout` 属性说明
  - 更新代码示例
    Parallelization: Wave 3 | Blocked by: 2, 3 | Blocks: 6
    References: docs/components/menu.md:109,146-157
    Acceptance criteria (agent-executable): 文档中无 `gridStyle`、`waterfallLayout`、`cover`、`contain`、`fill` 引用
    QA scenarios: grep 检查文档中旧 prop 名是否完全移除，Evidence .omo/evidence/task-5-menu-api-refactor.txt
    Commit: Y | docs(menu): update props table for layout API refactor

- [ ] 6. 最终验证：vue-tsc + vp check + vp build
      What to do / Must NOT do:
  - 运行 `npx vue-tsc --noEmit` 确认类型安全
  - 运行 `vp check` 确认格式和 lint
  - 运行 `vp build` 确认构建成功
  - 如有错误，修复后重新验证
    Parallelization: Wave 4 (final) | Blocked by: 2, 3, 4, 5 | Blocks: 无
    References: 无
    Acceptance criteria (agent-executable): 三项检查全部通过
    QA scenarios: 运行三项验证命令，Evidence .omo/evidence/task-6-menu-api-refactor.txt
    Commit: N (final verification only)

## Final verification wave

> Runs in parallel after ALL todos. ALL must APPROVE. Surface results and wait for the user's explicit okay before declaring complete.

- [ ] F1. Plan compliance audit — 确认所有废弃 prop 已移除，新 prop 命名一致
- [ ] F2. Code quality review — 确认无 `as any`、无空 catch、无类型抑制
- [ ] F3. Real manual QA — 运行 `vp dev` 检查菜单渲染是否正常
- [ ] F4. Scope fidelity — 确认无功能变更，仅 prop 重命名/合并

## Commit strategy

- Task 1-4: 一个合并 commit（类型 + 实现 + CSS）
- Task 5: 独立 commit（文档）
- 或：所有修改一个 commit

## Success criteria

- `npx vue-tsc --noEmit` 零新增错误
- `vp check` 零警告零错误
- `vp build` 构建成功
- 文档中无旧 prop 名引用
- 菜单视觉表现和交互行为不变
