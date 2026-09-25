# 可访问性（a11y）普查报告

> 日期：2026-08-29 ｜ 对应综合方案 F 维度（P5）
> 对标：WAI-ARIA APG patterns（Element Plus / Ant Design Vue 同期基线）

## 一、普查数据（脚本统计）

- `role=` 属性使用：覆盖 dialog、radiogroup、radio、listbox、option 等模式（新增组件已内置）
- `aria-*` 属性使用：aria-modal、aria-labelledby、aria-checked、aria-selected、aria-label、aria-expanded、aria-invalid 等
- `@media (prefers-reduced-motion: reduce)` 已在 `tokens/animation.css` 全局生效

## 二、已覆盖项（本次新增组件按基线一次做对）

| 组件           | 模式                                                               | 状态        |
| -------------- | ------------------------------------------------------------------ | ----------- |
| YdModal        | `role="dialog"` + `aria-modal` + ESC 关闭 + 聚焦管理（useOverlay） | ✅          |
| YdSegmented    | radiogroup/radio + aria-checked + 方向键导航                       | ✅ 本批新增 |
| YdMention      | listbox/option + aria-selected + 键盘导航                          | ✅ 本批新增 |
| YdDescriptions | 结构化 label/content 对                                            | ✅ 本批新增 |
| YdTable        | 表头排序按钮 aria-label、汇总行 aria-rowindex                      | ✅ 本批增强 |
| YdInputTag     | 移除按钮 aria-label（i18n）                                        | ✅ 本批新增 |

## 三、存量 gap 清单（后续批次逐项修复）

| #   | 项                          | 现状                                                                                    | 动作 |
| --- | --------------------------- | --------------------------------------------------------------------------------------- | ---- |
| F1  | Modal/Drawer 焦点圈闭       | ✅ 已修复：共享 `use-focus-trap` 抽取并接入 Modal/Drawer（Tab 循环 + 打开聚焦首个元素） |
| F2  | Dropdown 触发器 aria        | ✅ 复核已合规（aria-expanded + has-haspopup + role=menu/separator）                     |
| F3  | Tabs/TabBar roving tabindex | ✅ 复核已合规（role=tab + aria-selected + tabindex roving）                             |
| F4  | FormItem 错误关联           | ✅ 已修复：错误行生成固定 id，content 容器 aria-describedby + aria-invalid              |
| F5  | Slider 值语义               | ✅ 复核已合规（role=slider + aria-valuenow/min/max/valuetext）                          |
| F6  | Table 排序                  | ✅ 已修复：三处排序表头补 aria-sort（ascending/descending）                             |

### R20 批次（AI 组件专项）

| #   | 项                                   | 现状                                                                                                                                                                          | 动作                                                                                                                                                                       |
| --- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F7  | 流式输出区无 live region             | 流式内容对读屏完全静音                                                                                                                                                        | ✅ 已修复：`YdStreamingText` / `YdStreamingMarkdown` 挂 `role="log"` + `aria-live="polite"` + `aria-busy`；`YdConversation` 新增 `ariaBusy` prop                           |
| F8  | 流式光标制造读屏噪音                 | 光标字符（`\|` / `▋`）被念成「竖线 / 黑色方块」，且每次重渲染都念一遍                                                                                                         | ✅ 已修复：光标 `aria-hidden="true"`                                                                                                                                       |
| F9  | 会话气泡用无效 ARIA                  | 根节点 `role="listitem"`，但祖先 `YdConversation` 是 `role="log"` 而非 `role="list"` → 孤立 `listitem` 被辅助技术忽略，也拿不到可访问名                                       | ✅ 已修复：改 `role="article"` + `aria-label`；`aria-label` 从无语义的 `__bubble` 提到根节点；头像 `aria-hidden`                                                           |
| F10 | 图标按钮 / 缩略图无可访问名          | `YdAttachmentPreview` 的移除按钮、`YdArtifactsPanel` 工具栏按钮只有 `title`（触屏与部分读屏拿不到）；缩略图有 `@click` 但对键盘完全不可达                                     | ✅ 已修复：补 `aria-label`（带文件名 / 走 i18n）；缩略图补 `role="button"` + `tabindex="0"` + `Enter`/`Space`；移除按钮补 `:focus-within` / `:focus-visible` 显形          |
| F11 | 模态浮层只声明 aria-modal 不圈闭焦点 | `YdAttachmentPreview` 预览浮层、`YdArtifactsPanel` 全屏浮层声明了 `aria-modal="true"`，但 Tab 会漏到背后页面，关闭后焦点掉回 body                                             | ✅ 已修复：两处接 `useFocusTrap`（打开聚焦首个 / Tab 圈闭 / Esc 关闭 / 焦点归还触发元素）；artifact 全屏额外锁 body 滚动                                                   |
| F12 | 表单控件缺 `ariaLabel` 通道          | `YdInputNumber` / `YdSelect` 无法把字段名传给内层可聚焦元素；`YdSelect` 用 `t('select.placeholder', { label: '' })` 硬凑，读屏只能听到「请选择」；可视 `<label>` 与控件无关联 | ✅ 已修复：新增 `ariaLabel` prop 并接到内层 `<input>` / `div[role="combobox"]`；`YdSelect` 改为「ariaLabel > label > placeholder > 兜底」并把 `label[for]` 关联到控件 `id` |
| F13 | 硬编码英文可访问名                   | `YdInputNumber` 的 `Decrease` / `Increase`、`YdSelect` 的 `Clear selection` 写死英文，中文界面读屏念英文                                                                      | ✅ 已修复：改走语言包（`inputNumber.increase` / `decrease`、`select.clear`），zh-CN / en-US 同步                                                                           |
| F14 | 清空按钮键盘不可达                   | `YdSelect` 清空按钮是 `role="button"` + `@click`，但没有 `tabindex`，键盘用户 Tab 不到                                                                                        | ✅ 已修复：补 `tabindex="0"` + `Enter`/`Space`                                                                                                                             |
| F15 | 滚动锁在多个浮层间互相踩踏           | `useOverlay` 的引用计数是**私有**的，其他浮层无法参与 → 各自直接写 `body.style.overflow`，先关的会把后关的解锁；且 `if (val) lock()` 在 v-model 往返时会重复上锁泄漏计数      | ✅ 已修复：抽出 `use-body-scroll-lock`（全局单一计数 + 还原首次上锁前的原值 + 状态翻转去重），`useOverlay` 改为复用它                                                      |

### 编辑陷阱（R20 实测踩到，写死在这里）

1. **`<template>` 顶层的注释会把组件变成多根 fragment** —— 后果是 `$attrs` 不再透传到根元素，且 `@vue/test-utils` 的 `attributes()` 直接读不到根节点属性（`vm.$el` 指向 fragment 锚点）。说明性注释请写进 `<script>`，或放在根元素**内部**。
2. **`aria-label=""` 比不挂更糟** —— 空串会**覆盖**掉 `label[for]` / `placeholder` 等一切命名来源，控件直接变成无名。可选值一律写 `:aria-label="x || undefined"`。
3. **`YdIcon` 的 `aria-hidden` 落在它的包装 `<span class="yd-icon">` 上**，不是内层 `<svg>`；断言时选 `.yd-icon`。
4. **切换 live region 的 `aria-live` 取值不会播报已有内容** —— 播报只在该区域生效**之后**发生的变化上触发。想「结束后播报一次」只能用 `aria-busy`。

> 执行策略：每完成一项在本表打勾；新增组件设计文档强制包含 a11y 节（D3 基线第 9 条）。
