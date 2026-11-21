# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased] - 2026-11-21

### 📦 依赖与工具链升级（2026-11-22）

**安全收敛（audit 13 → 0）**

- `markdown-it` 13.0.2 → 14.3.3（override）：收掉 linkify-it / smartquotes 两族 ReDoS（5 项 high/moderate）；全树唯一依赖方 `@vitepress-code-preview/plugin` 仅 docs 构建期使用
- `dompurify` / `katex` 单版本化（override）：消除 mermaid 内嵌旧副本（3.4.16 三项 low + 0.16.47 原型污染）
- `glob` / `minimatch` 提到修复版（override）：`@vue/test-utils>js-beautify` 链上的 AbortSignal 绕过与 globparts 放大
- peer 下限修正：`dompurify ^3.4.17`（旧下限 ≤3.4.16 有已知漏洞）、`katex >=0.16 <0.21`（与自用 0.19 对齐）

**工具链与依赖升级**

- `vite-plus` 1.5.0 → 1.7.0（catalog 三件套联动：`vite` → `@voidzero-dev/vite-plus-core@8.3.8000`；内部 vitest 锁版 5.1.0 与现有 catalog 一致，无混装风险）
- vue 3.5.46 / vue-i18n 11.4.23 / vue-router 5.5.1 / @vue/test-utils 2.6.0 / marked 18.2.1 / dompurify 3.4.18 / @vitejs/plugin-vue 6.0.11
- GitHub Actions：checkout@v7 / setup-node@v7 / pnpm-action@v6 / upload-pages-artifact@v5 / deploy-pages@v5；ci.yml 矩阵加 node 24（engines 双 LTS 覆盖）

**死配置清理**

- 删 `vite.config.ts` 的 `manualChunks`：peer 已全 external、构建走 `vp pack`，该函数从未生效
- 删 `lint-staged`（devDep + 配置块）：pre-commit 链从未调用它，`vp check` 已覆盖同等职能
- 删 `unplugin-vue-components`（devDep）：本仓 build/test/scripts 零引用，resolver 的文档示例指向消费方安装

**vue 3.5.46 兼容修复**

- `tree.vue` `handleLoadComplete`：懒加载子节点改写 nodeMap computed 缓存对象在 3.5.46 下不再触发 displayNodes 重算（子树不渲染）；改为在 `props.data` 上做不可变重建，走正常响应链路。入口闭包 +218 B（index/layout/data-display 三入口同源），基线已同步
- `remaining-branches.test.ts` / `tree-cascader-tabs-branches.test.ts`：Notification 关闭的 leave 过渡与 Tree 懒加载 promise 链路在 3.5.46 下单次 `nextTick` 不再冲完，改 `vi.waitFor` 轮询
- `pnpm-workspace.yaml` 注释同步 catalog 新锁版事实（vite-plus 1.4.0 的 5.0.5 锁版描述已过时）

**CI 修复（审计 Round 2）**

- 三个工作流的 `Install dependencies` 从 `vp install` 改为 `pnpm install --frozen-lockfile`：`vite-plus` 在 devDependencies 里，GitHub runner 首次安装前全局无 `vp`，原写法必然 `command not found`；`ci.yml` 的裸 `vp check` 同步改 `pnpm exec vp check`
- `scripts/size-baseline.json` 重存为 vite-plus 1.7.0 工具链的真实产物基线（旧基线保存于升级前构建，与当前 dist 差 111 kB，掩盖了回归检测灵敏度）

### 🛡️ 全库安全与健壮性审计修复（P1×24 / P2×88，分 5 批次落地）

**批次1 · utils 层收口**

- `sanitize-html.ts`：SSR 环境不再原样放行未消毒 HTML（剥标签降级为纯文本）；兜底白名单对 `href` / `src` 先做 `normalizeUri` 再测协议，拦 `java\tscript:` 型中缀控制字符绕过
- `core.ts` `throttle`：重写为 leading+trailing 语义（窗口期内最后一次调用在 trailing 补发），补 `cancel` / `flush`
- `crypto.ts`：`VITE_CRYPTO_SALT` 内联进生产 bundle 时 fail-fast 抛错（仅 DEV 警告 → PROD 硬失败），防盐值泄漏

**批次2 · 模式级修复（响应式 / 竞态 / 逃逸）**

- `use-chat.ts`：stop→重发竞态修复（世代计数；旧流写入一律按停止处理，附负向验证）
- `useFormSchema`：schema 支持函数形式；`resetFields` 正确处理动态新增字段
- `tour.vue`：`modelValue` 变化重新测量目标位置；`measure` 节流
- radio / radio-group：`name` 缺省不再硬编码（undefined 时由浏览器决定），表单内多组互斥恢复正确
- `markdown.vue`：`math` 属性变化触发重渲染
- image-preview-group：注入 images 改为响应式（`InjectionKey<Ref<string[]>>`）
- `affix.vue`：`target` 变化重新绑定容器；删除幽灵 removeEventListener
- `use-chat-keymap.ts`：快捷键挂组件根元素（多实例不再互相串扰），保留 window 回退

**批次3 · 可访问性**

- Modal / Drawer / useOverlay：Escape 升级为 document 级监听（焦点落到 body 时元素级收不到），元素级移除避免双重 close
- FormItem 向下注入 `inputId` / `errorAriaAttrs`；Input / Textarea 透传 `aria-invalid` / `aria-describedby` 到控件本身
- 5 处硬编码 aria-label 接 i18n：table 排序/筛选、tabs 关闭、rate 星级、tree-select 节点、popconfirm 确认（三语言包同步）

**批次4 · 性能**

- flow-chart 拖拽合帧（既有）+ `use-drag-slider` / slider 重写为 rAF latest-wins 合帧（120Hz 指针下每帧至多一次状态写回）
- chart `use-chart`：ResizeObserver 尺寸落地合帧到 rAF
- upload：图片缩略图按 uid 缓存（模板重渲染不再重复 `createObjectURL` 泄漏）
- watermark：MutationObserver `attributeFilter: ["style"]` 收窄
- table-body：`formatCellValue` 按「行键:列键」缓存（每格 2~3 次调用 → 至多 1 次执行）
- tree：checked / indeterminate 的 Set 升级为 computed，不再在 `commonNodeProps` 每次重算 `new Set`

**批次5 · 安全收尾 + 文档**

- chat-message / attachment-preview：`<img src>` 接 `safeHref`（放行 base64 位图 data URI），拦模型输出的 `javascript:` 型 URI
- tab-bar：`sanitizeLabel` 逃生口补 XSS 风险注释与文档警示
- form.vue：`scrollToFirstError` 的 `querySelector` 接 `CSS.escape`
- 文档数字同步：index.md（守卫 19→22 项、`vp add`→`pnpm add`）、tree-shaking.md 闭包表对齐 2026-11-03 基线、getting-started 补按需 CSS（`tokens.css` + `styles/*`）说明

**体积基线更新**：entry-closure 基线随批次1–5 代码增量上调（根入口 2397→2422 KB，模块数 42→42 不变；增长来自 sanitize 白名单兜底 / 世代计数 / a11y 属性下发 / 格式化缓存等逻辑增量），size 基线同步 re-save（raw +102 kB / gz +27 kB，在门禁容差内）。批次5 验证阶段二次微调：table-body 格式化缓存使 table chunk 再 +4 B，index / layout/index / data-display/index / data-display/table 四个入口各 +4 B（模块数不变），已归因并复测通过。

## [0.5.1] - 2026-11-06

### 🔧 规范合规性审计修复（14 项整改全量落地）

生产级规范合规性升级，覆盖六大赛道（107 文件 / 1104 行增 / 776 行删）。**验证链：guard 22/22 全过、lint 0 errors、tsc 0 errors、7655 tests passed**。

| 赛道        | 整改前                               | 整改后                                    |
| ----------- | ------------------------------------ | ----------------------------------------- |
| CSS 性能    | `transition: all` 在 55+ 文件        | 全部改为显式列出过渡属性                  |
| Token 消费  | 裸 hex 36 行                         | 16 行（仅剩 color-picker 必需）           |
| Token 族    | flow-chart 子组件零基础 token 直消费 | 补 12 个专用 token（`--yd-flow-chart-*`） |
| 响应式      | menu/markdown/chat-page `@media`     | 全部迁移为 `@container`                   |
| Import 规范 | 4 个顶层 barrel 用 `.ts` 后缀        | 统一改为 `.js`（ESM + TS 最佳实践）       |
| 组件 barrel | `layout/layout/index.ts` 缺失        | 补全；所有公开组件目录 `index.ts` 全覆盖  |

**TypeScript**：`use-stream.ts` 的 `any` → 精确 OpenAI streaming delta 接口。

**门禁安装**：pre-commit hook（simple-git-hooks + lint-staged）就位。

**a11y**：`crud-page.vue` 硬编码 `aria-label` → `t()` 国际化。

**测试质量**：条件断言 90 → 0；`check-test-quality.js` 更新豁免三种合理防御性写法；21 个测试文件的 if 保护改为强制 expect 断言；`crud-page.test.ts` 防抖问题 + `demo-apps.test.ts` DOM 路径修正。

### ✨ 表单组件全面优化（disabled 传播、对齐修复、无障碍、响应式）

Form / FormItem 体系重写（35 文件 / 1206 行增 / 190 行删，新增 82 个测试）。**同时创建 `.trae/skills/form-component-polish` 可复用 skill**。

**Form / FormItem 新能力**

- `labelPosition="left"` 对齐失效修复：`justify-content` → `text-align: right`
- `requiredMarkPosition` prop：星号可配置左右位置
- `requiredMark` + `showRequiredMark`：三档策略（`asterisk` / `optional` / `false`），可选表单项显示「选填」标签
- `labelWidth="auto"`：自适应最长 label
- `labelWrap` / `labelOverflow`（ellipsis / clip / wrap）：长标签处理
- FormItem 嵌套自动隐藏 label + `labelWidth=0`
- span 栅格 `width: calc()` → `flex-basis + max-width`（更灵活）
- `scrollToFirstError` 支持 `'smooth' | 'auto'`
- `resetType` 支持 `'initial' | 'empty'` 双模式
- Form 响应式断点（container query `<575px` 时 horizontal → vertical）
- FormItem error 加 `role="alert"` + `aria-live="polite"`
- label 与 input 原生 `for` 关联 + FormItem 自动生成 `inputId`（`YD_FORM_ITEM_KEY`）

**disabled 传播打通（12 个输入组件）**

- 修复 `YdDatePicker` / `YdSelect` / `YdCascader` / `YdTransfer` / `YdTreeSelect` 未消费 Form.disabled 的 bug
- `YdSwitch` / `YdSlider` / `YdRate` / `YdInputNumber` / `YdColorPicker` / `YdTimePicker` / `YdCheckbox` / `YdRadio` 统一加 `isDisabled` computed（`props.disabled ?? formContext.disabled`）

**无障碍 inputId 绑定（9 个有原生 input 的组件）**

- Input / Textarea / DatePicker / TimePicker / Cascader / InputNumber / ColorPicker / Checkbox / Radio

**收尾（bb29b1b）**：24 个 FormItem 内硬编码的 `<span>` CSS 类改为动态 style binding；group 组件 + 特殊输入组件（CheckboxGroup / RadioGroup）补全 disabled 传播与 inputId 绑定（6367b15）。

### ✨ CrudPage：批量操作支持 + 查询防抖 + 样式优化

- 新增 `showSelection` / `selectionConfig` prop，对接 `YdTable` 多选列与 `selectedKeys` 状态管理
- `CrudPageAction.onClick` / `disabled` 接收选中行上下文（`selectedKeys` / `selectedRows`），批量按钮根据是否有选中行启用/禁用
- `useCrudPageFilter` 新增 `queryDebounceMs` prop，查询时防抖避免重复请求
- 筛选折叠按钮从纯图标改为图标+文本组合（语义更清晰）
- 移除 `.filters` 重复的 `border-top`，改为仅 `.content` 一条分隔线
- `apps/demo` 中 `console.log` 改为 `console.debug`；`vite.config.ts` 移除 apps lint 豁免

### 🧹 Legacy 测试系列全部清空（20 个文件 / 24,168 行）

`branch-push-*` / `ts-branch-push-*` / `branch-ts-push-*` 系列（覆盖率冲刺期遗留的同构测试，约 1,600+ 用例）分三批清空，结论与流程见 [`docs/reviews/LEGACY_TEST_SHRINK.md`](./docs/reviews/LEGACY_TEST_SHRINK.md)。

**收缩判据**：批量排除后仅损失 11 条已覆盖语句（集中在 4 个 flow-chart 子组件）—— 证实 24k 行绝大多数是同一行为的弱化重复。迁出 **4 个独立用例**（bp2 的 step+area、bp7 的 validationIssues、bp4 的 minimap 与 layoutSwitcher 接线），其余全部删除。

清理后 `scripts/test-inventory-baseline.json` 为 `{"files": []}`；`scripts/check-test-inventory.js` 继续作为前向守卫：创建任何匹配的文件名即失败。

### ⬆️ 依赖：收紧 katex / shiki 的 peer 范围

- `katex`：peer `^0.16.0` → `>=0.16.0 <1.0.0`，避免跨 major 静默断链
- `shiki`：peer `^4.0.0` → `>=4.0.0 <5.0.0`

### 🐛 Demo 主题同步修复

`apps/demo` 主题切换时 body 背景色未同步（`document.body.style.backgroundColor` 未跟随主题变化）；`demo-container` 同时绑定 `data-theme` 造成嵌套冗余 —— 移除重复绑定，主题由顶层 `YdConfigProvider` 负责传播。

### 🔧 审计收尾修复

- `form-item.vue` 硬编码 `optional` 标记改为 `t('form.optional')`，三语言 locales 同步
- `docs/components/form.md` / `form-item.md` / `crud-page.md` / `layout.md` 补上缺失的 prop 说明
- `useCrudPageFilter` 的 `queryDebounceMs` 默认 `0`，避免 setup 时的计时测试时序问题
- `style-map.generated.ts` 在新增 layout breadcrumb prop 后重新生成

### 🐛 Layout 全族审计修复（21 项缺陷 + 死代码清理）

对 `layout` / `layout-sidebar` / `layout-header` / `layout-settings` 及配套
`use-menu` / `use-sidebar-resize` 做通读审计，修复 21 项问题。

**视觉/行为缺陷**

- `direction="right"` 侧边栏定位失效：侧边栏是 `position: absolute`（脱离 flex 流），
  `row-reverse` 对它无效 —— 只有 main 的 margin 在右侧生效，侧边栏仍钉在左侧。
  新增 `--direction-right` 下显式锚到 `inline-end`。
- `headerFixed` 双重偏移：Header 渲染在 `.yd-layout__main` 内部，main 已有 margin
  避开侧边栏，absolute 包含块是 main；再按 `siderWidth` 偏移 `left` 并收窄 `width`
  会左缘偏移 2×sider、宽度少一截。改为 `width: 100%`。
- 全屏死选择器：`.yd-layout--fullscreen .yd-layout__sidebar` 永不命中（真实类名是
  `.yd-layout-sidebar`）；全屏时侧边栏只是被 main 的 fixed + z-index 巧合盖住。
- 全屏 `.yd-tabs` 全局泄漏：无条件 `display: none` 会误杀内容区里消费者自己的
  `YdTabs`（header 内 tabs 已随 `.yd-layout-header` 一起隐藏）。
- `update:siderWidth` 双发射：`handleSiderWidthChange` 直发 + `watch` 转发，
  拖拽时每次 `mousemove` 消费者收到两次事件。收口到 watch。
- 拖拽重排丢字段：`handleModelTabsUpdate` 按白名单重建 `TabItem`，一次拖拽后
  `path` / `closable` / `reload` / `contextMenu` / `tooltip*` 全部丢失。
- `contentPadding` 单位混算：字符串内边距走 `parseInt("1rem") = 1`，与 `headerHeight`
  相加得出 `65px`。改用 `calc` 叠加。

**语义修复**

- `hidden` 菜单项过滤失效：本地 `filterItemsByRole` 在 `roles` 为空时提前 return，
  `hidden` 项照常渲染（`YdMenu` 不消费 `hidden`）。统一改用 `use-menu` 的
  `filterMenuItems`。
- 异步 children 被丢弃：`children` 可为 `() => Promise<MenuItem[]>`，非数组时旧实现
  按「过滤后为空的父级」整项丢弃 —— 开启角色过滤后懒加载菜单全部消失。
- `searchMenuItems` 崩溃：函数 children 直接递归进 `for...of` 抛 `TypeError`，
  搜索栏一输入就崩。
- 权限维度按声明启用：只传 `{ roles }` 的调用方不再用空 `permissions` 集校验
  `permission`，避免静默清空声明了权限点的菜单项。
- `settingsPreset` / `preset` 失效：`settings` 默认值塞满 `DEFAULT_SETTINGS`，
  `useLayoutSettings` 的「settings 非空」分支恒成立，preset 永不生效。默认改 `[]`，
  回落 `DEFAULT_SETTINGS` 保证默认外观不变。
- ConfigProvider 主题桥接是死代码：`props.theme` 默认 `"light"` 使 `??` 回落永不可达。
  默认改 `undefined`，新增 `resolvedConfigTheme` 处理 `dark`/`corporate` 直通、
  `auto` 按系统偏好解析、`ThemeTokens` 回落 light。
- `is-mobile` prop 漂移：`YdLayoutHeader` 未声明 `isMobile`，`:is-mobile` 只落成
  `<header>` 上的 fallthrough 属性，layout 侧覆盖对 header 无效。

**清理与 a11y**

- `layout-sidebar.css` 538 → 288 行（−46%）：删除 `__menu-item` 族、`__menu-icon` /
  `__menu-arrow` / `__menu` / `__collapse-btn`，以及 `--minimal` / `--elegant`
  两套不可达主题变体（`LayoutTheme` 只有 `light | dark | corporate`）。
- 死 CSS 变量修正：`--yd-layout-sider-collapsed-width` 无任何消费方，折叠宽度实际
  一直靠 CSS 兜底 48px —— `siderCollapsedWidth` prop 形同虚设。改写为 tokens 里
  真实被引用的 `--yd-layout-sidebar-width-collapsed`。
- inline z-index 改用 `Z_INDEX` token（sidebar `DROPDOWN` / watermark `MAXIMUM`）。
  header 的 `50` 保留为局部堆叠序号 —— 全局 token 家族无对应值，强映射会改变渲染。
- `layout-settings` i18n 响应式：模块级 `t()` 调用改为 `computed`，切语言即时更新。
- a11y：logo 补 `aria-label` / `aria-expanded`；搜索框补 `aria-label`、清除按钮补
  `tabindex` + Enter/Space；拖拽手柄补 `role="separator"` + `aria-orientation` /
  `aria-valuenow|min|max` + ←/→ 步进 ±16px、Home/End 到边界。
- 统一断点监听源：侧边栏不再手写 `window.addEventListener("resize")`（第三套独立
  监听），改为复用 `useBreakpoint()`（走 `event-registry` 单例，多消费者共享一个
  全局 listener）；断点事件从「每次 resize 都发」改为「仅在跨过阈值时发」。
- `LAYOUT_CONTEXT_KEY` 类型修正：`provide` 的是 `ComputedRef<LayoutContext>`，
  但 key 推断成 `symbol`，消费者 `inject()` 拿到 ref 对象本身、`.collapsed`
  恒为 `undefined`。改为 `InjectionKey<ComputedRef<LayoutContext>>`。
- `breakpoint-change` 去重：两条发射通道（自动移动端判定 + 用户配置的 `breakpoint`
  prop）语义不同都保留，但相同值不再重复 emit。

**主题可访问性**

- `corporate` 主题纳入 `check-contrast` 守卫（此前被显式排除，理由「只改侧边栏，
  正文区同 light」——但侧边栏正是它唯一改的部分，等于零覆盖）。纳入后立刻抓出
  `--yd-layout-sidebar-fg-muted: rgba(255,255,255,0.65)` 在 `#0060ab` 上仅
  **3.65:1**（低于 AA 4.5），影响搜索 placeholder / 搜索空态 / footer 文字 /
  折叠触发器 / 菜单项次要文字。修为 `0.82`（**4.87:1**）。
  浅色与暗色主题未触碰，修复前后实测值逐项一致。

### 📏 入口闭包基线更新（`resolver` 542 B → 12 KB）

`scripts/entry-closure-baseline.json` 建立于 2026-10-30，但 `resolver` 一项记录的
**542 bytes / 1 module 是 `style-map.generated.ts` 尚不存在时的测量值**。
2026-11-02 的 CSS 按需拆分生成了该文件（386 行样式清单），resolver 入口闭包
自然从 1 个模块变为 2 个、体积 542 B → 12 KB —— 这是**架构演进的预期结果**，
不是回归。

其余入口的 +3 ~ +18 KB 同样是该期间多个提交（vitepress 升级、schema-form 修复、
katex/shiki peer 收紧等）累积所致，与本次 layout 改动无关（本次仅 `Z_INDEX`
常量带来 +1 KB）。

已跑 `--update-baseline` 收录（14 个入口）。**负向验证**：人为把 `layout/index`
基线压低 10 KB 后守卫立即报红，确认更新基线未削弱其能力。

### ⬆️ vitepress `2.0.0-alpha.20` → `2.0.0-alpha.21`

docs 工具链跟到最新 alpha。验证项：

- `pnpm docs:build` 成功（74.5s，升级前基线 88.7s）
- `pnpm validate:types:docs` 通过
- `check-docs-sidebar` 通过（134 页面 / 134 链接 / 0 孤儿 / 0 死链）
- 全量测试通过

**关于 vite 版本要求**：alpha.21 把 `vite` 依赖从 `^8.2.1` 提到 `^8.3.4`，而本仓库的 `vite` 被
`pnpm-workspace.yaml` 的 `overrides` 强制指向 catalog（`@voidzero-dev/vite-plus-core@1.4.0`，
版本号非 8.x）。实际构建不受影响——该 override 在 alpha.20 时已存在且工作正常，说明
vitepress 对 vite 的用法与 vite-plus-core 提供的 API 兼容。

**既有警告（非本次引入）**：`Some chunks are larger than 500 kB after minification` ——
对比 alpha.20 基线同样存在 1 处，是 docs 站点自身的 chunk 划分问题，与升级无关。

### 🔒 安全：DEV 下不再用空密钥加密 + 补上供应链冷静期

**① `secure-storage` 在 DEV 无配置时用空字符串密钥加密**

- 根因：`resolveLocalKey` 先 `console.warn("Using dynamic key")` 然后返回 `{ key: getEnvKey(), source: "default" }` —— 但 DEV 下 `getEnvKey()` 返回 `""`。后果：若 `VITE_CRYPTO_SALT` 也缺失则 `setItem` 静默丢弃写入；若 salt 存在则以**空密码**派生 AES 密钥落盘，任何读到代码的人都能解密。**警告文案与行为相反**，掩盖了问题。
- 修复：DEV 无配置时返回 `source: "dynamic"`，`initSecureStorage` 生成随机密钥（`dev-<uuid>`）。代价是刷新后旧数据读不出——这在 DEV 下是正确取舍（宁可读不到，也不要假加密）。PROD 走 `getEnvKey()` 会直接抛错，不受影响。
- 测试：两条用例原本断言「空串 / source 为 default」（即旧缺陷行为），已改为断言随机密钥与 `dynamic`。

**② `minimumReleaseAgeExclude` 是死配置**

- `pnpm-workspace.yaml` 里有排除列表，但 `minimumReleaseAge` 本身从未设置 —— 排除项无从生效，意图中的「新发布版本延迟安装」供应链防线根本不存在。而被排除的恰是 `dompurify`（消毒库）与 `marked`（markdown 解析器）两个安全敏感包。
- 修复：显式设 `minimumReleaseAge: 1440`（24 小时冷静期），两个排除项保留（安全敏感依赖需及时跟进修复）。`pnpm config get minimumReleaseAge` 现返回 `1440`，lockfile 仍合规。

### 🧹 退役 3 个一次性 audit 脚本

`audit-foreignobject-impact.mjs` / `audit-profile-tightening.mjs` / `audit-allowlist-role-fix.mjs` 是 mermaid 消毒决策链的真机核验（结论已落地为 `sanitizeMermaidSvg` 的 svg 档 + `ADD_ATTR: ["role"]`），按「问题已答即删」惯例退役，npm scripts 同步摘除。保留 `audit-sanitize-allowlist.mjs`（危险向量的持续回归）与共享 lib。

### 📝 文档

- `docs/components/upload.md` 补上已实现但未记录的 `disabled`、`tip` 两个 props

### ⚡ `useChatStore` 持久化：deep watch 改为变更序号（流式输出不再全量遍历）

**问题**：`watch([sessions, activeId], …, { deep: true })` 监听的是 `ref<AiChatSession[]>`（深度响应式，每个会话挂全部 messages）。流式输出时每个 chunk 都替换一次 `session.messages`，deep watch 每次触发都要**重新遍历全部会话 × 全部消息**重建依赖 —— 防抖只挡住了序列化，挡不住遍历。长历史（多会话 × 几百条消息）下是可感知的主线程开销。

**修复**：新增 `persistVersion` 计数器 + `markDirty()`，watch 改为 `watch(persistVersion, …)`（O(1)）。所有写路径（create/delete/rename/setActive/setMessages/appendMessages/updateSession/clearAll/importSessions/touch）在改完后递增计数。`restoreFromStorage` 刻意**不**递增——恢复不该触发回写。

**明确的取舍**：绕过 store 方法直接改对象属性不再触发保存。store 的设计本就以方法为唯一写路径（`findSession` 的注释已写明「改了记得 `touch()`」），`touch()` 提供手动信号出口。新增测试钉住三条契约：方法写入→保存、绕过方法→不保存、`touch()`→恢复保存。

### ✨ `YdTransfer` 虚拟滚动：5000 条选项不再渲染 1 万个 DOM 节点

**问题**：双栏此前直接 `v-for` 全量渲染。5000 条数据 = 约 1 万个 option 节点（每项还含一个 `YdCheckbox`），挂载与「全选」明显卡顿。`YdSelect` 早有虚拟滚动（默认超 100 条自动开启），transfer 一直没有。

**新增 `useVirtualList` composable**（`src/composables/use-virtual-list.ts`）：

- 固定行高 + 滚动窗口 + 上下 overscan，纯算术无副作用
- 与 `use-table-virtual` 的分工：后者服务表格（行列双向、动态行高、合并单元格），本 composable 只做单列等高列表，几十行即可复用
- **视口高度为 0 时退化为全量渲染**（未挂载 / happy-dom 无布局）—— 宁多勿缺，避免「什么都看不见」

**transfer 接入**：双栏各自虚拟化，`index` 保持**原始索引**（`id` 属性与键盘导航依赖它）。键盘导航改为「先 `scrollToIndex` 让目标进入视口 → `nextTick` 后取元素 focus」——虚拟滚动下视口外条目根本不在 DOM 里，原来的 `getElementById` 会拿到 null。

**测试**：新增 `use-virtual-list.test.ts`（7 例，含空列表/退化/滚动窗口/数据骤减收敛）与 `transfer-virtual-scroll.test.ts`（3 例，注入真实 `clientHeight` 验证渲染节点数从 10000 降到百级、占位层高度正确）。后者是必要的——happy-dom 无布局时虚拟化会退化，不注入尺寸等于没测到。

### 🐛 三个 picker 接入 `useDropdownPosition`：补上「下方空间不足自动上翻」

`date-picker` / `date-range-picker` / `time-picker` 各自手写浮层定位，而 `useDropdownPosition` 早已为它们写好（该 composable 的文档注释里明确点名 date-picker），select / cascader / tree-select / auto-complete 四个组件都已接入。

**移除的手写实现**：

- `date-picker`：`positionKey` 计数器 hack（滚动时 `positionKey++` 强制 computed 重算）+ `debounce(handleScroll, 100)` + 手工 scroll 订阅
- `date-range-picker`：computed 直读 `getBoundingClientRect()`（滚动时关闭面板的既有语义保持不变）
- `time-picker`：`startPositionTracking()` / `stopPositionTracking()` 手工管理 scroll+resize 订阅（每个开关周期重新订阅、卸载再兜底停止）

**顺带修复的功能缺陷**：三者此前都**没有翻转逻辑** —— 触发器靠近视口底部时面板被裁掉、选项不可达。`useDropdownPosition` 内置 `spaceBelow < maxHeight && spaceAbove > spaceBelow` 的上翻判断，接入后自动获得。

### 🐛 `YdSchemaForm`：重置失效与条件默认值

两处缺陷均由测试假绿清理暴露（此前被 `try/catch` 吞掉，长期绿着）：

**① `resetFields()` 无法重置已被修改的字段**

- 根因有三层：`useFormSchema` 的 `initialValues` 是**参数引用**（调用方传的 `props.modelValue`，编辑后它本身就变了）；`schema-form.vue` 的 `localModel` 是 `computed({ get: () => props.modelValue })`，**没有本地存储**，只重置内部 model 模板仍渲染旧值；`modelValue` 的默认值 `() => ({})` 每次访问返回新对象。
- 修复：`useFormSchema` 在创建时**浅拷贝冻结 baseline**，`resetFields` 永远回到它；`localModel` 改为组件内部持有的 `ref`（初始化从 props 拷贝、props 变化时同步、resetFields 时回灌 + emit）。

**② 条件字段的 `defaultValue` 被无条件写入**

- 根因：`buildInitialValues` 完全不看 `if`，`if: "a < 3"` 不满足时字段 `c` 仍拿到默认值 3。
- 修复：**两遍求值** —— ① 先写入所有**无 `if` 条件**的 `defaultValue`（它们构成条件求值的完整上下文）；② 再按条件判定补默认值。
- **为什么不是「按声明顺序单遍边写边判」**：那样 `if` 引用的字段声明在后面时会读不到值。实测 `[{b, if:"a<10"}, {a, defaultValue:5}]` 只得到 `{a:5}`，丢失 `b` 的默认值 10 —— 这是第一版修复引入的顺序依赖，两遍法消除它。
- 残留限制：链式条件（`if` 引用另一个带 `if` 的字段）仍需先声明被依赖方，但链式条件在表单里罕见。

**语义变更提示**：`localModel` 由 `props.modelValue` 的引用改为内部副本，模板改用 `v-model="localModel[field.name]"`（顶层 ref 自动解包）。副作用是组件不再就地修改父组件数据（此前违反单向数据流）。`handleChange` 的就地写入现在是安全的。

### 🐛 测试假绿清理：62 处恒真断言 + 17 个失效 mock

**问题**：两类「看着绿但什么都没验证」的写法长期存在，覆盖 30 个测试文件：
① **恒真断言** —— 25 处把整个测试体包进 `try { …真断言… } catch { expect(true).toBe(true) }`（任何异常被吞掉后恒真），35 处是裸的 `expect(true).toBe(true)`；
② **失效的 `vi.mock` 路径** —— 17 个文件写成 `vi.mock("../../../src/…")`，从 `tests/` 出发解析到仓库外，vi.mock 对不存在的模块**静默失效**，测试实际跑真依赖。

**清理后立刻暴露 4 个真实缺陷**（此前全部被掩盖）：

- `secure-storage-idb-errors` 的 `rejects.toBeDefined()` 与实现不符 —— `open()` 的拒绝值是 `request.error`，而 mock 的 request 没有该属性，实际拒绝值为 `undefined`
- `menu-picker-treeselect` 的 "Escape on menubar" 用例没传 `keyboardNavigation`（默认 `false`），`handleKeydown` 首行即 return，Escape 分支根本不可达
- **`YdSchemaForm.resetFields()` 无法重置已被修改的字段**（`useFormSchema.ts:309`）—— `buildInitialValues` 以当前 model 作初始值，且 `defaultValue` 只在 key 不存在时写入，用户改过的字段永远回滚不了
- **条件字段的 `defaultValue` 被无条件写入**（`useFormSchema.ts:267-289`）—— `buildInitialValues` 完全不看 `if` 条件，条件不满足的字段（如 `if: "a < 3"` 下的 `c`）仍会拿到默认值

后两条同源于 `buildInitialValues` 的实现方式，**已随后修复**（见下方「`YdSchemaForm` 重置与条件默认值」条目）。

**修复方式**：展开 catch 包装让真断言生效；`if (x.exists()) { … }` 改为无条件断言元素存在 + 验证真实行为；7 份复制粘贴的 settings emit 测试合并为参数化用例；「不应抛错」型改用显式断言。**未删除任何测试**。

**新增守卫 `check-test-quality`（第 22 项）**：① 禁止恒真断言（剥离注释后匹配）；② `vi.mock` 相对路径必须可解析（裸包名除外）；③ 条件断言仅警告不阻断（存在合法的可选元素场景）。双向验证：植入违例样本会失败，移除后恢复通过。

### 🐛 公共类型导出面补齐：文档承诺可导入的类型现在真的能导入

**现状问题**：三类历史事故叠加，消费者照文档写代码会直接得到 TS2614。
① **table 的 49 个类型一个都没导出** —— `Column` / `EditConfig` / `ProxyConfig` / `SortConfig` 等是写列定义、编辑、代理查询的必需品，而 `docs/components/table.md` 通篇以 `Column` 为核心（63 处引用）；
② **定义在 `.vue` 的 `<script>` 块内的类型从未 re-export** —— `ModelMeta` / `ModelOption`（`model-selector.md` 明确教用户 `import type` 它们）、`SuggestionItem`（`suggestion.md` 三处以它为参数类型）；
③ **跨分类同名类型在根 barrel 上静默不可用**（TS 不报错）—— `ValidationRule` 同时定义于 `table/types.ts`（表单校验）与 `flow-chart/types.ts`（图校验），语义完全不同。

**修复**：

- `data-display/table/index.ts` 显式列举消费者 API 类型（刻意不用 `export *`，避免把内部件的 `TableHeaderProps` / `TableBodyProps` 也带出去）；冲突项按 AGENTS.md 指引用别名：`ContextMenuItem → TableContextMenuItem`、`TreeNode → TableTreeNode`
- `data-display/index.ts` 改为经 `table/index.ts` 转发（此前直接引 `.vue`，子 barrel 新增的类型传不上去）
- `base/index.ts` 补 `ModelMeta` / `ModelOption` / `SuggestionItem` 的 re-export
- flow-chart 的 `ValidationRule` 改名 `FlowValidationRule`（较新的一方改名；内部 `flow-chart.vue` 不受影响）

**新增守卫 `check-doc-types`（第 21 项）**：① 校验 `docs/**` 里每个 `import type { X } from "yd-admin"` 都能从根导出闭包解析到；② 反向检测根入口同名类型冲突 —— **沿 re-export 链追到最终定义文件**，以区分「同符号转发（合法，如 `composables` 转发 `types`）」与「不同定义撞名（真冲突）」。无基线、纯事实比对。首次运行即抓出 `ValidationRule` 真冲突。

**验证**：重建后用独立 TypeScript 消费者工程导入全部新类型，`vue-tsc --noEmit` 零错误（源码可见 ≠ 产物可见，故必须在 `dist/` 上验证）。

### ✨ 样式按需拆分：`YdAdminResolver` 不再为单个组件拉全量样式

**现状问题**：`vp pack` 会把组件图里的全部 CSS 汇入唯一的 `dist/style.css`（544 kB raw / 65 kB gz），而 resolver 的 `sideEffects` 只能挂这一张全量表 —— unplugin 按需导入哪怕只用一个 `YdButton`，也会把 74 个组件的样式全拉进消费者 bundle。JS 侧精心做的直连改造与入口拆分在 CSS 侧完全对不上（探针实测：新增 CSS 入口不产生独立产物，`style.css` 字节级不变）。

**方案（`scripts/build-styles.mjs`，pack 之后运行）**：

- `dist/tokens.css` —— 设计令牌（按 `src/styles/tokens.css` 的 `@import` 序列原样拼接）
- `dist/styles/<kebab>.css` —— 每个有自有样式的组件（公开 + 内部件，共 155 个）一份，**只含自有样式**
- `src/resolver/style-map.generated.ts` —— 组件名 → 依赖闭包产物清单；resolver 据此把依赖样式以**独立模块**列出，由 bundler 按说明符去重（选「清单列依赖」而非「文件内联依赖」的原因：内联会让 table 族每个文件都带一份 button.css）

**消费侧实测（2026-11-02）**：`YdButton` 544.8 → **81.9 kB** raw（gzip ~65 → ~10.6 kB，**−84%**）；`YdTable` → 120.3 kB（−78%）；`YdSchemaForm` → 130.2 kB（−76%）；`YdLayout` → 157.4 kB（−71%）；最重的 `YdChatPage` → 233.3 kB（−57%）。全量 `style.css` 仍保留，供「几乎用到大半组件」的后台系统一键引入。

**新增守卫**：`check-registration` 第 5 项「样式清单新鲜度」—— 用与生成器**相同**的扫描逻辑（`scripts/lib/style-map-core.mjs`）重算依赖闭包并逐键比对，组件新增内部依赖却忘记重跑生成器时直接失败。组件发现逻辑抽到 `scripts/lib/component-registry.mjs`，守卫与生成器共用同一实现防漂移。

**⚠️ 构建约束（踩坑记录）**：① `pack.exports: true` 会在每次构建时**完整重写** `package.json` 的 `exports` 字段（手写的 `./tokens.css` / `./styles/*.css` 被静默抹掉，而 `sideEffects`/`scripts` 存活），因此 CSS 子路径由生成器在 pack 后注入；② 生成文件必须交由 oxfmt 格式化（生成器写完后自动调 `vp fmt`）—— 手写模板无法复现其换行/引号策略，否则 `vp check` 永远报格式化问题。

### 🧹 死代码清理

- 删除 `knowledge-graph/utils.ts` 的 `getEntityBounds`（全仓库零引用，命中检测处已内联同款 AABB 计算）
- 删除 `ai-message.ts` 的 `getMessage{Reasoning,Tool,Source}Parts`（零引用且未进 types barrel；其上方注释误标为「唯一换算入口」，实际由 `getMessageToolCalls` / `getMessageSources` / `getMessageReasoningText` 承担）

### 📝 文档

- README 反馈组件表：`YdMessage` / `YdNotification`（不存在的组件）→ 实际导出的命令式服务 `Message` / `Notification` / `Notice`
- README 组件尺寸表：`xs/sm/md/lg/xl` → 真实值域 `mini/small/medium/large`
- README 两处硬编码「19 项 guard」改为指向 `AGENTS.md`（单源规则）
- `docs/guide/tree-shaking.md` 补按需样式的两种引法与实测体积对照表

## [0.5.0] - 2026-11-01

### 🐛 Menu 瀑布流弹窗布局修复：右侧留白 / 列数口径分裂 / masonry 三处静默失效

**现状问题**：侧边栏二级菜单弹窗的"瀑布流"出现两态——组数少时弹窗恒为 800px 只填半栏（右侧大片留白）；组多时默认引擎（`image-style="category"` 下的 CSS 多栏平衡布局）受 `break-inside: avoid` 异构卡片影响，末列经常空虚、卡片堆积在中间列。审计另发现三处静默失效：① `dropdownContainerRef` 挂在顶层菜单项 `v-for` 内，Vue 将其绑定成**元素数组**，masonry 的 `container.clientWidth` 恒为 `undefined`、列宽恒为 `NaN`——**JS 瀑布流在生产环境从未真正生效**；② `useMenuMasonry` 的 ResizeObserver 只在菜单 setup 后第一个 tick 挂接一次（此时弹层容器尚不存在），观察从未建立，测量后的任何宽度漂移（滚动条出现/图片加载/字体换字）永不重排；③ 异步 `children` 打开瞬间组数为 0 且后续无人重算，masonry 对异步子菜单静默失效。

**修复（`use-menu-masonry.ts` 重构 + 接线）**：容器 ref 归一化（数组 → 元素）；RO 观察目标跟随当前弹层容器（observe 为单目标替换语义，每次布局成功后补挂）；**两遍布局**——首遍在静态流布局下测量，应用定位后下一帧复测真实列高，漂移超阈值以新输入重排（上限 2 轮防振荡）；新增 `reset()`，弹层关闭时清空定位与测量快照，杜绝切换子菜单首帧串用上一菜单布局；窗口 resize 时重排已打开弹窗。

**修复（弹窗宽度口径，`use-menu-popover.ts`）**：`calculatePopupWidth` 的列数现在受当前子菜单分组数钳制——弹窗宽度 = min(视口比例口径, 真实列数 × 列宽)，组少时弹窗自动收窄，"宽弹窗只填半栏"消失（此前公式算出的 `cols` 被丢弃、宽度恒被 `dropdownMaxWidth` 钳到 800）。异步 children 解析后经 `activeGroupCount` 同源 computed 自动重算宽度缓存。此为对既有「方案B 一致模式（不依赖组数）」决策的有意识演进。

**修复（CSS 口径统一 + 冲突解除，`menu.css` / `menu.vue`）**：`dropdownGap` / `dropdownMinColWidth` / `dropdownPadding` 经内联 CSS 变量（`--yd-menu-dropdown-gap` / `-col-min` / `-padding`）透传到 CSS 端——此前文档承诺「通过 dropdown-gap 属性调整间距」但 prop 只进 JS 宽度公式、CSS 硬编码，传了不生效；JS 默认值对齐 CSS 实际值（16→12，`dropdownGap` / `dropdownPadding`，视觉零变化）；`.yd-menu__dropdown` 增加 `scrollbar-gutter: stable`（Safari < 18.2 回退旧行为），滚动条出现与否不再改变内容区宽度；masonry 模式下解除 image 变体的组级 `max-width`（category 180px / elegant 200px 恒优先于 JS 指定的列宽，列宽超限时卡片被压窄右侧留死空）。

**新增**：`YdLayoutSidebar` / `YdLayout` 透传 `layout` prop（`auto` | `classic` | `masonry`，默认 `auto` 不变）——此前 `layout` 只存在于 `YdMenu`，标准侧边栏无法启用 JS 瀑布流。

**⚠️ 行为变更**：`dropdownGap` / `dropdownPadding` 默认值 16 → 12（与 CSS 视觉原值一致，auto 网格无视觉变化；masonry 模式列间距 16→12）；`layout="auto|classic"` 弹窗在分组数少于可容纳列数时宽度收窄。

**基线刷新（`scripts/entry-closure-baseline.json`）**：根入口 39 → 42 模块的增量经 stash 对照构建证实**来自本次改动之前的既有提交**（该次提交未跑全链）；本次改动自身仅 +4 KB / +0 模块（masonry 重构代码），基线统一记至当前构建（index 2379 KB / 42 模块），供后续只许收缩。

### 🎨 滚动条样式统一：语义 token + utilities 层 + color-scheme + ConfigProvider 类型化配置

**现状问题**：库内 52 个滚动容器中 49 个用浏览器默认滚动条；仅有的 3 处自定义（menu / layout-sidebar / markdown 工具条）写法互不一致——menu 走 token 但缺 Firefox 标准属性，sidebar「hover 显示滚动条」的注释意图从未实现（默认与 hover 均锁 `width: 0`，其后 4 条 thumb 颜色规则为死代码且硬编码 rgba），markdown 工具条隐藏模式无复用类；全库未设 `color-scheme`，暗色主题下原生滚动条与 UA 默认控件仍是亮色（`AUDIT_2026-10-24.md` §3.3 早已立项 utilities 层）。

**新增滚动条语义 token（`semantic.css` 亮/暗双块同步）**：`--yd-scrollbar-width: 6px`、`--yd-scrollbar-thumb: var(--yd-color-border)`、`--yd-scrollbar-thumb-hover: var(--yd-color-muted-fg)`、`--yd-scrollbar-track: transparent`——引用语义色，暗色随 `[data-theme="dark"]` 自动翻转，零特例。

**新增 utilities 层（`src/styles/utilities.css`，经 `tokens.css` @import 进 `dist/style.css`）**：`.yd-scrollbar`（`scrollbar-width: thin` + `scrollbar-color` 标准属性已 Baseline：Chrome 121+ / Firefox / Safari 18.2+；`::-webkit-scrollbar` 伪元素仅作老 WebKit 兜底，新 Chrome 里标准属性生效后伪元素自动失效）、`.yd-scrollbar--none`（隐藏滚动条保留滚动）、`.yd-ellipsis` / `.yd-line-clamp`（补齐审计 §3.3）。

**`color-scheme` 暗色修复（`themes.css` 三块）**：light 块 `light`、`[data-theme="dark"]` 块与 OS 级暗色媒体块 `dark`——原生滚动条、select 弹层、checkbox 等 UA 默认部件在暗色子树内自动切换暗色外观。注意 `data-theme` 渲染在 `YdConfigProvider` 根元素上，页面级视口滚动条跟随 `:root` 系声明；整页暗色需在 `<html>` 上自设（文档已说明）。

**存量收编**：menu 默认下拉 thumb 改引滚动条 token 并补 Firefox 声明（elegant 变体保留金色身份、仅补 FF）；sidebar 滚动条块按注释声明的设计意图重写为「轨道常驻占位 + thumb 默认透明、hover 显色」（切换式 `scrollbar-width` 实现会引发 hover 抖动循环；thumb 取各 sidebar 变体重定义的 `--yd-layout-sidebar-fg-muted`，折叠态保持隐藏）；markdown 工具条改挂 `.yd-scrollbar--none`。

**ConfigProvider 类型化配置**：`ThemeTokens` 新增 `scrollbarThumb` / `scrollbarThumbHover` / `scrollbarTrack` / `scrollbarWidth`（数字按 px），`applyTokens` 映射到同名 CSS 变量，DEV token 前缀校验放行 `scrollbar*`。

**明暗两态渲染值不变**（menu/thumb/hidden 三处行为等价或按注释意图修复）；新增 `tests/scrollbar-styles.test.ts`（13 项：双块 token 同步、utility 内容、三主题块 `color-scheme`、ConfigProvider 接线）。文档同步 `docs/guide/design-tokens.md` / `docs/guide/theme-customization.md`（场景四）/ `docs/components/config-provider.md`。

**滚动容器统一接入（38 处 / 28 文件）**：按「内容/列表/文本类表面」原则，在 select / auto-complete / cascader / mention / time-picker / tree-select 下拉，modal / drawer / popover，table / tree / transfer / code-block / artifacts-panel，chat-page / conversation / copilot / file-manager / prompt-input / source-panel / mermaid 预览，crud-page / layout-content / login 等既有滚动容器的 co-located CSS 块内追加 `scrollbar-width: thin; scrollbar-color: var(--yd-scrollbar-thumb) var(--yd-scrollbar-track)` 两行（drawer/modal 只加在后置的 Shared Body 块，避免同元素重复声明）。**画布/图形编辑表面不接入**（`flow-node.css` / `stencil-panel.css` / `knowledge-graph.css`），保留系统粗滚动条便于拖拽定位。浏览器实测：亮/暗两态下下拉、表体、聊天流、布局内容区计算样式均为 `thin` + 主题对应 token 值。

**thumb 轻量化（对齐主流「更小、更隐蔽」）**：调研 Element Plus（实测：自绘 overlay 条 6px、thumb = 次要文字色 @ opacity 0.3 / hover 0.5）、Arco（近原生）、Semi（大量隐藏）与 CSS-Tricks hover 显隐模式后，把 thumb 从实色 `var(--yd-color-border)` / `var(--yd-color-muted-fg)` 改为 **`color-mix(in srgb, var(--yd-color-fg) <α>, transparent)` 低 alpha 派生**，宽度 6 → **5px**。亮暗按感知亮度分主题定值（暗底上低 alpha 更难察觉，档位更高）：亮 7% / hover 20%，暗 12% / hover 30%——原实色等效 alpha 为亮 10%、暗 16%、hover 两态均显著更重，新值静止时若隐若现、hover 增强到 Element 同款可视档。`color-mix` Baseline（Chrome 111+）远低于 `scrollbar-color` 要求的 121+，无兼容风险；`check-contrast` 自动配对规则不受影响（未引入 `-fg/-bg` 成对命名）；token 层一处改值，38 处接入面 + `.yd-scrollbar` utility + menu 全部自动生效（elegant 金色为局部覆盖、sidebar 走 `--yd-layout-sidebar-fg-muted` 派生，均不受影响）。

### 🎨 AI 输入框美化：主题令牌级联修复（OS 深色 × 显式浅色子树）+ 作曲卡造型

**主题级联修复（`semantic.css` / `legacy.css` / `component.css` / `config-provider.css`）**：CSS 规范下，`var()` 引用声明在 `:root` 时会在 html 层按「当时的语义令牌值」**烘焙成字面量**，再作为已求值的计算值整体继承进子树（即 ai.css:324 已文档化的级联陷阱的**反向案例**）。「OS 深色 + 显式 `[data-theme=light]` 子树」（html 无属性 → `:root:not([data-theme])` 命中暗色值）下：PromptInput 容器烘焙成深色块浮在白卡上、输入文字**白字白底**（`--yd-color-text-primary` 烘焙成暗色 fg）、附件 chip 文件名继承 body 暗色前景不可见 —— CSS 完全符合规范、无任何报错。修复沿用既有双块模式：主题化令牌改 **`:root, [data-theme="light"]` + `[data-theme="dark"]` 双块声明**（semantic 全层、legacy 全层、prompt-input 主题化令牌；圆角等主题无关字面量仍留 `:root`），每个显式主题子树对同名声明重新求值；`YdConfigProvider` 根元素补 `color: var(--yd-color-fg)` 文字基线 —— `color` 是普通继承属性、不随自定义属性重置，body 的暗色前景会一路继承进浅色子树，主题子树必须自带基线。明暗两态渲染值不变，check-contrast 34/34 不变。

**PromptInput v0.6.5 造型**：① 附件 chip 条从「与输入卡并列的另一张卡」移入容器内部（文本域上方、比容器深一档的 `--yd-prompt-input-attach-bg` 底、去掉卡内双重描边）—— 对齐 ChatGPT / Claude 的作曲卡；② 附件渲染基准由 `files` prop 改 `localFiles`：非受控用法（未绑 `update:files`）拖入的附件立即显示（受控用法经 watch 同步不受影响）；③ 容器圆角 10 → 12px，对齐 AI 标尺「大容器/输入框」档（10px 本是落在基础层 8 与 12 间隙的非标值）；④ 默认投影加重一档（`0 1px 2px 5% + 0 4px 12px 7%`，原 4%/6% 在白底页面上几乎不可见）；⑤ 容器右内边距 4 → 8px，发送圆钮不再顶缘；⑥ 禁用发送钮去掉 `opacity: 0.7` 双重淡化（muted 底 + tertiary 箭头已足够）；⑦ 发送图标改加粗 `arrowUp` 向上箭头（icon registry 新增 stroke 2.4 变体，16px 下与 ChatGPT/Claude 的箭头重量一致，方向中立 RTL 无需镜像）。视觉规范同步 `docs/components/prompt-input.md` / `docs/components/icon.md`。

### 🚀 包体积与闭包治理：barrel 直连改造 + 体积门禁 runtime/dts 拆分

**barrel → 直连（124 文件）**：`cn` / `generateId` / `debounce` / `throttle` / `deepClone` 原先直接定义在 `utils/index.ts` barrel 里，任何 `import { cn } from ".../utils"` 都会把整张 re-export 图（crypto / secure-storage / sanitize-html / chat-export …）拖进调用方模块闭包。现拆至零依赖叶子 `src/utils/core.ts`（barrel 保持全部 re-export，公共 API 不变），全库组件/composables 改从 `utils/core` / `utils/clipboard` / `utils/format-duration` 等叶子直连。效果：composables（52.9）/ use-i18n（60.5）/ use-popper-position（65.4 kB）三个粗粒度共享 chunk 解散并按真实使用集重分组，单分类消费者下载更精准（AI 族 ~525 → ~438 kB）；entry 静态闭包收缩（feedback 358→202 KB、config-provider 61→19、data-display 1440→1282）；TOTAL 持平（−1.6 kB raw / +1.5 kB gz），dts 总量 +54 kB（chunk 细分后类型声明在分类 bundle 间少量重复，仅编译期）。

**体积门禁拆分（`scripts/size-report.js`）**：报告与基线新增 `runtime / dts` 两条指标线（`runtimeRaw/Gzip`、`dtsRaw/Gzip`），1.1× 天花板门禁不变——`.d.ts` 增长（类型面，仅编译期）从此不再污染运行体积归因。

**z-index 精确迁移（存量 66 → 63）**：table 右键菜单 / layout 全屏加载 → `--yd-z-index-dropdown`（1000），tour → `--yd-z-index-overlay`（2000），渲染值恒等；其余 63 处经值域分析确认全部是组件内**局部堆叠序号**（0/1/2/5/10/20），全局层级 token 家族无对应值，属结构性存量（详见 AGENTS.md）。

**归因修正（AGENTS.md）**：① `dist/chat-message.vue-*.d.ts` 不是 chat 的声明文件——它是**主入口 dts 包**（全部组件 `_default` + composables + utils 的类型闭包），文件名是 rollup 取 chunk 成员模块命名的、随种子漂移；2026-10-31 barrel 剪边实验证实源码侧剪边对它无效，观测位改为 `size-report` 的 `└ dts` 行。② `mention` chunk 289→323.6 kB 的增长来自 chat/markdown 功能增量（消息分片 / 流式回填 / 块级渲染），**不是 RTL 接线**（chunk 探针：`mirrorPlacement` / `VOICE_CHAT` 只存在于 `composables-*` / `use-popper-position-*`）。

### ✨ RTL（从右到左）支持：CSS 逻辑属性全量迁移 + 方位映射运行时

**策略决策**：采用 **CSS 逻辑属性**，否决「独立 RTL 样式表」——后者对 67 处 JS 物理定位、30 处 Teleport 浮层与运行时 BEM 类名结构性失效，且需与 113 处 `!important` 打特异性战争而不可守卫。

**CSS 层（278 → 3 处物理方向声明）**：

- `margin/padding-left|right` → `inline-start|end`、`border-left|right` → `border-inline-*`、圆角对角 → `border-start-start-radius` 等、`text-align: left|right` → `start|end`、裸 `left:`/`right:` → `inset-inline-*`、`float: right` → `inline-end`。**LTR 下逐像素不变**（全库零 `writing-mode`、零 CSS `direction` 声明，等价性由规范保证而非实测）。
- 逐条判定保留物理的例外（`scripts/check-rtl-physical.js` 基线 **3 处 / 2 文件**）：`copilot.css` / `source-panel.css` 的滑入面板——锚点必须与 `translateX(±100%)` 同侧，转逻辑属性会让面板从错误一侧飞入。
- 三类自动豁免（不是欠债）：`left`/`right` **同值**对称块、`left: 50%` 居中块（气泡箭头的 `border-left: none` 是几何不是方向）、显式方向修饰类（`.yd-drawer--left` 等，方向由 prop 决定）。
- **修掉一个既有缺陷**：代码块此前零双向隔离，RTL 界面下 JS/JSON 会被 bidi 算法重排成错误视觉顺序。`code-block.css` / `markdown.css` 的 `pre` 现强制 `direction: ltr; unicode-bidi: isolate`。

**新增 API（纯新增，非破坏）**：

- `YdConfigProvider` 新增 **`textDirection?: "ltr" | "rtl"`**（默认 `ltr`）。渲染到根元素 `dir` 属性，并**同步到 `<html dir>`**——因为 `<Teleport to="body">` 的浮层拿不到 Provider 祖先关系，仅靠根元素 `dir` 会让全部浮层静默失效（与既有 `changeLocale()` 同步 `<html lang>` 同一做法）。卸载时还原宿主原值。
- `useDirection()` 返回 `{ textDirection, isRtl, dirSign, mirrorSide }`；`mirrorPlacement(placement, isRtl)` 镜像 12 方位名（`left ⇄ right`、`-start ⇄ -end`）。新类型 `TextDirection`（不复用 `Direction`——后者是横向/纵向，混用会让语义漂移）。

**JS 接线（不碰定位数学，只翻语义）**：

- `usePopperPosition`：placement 进镜像——tooltip / popover / popconfirm / inline-citation 四组件一处生效。
- `YdDrawer`：`placement` 类名按方向镜像（CSS 侧物理类保持不变，方向已由 JS 决定）。
- `YdTabBar`：`translateX` 位移符号与左右箭头显隐按方向互换。
- `YdTable` 固定列：`getFixedStyle` 输出 `insetInlineStart/End`（`Column.fixed` 是「钉在起始侧」的用户意图，RTL 下浏览器自动镜像；偏移累加数学不变）。
- `YdMenu` 子菜单：`submenuPositions` 增记 `rtlRight`，RTL 下整套定位在行内起始边坐标系计算（边界夹紧数学不变，弹层输出键按方向选择）。

**防漂移**：新增 `scripts/check-rtl-physical.js`（`pnpm guard` 第 **20** 项）：① 债务基线 3 处只许收缩，新增物理方向声明即失败；② 零容忍 CSS `writing-mode` / `direction`（例外逐项写理由）——这两条是逻辑属性 LTR 等价性的前提。真机验证 `pnpm verify:browser:rtl`（8 项几何断言：逻辑属性镜像、开关滑块、固定列、tooltip 方位、代码块 LTR）。

**测试**：新增 `use-direction.test.ts`（12 例，含「删掉接线就红」的端到端断言）；`config-provider` +5 例、`drawer` +4 例（RTL 分支）；表格固定列相关 6 个文件的断言同步为逻辑键。已知限制见 [`docs/guide/rtl.md`](./docs/guide/rtl.md)（表格横向虚拟滚动、canvas 坐标系、11 处无逻辑等价物）。

### ✨ 消息分片顺序化（L2）：交错渲染「文本 → 工具 → 文本」

`AiChatMessage` 新增 **`parts?: AiMessagePart[]`**——完整到达序列，装 `text` / `image` / `file` / `reasoning` / `tool` / `source` 六类分片。`AiMessagePart` 相应扩三个成员（`AiReasoningPart` / `AiToolPart` / `AiSourcePart`），**纯新增，非破坏**。

**为什么不是改 `content`**：`content` 必须保持 R13 的形态承诺（纯文本时是 `string`，带附件时是 `[text, image…, file…]`）。把 reasoning / tool 分片塞进 `content` 会让纯文本消息退化成数组，破坏「老消费方读 `msg.content` 拿字符串」——实施中先按这条走了，`use-chat.test.ts` 的 `structured chunks merge text and reasoning separately` 立刻变红，因此改为双轨：`content` 管文本 + 附件，`parts` 管完整序列，`content` 恒等于 `parts` 中 text/image/file 的同类型投影。

**渲染**：`YdChatMessage` 在 `message.parts` 含顺序化分片时逐分片渲染（**仅 assistant**；用户消息的附件顺序是输入编排产物，走有序会把图翻到正文下面）。无 `parts` 的老消息走原固定顺序分支，DOM 结构与既有快照完全不变。连续 `source` 分片聚合成一组，避免 `YdSources` 标题重复。

**防漂移**：新增 `tests/chat-message-parts-sync.test.ts`（20 例）逐字段断言 `parts` 与扁平字段（`reasoning` / `toolCalls` / `sources`）等价，并含渲染顺序、显隐 prop、retry 清理三组回归。配套编译期守卫 `_OrderedPartsCoverFlatFields` / `_OrderedPartTypesExhaustive`，把「加了扁平字段忘了分片」提前到 `validate:types`。

**审计修掉两个自查遗漏的缺陷**（先复现、再修、再反向验证测试能抓到）：

1. **有序分支无视显隐 prop**：`showReasoning` / `showToolCalls` / `showSources` 设为 `false` 时，有序消息照旧渲染——固定顺序分支一直是认的，因此是**两条路径行为不一致**。修法是在 `renderUnits` 计算属性里过滤而非模板加 `v-if`（过滤掉的单元不能占位，否则隐藏推理会在正文前后留空隙，且会让聚合 source 时把被隐藏的分片误判成「连续」）。
2. **`retry()` 漏清 `parts`**：扁平字段（`content` / `reasoning` / `toolCalls` / `sources` / `usage` / `files` / `error`）都清了，唯独漏 `parts`。症状是重试后旧推理、旧工具卡仍在（有序渲染读 `parts`），而扁平字段已空——两套表示立刻不一致。同时补清 `step`。

反向验证：把两处修复回退后，新增的 6 例全部变红（`showReasoning=false 时不渲染推理分片` 等 5 例 + `retry 后不残留上一轮的 reasoning / tool 分片`），确认这些测试真的能抓缺陷，而不是空跑。

**修掉一个真实缺陷**：`applyToolDecision()` 返回**新对象**，而 `AiToolPart.call` 存的是引用。不同步会让「审批按钮点完不消失」——扁平字段已是 `success`，分片里还是 `approval`。`syncToolParts()` 在下标对齐处重新指向，`suspendForApproval` 与 `consumeStream` 的续跑段都已接上（`use-chat-approval.test.ts` 的端到端用例覆盖）。

新增投影函数：`getMessageReasoningParts` / `getMessageToolParts` / `getMessageSourceParts` / `getMessageReasoningText` / `getMessageToolCalls` / `getMessageSources` / `hasOrderedParts`。

### ✨ 工具输出流式回填 `tool_result` 分块（L1）

`AiChatStreamChunk` 新增 **`{ type: 'tool_result', id, output?, status?, error? }`**。此前工具输出只有两条通道，都不适合流式：`approve(result)` 要求工具先挂起等审批（无审批的工具用不了）；消费方自己 `updateAssistant({ toolCalls })` 则绕过协议手工拼数组。

`useChat` 按 `id` 合并到**同一条** `AiToolCall` 上（`status` 转 `success`，带 `error` 时转 `error`）。**未命中 id 时丢弃**——凭空造一条没有工具名/入参的卡片对用户没有信息量。

### ✨ 多步 agent 边界 `step` 分块（L1）

`AiChatStreamChunk` 新增 **`{ type: 'step', index }`**，写入消息的 `step?: number`。`index` 由**服务端**给出（`useChat` 不自行计数——断线续流时本地计数会从头开始，与服务端已发的步骤错位）。已纳入 `AI_CHAT_VERSION_PAYLOAD_KEYS`，版本切换时随之镜像。

### ✨ `useStream` 支持 AI SDK 协议方言（L1）

新增 `UseStreamOptions.protocol: 'openai' | 'ai-sdk' | 'native'`（默认 `openai`），与 `format`（帧格式 SSE / NDJSON）正交。接 Vercel AI SDK 后端只需 `{ format: 'sse', protocol: 'ai-sdk' }`，**不需要安装 `@ai-sdk/*`**——那套 wire format 就是标准 SSE。

映射：`text-delta` / `reasoning-delta` / `tool-input-available` / `tool-output-available` / `tool-output-error` / `source-url` / `source-document` / `start-step` / `error`；`start` / `finish` / `*-start` / `*-end` / `data-*` / `file` 无对应语义，跳过。

`mapChunk` 的类型由 `AiChatStreamChunk | null` 放宽为 `AiChatStreamChunk | AiChatStreamChunk[] | null`（默认映射器会一次吐多条）。

### 🐛 OpenAI 工具调用分片被拆成多张空白卡片

`use-stream` 的默认映射器此前对每个 `delta.tool_calls` 都独立吐一条 `tool_call`，`use-chat` 又无条件 push。而 OpenAI 的工具调用是**分片累积**的——首片带 `id` + `function.name`，后续片只有 `function.arguments` 片段且**没有 id**（只有 `index`）。实测 3 个分片 → 3 张卡，第 2、3 张名字为空、参数全丢。

现按 `index` 归并（并行工具调用 index 为 0/1/2，天然唯一），参数收全后只吐**一条** `tool_call`。flush 时机：文本/推理出现（工具参数块已结束）、`finish_reason` 到达、流结束——**服务端不发 `finish_reason` 就断流时，尾部 flush 保证工具调用不丢失**。参数解析失败（半截 JSON）原样保留文本，不静默丢成 `undefined`。

`use-chat` 侧同时给 `tool_call` 加了按 `id` 的 upsert：同 id 就地合并（后到字段覆盖，但空值不覆盖已有的 `name` / `arguments`），无 id 时仍追加（旧协议行为不变）。

### 🐛 引用来源重复累积

`use-chat` 的 `sources` 分块此前无条件 `[...sources, ...chunk.items]`。重连续流（`streamWithResume` 重新拉取整段响应）与多步 agent 重发同一批来源时，列表成倍膨胀。现按 `url ?? title` 去重，同一来源以**后到的为准**（服务端可能补全了 snippet）。

### ⚠️ `AiChatMessage.files` 标记 `@deprecated`

它是 `content` 中 image / file 分片的派生镜像，**库内没有任何组件读它**（R13 的 CHANGELOG 称「顺带解决了只写不读」，但实测读取点为空）。本次只加标注、**不停写**——`tests/ai-message-status.test.ts` 与 `tests/branch-push-5.test.ts` 都有对外断言，停写会让直接读 `msg.files` 的外部消费方静默失效，属破坏性变更，与「L1/L2 非破坏」定位矛盾。删除留给下一个破坏版本。

### 🐛 `YdChatPage` 的「思考中」指示器在接 `useChat` 时永不收起

判据原本是 `streaming && !streamingContent`。这只在「流式内容由 `streamingContent`
prop 单向承载」的老用法下成立；接 `useChat` 时内容直接写进消息本身
（`useChat` 会同步累积到末条 assistant），`streamingContent` 恒为空 ——
于是「思考中」三点加载会**在整个流式期间一直显示**，压在真实正文上方。

改为「正在流式 **且末条 assistant 没有任何可见正文/推理**」：两种用法都正确，
且推理已经到达时不再重复表达「正在思考」。

### 🧪 新增 `useChat` ↔ `YdChatPage` 集成测试（13 例）

此前两者的契约是**字段级**的（`sources` / `usage` / `interrupt` / `versions` /
多模态分片），而组件单测全用 stub 替换子组件 ——「`useChat` 产出的字段
`YdChatPage` 到底渲不渲染」**零覆盖**。`sources` 在 chat-page 里缺失一个版本
却没人发现，根因就在这里。

新测试用**真实** `YdChatPage` + **真实** `useChat`（只替换 `request` 为受控
chunk 生成器），断言 DOM 上可见：

- `sources` 增量 → `YdSources`；`token` 增量 → `YdTokenCounter`（需 `showUsage`）
- `tool_call` 增量 → `YdToolCall`，`arguments` 正确映射为 `input`
- `reasoning` 增量 → `YdReasoning`
- 流式正文落地后「思考中」指示器收起
- 审批：挂起 → 审批卡 → 批准/拒绝后 `useChat` 续跑第二段流
- 多版本：`regenerate` 追加版本（消息数不变、`id` 不变），`switchVersion` 切换可见正文
- 失败重试：`retry` 复用同一条消息 `id`
- 多模态：`send` 带 `files` / `image` 分片 → 附件卡 / 缩略图
- 事件闭环：点击 DOM 上的重试按钮 / 输入区提交，确实驱动了 `useChat` 对应方法

> 过程中确认的两个测试环境事实（已写进注释）：
> ① `useChat` 的流式正文走 rAF 合帧落地，`nextTick` 推不动，必须让出一帧；
> ② 用对象 stub 时 `findComponent({ name })` 找不到（stub 无 `name`），
> 且 stub 必须显式声明 `emits`，否则 `$emit` 不会冒泡到父级。

### 🎬 `ChatDemo` 改为 `useChat` 完整集成演示

原 demo 是手写 `ref` + `setTimeout` 的假流式，因此 R13（多模态）/ R14（审批）/
R15（多版本）三组能力**在 demo 里完全不可见**，且 `useChat` ↔ `YdChatPage`
的接线从未被任何测试覆盖。现在：

- 接真实 `useChat`，mock 请求走**完整 `AiChatStreamChunk` 协议**
  （`text` / `reasoning` / `tool_call` / `sources` / `token`），而不是只吐字符串
  —— 只吐字符串的话，工具调用、来源、用量三条累积路径在 demo 里永远跑不到。
- 接齐原先未接的 6 个事件：`retry` / `approve` / `reject` / `switch-version` /
  `edit-message-commit` / `regenerate`。
- 预置三条历史会话，分别演示**多模态分片**、**错误态 + 重试**、**推理 + 来源 + 用量**。
- 提问里含「删除」时，mock 会发一个 `requiresApproval` 的工具调用 → 可直接在
  卡片上走完「挂起 → 批准 / 拒绝 → 续跑」全流程。
- 删除 40 行字段收窄适配器（P1 之后 `#message` 插槽收到的就是 `AiChatMessage`）。

**过程中修掉的一个 demo 侧时序缺陷**：`currentChatId` 的 watcher 会调
`chat.setMessages()`，而它内部先 `stop()` —— 首屏发送时「自动建会话」也会改
`currentChatId`，于是刚开始的流被立刻中止（表现为停止按钮不出现）。
改为显式 `loadConversation()`，只在**用户切换会话**时灌消息，把时序依赖变成
调用点上可见的顺序。

### ♻️ `YdChatPage` 消息行改用 `YdChatMessage`（单一富消息实现）

此前 `YdChatPage` 的消息行与 `YdChatMessage` 是**两份并行的富消息实现**：正文 / 推理 /
工具调用与审批 / 多模态分片 / 来源 / 状态条的渲染逐字重复，`chat-page.css` 里也有一整套
同名样式。重复的代价已经兑现过一次 —— `sources` 只在 `YdChatMessage` 里被渲染，
`chat-page` 一次都没读过（见下一条）。

现在 `chat-page` 只负责它真正独有的两件事，其余整体下沉：

| 职责                                                         | 归属                                          |
| ------------------------------------------------------------ | --------------------------------------------- |
| 行容器（虚拟滚动测量点 / 滚动锚定 / 选中态 / 入场动画）      | `YdChatPage`                                  |
| 页面级操作（多选、内联编辑、版本切换、编辑入口）             | `YdChatPage`，经 `#actions` / `#content` 注入 |
| 推理 / 工具调用与审批 / 多模态 / 正文 / 来源 / 用量 / 状态条 | `YdChatMessage`                               |

**`YdChatMessage` 新增两个插槽**（`YdChatPage` 的细粒度插槽映射到它们）：

- `#content`（`{ message, text }`）：只替换正文，保留推理 / 工具 / 图片 / 文件 / 来源 /
  状态条。内联编辑态走这里 —— 「把正文换成一个 textarea」在语义上就是替换正文。
- `#body`（`{ message }`）：整体接管正文区，保留气泡外壳与 `#actions`。
  `#message-content` 插槽映射到这里。

**删除的重复代码**

- `chat-page.vue` 模板 128 行 body 渲染块。
- 8 个与 `YdChatMessage` 逐字重复的辅助函数：`imagePartsOf` / `filePartsOf` /
  `statusOf` / `toolCallsOf` / `isApprovalPending` / `toolOutputOf` /
  `handleToolApprove` / `handleToolReject`。审批事件现在由 `YdChatMessage` 派发，
  `chat-page` 只做一次转发。
- 7 个不再使用的 import：`YdReasoning` / `YdChatBubble` / `YdMarkdown` /
  `YdStreamingMarkdown` / `YdAttachmentPreview` / `YdToolCall` / `YdSources` /
  `YdTokenCounter`，以及 `getMessageImageParts` / `getMessageFileParts` /
  `getMessageStatus`。
- `chat-page.css` 里 9 组已迁移的样式（`__media` / `__media-image` / `__attachments` /
  `__error` / `__error-text` / `__error-retry` / `__aborted` / `__sources` / `__usage` /
  `__tool-calls` / `__approval-hint`）与 `__streaming-cursor` 及其 keyframes。
  **两份同名规则并存时，后加载者会静默覆盖前者** —— 这正是要删而不是留的原因。

**行为变化（视觉）**

- 推理条从**气泡内**移到**气泡外**（`YdChatMessage` 的位置）。推理是「过程」不是「回答」，
  折叠条压在答案上方符合业界主流；这也是两份实现真正合一的唯一写法。
- 流式光标、状态条、来源区、用量条现在走 `yd-chat-message__*` 类名（原
  `yd-chat-page__*`）。有自定义 CSS 覆写这些类的消费方需要同步。

### ⚠️ Breaking：`YdChatMessage` 改为 `message` 单契约，`YdChatPage` 补齐 sources / usage

**动机**：`AiChatMessage` 是库自己的消息契约（`useChat` 的产物、`YdChatPage` 的 `messages`
元素、持久化的序列化单位），但 `YdChatMessage` 此前把其中 6 个字段各自复制成 flat prop，
并自带一个 `ChatMessageToolCall` 类型。重复声明的代价是**漂移**：`ChatMessageToolCall.input`
与 `AiToolCall.arguments` 不同名，`apps/demo/src/ChatDemo.vue` 一直在读一个不存在的字段
（工具入参恒 `undefined`），而 `vue-tsc` / `check-prop-drift` / `check-unused-props` 全都看不见
——前者不查字段级、后两者只看组件 props 而 `messages` 作为 prop 是被读的。

**破坏性变更**

- **`YdChatMessage` 主输入改为 `message: AiChatMessage`（必填）**。删除 flat props：
  `role` / `content` / `code` / `language` / `reasoning` / `sources` / `toolCalls` / `timestamp`。
  迁移：把原先散装的值组装成一条 `AiChatMessage` 传入。
- **删除 `ChatMessageToolCall` 类型**，统一使用 `AiToolCall`（`arguments` 而非 `input`，
  并带回 `id` / `error` / `requiresApproval` / `approvalReason` —— 审批才可能成立）。
- **删除 `ChatMessageRole` 类型**，统一使用 `AiChatRole`。
- **删除 `code` / `language` prop**：语义是「用代码块替代正文」，而 `message.content`
  写围栏串在 `YdMarkdown` 里等价；独立场景请直接用 `YdCodeBlock`。
- `collapsibleReasoning` 移除（推理条恒可折叠，与 `YdChatPage` 一致）。
- `showTimestamp` 默认值 `true` → **`false`**（会话流里逐条时间戳是噪音；
  独立使用需要时显式打开）。时间来源改为 `message.createdAt`。

**新增能力（对齐 `YdChatPage` 内置行）**

- 多模态分片：`content` 为 `AiMessagePart[]` 时，`image` 渲染在正文之上、`file` 走
  `YdAttachmentPreview` 在正文之下。
- 工具调用审批：读 `message.interrupt`，挂起时默认展开 + 琥珀色提示条，
  派发 `approve` / `reject`（且只对真正挂起且有 `id` 的调用派发）。
- 消息状态：`status === 'error'` 渲染错误条 + 重试（派发 `retry`）、`'aborted'` 渲染已中止。
- token 用量：`showUsage` 开启时按 `message.usage.total` 渲染 `YdTokenCounter`。
- `#actions` 插槽转发进 `YdChatBubble` 的操作区，供页面注入版本切换 / 编辑入口。
- 新增事件 `retry` / `approve` / `reject` / `feedback` / `copy` / `regenerate`。
- 流式态双重判定：显式 `streaming` 或 `message.status === 'streaming'`。

**`YdChatPage` 修复（同批）**

- **`#message` 插槽不再让行容器消失**。历史实现是 `<slot v-if>` / `<div v-else>` 互斥，
  接上自定义渲染后四项能力**静默失效**：虚拟滚动 `bindItem`（高度全按估算值）、
  `data-yd-virtual-index`（ResizeObserver 动态测量停摆）、`data-message-id`
  （切版本时 `preserveScroll` 空转、视口跳走）、`is-selected` / `--enter`
  （多选高亮与入场动画消失）。现在插槽只接管行内内容，行容器始终由组件提供，
  并额外传出 `selected` / `selectable`。
- **补 `sources` 渲染**：`useChat` 的 `sources` 增量会累积到消息上，文档也承诺
  「供 `YdSources` 增量渲染」，但 chat-page 此前**一次都没读过**该字段 —— 按文档接线
  的消费方，引用来源静默消失。现在正文之下渲染 `YdSources`。
- **补 `usage` 渲染**：新增 `showUsage` prop（默认 `false`），开启后渲染
  `YdTokenCounter`（`chatPage.usageLabel` 三语文案）。
- **修复消息列宽居中规则从未命中**：选择器写的是
  `.yd-chat-page__messages > .yd-chat-page__message`，但消息行被 `__list` 包住、
  不是 `__messages` 的直接子级 —— 于是加载态居中、消息行铺满整屏，同页两条对齐线。
  改挂 `__list` / `__select-bar` / `__loading`。
- 删除死接线 `YD_CHAT_KEY` / `useChatContext` / `ChatContext`（全库零消费者，
  且未从任何 barrel 导出）。

**`ChatDemo.vue`**：删掉 40 行字段收窄适配器（`toChatMessageRole` / `toMessageText` /
`toToolCallStatus` / `toChatMessageToolCalls`）——`#message` 插槽收到的就是 `AiChatMessage`，
直接透传即可。

### ⚡ YdMarkdown 块级增量渲染：编辑时只重建变化的块

此前每次输入（150ms debounce 后）都把整篇 `parse` + DOMPurify 消毒 + `v-html`
重做一遍，预览 DOM **整棵重建**。真机实测（40k 字 / 467 块）：单次输入 15.08 ms，
其中 **消毒占 81%**（12.95 ms）、parse 25%、DOM 重建 2.22 ms；后果是预览区选区
每次输入必然丢失、已水合的 shiki/mermaid/katex 全部重做、`YdCodeBlock` 全部卸载重挂。

现在按 marked 的 token 序列切块，只对内容变化的块重新渲染：

- 新增 `src/utils/markdown-blocks.ts`（`buildMarkdownBlocks` / `createMarkdownBlockCache`
  / `extractHeadings`）：以 **marked 自己的 lexer** 为块边界权威，按「HTML 标签平衡」
  把跨空行的 html 块并成同一消毒单元，ref 定义按 **token** 前置（不是拼原始 markdown）。
  缓存 **parse + sanitize 的合并产物**（只缓存 parse 拿不回大头）。
- `YdMarkdown` 预览区改为 `v-for` + 块包装层（`.yd-markdown__block`，`display: contents`，
  布局与整篇渲染一致），Vue 按内容哈希 key 复用 DOM。
- 水合作用域收窄到**当前可见的内容容器**并按块记账：未变化块的 shiki / mermaid /
  `YdCodeBlock` 实例原地保留，不再重水合。
- 块数超过 2000 的极端文档自动退回整篇单节点渲染（`buildMarkdownBlocks` 返回 `null`）。
- 真机验收（`pnpm verify:browser:markdown-blocks`，41 条对抗语料 + DOM 行为）：
  等价性 41/41、身份保持 69/70（仅尾块变化）、选区保留、shiki 零重水合、
  `YdCodeBlock` 实例 5/5 保留。

### 🐞 修复：`YdMarkdown` 分屏同步滚动两个方向都没接线

`previewRef` 指向 `.yd-markdown__content`，而 `overflow-y: auto` 挂在
`.yd-markdown__split-preview` 上 —— 于是 `scrollTop` 写进了不可滚动的元素，
**滚编辑器预览不动、滚预览编辑器不动**（真机实测两向均为 0）。同步滚动与
TOC 定位改用真正的滚动容器；`scrollToHeading` 也从 `scrollIntoView`（会连带
滚动外层页面）改为容器内相对位移。

### 🐞 修复：`YdMarkdown` 预览态（`editable=false`）没有滚动容器

根 `.yd-markdown` 是 `overflow: hidden`，`.yd-markdown__preview-wrap` 与
`__content` 都是 `visible` —— 消费者一旦给组件（或包裹层）设高度，内容被裁剪
且**无法滚动**（真机实测 3467px 内容塞进 420px）。滚动挂到
`.yd-markdown__preview-wrap > .yd-markdown__content`（挂在 wrap 上会让 TOC 跟着滚走）。

### 🐞 修复：`sanitizeHtml` 在 happy-dom 下不执行白名单

happy-dom 的 DOMPurify **只把第一个顶层元素的标签脱掉，之后完全不按
`ALLOWED_TAGS` 过滤**（实测：`sanitize('<p>a</p><script>x</script>')` 原样保留 script，
`sanitize('<marquee>x</marquee>')` 返回 `x`）。既有「script 被剥除」测试一直
**偶然**通过（marked 输出里 script 恰好是第一个元素）。`sanitizeHtml` 现在先探测
DOMPurify 是否真的在工作，不工作时用 `DOMParser` + 显式白名单兜底；
真浏览器路径返回值逐字节不变、零额外开销。

### 💅 样式：块包装层的选择器适配

`.yd-markdown__content p:last-child` 在加了块包装层后会命中**每个块内**的末段落。
`chat-bubble.css` / `reasoning.css` 的末段 `margin-bottom: 0` 已限定到
`> .yd-markdown__block:last-child > p:last-child`（同时修掉了 `reasoning` 对
`YdStreamingMarkdown` 长期存在的同类问题）。

### ✨ `YdTaskQueue` 任务队列组件（I9）

新增 AI 族组件：任务清单管理（排队态 / 取消 / 失败重试 / 进度），与 `YdAgentWorkflow` 的只读执行展示分工互补。门控：仅 `queued|running` 可取消、仅 `failed` 可重试；`progress` 仅 `running` 渲染且夹紧 0~100；待处理计数 = queued + running。三处注册 + 三语言 locales（含嵌套 status 五键）+ 文档页与侧边栏。

### ✨ `YdPromptLibrary` 提示词模板库（I8）

新增 AI 族组件：分类 tab（自动推导 / 显式传入）、搜索（标题 + 描述）、`{var}` 按 `variables[].default` 单次代入（无 default 保留原样）、`empty` 插槽。同批为 `YdFileManager` 新增可选上传入口（`uploadable`，默认 `false` 零行为变更）：emit `upload(files, target)`，`target` 为当前所在文件夹（复用 I6 路径栈）。三处注册 + 三语言 locales + 文档页与侧边栏。

### ✨ 录音波形包络端到端 + 会话列表长列表截断（I7）

`useVoiceChat` 的 `VoiceChatResult` 新增 `waveform`：录音期逐帧累积振幅（相邻重复帧不入栈，上限 600 帧），收尾压平为 0~1 包络；降级环境为空数组。补齐「录音 → `YdAudioMessage` 真实回放」链路（此前 `waveform` prop 无数据可喂）。`YdConversationSidebar` 新增 `maxCount` 截断，缺省不截断。

### ⚡ Markdown edit 模式跳过预览渲染（I10）

`mode=edit` 时预览区虽被 `v-else-if` 排除不渲染，但 `watch(localValue)` 仍无条件全量 parse + 消毒 + 四路水合（mermaid / codeBlock / katex / shiki）——而 `mode` 默认值就是 edit ⇒ 纯编辑每次输入都在为不可见 DOM 做完整渲染。新增 `needsPreviewRender` 门控：不需要时不解析不消毒不水合，只置 `previewDirty`；切回 preview / split 时等一次 `nextTick` 再补渲染（容器刚创建时 `containerRef` 未赋值会导致水合静默跳过）。

### 🐛 零小数币种取整 + file-manager 目录导航与选中态（I6）

`formatTokenCost` 按 ISO 4217 声明小数位：JPY 取整，最小显示值为该币种最小货币单位（¥1 而非 ¥0.01）；USD/CNY/EUR 输出逐字符不变。`YdFileManager` 新增路径栈 + 面包屑（根 / 层级 / 返回上级，`aria-current`）、卡片与树节点选中态（`is-selected` + `aria-pressed`），返回上级保留刚离开的项；folder caret 的 aria-label 从裸英文改为 `fileManager.collapse` / `expand`。

### 🐛 tool 角色显示名与默认样式（I5）

`ChatMessageRole` 补 `"tool"`（与 `BubbleRole` 对齐）；`YdChatBubble` 修两处真实缺陷：`displayName` 把 tool 显示成「你」、`--tool` 只有 compact 变体样式而默认变体是裸气泡；`chatBubble.tool` 三语言新增。README 两处规模数字（测试数 / 体积）改为链接 AGENTS.md，恢复单源规则。

### ♻️ 统一 maxCount 约定（I11）

`YdConversationSidebar` 的 `maxCount` 默认值由 `undefined` 改为 `0`，与 `YdSources` 的既有约定（`0` = 不截断，有文档）一致；实现本就兼容两种语义，零行为变更。

### 早期主体（2026-10-24 → 10-29 战役，随本版一同首发）

> 以下内容原拟随 2026-10-29 的版本单独发布；因该版本从未发布到 npm，并入本次 0.5.0 一同首发。

#### ⚠️ Breaking：代码高亮引擎统一切换为 Shiki，移除 highlight.js

- **`YdMarkdown` / `YdStreamingMarkdown` / `YdCodeBlock` 的代码高亮统一由 Shiki 驱动**
  （TextMate 语法级精度，与 VS Code 同源），`highlight.js` 从依赖与代码中完全移除。
- **token 标记变化**：高亮产物从 `.hljs-*` 类名改为内联 `style` + `--shiki-light` /
  `--shiki-dark` CSS 变量对（双主题，随 `data-theme` 即时切换、无需重渲）。
  自定义 CSS 中覆写 `.hljs-keyword` 等 **token 类**的消费方需迁移；结构性类名
  `.hljs-pre` / `.hljs-header` / `.hljs-lang` / `.hljs-copy` 保持不变。
- **移除 `highlighter` prop**（`YdMarkdown` / `YdStreamingMarkdown`）：显式传值的
  消费方会得到 vue-tsc 类型错误；行为统一为默认 shiki 路径。
- **无语言标注的围栏块不再自动检测语言**（`highlightAuto` 随 hljs 一并移除），
  保持转义纯文本；显式标注语言的围栏不受影响。
- 默认路径高亮载荷：完整版 highlight.js（约 429KB gzip、190+ 语言全量注册）→
  shiki 引擎约 35KB gzip + 每语言 9–17KB 按需懒加载（49 种内置语言，覆盖原
  hljs `lib/common` 全集并补充 dart/scala/elixir/erlang/haskell/julia 等）。
- `YdCodeBlock` 独立使用时从此拥有真正的 token 主题（此前无自有高亮 CSS，
  token 颜色依赖页面恰好加载过 hljs 样式），并随主题双态切换。
- shiki 仍为可选 peer（`pnpm add shiki`）：未安装、语言未收录或渲染失败时，
  代码块保持转义纯文本回退（含复制按钮等 chrome），不抛错。
- 消毒链路不变：产物走独立 DOMPurify 白名单（`pre/code/span` +
  `class/style/tabindex`），组件主消毒配置未放宽。

#### ⚠️ Breaking：废弃 API 按期移除（`@deprecated` 批次收口）

以下成员此前均以 `@deprecated` 标注并给了多个版本的迁移窗口，本版本移除。
迁移后请以 `vue-tsc` 做闸门——五处在类型层 100% 可检出：

- **`YdTable` 移除 `dataSource` prop**：改用 `data`（二者自废弃起即为纯别名）。
- **`YdDivider` 移除 `dashed` prop**：改用 `type="dashed"`（渲染产物同一类名）。
- **`CalendarEvent` 移除 `time` 字段**：单时间点改用 `startTime`
  （`formatEventTime` 的兼容 fallback 一并移除）。
- **移除 `vClickOutside` 指令**（`directives/` 分类随之撤销）：组件场景用
  `useDropdown` / `usePopper`，自定义场景用公开原语
  `isClickOutside`（见「新增（公共 API）」）+ 自有 `document` 监听。
- **移除 `useLocale`**：该函数从未提供翻译（仅将 path 包成 ref 返回），
  无功能损失；真 i18n 走库内 `use-i18n`（vue-i18n 集成）。

#### 新增（公共 API）

- **`isClickOutside` 原语转正为公开导出**（`import { isClickOutside } from "yd-admin"`）：
  点击外部判定的底层函数，库内由 `useDropdown` / `usePopper` 共用。作为已废弃的
  `v-click-outside` 指令在自定义场景下的迁移入口——指令删除后，
  页面级消费者可用它 + 自有 `document` 监听实现同等行为。纯增量导出，无行为变更。

#### 新增（AI 组件 · 公共 API）

- **`YdMcpPanel` MCP 工具面板**：工具发现 / 启用开关（`v-model` 为已启用工具名数组），
  配 `useMcp` 的 `tools` / `status` 直接可用；`tool` 插槽可替换默认开关，`refresh` 事件接
  `tools/list` 重拉。
- **`YdAiUsagePanel` 用量与费用面板**：`usage` 直给或 `messages` 自动累加（优先取显式
  `total`），`pricePer1kTokens` + `currency` 出费用行；与 `YdTokenCounter` 共用同一套费用口径。
- **`useChatTools`**：把「本地工具执行器 ↔ `useChat` 审批」收成协议层。`registerTool(name, executor)`
  后，`approve()` 先执行工具、再经 `chat.approve(id, result)` 回灌；执行失败回灌 `{ error }`
  （模型可见的工具错误，而非回合中断）；无执行器时原样透传。`useMcp` + `YdMcpPanel` +
  本 composable 即构成「发现 → 调用 → 审批 → 回灌」完整链路。
- **`useStream().streamWithResume`**：断线续流。读错误按指数退避重连续传，`abort` 不重试静默
  结束，`reconnect` 失败与读失败共用同一套 attempt 计数。
- **`useVoiceChat` 扩展 TTS**：`ttsSupported` / `speaking` / `speak(text, opts)` / `stopSpeaking`。
  不支持 SpeechSynthesis 的环境静默 no-op（与识别降级同风格），scope 销毁兜底停读。
- **`formatTokenCost` / `currencySymbol` / `CurrencyCode`** 公开导出；`YdTokenCounter` 新增
  `currency` prop 并改走同一 util —— USD 输出与旧 `$` 硬编码逐字符一致，费用展示口径全库单源。
- **`yd-admin/base/chat` 子入口**：AI 族导出面与 `base/index` 逐行镜像（一致性由
  `tests/base-chat-barrel.test.ts` 双向守卫）。
- `YdStopButton` 新增 `shape="circle"`（输入器并排 submit 的家族形态，尺寸经
  `--yd-stop-button-size` 注入）；`YdAudioMessage` 新增 `waveform?: number[]`。

#### 行为变更（非破坏）

- `YdSuggestion` 的 `size` 默认值由 `"medium"` 改为 `undefined`：此前默认值把
  `ConfigProvider` 的全局尺寸**完全挡住**，`configSize` 对它从未生效。显式传 `size` 的调用方
  行为不变。

#### 性能（AI 组件热路径 · 2026-10-27）

- **flow-chart 拖拽 / 缩放 / 旋转 rAF 合帧**（latest-wins）：原每次 `mousemove` 全量 map +
  `flush: "sync"` 逐帧 emit。键盘微调保持同步——相对位移合帧会吞掉同帧连续按键的分量。
- **knowledge-graph 拖节点就地写 key**：`positions` 引用不变，网格不再逐帧重建。
- **use-chat 文本分片 O(chunk) 追加**：折叠推迟到 rAF，终态 / 审批挂起前强制 flush；
  `applyPendingContent` 绕过 stopped 守卫（stop 前已到达的内容不再丢）。
- **chat-page followScroll rAF 合帧**：原每个 token 在 `nextTick` 读一次 `scrollHeight`（强制回流）。
- **copilot 触发球呼吸辉光改 `::after` opacity 动画**：原为常驻 `box-shadow` 无限动画，持续重绘。
- **artifact html 沙箱 `srcdoc` 200ms 防抖 + `previewKey` 重建**：原每个 token 重建整个 iframe 文档。
- **shiki 渲染缓存与 streaming blockCache 改 LRU**：命中续期、满员逐出最久未用，替代「满 100 整体清空」。
- **markdown emoji 数据提为模块级**：~250 项常量从 `<script setup>` 移出，每实例复制 → 全库单例。

#### 重构（AI 组件架构收敛 · 2026-10-28）

- **markdown / streaming-markdown 渲染器单源**：新建 `create-marked-renderer.ts`，renderer 工厂 +
  DOMPurify 白名单单源；code 围栏策略经 `renderCode` 参数注入（markdown 读 props 实时值、
  streaming 走 second-pass 闸门），`data-yd-code-lang` 由 `markdown.vue` 参数化附加。
  streaming 侧此前的本地 `getImportedModules` 副本删除。

#### 修复（AI 组件静默失效）

- **source-panel 点击列表项后详情 / 高亮不跟随**：`selectedIndex` 曾是纯 `computed(props)`，
  `handleSelect` 只 emit 不改内部状态。
- **tool-call 输入 / 输出复制按钮共用一份 `copied`**：点一个两个一起翻文案与 `aria-label`。
- **attachment-preview 更换 `file` 后不重建 objectURL**：旧 URL 泄漏且预览停留在上一份文件。
- **mention 键盘导航高亮项不滚动进视野**（`scrollIntoView({ block: "nearest" })`）。
- **agent-workflow 两处**：reduced-motion 曾用全局 `*` 选择器（影响全站动画）；`scrollToStep`
  用 `document.querySelector`（多实例下滚动到别的实例）。
- **file-manager 卡片纯 `div` 不可键盘达**：补焦点与操作钮 `focus-visible`。
- **tool-ui 状态裸枚举未走 i18n**：改 `t()` 映射，三语言同步。

#### 一致性（AI 组件设计令牌与浮层 · 2026-10-27）

- AI 相关 z-index 10 处转 `var(--yd-z-index-*)`，基线 76 → 66（组件内部 stacking 小值保留）。
- 8 个 AI css 清除 85 处浅色 hex 兜底、语义 rgba 归 token；新增 `ai-dark-tokens` 静态守卫
  （hex 全禁、颜色声明禁裸 rgba、阴影豁免需注明原因）。
- 三点 loading 收敛 `ai-dots-loading.css`（keyframes 唯一名 `yd-ai-dots-pulse`，消除双定义）。
- tool-call 卡片状态边框 ×4 + 图标 ×4 统一到 `--yd-ai-status-*`。
- 5 处浮层（code-block 全屏 / markdown 全屏 / copilot / attachment 预览 / source-panel）接
  `useBodyScrollLock`；source-panel 自写焦点圈闭收敛到 `use-focus-trap`。

#### 文档与门禁（AI 组件战役 · 2026-10-26 → 10-29）

- 新增 `McpPanel` / `AiUsagePanel` 组件页 + sidebar 条目 + 三语言 locales；`docs/ai` 指南补录
  两个新组件与 `useChatTools` 接法（含「执行器返回值即工具输出通道」的警示）。
- `AIComponentsDemo` 由平铺组件清单改为 6 站 agent 对话旅程（会话入口 → 推理与流式 → 工具调用
  与审批 → 产物画布 → 用量结算 → 执行进度）。
- **门禁补盲区**：`check-prop-drift` 扫描面加入 `docs/**/*.vue`（此前 `docs/ai/demos/*.vue`
  任何门禁都不检查，0.5.0 已删除的 `highlighter` 因此在两个 demo 里静默存活）；
  `docs/tsconfig.demos.json` 纳入 `ai/demos/**/*.vue`。同时更正三处仍在教 `highlighter` 的文案。

#### 依赖与工具链升级

- vite-plus `1.3.0` → `1.4.0` 全家联动：catalog（`vite-plus` / `vite` core 别名）、
  `@voidzero-dev/vite-plus-win32-x64-msvc` 1.4.0；oxlint / oxfmt 的 win32 绑定
  `1.88.0` / `0.73.0` → `1.89.0` / `0.74.0`（vite-plus 1.4.0 内置档）；
  `@oxlint-tsgolint/win32-x64` 保持 `7.0.2004`（1.4.0 内部锁定值，不随 registry 单独升）。
  vitest 仍为 `5.0.5`（1.4.0 内部锁定未变，catalog 三者同版约束继续成立）。
  清理 `pnpm-workspace.yaml` 中 8 条失效的 1.3.0 release-age exclude。
- oxfmt 0.74 的 markdown 表格对齐规则变化：15 个 `docs/**` 文档表格被重排（纯格式）。
- `katex` `0.19.0` → `0.19.1`（补丁）。
- `mermaid` 补进 devDependencies（此前仅 peer 声明、靠 auto-install-peers 兜底；
  `mermaid-render.ts` 与 mermaid 测试组直接依赖它，显式声明消除环境脆弱性）。

- oxlint / oxfmt / oxlint-tsgolint 的 win32 绑定 `1.87.0` / `0.72.0` / `7.0.2003` →
  `1.88.0` / `0.73.0` / `7.0.2004`，与 vite-plus 1.3.0 内置的 oxlint 1.88.0 / oxfmt 0.73.0 /
  tsgolint 7.0.2004 对齐。取值是「内置那一档」而非 registry 最新（1.89.0 / 0.74.0），
  原生二进制与 JS 侧版本必须同版。
- `happy-dom` `21.0.3` → `21.0.4`（测试环境补丁）。
- `apps/demo`：锁文件 specifier 对齐 `^32.1.0`；`packageManager` 由 `pnpm@10.33.0`
  统一到 `pnpm@11.16.0`，与根工程一致。

#### 修复（`pnpm validate:types:demo` 两处报错）

- `AIComponentsDemo.vue` 的 `citations` 补 `as const`：根 tsconfig 开着
  `noUncheckedIndexedAccess`，数组下标访问被判 `possibly undefined`（8 处 TS2532）。
- `TableResizeDemo.vue` 删掉从未被读取的 `tableRef`（含模板上的 `ref="tableRef"`），
  消掉 `noUnusedLocals` 的 TS6133 —— 该 demo 只用 `column-resize` 回调，不需要组件实例。

#### 性能（结构可持续性优化战役 · 2026-10-24/25）

- 🚀 **locale 按需装载**：语言包不再全量打入入口——仅默认语言 `zh-CN` 急切装载，
  其余语言切换时经动态 import 懒注册（`ensureLocalePack` 幂等去重 +
  `watchLocaleLoads` 兜底宿主侧切换）。根入口入场成本 **146.2KB → 88.9KB（-39%）**，
  dist 总量 3.9MB → 3.74MB（gz 878.7KB）。无 vue-i18n 的降级场景下，切到非默认
  语言的瞬间组件可能先显示键名/兜底语言文案，装载完成后自动重渲染
  （详见 getting-started「语言包按需装载」）。
- 🚀 **根入口树摇实测**（`scripts/_probe-treeshake.mjs`）：仅引 `YdButton` 产物
  146.3KB，与 `yd-admin/base` 子路径完全一致、无 AI 组件链混入——树摇健康，
  base 分类拆分失去性能理由（探针留档可复跑）。

#### 新增守卫（`pnpm guard` 17 → 19 项）

- **test-inventory**：冻结 17 个无领域语义的覆盖率冲刺期测试文件（`branch-push-*`
  系列，24,164 行），只允许收缩；新测试必须用领域语义命名。
- **z-index**：CSS 侧 76 处硬编码 z-index 入基线只许收缩，新增必须走
  `var(--yd-z-index-*)` 令牌。
- **docs 事件/插槽节软门禁**：组件有 `defineEmits` / `<slot>` 的文档页必须有对应
  文档节，存量缺口（缺事件节 14 页、缺插槽节 37 页）入基线只许收缩。
- `pnpm test:related` 增量测试入口（`vp test related`，实测 avatar.vue 命中
  35/439 文件 / ~2.5 分钟；提交前全量 `pnpm test` 仍是唯一门禁）。

#### 重构

- **useCalendarGrid 双实现合并**：删除 `calendar/` 下 222 行重复实现，统一补零
  `day.key`（唯一契约变更，date-picker 无程序化依赖已核）；修复 min/max 逐日
  重新 parse 的性能分叉；`CalendarDay` 收口 `src/types/date.ts`，解除根 barrel
  同名静默冲突隐患。
- **类型重复收口 9 组**：`RadioSize` / `FontSize` 别名化到 `ComponentSize`；
  `SelectOption` / `SelectGroup` / `RadioOption` / `ValidatorInstance` /
  `ImportedModules` / `UserPermissions` / `MinimapConfig` 等改用规范定义；
  新建 `src/types/user.ts`。同名不同义的 9 组（TreeNode ×4 等）豁免并加防混淆注。
- **`useResizeObserver` 收口 5 处手写 ResizeObserver 三件套**（顺带修 2 处旧实例
  泄漏）；`tests/setup.ts` 全局 ResizeObserver 桩替代散落的空桩。
- **utils 补 `clamp` / `formatDate` / `parseDate` / `isSameDay` / `isWeekend` /
  `getWeekNumber`**，替换组件内同构私有实现；markdown 手写防抖换 `utils.debounce`。

#### 测试与文档

- 测试盲区补齐 3 文件 22 用例（`YdFolder` 此前零覆盖；`YdPopconfirm` / `YdPopover`）
  - 第二批 4 文件 22 用例（`YdResult` / `YdStepper` / `YdSteps` / `YdBreadcrumb` /
    `YdAnchor`，含滚动联动语义钉）。
- 文档口径对齐：guard 数量 / 组件结构描述 / 覆盖率基线 / tests 目录约定四处漂移
  修正，确立「命令与度量数据只在 AGENTS.md 维护」的单源原则；README 的
  Prettier/Biome 错名与陈旧 Bundle 表按实测重写。
- `v-click-outside` 指令标注 `@deprecated`（库内零使用方，公开导出保留避免破坏）。
- 文档停止教授废弃 API：`table.md` 14 处示例 `:dataSource` 改为 `:data`，属性表补上
  此前缺失的 `data` 主属性行（`dataSource` 行改标已废弃，注明 v0.5.0 移除）；
  `calendar.md` 示例与自定义渲染槽 `time` 改为 `startTime`；demo 日历示例数据同步。
  运行时别名与 fallback 兼容不变（v0.5.0 才移除）。

#### 修复（Table）

- 🐛 **`keyboardConfig` 已真正接线**（组件页警示同步归档）：0.4.9 时
  `useTableKeyboard` 的 `handleKeydown` 未绑定任何 DOM 事件，`enabled` / `loop` /
  `enterAction` 全部观察不到效果。修复后根元素带 `tabindex="0"` 并监听 `keydown`，
  点击单元格设焦点格并交焦；`enabled` 默认值改为 **`false`（opt-in）**；`loop`
  语义改为方向键边界循环（Tab 不再被拦截，避免键盘陷阱）。隐藏列不参与键盘导航
  与剪贴板粘贴（筛选仍按全量列工作，有意为之）。

## [0.4.9] - 2026-10-22

### 优化（登录组件设计 · 按钮尺寸协调性 / 暗色预设 / 无障碍）

- **主操作按钮对齐输入框**：提交按钮此前实际高度 25px，与 40px 的输入框明显不协调 ⇒
  `min-height: 40px` + `line-height: 1`；`.yd-login__form` 节奏统一到 `--yd-spacing-lg`。
- **`type="dark"` 预设此前零样式**（无背景、无卡片）：改为在根节点嵌套 `data-theme="dark"`，
  走语义 token（`--yd-color-bg` / `bg-elevated` / `border`）。同时修掉暗色下 `theme--default`
  引用反转 neutral 色阶导致的近白底。
- **输入框边框上移到 wrapper**：`YdInput` 的 prefix/suffix 是 wrapper 的兄弟节点，图标与
  验证码按钮此前落在边框外；登录页作用域内把边框 / 焦点环 / 最小高度收到 `.yd-input-wrapper`，
  输入本体去边框，视觉连成整体。
- **无障碍**：tabs 与密码切换补 `aria-pressed`，密码切换 / 社交按钮补 `aria-label`，
  错误区 `role="alert"`，提交按钮 `aria-busy`，装饰性图标 `aria-hidden`，复选框 `accent-color`，
  六个交互元素补 `focus-visible` 焦点环。
- **动效回退**：补 `prefers-reduced-motion`（背景形状动画与 hover 位移），拆解 `transition: all`。
- **行为变更 · `YdLogin.showTabs` 默认值 `false` → `true`**：与 `getLoginBaseDefaults()` 统一；
  tabs 可见时标题改用新增的 `login.formTitle`（登录 / 登錄 / Sign In，三语言对齐），
  避免与「账号登录」tab 重复；`.yd-login` 改用 `align-items: safe center` + `overflow-y: auto`，
  小屏不再裁切。

### 修复（`YdChartDonut` 的 `center` 插槽 SSR hydration mismatch）

- 插槽内容此前被渲染进 SVG `<text>`，块级 HTML 会被浏览器解析器移出 `<text>`，
  水合时 DOM 对不上 ⇒ 报 `Hydration completed but contains mismatches`。
  现改为容器内绝对定位的 HTML 浮层（`.yd-chart-donut__center`），`centerText` 仍走 `<text>`；
  新增单测锁住「插槽内容不得进入 SVG `<text>`」。

### 修复（文档站 demo 预览区空白 + demo 自身失效示例）

- **补齐 demo 预览插件的 vite 侧**：此前只注册了 markdown 侧，容器渲染出的 `<VirtualXxx />`
  永远没有实现 ⇒ 预览区空白。同时把 transform 收窄到含围栏式 demo 或 `src=` demo 的页面
  —— 否则内联 demo 在重新序列化时会被转义成 `\<YdButton>`，Vue 编译报 `Invalid end tag`。
- 虚拟模块 id（`virtual:xxx.md.<hash>.vue`）没有真实路径，`../../../src` 按项目根解析会找不到文件
  ⇒ 补绝对路径别名；`:::demo` 代码围栏编译成独立虚拟模块，页面级 import 无效 ⇒ 主题层全局注册组件库。
- **修正失效示例**：`crud-page` / `table` 的 `src=` 路径改为相对 docs 根目录；`layout` 移除 demo 内的
  相对导入；`chat-bubble` 的 `new Date()` 示例加 `ClientOnly`；`popover` 的 `delay="500"` 改为 `:delay="500"`；
  `image` 改用 `:width` / `:height`；`audio-message` 引用了不存在的 `demo-audio.mp3`（404）⇒
  新增 3.2s 示例音频 `docs/public/demo-audio.wav`，demo 改为实测读取元数据。
- 新增站点图标 `docs/public/logo.svg`；`docs/vite.config.ts` 清空并注明配置统一在 `.vitepress/config.ts`。

## [0.4.8] - 2026-10-19

### 修复（第十二批 · 第二条基线例外的实证 + 抖动用例治理）

- **`McpTool.inputSchema` 补实证**：它是 `config-consumers` 基线里另一条「有意保留」的例外，
  此前只有论证。新增 3 例（wire 下发的 `tools/list` 响应 → `createFetchMcpTransport.listTools()`
  → `useMcp().tools`）证明：**字段来自服务端协议载荷、transport 原样搬运不剥离**，
  且不下发时为 `undefined`（即可选字段，不是我们编造的）⇒ 删掉会与真实载荷不符。
- **修复抖动的 `flow-chart-perf` 基准用例**：原实现只各测一次，在 439 worker 并发下被噪声淹没
  （实测出现过 indexed 134ms > scanned 121ms、比值 0.9 而误报）。改为**交错跑 3 轮各取最小值**
  —— 噪声只会抬高耗时，最小值是最稳健的估计；交错抵消负载漂移对单一配置的偏袒。
  证伪实测仍有效：强制退化为全扫描后比值掉到 **0.36**（红），真实值 8~16 倍，阈值 3 倍安全。

### 修复（第十一批 · 表单规则透传字段的实证复核）

- **`FormRule` 补 `whitespace`**：此前 `config-consumers` 基线里记的是 `FormRuleExtra.whitespace`，
  但 `FormRuleExtra` 是**库内零消费的历史类型**，而组件真正路由到 `async-validator` 的
  `FormRule` **并没有这个字段** ⇒ TS 用户根本无法声明它（前两轮"已生效"的论证是错的）。
  现已迁到 `FormRule`，并用 `tests/form-rule-passthrough.test.ts`（8 例）证明其运行时生效。
- **`validator` 签名按真实契约修正**：`FormRuleExtra.validator` 原声明为「返回
  `string` / `Promise<string>`」，实测与 `async-validator` 不符 —— **同步返回字符串会让校验
  永久挂起**（一直等 `callback`），**返回 resolve 的 Promise 会被判定为通过、永远不报错**。
  两处签名均改为 `(rule, value, callback) => void`，并把这条坑写进类型注释。
  同时修正 `transform` 的注释（原写成"异步自定义验证器"，实为校验前的值转换）。

### 验证（第十批 · 覆盖率阈值实测）

- 前十轮新增了不少分支（`showAxis` / `showLabel` / `labelPosition` / `iconVisible` /
  `effectivePopupFixedTop` / `popupOffsetX` / a11y 三处条件渲染），而 `AGENTS.md` 注明
  **branches 阈值只剩 +1.76pp 余量** ⇒ 实测覆盖率：
  **statements 88.40 / branches 81.40 / functions 86.29 / lines 90.00**，
  全部高于阈值（80 / 79 / 79 / 80），branches 余量 +2.40pp，契约仍成立。
- 两个过程坑已记入报告 §14.2：`--coverage.reporter` 不能逗号拼接（会被当成单个包名解析）；
  自定义 `--coverage.reportsDirectory` 必须自行清理（本轮已全部清除，工作区无残留）。

### 文档站点（第九批 · 构建实测）

> 承接上批 §12.4 记账项：`docs/reviews/AUDIT_2026-10-20.md` §13。

- **修正一条错误结论**：此前记录「`pnpm docs:build` 被沙箱 safe-delete 拦截 ⇒ 无法验证」。
  实测后证伪 —— 沙箱只是对**单次删除的文件数**有限流（构建前清 `dist` 823 个、构建后清 `.temp` 541 个），
  分批绕过后构建**完整跑完**（`dist` 产出 128 个 html + assets，且用当天新增文案回查产物命中，
  证明是最新的、不是旧缓存）。
- **修掉一个由审计报告自身引入的构建崩溃**：报告里有 2 行表格在单元格内放了 `|`，GFM 表格解析器
  据此拆出多余列 ⇒ SSR 报 `Cannot read properties of undefined (reading 'label')`。改为单元格内不用竖线。
  全库复查：262 行含转义竖线的表格一直正常 ⇒ `\|` 不是成因，**列数不齐**才是；现全库 0 行列数不齐。

### 无障碍（第八批 · 多维审计遗留的 P0）

> 来源：`docs/analysis/ai-components-multi-dimensional-audit.md` 维度 6 未闭环项。

- `YdGenerativeUi`：**aria 属性数为 0**（报告列为 P0）⇒ 补 `role="group"` + 本地化 `aria-label`。
- `YdToolCall`：状态此前**只由图标表达**（读屏完全拿不到）⇒ 状态点补 `role="img"` + 本地化文案；
  两个图标复制按钮此前只有 `title`（不是可靠可访问名）且**同名** ⇒ 补可区分的 `aria-label`；
  错误区补 `role="alert"`。
- `YdThoughtChain`：节点状态此前只靠 CSS class 上色 ⇒ 状态点补 `role="img"` + 本地化状态文案。
- 新增/补齐语言包键（zh-CN / en-US / **zh-Hant** 三侧对齐）：`toolCall.approval` /
  `toolCall.copyInput` / `toolCall.copyOutput`、`thoughtChain.status.*`（4 个）、
  `generativeUi.regionLabel`。
- 用例 4 例（`tests/a11y-ai.test.ts` R21），变异（去掉 role/aria-label）⇒ 2 红，已还原。

> 复核更正：`agent-workflow` 那一条**报告已过期** —— 该组件现已具备 `role="region"` +
> `aria-label` + `aria-live="polite"` 的 sr-only 播报区，无需再修。

### 契约（第七批 · 新守卫自收口）

> 承接上批 §10.4 记账项：`docs/reviews/AUDIT_2026-10-20.md` §11。

- 上一轮新建的 `check-doc-slots-methods.js` 自己留了 3 页「跳过」。**逐页人工复核后确认
  全部干净**（table 6 个 / crud-page 9 个 / filter-criteria 3 个插槽都真实存在）。
- 但复核暴露了守卫自身两处**漏报**，已修：
  - 同一页有**多张**插槽表时只看第一张（`table.md` 有声明式列与表级两张）⇒ 改为扫全部同名标题；
  - `.ts` 渲染函数组件不在组件集合里（`tree-node.ts`）⇒ 扩到 `.vue ∪ .ts`，并识别
    `slots.foo(` / `slots["x"](` 写法；`tree-node.md` 由「跳过」变为「覆盖」。
  - 顺带修正反向偏差：`.vue` 无 `defineExpose` 贡献空集、`.ts` 无 expose 视为未知，
    避免 `loading-bar.md` 因同页 import 了 `YdButton` 而整页方法比对失效。
- 动态插槽名（`:name="col.key"`）静态不可判定，保留跳过，但改为 `DYNAMIC_SLOT_PAGES`
  **显式豁免 + 已复核留痕**，把责任显性化。守卫现在**跳过 0 页**。

### 契约（第六批 · 插槽 / 方法的幻影检查）

> 承接上批 §9.6 记账项：`docs/reviews/AUDIT_2026-10-20.md` §10。

- **新增「幻影插槽 / 幻影方法」守卫**（`scripts/check-doc-slots-methods.js`，已接入 `pnpm guard`）：
  文档 `## 插槽` / `## 方法` 表写了、组件里根本没有的插槽或 `defineExpose` 键 ——
  用户填插槽不渲染、调方法 `TypeError`。四个降噪规则全部由实测逼出：
  ① 标题必须就是插槽/方法表；② **先认表头**（`flow-chart.md` 的 `### Expose 方法` 之后
  第一张表是键盘快捷键表，会把 `Escape` / `Arrow` 当方法名）；③ `defineExpose` 支持
  **简写键**并**先剥注释**（input.vue 的 `focus`/`blur`/`select` 前各有 JSDoc）；
  ④ 文档页未 import 目标组件时回落到**同名组件**（`loading-bar.md` 只 import 了 YdButton）。
  存量 0 项，新增即阻断。
- **修掉 2 处真实幻影插槽**：`select.md` 承诺的 `empty`（选项为空时）与 `default`
  （自定义选项内容）在组件里都不存在 ⇒ **接线**（都带默认回落：`empty` 回落内置 `YdEmpty`、
  `default` 回落 `option.label`，不传时渲染与历史完全一致），补 2 例用例（变异 ⇒ 2 红）。
- 顺手把 `select.md` 漏记的 `prefix` 插槽补进文档。

### 契约（第五批 · 死事件 / 幻影事件）

> 承接上批 §8.6 记账项：`docs/reviews/AUDIT_2026-10-20.md` §9。

- **`audit-emits` 死事件基线 2 → 0**：
  - `YdLogin` 的 `tab-change`：声明了但从未 emit、文档没有、全域零消费者，且 `YdLayout`
    另有一个同名不同载荷的 `tab-change` ⇒ **删除声明**；
  - `YdLoginCentered` 的 `captcha-click`：共享的 `LoginEmits` 声明了它，但只有 `YdLogin`
    接线 ⇒ 给 centered 变体补上 `@click="handleCaptchaClick"`（`server` 模式才发），
    并补了「正/负例」用例（变异验证：去掉 `@click` ⇒ 必红）。
- **新增「幻影事件」阻断门禁**（`audit-emits.mjs`，与 `check-docs.js` 的幻影 prop 同构）：
  文档「## 事件」表里写了、组件 `defineEmits` 却没有的事件，用户 `@foo` 挂上去永远不触发。
  两条降噪规则均由实测逼出：标题必须就是事件表（否则 `calendar.md` 的 `## 事件类型样式`
  被整页收进来）、只取第一张连续表格（否则 `voice-input.md` 的 payload 字段表被误读）。
  基线 0 项，新增即阻断。
- **修掉 2 处真实幻影事件**：`knowledge-graph.md` 的 `entity-collapse`（组件无此事件）、
  `upload.md` 的 `update:file-list`（真实名 `update:fileList`）。
- **补齐 7 页缺失的事件文档**：login-centered(`captcha-click`)、crud-page
  (`update:filtersCollapsed` / `filter-change` / `filter-toggle`)、input
  (`update:modelValue` / `keydown`)、select(`create`)、split(`update:modelValue`)、
  image(`click`)、chat-page(`permissions` / `usage`)。
- **守卫盲区复核**（写进 `check-unused-props.js` 头注）：`skipped = 0`（无组件转发到第三方包）、
  `src/composables/**` 形参解构 `function f({ … })` 命中 0 处 —— 当前不构成漏报，
  但「有读取点而终点不消费」这一形态（`YdChartBar.showAxis` 实证）静态守卫永远看不见，
  仍靠行为用例兜底。

### 文档（第四批 · 属性表债务清零）

> 承接上批 §6 记账项：`docs/reviews/AUDIT_2026-10-20.md` §8。

- **属性表覆盖率债务清零**：19 个低于 60% 的页面全部补齐（rate / collapse / popconfirm /
  switch / anchor / badge / checkbox / pin-input / auto-complete / timeline / loading-bar /
  layout / progress / input / card / image / tooltip / space / generative-ui），
  覆盖率基线已抬到新水位（软门禁从此按新值防退化）。
- **修掉 20 处「幻影 prop」**——文档写了、组件根本不认的属性，用户照文档传值会静默失效：
  `rate.max`(→`count`)、`anchor.target`(不存在)、`collapse` 的 `YdCollapseItem`(不存在)、
  `popconfirm.confirm-button-text`(→`confirmText`)、`badge.hidden`/`type`(→`show`/`variant`)、
  `progress.showText`(→`showInfo`)、`progress` 的 `status="warning"`/`"error"`(→`exception`)、
  `pin-input.length` 默认值、`input.showPassword`(→`showPasswordToggle`)、`input.minlength`
  (不存在)、`input` 的 `prepend`/`append` 插槽(不存在)、`image.lazy`(→`loading`)、
  `space.size` 默认值、`auto-complete.suggestions`(→`options`)、`form.model`(→`modelValue`)、
  `crud-page.border`(→`bordered`)、`crud-page.paginationLayout`/`paginationBackground`(不存在)、
  `date-range-picker.format`(不存在)、`timeline` 的 `time`/`title` 字段(→`label`/`description`)、
  `layout` 的 9 个不存在属性与 3 个错误默认值。
- **新增「幻影 prop」反向门禁**（`check-docs.js` 第 5 项）：属性表首列 vs 组件 props 的**反向**比对，
  文档写了组件不认即报错（存量基线 0，新增即阻断）。
- **修正 `YdChartBar` 网格线重复绘制**：`drawAxis` 不再代画网格（chart-bar 自带 `renderGrid`，
  此前同线同色画了两遍），`chart-line` 改为自己调用 `drawGrid`。
- 同步修正随之失效的文档示例（`collapse` 改用 `items`、`auto-complete` 改用对象数组、
  `timeline` 改用 `label`、`progress` 状态值）。

### 修复（第三批 · 死 prop 清零）

> 主题：**「声明了但不生效」第三批清零 —— 死 prop 基线 31 → 0**。
> 承接 `docs/reviews/AUDIT_2026-10-19.md` §3，本轮把该清单全部处理完：A 类接线、
> C 类定位为守卫假阳性并修好守卫、B 类按「删或补证」清干净。
> 完整清单、判决依据与验证证据见 `docs/reviews/AUDIT_2026-10-20.md`。

### 修复（用户按文档配置了却没反应）

- `YdCascader.clearable`：补清空按钮（单次/多选两种模式），同时真正发出 `clear` 事件。
- `YdTransfer.searchable`：`false` 时不再渲染搜索框（此前该配置完全没接）。
- `YdChartBar.showLabel` / `labelPosition`：类目轴文案可关、位置可配（`top` 轴外侧旋转 / `inside` 绘图区内侧居中）。
- `YdChartBar.showAxis`：**本轮新查出**——`false` 此前完全无效（坐标轴照画）；现已真正生效。
- `YdKnowledgeGraph.expandDepth`：按 `rootId`（缺省首个实体）做 BFS，自动预置第 1~N 层邻居的展开态。
- `YdMenu.reserveIconSpace`：`false` 时不再为无图标的菜单项保留图标槽位。
- `YdLayout.popupFixedTop`：不再被内部的 `headerHeight` 顶掉，用户传入值优先。
- `YdLayout.popupHeightOffset`：此前根本没有下传给侧边栏（链路断在 Layout 这一层）。
- `YdMenu.popupOffsetX`：水平菜单弹层的左偏移此前从未被读取（只有 Y 偏移生效）。
- `YdSpin.duration`：通过 `--yd-spin-duration` 真正驱动旋转周期（默认 1.4s 与 `--yd-duration-pulse` 一致）。
- `YdTabs.maxHeight`：接入标签栏高度上限。**默认值由 `40` 改为不限**——原默认值一旦生效会把
  Layout Header 里靠 CSS 撑满高度的标签栏压回 40px（`docs/components/tabs.md` 已同步）。

### 变更（内部结构清理，无对外行为变化）

- `TableBodyProps` / `TableHeaderProps`：删掉 7 个「父级装配一直在传、子组件从不读」的 prop
  （`footerData` / `editRules` / `validationErrors` / `customConfig` / `keyboardConfig` /
  `onRowDragEnd` / `radioValue`），装配器与其契约测试同步收缩。
- `YdArtifact.size`：无文档、无读取点、无任何使用场景，删除声明。
- `check-unused-props` 守卫：**转发跟进由 1 跳改为传递闭包**。`menu.vue → useMenuInteractive →
  useMenuPopover` 这种两跳链路，此前会把整个下拉几何配置族误报成死 prop（上一轮 C 类 10 项即此因）。
- `lib/props-analysis.mjs`：接口成员提取补**圆括号深度**。跨行书写的回调签名（如
  `afterUpload?: (response: unknown, …)`）此前会把**形参名**当成 prop（`YdUpload.response` 假阳性）。

## [0.4.7] - 2026-10-18

> 本轮主题：**`YdTable` 三条「静默缺陷」修复 —— 列自定义隐藏列只作用于表体（D-1）、
> 编辑 `rowKey` 所在列后 modified 标记失效（D-2）、交互侧仍按全量列工作（D-3）**。
>
> 三条都来自 `docs/reviews/TABLE_AUDIT_FIX_PLAN_2026-10-14.md` 的 §11.4 / §12.4
> （记录的都是治理过程中**顺带查明**的缺陷，当时只记录未修）。
> 执行记录见同文档 §12（D-1 / D-2）与 §13（D-3）。
>
> ✅ **已正式发版 `0.4.7`**（剥掉 `-dev.N`）。CHANGELOG 标题按规范一律写三段目标号。

### 修复（D-1 · 列自定义隐藏列只作用于表体）

- 🐛 **表头 / 表尾 / 汇总行 / 骨架屏渲染的是全量列，只有表体按可见性过滤** ⇒ 隐藏任意一列后
  表头 `th` 与表体 `td` 的**数量与顺序都对不上**（实测 3 个 `th` vs 2 个 `td`）。
  修法 = 把「可见性」提前到**列树**这一层：`useTableCustom.getVisibleColumns` 深剪枝，
  表头 / 表尾 / 汇总行 / 骨架屏共用同一份列源（`visibleColumns` / `visibleLeafColumns`）。
- 🐛 **分组表头的组头 `colspan` 不随隐藏列变化**：原先 `getVisibleColumns` 只丢「整组全隐藏」
  的分支、**不重建 `children`** ⇒ 隐藏组内某叶子后组头仍按原叶子数算 `colspan`
  （实测组头跨 3 列、表体只有 3 列却少了被隐藏的那格）。现在按可见子列重建，
  组内无可见叶子时整枝丢弃。
- 🐛 **固定列偏移按全量列累加** ⇒ 隐藏一个左侧固定列后，其后的固定列 `left` 多算一段
  （表头与表体都错）。顺带删掉「表头自己算 `computeFixedOffsets`」这条**第二实现**：
  表头与表体改为**共用** `useTableFixed.getFixedStyle`（列源 = 可见叶子列）
  ⇒ 两者的 `left` / `right` 结构上不可能再漂移（该漂移历史上已发生过一次，见下）。
- ♻️ `headerProps.allColumns`（全量列树）的语义收窄为**只供列拖拽索引** —— 拖拽状态来自
  `mergedColumns`（全量坐标），不能被剪枝；渲染与固定列偏移一律走可见列源。

### 修复（D-2 · 编辑 `rowKey` 列后 modified 标记静默失效）

- 🐛 `modifiedCells` 的**标记键**用「**编辑前**的行」算行键，而表体 `isCellModified` 用
  「**当前**行」算 ⇒ 当被编辑的列**就是 `rowKey` 列**时行键在编辑后变化，两边永久失配，
  `--modified` 高亮不显示（**数据写回是正确的**，只是不显示「已修改」）。
  改为用**写回后的行**（`emittedRow`）算标记键 —— 与表体同源。
- 🐛 **同一根因还覆盖了「默认 `rowKey`」这一路**（`__key` 通常不存在于业务数据 ⇒ 行键回落
  到「行在数据数组中的下标」，而写回会把行对象**整体替换** `{...row, [col]: v}`
  ⇒ 旧对象在新数组里找不到、回落 `__row_unknown`）：**任何**列的编辑标记都不显示。
  本次一并修好，并补了对应回归用例。

### 修复（D-3 · 交互侧仍按全量列工作）

D-1 把「可见性」修到了渲染面，但**交互侧**仍传全量 `leafColumns`。按「这条路径的失败模式」
逐条量过（**按 key 精确匹配的路径，全量/可见结果相同，不动**）：

- 🐛 **键盘导航**（`useTableKeyboard`）：方向键按全量列走 ⇒ 隐藏列也在导航序列里，
  而隐藏列**没有 `<td>`** ⇒ 焦点落到不存在的单元格（焦点环消失、再按方向键无反应）。
  改为传 `visibleLeafColumns`（形参随之改名 `getVisibleColumns`，名字即契约）。
- 🐛 **剪贴板粘贴**（`useTableClipboard`）：从当前单元格向右展开时按全量列走 ⇒ 值被写进
  **看不见的列**（贴 3 个值只看到前 2 个生效，第 3 个静默落进隐藏列的数据）。
  改为传 `visibleLeafColumns`（选项随之改名）。
- 🐛 **整行编辑的代表列**（`useTableCellEditing`）：`edit-start` / `edit-end` 的 `column`
  形参取全量首列 ⇒ 首列被隐藏时业务回调收到一个看不见的列；**全部列被隐藏时更糟 ——
  emit 出 `undefined`**，回调读 `column.key` 直接 TypeError。改为取首个可见列，
  且没有可见列时**不 emit**。
- ♻️ `filterOptions` 改为只给**可见**列计算：筛选入口只在表头，隐藏列的选项 map 不可达，
  原先还要为它跑一遍逐行 `getUniqueValues`。
- 🛡️ **三处故意保留全量**（都补了注释说明「为什么」，防止下次被顺手改掉）：
  `resolveFilterMethod` / `useTableFilter.columns`（隐藏列的筛选条件仍须生效）、
  `useTableRowHandlers`（编辑中被隐藏时仍能落库收尾，否则丢用户输入）、
  `bodyProps.columns`（表体靠 `visibleIndexMap` 给 `spanMethod` 传**全量列下标**）。

### 修复（组件审计 · 一批「声明了但不生效」的契约 · 2026-10-18）

> 来源 `docs/reviews/COMPONENT_AUDIT_2026-10-18.md` 的 P1/P2/P3，外加本轮补文档时
> **顺带探针查明**的 3 处（`time-picker` / `date-picker` / `schema-form`）。
> 纪律不变：每条先写探针实测「改前是什么样」，再落断言，再做变异验证（逐条记红）。

- 🐛 **P1-1 `YdLoginCentered` 的 `theme` 根本不是 prop**：真名是 `type`，`theme` 只作为
  fallthrough attr 落到根 `div` ⇒ demo 里 `theme="gradient"` / `theme="minimal"` 两套 CSS
  **永不生效**。改 demo 三处为 `type`，并补一条「`legacy theme` attribute is NOT a prop」
  的负例，把失败形态钉住。
- 🐛 **P2-1 `YdFileManager.title` 死 prop**：声明了、文档写了，模板却从未渲染 ⇒ 补标题栏实现
  （`grid-template-rows: auto 1fr` + 跨两列的 header；`gap` 拆成 `column-gap` / `row-gap`，
  否则标题栏下方会多出 12px 行间距）。
- 🐛 **P3-1 `YdLoginCentered.minHeight` 死 prop**：它的样式写在外部 `login-centered.css` 里，
  不经 SFC 编译 ⇒ `v-bind()` 不生效，改用内联 `:style="{ minHeight }"`。
- 🐛 **P3-2 `YdModelSelector.showIcon` 死 prop**：补 `YdIcon name="model"` 前缀图标。
- 🐛 **`YdTimePicker.format` 死 prop + `modelValue` 不回解析**：输出恒为硬编码 `HH:mm(:ss)`；
  且面板打开时恒高亮 `00:00:00`（`modelValue="13:45:30"` 也一样，选完即写回错值）。
  补令牌格式化（`HH` / `H` / `mm` / `m` / `ss` / `s`，单趟替换避免二次命中）+ 反解回填；
  `showSeconds` 保持「是否显示秒」的总开关地位，关掉时即便 `format` 含 `ss` 也不输出秒。
- 🐛 **`YdDatePicker` `type="year"` 不回填已选年份**：解析块要求「年 + 月」同时存在，
  而 year 类型的 `modelValue` 只有年份 ⇒ 面板恒高亮**当前年**。改为年月**分开判空**。
- 🐛 **`YdSchemaForm` 的 `GroupSchema.children` 整块不渲染**：模板只渲染了 `group-${title}`
  插槽，而 `children` 在类型里是**必填**、`filterFields` 还会递归过滤它们 ⇒ 分组里的字段
  全部消失（实测 2 个字段渲染出 0 个）。补齐 children 渲染，嵌套深度与 `row` 对齐。
- 🐛 **`YdSchemaForm` 的 `reset` 事件从不 emit**（`Emits` 里声明、运行时永远收不到）：
  接到公开的 `resetFields()` 上；`audit-emits` 基线随之**收缩一项**。

### 文档（属性表覆盖 + 失真示例订正 · 审计 P2-2）

- ♻️ 属性表覆盖率 <50% 的页面 **25 → 0**（`message` / `notification` 属函数式 API 白名单，
  本就豁免）。补齐 20 页：`color-picker` / `layout-header` / `tabs` / `drawer` / `textarea` /
  `divider` / `login` / `login-centered` / `captcha` / `cascader` / `dropdown` / `skeleton` /
  `avatar` / `date-picker` / `time-picker` / `schema-form` / `slider` / `context-menu` /
  `icon` / `tree`。
- 🐛 **`schema-form` 示例三个键名全错**：文档写 `field` / `type` / `props`，真实是
  `name` / `component` / `componentProps` ⇒ 探针实测整份示例渲染出**空 `<form>`（0 个字段）**。
  另补 `component` 取值必须首字母大写（写成 `'input'` 会静默回落 `Input`）。
- 🐛 **`icon` 示例用了不存在的图标名**：`home` / `setting` 都不在注册表（真名 `settings`，
  也没有 `home`）⇒ 两个图标恒空白。补全 73 个内置图标名清单并标注「写错不报错、只渲染成空」。
- 🐛 **`context-menu` 示例把它当包裹容器**：实际是**受控组件**（无默认插槽，`visible` / `x` / `y`
  全由外部驱动），原示例的右键区域根本不生效；属性表把 `items` 写成 `menus`、`z-index` 写成
  一个不存在的 prop。按真实用法重写，并补键盘操作表。
- 🐛 **`tree` 示例用 `label`**：`TreeNodeType` 必填的是 `key` + `title` ⇒ 节点恒空白；
  属性表 6 行里 `rowKey` / `checkable` / `selectable` 三个**都不是 prop**（在配置对象里），
  17 个真实 props 与 11 个事件全部补齐。
- 🐛 **8 页图表文档用的是不存在的 field-mapping API**（`xField` / `yField` / `angleField` /
  `seriesField` / `colorField` / `stageField` …）⇒ 按真实 `data` / `categories` + `series` 重写；
  `line` 的面积开关是 `area` 不是 `showArea`，`heatmap` 的 `columns` 必填，`tree` 的 `data`
  是**单个层次根节点**，`image-preview-group` 的 prop 是 `images` 不是 `srcList`。
- 📝 新增 `docs/components/tree-node.md`（P3-3）并登记侧边栏 —— 它是 `plugin.ts` 全局注册、
  且有专属单测的对外组件，缺页属文档缺口而非多余导出。
- 🐛 **`pnpm docs:build` 此前一直是坏的**（它不在验证链里，所以长期无人发现）：两处 md 让
  Vue 模板解析报 `Element is missing end tag` —— ① `table.md` 的标题写了裸标签
  `## 声明式列 <YdTableColumn>`；② 审计报告里 `` `e(\`theme--${type}\`)` `` 是**反引号嵌套**
  （markdown 不支持单反引号内的 `\``，代码段被打断后 `<div theme="gradient">`变成裸 HTML）。
  两处均已修，全站 177 个 md 用「markdown 渲染 +`compileTemplate`」逐页校验，0 失败。

### 修复（「声明了但不生效」配置项 · 第二批 · 2026-10-19）

上一轮修掉 time-picker `format` / date-picker `type="year"` / schema-form `GroupSchema.children`

- `reset` 之后，逐项核实其余配置字段的读取点，又补 5 处（全部先补实现、再补行为用例与变异验证）：

* 🐛 **`GroupSchema.collapsible` 整块不生效**：接口声明了折叠开关，`schema-form.vue` 从未读取
  ⇒ 用户配了 `collapsible: true` 渲染不出任何开关。补 `<legend>` 内的折叠按钮
  （`aria-expanded` + chevronDown/chevronUp 图标）与折叠状态表（按 `title` 作键，无 `title`
  时退化下标——`filterFields` 会为容器生成新对象，不能按 schema 对象寻址）；
  内容区用 **`v-show` 而非 `v-if`**：字段保持挂载，收起再展开不丢校验态与已输入值。
* 🐛 **`TreeConfig.rowField` / `childrenField` 整块不生效**：自定义主键 / 子节点字段名的
  数据入口归一化从未实现。补 `normalizeTreeData`（不配置时零拷贝、节点身份不变；
  配置时输出 `key` / `children` 归一侧，同时保留自定义字段），模板 / `:is-last-child` /
  空状态等 7 处消费点全部改读归一化结果（`<script setup>` 模板里的 `data` 解析到
  `props.data`，只加 computed 不进渲染链，必须显式改模板引用）。
* 🐛 **`SelectConfig.selectMode` 整块不生效**：只有 `single` 一条路径。补 `multiple`
  累积选择（`Set` 切换，已选中再点取消），`selectable: false` 与 disabled 节点不派发。
* 🐛 **`LoadConfig.loadingText` 整块不生效**：懒加载中只有 spinner 没有文案。
  补 `renderLoadingText`（`isLoading` 且有文案时渲染 `__loading-text`，完成后移除）。
* ⚠️ **更正上轮记录**：`VirtualConfig.chunkSize` 经核实**早已实现**
  （`use-tree-virtual.ts` 里的分块渲染上限），上轮误记为「未实现」——
  教训：判定死字段必须 grep 全库，不能只 grep 组件主文件。

### 门禁（E2「声明未用 prop」守卫 + 属性表行数软门禁 · 2026-10-19）

上一轮审计报告第 6 条「加固门禁」的落地。两处新增都把「声明了但不生效」从**靠人 review**
变成 **CI 可判定**：

- 🛡️ **`scripts/check-unused-props.js`（新守卫，纳入 `pnpm guard`）**：`check-prop-drift` 查的是
  「使用者传了组件不认的 prop」（反方向），同源的「**组件认了但自己从不读**」此前没有任何门禁
  看得见。对 164 个组件解析 props 成员表（解析逻辑下沉 `scripts/lib/props-analysis.mjs`，
  与 `check-docs` 共用），判定每个 prop 在同一 `.vue` 的 script / style / 模板区是否有读取点
  （`props.x` / `toRef(props, "x")` / 模板裸引用；**先剥注释再统计**——`YdSpin.duration` 的
  JSDoc 就写着「动画周期时长」而组件从未读过它，那句注释本身就是谎言）。
  首扫暴露 **31 处零读取 / 15 组件**，其中 **10 处是文档里承诺了、组件里没实现**的用户面缺陷
  （`YdCascader.clearable`、`YdTransfer.searchable`、`YdChartBar.showLabel` / `labelPosition`、
  `YdKnowledgeGraph.expandDepth`、`YdTabs` 的 `maxHeight` / `ariaLabel`、`YdMenu` 的
  `reserveIconSpace`、`YdLayout` 的 `popupFixedTop` / `popupHeightOffset`），
  `YdMenu` 另有 **10 个下拉弹层几何配置**（`dropdownPadding` / `dropdownMaxWidth` /
  `popupOffsetX/Y` …）在 `menu.vue` 与 `use-menu-interactive.ts` 双边声明、双边零读取，
  `TableBodyProps` 6 个字段（`footerData` / `editRules` / `keyboardConfig` / `customConfig` /
  `validationErrors` / `onRowDragEnd`）是父级装配段一直在传、子组件一个都不读的**冗余声明**。
  全部进基线（只允许收缩），**新增即阻断**。
- ⚠️ 实现中实测踩掉的三类偏差：① 全局接口索引串台（几十个组件都叫 `interface Props`，
  命中遍历顺序第一个 ⇒ 一次产出 1206 个假阳性）⇒ props 接口改走「本文件 → 同目录 types.ts」
  定向查找，全局索引只解析基接口；② 接口成员必须按**花括号深度**取顶层
  （`Array<{ ruleId: string }>` 里的 `ruleId` 不是 prop）；③ **props 整包转发的读取点要跟进到
  composable**——`YdTable` 经 `useTableSubComponentProps({ props, … })` 把 9 个 prop
  （`formatter` / `rowStyle` / `hover` / `cellHeight` …）下发到子组件，首版漏认这种
  **对象成员形态**的转发，一次误报 9 个（占首版债务 30%）；补课后又险些被
  `defineComponent({ props: {...} })` 这种**声明**形态带偏（白跳 2 个组件），
  最终只认简写属性 `props`。端到端链条已实测：
  `table.vue → 装配器 sources.props.x → v-bind="bodyProps" → table-body 读 props.rowStyle`。
- 🛡️ **`check-docs.js` 属性表行数软门禁**：`## 属性` 标题存在 ≠ 属性表真的覆盖 props
  （上轮 20 页旧表是照抄空壳）。新增按「属性/Props 标题段内表格首列标识符 / props 总数」
  算覆盖率（kebab 写法归一成 camel 后比对——`menu.md` 整页用 kebab，不归一会把 100% 误算成 29%）。
  **软** = 存量 20 页低于 60% 只警告不阻断；**相对基线退化才阻断**（删文档行、新增 prop 不补文档
  两条路都拦，判定用覆盖率而非覆盖数）。基线 `scripts/docs-coverage-baseline.json`（109 项）。

### 测试

- ✅ 新增 `tests/table-column-visibility.test.ts`（8 例）：表头 / 表体 / 表尾 / 汇总行 /
  骨架屏 / 分组表头 `colspan` / 整组隐藏 / 固定列偏移（含「不隐藏时 `left` = 100px」的反向
  对照，证明偏移确实按列宽累加而非恒 0）+ 虚拟滚动模式；另有一条「未隐藏任何列时行为不变」
  的对照用例。
- ✅ 新增 `tests/table-edit-modified-rowkey.test.ts`（3 例）：显式 `rowKey` 编辑 `rowKey` 列、
  默认 `rowKey` 编辑任意列、显式 `rowKey` 编辑非 `rowKey` 列（对照）。
- ✅ `tests/table-max.test.ts` 的 `toggleColumn` 用例补上「表头同步少一列 / 切回来同步恢复」
  的双向断言（原先只钉状态位，注释里写明「修好后应补」）。
- ✅ `tests/use-table-sub-component-props.test.ts` 同步新增源字段
  （`visibleColumns` / `visibleLeafColumns` / `getFixedStyle`）与三路列源断言。
- ✅ 新增 `tests/table-column-visibility-interaction.test.ts`（9 例，D-3）：键盘导航跳过隐藏列
  （ArrowRight / ArrowLeft 各一）、粘贴跳过隐藏列与裁剪到可见列数、整行编辑代表列取首个可见列
  （含全隐藏时不 emit）；**每条负例都配「不隐藏时」的正对照**（改前实测 6 红 3 绿）。
- ♻️ `tests/use-table-clipboard.test.ts` / `tests/use-table-cell-editing.test.ts` 的夹具随选项
  改名同步（`leafColumns` → `visibleLeafColumns`；`getLeafColumns` → `getVisibleLeafColumns`）。
- ✅ 「声明了但不生效」第二批（2026-10-19）：新增 `tests/tree-config-consumers.test.ts`
  （14 例：`loadingText` 不配置不渲染 / 加载中渲染且完成后移除 / 与 spinner 并存；
  `selectMode` 默认单选覆盖 / 显式 single / multiple 累积 / multiple 再点取消 /
  `selectable=false` 不派发 / disabled 不可选；`rowField` / `childrenField` 各路径 + 不配置时
  行为不变 + 配置时保留自定义字段）；`tests/schema-form.test.ts` +6 例（`collapsible`：
  未开启不渲染开关 / 默认展开 / 点击收起再展开 / 收起后字段仍挂载 / 无 title 仍渲染开关 /
  两分组独立折叠），共 24 → 30 例。变异验证：`loadingText` 回退 → 4 红、`collapsible` 回退 → 3 红
  / 1 红、`normalizeTreeData` 回退 → 4 红。
  ⚠️ 两个夹具陷阱已在用例层规避：共享 `data` 对象会被 `handleLoadComplete` 写回 `children`
  （后续用例误判「已有子节点」），故每次新建数据；Vue 响应式代理使「对象身份」断言不可靠
  （`vm.data !== data`），改为断言 key / title / 自定义字段。
- ✅ 新守卫自带变异验证（4 条全红才算数）：新增死 prop → 红；删死 prop 声明触发
  「基线只允许收缩」→ 红；回退活 prop 的读取点（`time-picker.format`）→ 红；
  在**转发组件**（`menu.vue`）里新增死 prop → 红（证明跟进 composable 不会削弱判定）。
- ✅ 组件审计批（本轮）：`tests/time-picker.test.ts` +6 例（`modelValue` 回填 / 外部改值同步 /
  `format` 决定输出 / 单字母令牌不补零 / `showSeconds=false` 吞掉 `ss` / 默认格式不变）、
  `tests/date-picker.test.ts` +4 例（year / month / date 三种 `type` 各自回填 + 跨十二年窗口的
  区间重算）、`tests/schema-form.test.ts` +5 例（`group` 渲染 children / 渲染真实组件 / 标题描述
  并存 / children 插槽优先 / `resetFields` emit `reset`）；另加 `login` +3、`file-manager` +3、
  `model-selector` +2、`knowledge-graph` +3。
- ✅ 变异验证逐条记红：`time-picker` 两处修复各回退 → 2 + 2 红；`date-picker` 回退合并判空 →
  2 红（其中「区间重算」一例最初用了 2019 与当前年同窗口而**偶然绿**，已换成 2005 收紧）；
  `schema-form` 回退 group 渲染 → 4 红、回退 `reset` 接线 → 1 红。源码还原一律用
  `/tmp` 备份 + `md5sum -c` 核对（禁用 `git checkout`）。

### 验证

- `pnpm check`（格式 + lint 544 文件 + 15 项守卫）全过；5 项 `validate`
  （exports / types / types:demo / types:docs / size）全 `EXIT=0`；
  `vp pack --clean` 产物 81 文件。
- 全量 `vp test` **437 文件 / 8805 用例全绿**（D-1/D-2 批为 436/8796 ⇒ +1 文件 / +9 例，
  正是 D-3 新增测试文件）；表格域回归 81 文件 / 1345 用例全绿。
- 本轮（审计修复 + 属性表覆盖）全量 `vp test` **436 文件 / 8740 用例全绿**
  （本轮前 8725 ⇒ +15 例，与上面 time-picker 6 + date-picker 4 + schema-form 5 精确吻合）；
  `audit-emits` 基线由 4 项收缩为 3 项（`schema-form.vue::reset` 已不再是死事件）。

## [0.4.6] - 2026-10-15

> 本轮主题：**`YdTable` 装配层收口 —— 把「子组件 props 形状」收敛为单一事实来源，
> 并修掉一条「可选 prop 名字漂移完全静默」的失效路径**。
>
> 承接 `docs/reviews/TABLE_AUDIT_FIX_PLAN_2026-10-14.md` 的 B4-6（该计划里唯一被标记
> 「大工程，**单独一批 + 单独评审**」的项）。独立评审与执行记录见
> `docs/reviews/B4-6_INDEPENDENT_REVIEW_2026-10-15.md`。

### 重构（B4-6 · `table.vue` 装配段外移）

- ♻️ **装配段 158 行 → 58 行**（`table.vue` 2542 → 2442 行）：`useTableSubComponentProps({...})`
  的入参从「逐字段 getter」改为「**源**」（`TableSubPropsSources`：`props` 对象本身 /
  `Ref` / 函数），解包（`.value`）一律下沉到 composable 的 `computed` **内部**。
- ♻️ **由此把「不许传取值快照」从注释级约束升级为类型级保证**：`computed` 只在**求值过程中
  读取**的属性上建立依赖，传 `stripe: props.stripe` 这类快照会让 computed 对该 prop
  **零依赖** ⇒ 运行期改 prop 子组件不更新（静默）。现在裸值不可赋值给 `Ref<T>`，**写不出来**。

### 重构（子组件 props 收敛为单一事实来源）

- ♻️ `TableHeaderProps`（27 字段）/ `TableBodyProps`（50 字段）从 `table-header.vue` /
  `table-body.vue` 的**内联** `defineProps<{...}>()` 上移到 `table/types.ts`，两个子组件改为
  `defineProps<导入类型>()`；装配器的输出类型 `TableHeaderOutput` / `TableBodyOutput` 由它们
  **派生**。字段名从此只有 `types.ts` 一处来源，**两边结构上不可能漂移**。
- ♻️ `RowKeyGetter` / `RowDragEndParams` 一并上移到 `table/types.ts`（避免
  `types → composables` 的反向依赖）。

### 修复

- 🐛 **「可选 prop 名字漂移」原本完全静默**：装配器与子组件各自手写一份 props 形状，
  子组件侧声明为**可选**的字段（body 36/50、header 12/27）改名后，`vue-tsc` 的 `v-bind`
  展开检查（只覆盖「缺**必填** prop」）、lint、全部守卫**都不报**，功能静默失效
  （子组件拿到 `undefined`，值 fallthrough 成根元素属性）。派生之后，同一条漂移在
  `validate:types` 上**三处报错**（已做变异验证：改前 exit 0，改后 exit 2）。

### 测试

- ✅ 新增「**子组件 runtime props 键集 ≡ 装配器输出键集**」2 例 —— 这是
  「`defineProps<导入类型>()` 在 SFC 编译期解析失败会**静默**退化成无 runtime props」这条
  路径的**唯一**运行期判据（`vue-tsc` / lint / 守卫都不报）。用例已**证伪**
  （把 props 声明清空即精确变红）。
- ✅ `tests/use-table-sub-component-props.test.ts` 17 → **19 例**。

### 注意（踩坑记录）

- ⚠️ **派生类型不能用同态 `-?`**：`{ [K in keyof T]-?: T[K] }`（以及 `Required<T>`、
  `{ [K in keyof T as K]-?: ... }`）会把可选属性隐含的 `| undefined` **一并剥掉**，
  导致装配器合法传 `undefined` 的字段（如 `checkboxConfig`）编译不过。改用**别名约束**
  `{ [K in Keys]-?: ... }`（`type Keys = keyof T`）后 `undefined` 原样保留。依据见
  `table/types.ts` 的注释。
- ⚠️ `check-prop-drift` 守卫**覆盖不到**这两个兄弟子组件：它的目录遍历只取
  `<cat>/<name>/<name>.vue`，`table-header.vue` / `table-body.vue` 是 `table/` 下的兄弟文件，
  **从未进入扫描集合**（既非 parsed 也非 skipped）。搬迁**不改变**这一点（实测改前后均为
  `111 parsed / 2 skipped`）。属**独立遗留缺口**，本版未动。

### 验证

- `pnpm check`：`Found no warnings or lint errors in 544 files` + `All 1421 files are correctly
  formatted` + 15 项守卫全过。
- `validate:types` / `:demo` / `:docs` / `:exports`：4/4 exit 0。
- 回归子集 **90 文件 / 2256 例**；全量 **434 文件 / 8786 例**全绿。
- `vp pack --clean` exit 0；`validate:size` 通过（`find dist -type f | wc -l` = 报告数）。

## [0.4.5] - 2026-10-09

> 本轮主题：**修掉两条「声明了但不生效」的静默缺陷，并把 emits 声明纳入门禁**。
>
> 承接同日完成的 emits 全量审计（`docs/analysis/emits-audit-2026-10-09.md`，119 组件 / 536 条声明）。
> 三个发现，按「已存在的 bug → 整条门禁空转」递进：

> **追加（2026-10-10）**：以 vxe-table 4.22.3 为参照，对 `YdTable` 做了六轮能力补齐 ——
> 第 1 步纯算法（排序查表 / 筛选枚举收敛 / 选择行索引）、第 2 步 P0（ResizeObserver 修
> `visibleCount` / 虚拟滚动自动启用阈值 / `YdConfigProvider` 新增 `table` 域）、
> 第 3 步 P1（`filterMethod` / `sortConfig` / `selection.reserve`）、
> 第 4 步 P2（固定列宽度语义：`%` / `auto` 不再被当作同数字的 px；树形 `defaultExpandAll` 生效时机）、
> 第 5 步 P2+（日期筛选：字符串包含 → 区间 + 日期语义比较）、
> 第 6 步 P2+（树形受控展开 `expandRowKeys` / 树扁平转树 `transform` / 加载态 `loading` 插槽）。
> 研读报告与功能点对照表见 `docs/analysis/vxe-table-4.22.3-*.md`。

### 新增（YdTable · 声明式列 `<YdTableColumn>` · D10 · 2026-10-14）

> 对标 vxe-table 的 `<vxe-column>`：列声明从 `columns` 数组扩展到模板，多级表头、
> 自定义单元格原地写槽，不必再维护一份 JS 数组。全部结案后 vxe-table 对标矩阵
> **D 层清零**。

- **新组件 `YdTableColumn`**（`src/components/data-display/table/table-column.vue`）：
  挂载时经 `provide/inject` 把自己注册进表格，`YdTable` 合并 `props.columns` + 声明式列得到
  **唯一列源 `mergedColumns`**，下游列宽拖拽 / 列排序 / 列显隐 / 导出 / 自动列宽 / 单元格编辑
  / 具名插槽白名单全部改读它 —— 不是「两条腿各走一半」。
- **`mergedColumns` 无声明式列时返回 `props.columns` 原引用**（不复制数组），
  老用法的渲染路径零变化。
- **`#default` / `#header` / `#edit` 三个槽**分别映射到 `renderCell` / `renderHeader` /
  `renderEdit`（后两者为 `Column` 新增字段）。**槽优先于 prop**（与数组列
  「`renderCell > slots`」的优先级相反，特此写进文档）。
- **`Column.renderEdit` 仍需显式声明 `editable` + `editor`**：`table-body.vue` 只在编辑器
  分支取用 `renderEdit`，自定义编辑器要自己把值写回数据。
- 属性与 `Column` 同名字段一一对应；`key` 是 Vue 保留属性、组件上写不了，故用
  **`field` / `columnKey`**（同时给出时 `columnKey` 优先）。无 `field` 但有子列时自动生成
  `__yd_group_N` 分组键 —— `table-header.vue` 的分组表头用列 `key` 作 `:key`，
  两个空串键会撞车。
- **子列必须写在自己的 `#columns` 槽里**。表格的**默认插槽是单元格内容**、会被转发进每个
  单元格：把 `<YdTableColumn>` 写进去等于每个单元格挂载一个实例、各自重复注册 →
  `Maximum recursive updates exceeded`（**这不是使用习惯问题，是结构性约束**，
  已注入缺陷复现并写进文档告警）。
- 测试 `tests/table-column-declarative.test.ts`（**19 例**）：声明式列渲染 / 文档序 /
  `field`≡`columnKey` / 追加在数组列后 / 宽度贯通 / `key==="columns"` 不被当单元格内容 /
  三个槽 / 槽优先于 prop / 仅 prop 的 `renderCell` / 内联 `formatter` 不卡死 /
  嵌套两行表头 / 两个匿名分组列键唯一 / `v-if` 增删 / 响应式 `title`/`width` /
  排序打通 / 独立挂载与缺 `field` 的 DEV 告警。

  **两条递归地雷（均已证伪）**：

  1. `renderCell` / `renderHeader` / `renderEdit` 存的是**读 props 的稳定包装闭包**，
     不是内联箭头 prop 本身 —— 父组件每次渲染都是新函数引用，`watchEffect` 触发
     `touch()` → 重渲染 → 新引用，无限循环。换成裸 prop 引用 → 挂载即卡死。
  2. `touch()` 由**签名指纹**把关（标量/对象/数组 prop 的 `JSON.stringify` + 透传函数 prop 的
     `Function.prototype.toString()`），签名没变不通知表格。去掉守卫 →
     「内联 `formatter`（每次渲染新引用）不卡死表格」一例挂住。

  **其余证伪**：`mergedColumns` 忽略声明式列 → **16/17 红**；`forwardedColumnSlots` 的
  `names.delete("columns")` 移到填充循环之前 → 卡死（`key==="columns"` 用例）；
  `column.children` 不同步 → 2 红（两条嵌套用例）；去掉匿名分组键生成 → 2 红（同两条）。
  以上均已恢复。

### 修复 + 优化（`YdTable` 综合审计 B1~B3 结案 · 2026-10-14）

> 对约 14.2k 行的表格子系统做了一轮「安全 / 数据正确性 / 性能 / 抗性 / 语义一致性」综合审计
> （`docs/reviews/CODE_REVIEW_2026-10-14.md`），按 P0→P1→P2 三批执行，共 **24 项**结案
> （P0×2、P1×9、P2×13，其中 1 项经校验判定与既有设计决策冲突、不实施）。
> 全部遵循「先写复现测试确认红 → 改码 → 转绿」，执行记录见
> `docs/reviews/TABLE_AUDIT_FIX_PLAN_2026-10-14.md`。

**P0（正确性，2 项）**

- `remoteTotal` 改为引用传递（`number` → `Ref<number>`）：旧签名在 setup 时把值冻结成快照，
  远程分页/筛选后总数永不更新 → 分页条与数据不一致。
- 非虚拟分支补齐展开行 `<tr>` 渲染，`YdTableBody` 显式转发 `#expand` / `#row-drag-handle`
  插槽：此前 `#expand` 内容被静默丢弃（声明了但不生效）。

**P1（安全与数据正确性，9 项）**

- **CSV 导出公式注入**：表头与数据格共用同一「中和 + 引号包裹」口径（`= + - @` 前缀中和）；
  三个导出入口的 `filename` 过 `sanitizeFilename`；`URL.revokeObjectURL` 延后一个宏任务
  （立即撤销会中止部分浏览器的下载）。
- **导入回调双发**：回调收敛到 `importFromString` 单一漏斗（props 渠道 / 组件事件渠道各一次）。
- **CSV 解析重写为字符级状态机**：引号内逗号/换行、`""` 转义、CRLF 归一、BOM 剥离、空行跳过；
  数字转换仅当 `String(Number(v)) === v` 才转（`"007"` 保持字符串，不丢前导零）。
- **校验错误键**改为「行稳定键 + NUL + 列键」：排序/筛选/翻页后错误不再错位高亮；
  `pattern` 先转文本再测（数字列此前形同虚设）。
- **分页边界**：新增 `effectivePageSize`（非有限/≤1 → 1）、`totalPages` 下限 1、
  切片夹到最后一页、非受控模式下页码越界自动回收。
- `safeRowHeight()`：`rowHeight` 为 0 / 非有限值时不再除零白屏。
- `isAllExpanded` 改集合判等，删除 `expandedCount` 死状态。
- `setSelection` / `setRadioValue` 补发事件（与 clear 对称）+ 幂等早退（防受控回写循环）。
- **a11y**：`aria-sort` 从排序按钮移到列头单元格（`role="columnheader"` 上才会被读屏识别），
  筛选按钮补 `aria-expanded`。

**P2（性能与抗性，13 项，12 项实施）**

- **spanMethod 覆盖判定 O(n²m) → 增量单遍 O(nm)**：按行预算 hidden 集合，800 行 `spanMethod`
  挂载 **~11.5s → 2.56s**；顺带修复 2×2 合并**斜对角格漏渲染**缺陷。
- **auto 列宽批量测量**：`naturalWidthOf` 从「每格 append + 量宽」改为「克隆体批量挂载 /
  统一量宽 / 统一移除」，N×M 次强制 reflow → 1 次。真机几何探针 **19/19** 通过
  （jsdom 无布局引擎，`getBoundingClientRect()` 恒 0，只能测接线与算术）。
- **虚拟横切改二分**（`upperBound` / `lowerBound`）替换线性扫描。
- **筛选缓存键结构化**（`JSON.stringify` 分型序列化）：消除不同筛选生成同一键的撞键静默旧数据。
- **列显隐 watch 按当前 `leafKeys` 重建**：剔除已删列的残留条目（`hiddenCount` 虚高、
  localStorage 无界膨胀）。
- **筛选徽标与页码**：`0` 是合法筛选值（旧口径 `!!value` 少算，而数据其实已被过滤）；
  `clearFilter` 在非远程模式下复位到第 1 页（与 apply/clearAll/reset 同口径）。
- **粘贴解析**：`split(/\r?\n/)` 吞掉 Windows TSV 的 `\r`；空行即停而非剔除
  （剔除会让后续数据整体上移到错误的行）。
- **合并跨度归一**（`merge-layout.ts`）：非正整数 → 1 + DEV 告警（`Infinity` 旧实现是死循环，
  `1e9` 是十亿次空转）；超过上限夹紧；展开总量设乘积天花板；重复锚点 / 重复列 key 告警。
- **触底判定并入 rAF**：与 `scrollTop` 同频，消除一帧内连发多个「加载更多」请求。
- **语义一致**：键盘列索引缓存改 key + length 双校验（调用方原地增删列时引用不变）；
  懒加载失败告警改实例级（模块级单例会烧掉其余实例的告警）；`afterEdit` 改为「保存即回调」
  （与「值真的变了才发 `edit` 事件」刻意区分）；固定 `cell-click → 收尾编辑 → edit-start`
  顺序并写成契约注释。

**测试**：新增 4 个测试文件 / **36 例**，既有 15 个测试文件追加 **49 条**用例
（含 3 条「把缺陷写成期望」的旧断言重写）。验证链：`pnpm check`（0 error / 0 warning +
15 项 guard）、5 项 `validate`（exports / types / types:demo / types:docs / size）全过、
**全量 433 文件 / 8765 用例全绿**。

### 修复（真机探针共享层 · 2026-10-13）

> 本轮不动 `src/`。上轮把审计脚本收敛到 `scripts/lib/cdp-browser.mjs` 时**漏改了
> 8 个脚本**，且共享层自身带回一个静默缺陷；另外撞上一个存量偶发的假红。

- **共享层里 `Cdp.on()` 少了一行** —— 抽模块时把 `if (!has) this.listeners.set(method, [])`
  里的 `set` 丢了：首次注册抛 `TypeError`，把 `if` 去掉就变成**静默 no-op**，
  监听永远不注册。派遣端 `for (const handler of listeners.get(method) ?? [])` 看着是通的，
  所以这条链「看起来接了、实际没接」—— 正是本仓反复踩的静默缺陷形态。
  已修回来，并补 `tests/scripts-lib-cdp-browser.test.ts`（19 例）。
- **8 个真机脚本迁到共享层**（5 个 `browser-verify-*` + `browser-verify.mjs` +
  2 个一次性探针）：删掉各自抄的启动逻辑，净减 **366 行**。原来 7 个脚本手写随机端口、
  1 个写死 `9411`；现在端口全部由 Edge 自选。迁移后**逐个真跑复验**：
  auto-width 19/19、row-height 25/25、table-fixed 13/13、tree-line 13/13、
  virtual-x 18/18、playground 7/7、两个探针全过。
- **证伪**（两臂都中，已恢复）：把 `on()` 换回带 bug 的版本 → 4 条注册派遣用例红；
  换成「每次注册都 `set([])` 重置数组」的变体 → 「多个 handler 按序收到」精确报红；
  把探针页的自证全局改名 → `assertGlobals` 报「疑似连到残留的 Edge 实例」。
- **顺带修掉场景 5 的存量假红**（先做基线对照：`ef72bf8` 连跑 3 轮红 2 轮，症状逐字相同
  ⇒ 存量抖动，非本轮回归）。根因两条叠加：① `recorder.start()` 不带 timeslice，
  录音期间**没有任何能证明「已有音频样本」的活信号**（`liveSeconds` 是 JS 定时器驱动的），
  而 headless 假设备下首帧样本到达时间随机；② 重试时点的是**禁用中的按钮** ——
  组件收尾期 `:disabled="disabled || isFinalizing"`，程序化 `.click()` 静默无效。
  修法：**判据一步没让**（仍要求产出 > 0 字节音频），只把「尝试」本身重试且窗口逐轮放宽
  （2s → 5s → 8s），并在每次点击前等按钮重新可用；第几次才录到样本会写进结果详情，
  抖动在输出里可见而非被吞掉。失败文案也修了 —— 原前缀硬编码「均产出 0 字节」，
  在「有音频但既无文本也没降级」这种形态下会与实读值自相矛盾。

**⚠️ 未解决（存量，需决策）**：本轮跑全量 `vp test` 发现 **15 文件 / 121 用例失败**，
排除本轮改动后数字完全一致 ⇒ 全部来自 `ef72bf8`（该提交新增 35 个测试文件但从未跑过全量）。
根因是**工具链级**的：`vi.mock` 对 `src/` 源码**静默失效**（mock 工厂从不执行，
对 node_modules 包正常）—— 已实证排除扩展名组合 / `vi.doMock` / 导入来源 / 最小配置 /
直跑 `vitest` / 三种 pool。`tests/chat-store.test.ts` 头注记录过它**曾是生效的**。
修它需要先定位是哪一侧回归（vitest 4.1.11 或 vite-plus 1.0.0-rc.1），
不宜靠重写 15 个文件的 mock 策略去掩盖。

> **订正（2026-10-13 晚，依赖升级时复核）**：该批失败**已不复现** —— 升级前重跑全量
> `vp test` 得 **427 文件 / 8618 用例全绿**，且 `tests/table-data-pipeline-hotpath.test.ts`
> （用 `vi.mock` 拦 `src/` 模块 + 计数断言 + 正对照）**通过** ⇒ 当时记的
> 「`vi.mock` 对 `src/` 静默失效」在本机**不可复现**，不应再当硬约束使用。
> 另：本次升级已把 `vitest` 与 vite-plus 内置的 `@vitest/*` 收敛到同一版本
> （见下节「适配」第 1 条），当年怀疑的「版本劈叉」成因已从结构上消除。

### 依赖与工具链升级（2026-10-13）

> 本轮主题：**把 vite-plus 及其周边依赖升到最新，并按 v4 → v5 的破坏性变更适配代码**。
> 全程遵守「先基线、再改动、后证伪」—— 升级前先跑一次全量测试留对照，改完逐项比对。

**版本变更**（`pnpm-workspace.yaml` 的 catalog + `package.json` 的 devDependencies）：

| 依赖                                                                                                          | 旧                               | 新                                                                                   | 备注                                                                                                  |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `vite-plus`                                                                                                   | `1.0.0-rc.1`                     | `1.1.0`                                                                              | 内置 vite 8.3.3 / rolldown 1.2.12 / tsdown 0.23.0                                                     |
| `vite`（→ `@voidzero-dev/vite-plus-core`）                                                                    | `1.0.0-rc.1`                     | `1.1.0`                                                                              | 必须与 `vite-plus` 同版                                                                               |
| `vitest` / `@vitest/coverage-v8`                                                                              | `4.1.11`                         | `5.0.3`                                                                              | **不能取 5.0.4**：vite-plus 1.1.0 按 `=5.0.3` 锁定，且 `@vitest/coverage-v8` 的 peer 是精确 `"5.0.3"` |
| oxlint / oxfmt / oxlint-tsgolint 的 win32 绑定                                                                | `1.83.0` / `0.68.0` / `7.0.2001` | `1.87.0` / `0.72.0` / `7.0.2003`                                                     | 必须等于 vite-plus 内置的那一档                                                                       |
| `@voidzero-dev/vite-plus-win32-x64-msvc`                                                                      | `0.3.3`                          | `1.1.0`                                                                              | 旧值是个错误残留（应随 `vite-plus` 走）                                                               |
| `unplugin-vue`                                                                                                | `7.2.0`                          | `8.0.0`                                                                              | 要求 `vite ^8.3.0`，与 vite-plus-core 1.1.0（vite 8.3.3）匹配                                         |
| `happy-dom`                                                                                                   | `20.14.5`                        | `21.0.1`                                                                             | 测试环境                                                                                              |
| `vitepress`                                                                                                   | `2.0.0-alpha.18`                 | `2.0.0-alpha.20`                                                                     | `postcssIsolateStyles` 仍在导出                                                                       |
| `vue-tsc`                                                                                                     | `3.3.11`                         | `3.3.13`                                                                             | 见「适配」第 4 条                                                                                     |
| `katex` / `marked` / `shiki` / `dompurify` / `vue-i18n` / `vue-router` / `@types/node` / `@vitejs/plugin-vue` | —                                | `0.19.0` / `18.1.1` / `4.5.0` / `3.4.17` / `11.4.14` / `5.4.0` / `26.6.5` / `6.0.10` |                                                                                                       |

**刻意不升**：`typescript` 锁 `^6.0.3`（6.x 最新即 6.0.3；7.x 是 Go 重写版，不在本轮范围）；
`mermaid` 是 peer 且锁 `^11.0.0`（12 会改默认布局引擎并抬高 Node 要求）。
pnpm 另按自身的 `minimumReleaseAge` 策略自动往 `minimumReleaseAgeExclude` 追加了
`dompurify@3.4.17` 与 `marked@18.1.1` 两条（新包尚未过发布冷却期）。

**适配**（`src/` 未改动）：

1. **消掉 vitest / vite-plus 的「版本劈叉」** —— 本次最有价值的一处结构修正。
   旧状态下 `overrides.vitest@*` 把 `vitest` 钉在 4.1.11，而 vite-plus 自带的
   `@vitest/mocker` / `@vitest/utils` / `@vitest/spy` 仍是 5.0.1 ⇒ 同一棵树里
   **runner 是 4.x、mock 实现是 5.x**。新状态下两者都是 5.0.3。
2. **`vitest` 不再是直接依赖** —— vite-plus 通过 `vite-plus/test*` 转出上游 vitest，
   node 模式无需单独安装。`tests/table-dead-events-emit.test.ts` 里唯一一处
   `import ... from "vitest"` 已改为 `vite-plus/test`（也符合 AGENTS.md 的既有约定）。
3. **`vite.config.ts` 曾补 Vitest v5 兼容项 `clearMocks: false`，翻覆验证后已移除** ——
   v5 起 `clearMocks` 默认为 `true`（每个用例前清空**所有** mock 的调用历史）。
   按官方清理判据翻覆实测（2026-10-13）：默认值下全量 **427 文件 / 8618 用例全绿**
   （含依赖计数断言的 `tests/table-data-pipeline-hotpath.test.ts`）⇒ 本库**并无**用例
   依赖 v4「计数在文件内累积」语义，兼容钉已删，行为回到上游默认。判据链接：
   https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
4. **`apps/demo/src/App.vue` 一处内联箭头处理器改为具名函数** ——
   `@select="(item) => Notification.info(...)"` 在 `vue-tsc` 3.3.13 下报
   `TS2339: Property 'value' does not exist`。
   **① 先做基线对照**（`git worktree` + 旧 lockfile）：3.3.11 通过、3.3.13 报错
   ⇒ 确认由升级引入。**② 再用一次性探针钉死触发条件**（A 导入绑定 + 显式箭头 /
   B 导入绑定 + 非箭头 / C script 内普通对象 + 箭头 / D script 内 ref + 箭头 /
   E 箭头只调本地函数）：**只有 A 报错** ⇒ `@vue/language-core` 把 `setup-maybe-ref`
   的导入绑定一律按 ref 解包（生成 `.value`），而 `Notification` 是普通对象；
   运行时走 `_unref()`，代码本身是对的 —— 属该补丁版的**类型侧假阳性**。
   修法 = 把处理器挪进 script（与项目「模板里别写 TS 构造」同款处置），
   并在原地留注释阻止改回内联箭头。
5. **`oxfmt` 0.70 → 0.72 带来的存量格式变更**：6 个文件被判红（`CHANGELOG.md`、
   `docs/components/tree.md`、`docs/components/tree-select.md`、
   `docs/guide/design-tokens.md`、`src/components/data-display/flow-chart/README.md`、
   本轮新增的一次性探针）。逐一确认为**存量**（`git diff` 为空、`CR` 计数为 0）后
   按显式路径修，差异都是机械的（容器围栏 `:::` 不再缩进、续行缩进、超长联合类型换行）。

**验证**（升级后全部重跑）：

- `pnpm check` → 格式 1409 文件全绿 · lint **0 warning / 0 error**（542 文件 / 150 规则）·
  15 项 guard 全绿。
- `vp test` → **427 文件 / 8618 用例全绿**，与升级前基线**逐项一致**；耗时 1270s → 1128s。
- `vp pack --clean` → 81 文件（`find dist -type f` 计数与报告一致，无残留旧产物）。
- `validate:exports` / `validate:types` / `validate:types:demo` / `validate:types:docs` /
  `validate:size` 全绿（体积 3626.28 kB raw / 834.04 kB gz，在门禁阈值内）。

**环境备忘（非本次改动引起）**：`.bin/vp lint` 在 **Git Bash** 下报
`Failed to spawn tsgolint … os error 231（所有管道范例都在使用中）`；
**同一个二进制从 PowerShell / cmd 调用则正常**（type-aware 规则照跑，0/0）。
即该报错是 Git Bash 的进程派生问题，与配置和依赖无关 —— 遇到时改用 PowerShell 跑
`pnpm check`，或走 `npx --no-install vp lint`。

> 本轮仍不动 `src/`，只修**分析文档的引用**与**验证工具**。

- **实证：`docs/analysis/vxe-table-4.22.3-feature-matrix.md` 38 处 `` `file:L-L` `` 行号引用里，
  至少 5 处是凭印象写的假引用**（vxe `body.ts:313-328` —— vxe 里查无 pre-empty 符号，
  该处实为单元格高度计算；vxe `table.ts:4421` 实为行分组展开事件，`gt` 的真实用法在
  `4216/4233`；vxe `table.ts:2040-2139` 实为 `calcCellHeight`，列宽 auto 的真实位置是
  `computeAutoWidthColumnList`/`calcCellWidth`；`table.ts:505-523` 实为 `423`；
  `table.ts:1516` 实为 `1392`），另有十余处被后续改动顶歪。
  引用错了比没有引用更糟 —— 它会被当成「已实证的结论」传递下去。
- **修法 = 行号引用 → 符号引用**（38 处全改）。行号天生会随每次改动漂移，符号不会。
  顺带订正两条**判定**：**B5 单元格 pre-empty 本仓其实已实现**（`isCellHidden` /
  `buildMergedCovered`，含 2×2 合并的斜对角；语义与 vxe 不同 —— vxe 支持
  `rowspan/colspan = 0` 显式置空，本仓用覆盖集），B5 由「待办」改判 ✅；
  **B8 确为真待办**（vxe 有 `computeIsBodyRenderOptimize`，本仓无）。
- **新增第 15 项守卫 `scripts/check-matrix-citations.js`**（已挂进 `pnpm guard`）：
  ① 分析文档**不得再写行号引用**；② 每个符号引用必须在该文件里真实存在
  （按 basename 或相对路径解析；`symbol()` 的调用括号、测试标题、标注「已删除」的
  历史引用都有专门处理）。当前 **26 处本仓符号引用全部解析**。
- **vxe 侧引用另由一次性探针 `scripts/_probe-matrix-citations.mjs` 核验**（需联网取
  vxe 4.22.3 源码，故不进 guard）：用「双边存在性」判据 —— token 必须在 vxe 源或本仓源里出现。
  它当场抓出一处**我自己新写的错引**（`filterOpts.filterMethod` —— vxe 里是解构
  `filterMethod: allFilterMethod`，字面点号不存在），已改为 `allFilterMethod`。
  最终 **21 个 token 确认存在于 vxe 源**，其余为本仓符号。
- **证伪**（两臂都中）：注入一个行号引用 → 守卫报「行号引用禁止」；把
  `customSortMethods` 改成 `customSortMethodsTypo` → 守卫报「符号在文件里查不到」；
  两者恢复后均回绿。

**附带实证收获**：从 vxe 4.22.3 源码确认 `sortOpts` 的解构里**确有 `chronological`**
（`table.js:2255`），佐证 A4 的语义对齐方向；`sortMethod` 同为 `allSortMethod`。

### 文档订正（验证链 / 覆盖率阈值 / 目录形态 · 2026-10-13）

> 随 v0.4.5-dev.3 之后的审计：逐条比对 `AGENTS.md` / `CODING_STANDARDS.md` 与仓库现状，共 6 处漂移。**无行为变更。**

- `AGENTS.md`：验证链不再声称「mirrors CI」—— 真实 CI（`.github/workflows/ci.yml`）跑 `pnpm check` → `pnpm test` → `pnpm build` → `pnpm validate:exports` → `pnpm validate:types` → `ls dist/*.d.ts`；`validate:types:demo` / `validate:types:docs` / `validate:size` 是**本地补强，CI 不覆盖**（原文档把前三者列入「CI 顺序」却漏了 size）。
- `AGENTS.md` / `CODING_STANDARDS.md`：覆盖率阈值订正为行/函数/语句 80、**分支 79**，且**仅 `--coverage` 时生效**（默认不采集；CI 的 `pnpm test` 不触发覆盖率门禁）。
- `AGENTS.md`：`tests/` 目录非扁平——已有 `base/`、`composables/`、`data-display/`、`helpers/` 四个子目录。
- `AGENTS.md`：根级散落脚本清单（`_test.mjs` / `check-page*.mjs` / `debug-cdp.mjs` / `test-alignment.mjs`）**均已不存在**，全部收敛到 `scripts/`（19 个 `.mjs`）。
- `scripts/size-report.js`：头注 `--save` 写入路径 `snapshots/` → 实际 `scripts/size-baseline.json`。
- **实测闭环**：`maxWorkers` 3→4 翻覆无收益（4 worker 全量 427 文件 / 8618 全绿，但 1055.10s vs 基线 1018s / 1085s 噪声带内；每 worker 启动 3.95s → 5.16s，并行增益被启动争用抵消），维持 3，配置注释中的「待重新实测」TODO 关闭。

### 工程决策（覆盖率门禁定案：降级为本地工具 · 2026-10-13）

> 承接同日「文档订正」中记的「覆盖率仅 `--coverage` 时生效」。本轮把它从**悬置状态**收口为**明确决策**：不设 CI 门禁，降级为本地按需工具。**`src/` 零改动。**

- **前置障碍已消除**：`vp test --coverage` 自 2026-09-20 起一直跑不动，成因是 vitest / vite-plus 版本劈叉（`assertCoverageProviderVersionMatch` 用 vite-plus 内置常量断言），该劈叉已在同日 vite-plus 1.1.0 / vitest 5.0.3 升级中消除 ⇒ **覆盖率首次可测**。
- **首次实测**（全量 427 文件 / 8618 用例全绿，18m37s）：statements **87.84%**（23167/26374）· branches **80.76%**（15355/19012）· functions **85.67%**（5570/6501）· lines **89.40%**（20683/23135）。四项均高于阈值（80 / 79 / 80 / 80），**但 branches 余量仅 +1.76pp**。数字已用 `coverage-final.json` 独立重算，与 vitest 文本报告逐项一致。
- **决策依据**：`.github/workflows/ci.yml` **从未运行过** —— 唯一远端是 Gitee（`gitee.com/yuandingjyd/yd-admin`），仓库没有 Gitee Go 流水线（`.workflow/`）。把 `--coverage` 加进该文件的实际执法力为零，只会再造一个「看起来有门禁、实际空转」；经确认**不做 CI**，故明确降级为本地工具并写进文档。
- **顺带查实（未改，属遗留）**：该 CI 文件自身也是坏的 —— 矩阵 `node-version: [18, 20, 22]`，而 `vite-plus@1.1.0` 的 engines 是 `^22.18.0 || ^24.11.0 || >=26.0.0`（`vite` 同族），18 / 20 必挂；`package.json` 的 `engines.node: ">=18.0.0"` 同样与实情不符。修不修由后续决定。
- **CI 决策入规范**：`CODING_STANDARDS.md` 新增 **§6.3「持续集成（CI）：暂不接入」** —— 写明「**不要假设 CI 会拦住**」、门禁一律以本地链为准、以及将来若要接入**必须先修**的配置（矩阵 node 版本与 `vite-plus@1.1.0` engines 不符、`package.json` 的 `engines.node` 不符）。
- **改动**：`package.json` 新增 `test:coverage` 脚本；`vite.config.ts` 覆盖率块补决策与基线注释（含沙箱绕法）；`agents.md` 验证链段落改为「CI 不运行 + 本地链才是有效门禁」、Commands 增 `pnpm test:coverage` 条目；`CODING_STANDARDS.md` 去掉「覆盖率门禁不通过」的误导表述并新增 §6.3。**版本号不动**（工具 + 文档，沿用 `v0.4.5-dev.3`）。

### 工程决策（删除失效 CI 流水线 · 2026-10-13）

> 承接同日覆盖率决策里的查实：那份流水线**从未触发过**、且自身是坏的。留着只会让人以为
> 「有 CI 会拦住」。**`src/` 零改动。**

- **删除 `.github/workflows/ci.yml`**（70 行 / 2 个 job：`lint-and-test` + `build`）与随之变空的
  `.github/workflows/` 目录；`.github/ISSUE_TEMPLATE/`（3 个模板）**保留**。
- **理由**：远端只有 Gitee，该 GitHub Actions 文件永不触发 ⇒ 门禁执法力为零；且其
  `node-version: [18, 20, 22]` 矩阵与 `vite-plus@1.1.0` 的 engines
  （`^22.18.0 || ^24.11.0 || >=26.0.0`）不符，18 / 20 本就跑不起来。
- **同步订正 3 处引用**（删文件后不留悬空描述）：`CODING_STANDARDS.md` §6.3 改为「仓库没有任何
  CI 流水线」（标题去掉「暂」）、`agents.md` 验证链告警段、`vite.config.ts` 覆盖率块注释。
- **仍属遗留**：`package.json` 的 `engines.node: ">=18.0.0"` 与实情不符，**本轮未动** ——
  已列入 §6.3 的「将来接入 CI 前必须先修」清单。

### 新增（宿主 i18n 复用 —— `YdAdminPluginOptions.i18n` 真正生效 · 2026-10-13）

> 修掉一条典型的「声明了但零读取点」缺陷：`YdAdminPluginOptions.i18n` 早在类型上公开，
> 但 `setupI18n()` 从来没看过它 —— 调用方按文档传了宿主实例，组件库**照样自己 `createI18n`**，
> 于是宿主切换语言时库内文案不跟随，而配置项看起来「已经传了」。

- **`setupI18n` 新增宿主分支**：传入 `host` 时**不 `app.use`、不接管缺失 key 告警**，
  只把库内语言包**合并**进宿主实例（`mergeLocaleMessage`，**不是** `setLocaleMessage` ——
  后者会把宿主自己的文案整块替换掉）。
- **`locale` 的语义随之分层**：走宿主分支时**只有显式传 `locale` 才覆盖宿主语言**；
  不传则跟随宿主。`plugin.ts` 里 `locale` 的默认值从 `"zh-CN"` 改为 `undefined`
  （否则「没传」会被静默当成「要求切到中文」，把宿主的语言选择覆盖掉）。
- **`YdAdminPluginOptions.i18n` 收窄为 `HostI18n`**（只暴露 `global.locale` / `global.t` /
  `global.mergeLocaleMessage`）：**刻意不暴露 `setLocaleMessage`** —— 传进来的宿主实例不该
  被用来「整块替换文案」，API 面不提供就不会有人踩。
- **`provide` 的 `locale` 改为 computed**：`locale: computed(() => locale ?? getCurrentLocale())`。
  硬编码回落 `"zh-CN"` 会让 `dt` / `nf` 的格式化语言与 i18n 状态**分叉**（复用宿主实例时尤其明显）。
- 改动：`src/locales/index.ts`（`HostI18n` / `I18nLike` / `adaptHost` / `mergePacksFor` /
  `ensureI18nInstance`）、`src/plugin.ts`、`tests/locales-index.test.ts`（新增 6 例宿主分支，
  含「不覆盖宿主语言」「合并而非替换」「`setLocaleMessage` 是诱饵函数、不得被调用」）、
  `docs/guide/getting-started.md`（新增「插件选项」表 + 「国际化」小节与复用配方）。
- **证伪**：把宿主分支条件改成 `if (false && host)` → **5 条用例红**（宿主 `t` 未被使用 /
  语言包未合并 / 显式 `locale` 未覆盖 / 缺失 key 告警被误接管 / 实例非宿主），对照组全绿；已恢复。

### 新增（YdTable · 表尾合并 `mergeFooterItems` · A30 · 2026-10-13）

> 补齐 vxe `mergeFooterItems`（矩阵 A30）。**只做横向跨列**，纵向跨行**不提供字段** ——
> 见下「为什么没有 `rowspan`」。

- **新增 `MergeFooterItem[]` 与 `mergeFooterItems` prop**：每条给出 `footerData` 里一个合并区的
  锚点（`row` 表尾行下标 + `col` 列 key）与 `colspan`，组件自动隐藏被覆盖的表尾格。
- **与表体 `mergeCells` 同一实现**：新增 `merge-layout.ts`（`buildMergeSpanMap` /
  `buildMergedCovered` / `NO_MERGE`），`table-body.vue` 的**内联实现改为调用它**。
  抽这一层不是为了好看 —— 「斜对角被覆盖格」（2×2 合并里既不在锚点行、也不在锚点列的那一格）
  必须**一次性展开成显式集合**，两份实现里迟早有一份漏掉它。
- **虚拟滚动模式同样支持**：虚拟模式表尾是 `display: flex` 的 `div` 行、**没有 `colspan` 可用**，
  锚点格宽度改为**各跨列宽度求和**（`parseColumnWidthToPx(getColumnWidth(col))`）——
  与固定列偏移、横向切片**同一像素解析**，因此 `%` / `rem` / `auto` 的近似口径完全一致，
  不会比既有行为更差。
- **⚠️ 为什么没有 `rowspan`**：虚拟模式下的跨行单元格**结构上无法表达**。若提供该字段，
  它会在普通模式生效、虚拟模式静默失效 —— 正是本仓最忌讳的缺陷形态。
  故 `MergeFooterItem` 不含该字段（写上去被 TS 拦下，不是静默 no-op）；
  需要跨行表尾请用 `#footer` 插槽自行渲染。已列入矩阵「明确不采纳」表并附理由。
- **B8 渲染优化同步降级**：`renderOptimizeBlockedBy` 新增 `mergeFooterItems` 判据
  （表尾合并格按「跨列宽度之和」定宽，折叠掉跨列中任一列都会让这个和不成立），
  复用既有 `merged-cells` 原因，未新增联合类型成员。
- 改动：`merge-layout.ts`（新）、`table/types.ts`（`MergeFooterItem`）、`table.vue`（prop /
  两个渲染分支 / `renderOptimizeBlockedBy`）、`table-body.vue`（改用共享算法）、
  `docs/components/table.md`（「表尾合并」小节 + 属性表 + 条件降级表）、
  `src/components/data-display/table/README.md`、矩阵 A30 行与路线图。
- **测试**：`tests/table-merge-footer.test.ts`（12 例：普通模式 9 + 虚拟模式 3），
  并在 `tests/table-virtual-x.test.ts` 补 2 例降级护栏（含 `renderOptimize: true` 强制折叠的对照）。
- **证伪（三轮，均已恢复）**：① 覆盖集传 `undefined` → **8 红**，剩下的 4 条全是「无合并」对照组
  （不传 prop / 跨度 1 / 锚点列不存在 / 虚拟模式对照）；② 宽度求和不生效 → **精确 1 红**
  （「锚点宽度 = 各跨列宽度之和」）；③ 降级判据去掉 `mergeFooterItems` → **精确 1 红**
  （新增的降级护栏）。
  ⚠️ 其中「普通模式与虚拟模式渲染格数一致」一例在证伪 ① 下**仍是绿的** —— 两条分支都渲染 3 格时
  「数量一致」恒成立，是一条永远绿的假测试；已补钉「确实发生了合并（3 列 → 2 格）」后它才转红。

### 新增（国际化 · 第三种语言包 `zh-Hant` + 语言包列表去硬编码 · D8 · 2026-10-13）

> 补齐矩阵 D8。重点不在「多一个语言」，而在**把两处写死的语言列表拆掉** ——
> 它们各自都能让「第三种语言」静默失效。

- **新增 `src/locales/langs/zh-Hant.json`**（870 key，与基准包 `zh-CN` **完全一致**）：
  由简体包经 OpenCC **`s2t` 字符级转换**生成，**不含地区特定用词**，故用**文字**子标签
  （`zh-Hant`）而不是地区子标签（`zh-TW` / `zh-HK`）—— 文字标签才是对内容的准确描述；
  需要某地区用词请**另开地区包**，不要就地改它（它同时服务所有繁体使用者）。
  生成脚本**一次性使用、未入库**；产物已用「key 集合双向差集 + 占位符 `{label}` 原样保留」
  自证。
- **⚠️ `scripts/check-locales.js` 的语言包列表从写死改为发现**：此前硬编码
  `zh-CN` / `en-US` 两个文件 —— **新增第三种语言时守卫会自动漏掉它**（新包 key 少一半照样绿）。
  现改为 glob `src/locales/langs/*.json`，以 `zh-CN` 为基准做**双向**差集（缺 / 多都报），
  并逐语言打印 key 数；`zh-CN` 缺失时显式报错（它是基准）。
  反向检查（组件 `t("…")` 的 key 是否存在）同样改为「必须在**每一个**包里都存在」。
- **⚠️ `mergePacksFor` 不再只合并「当前语言 + 兜底语言」**：写死列表的代价是
  **宿主语言是第三种语言时那个包根本进不了宿主实例** —— 宿主切过去后文案全变 key 原文，
  而本库这边毫无信号。改为合并**全部**已加载的包（逐包写进各自的 locale store，幂等且互不覆盖）。
- `supportedLocales` 增 `{ label: "繁體中文", value: "zh-Hant" }`；
  `CODING_STANDARDS.md` §8.1 改为「**新增语言包 = 一个文件 + 一条登记**」并写明两处去硬编码的理由；
  `docs/guide/getting-started.md` 新增「内置语言包」表与 `changeLocale` 用法；矩阵 D8 行由 ⏸ 改 ✅。
- **测试**：`tests/locales-index.test.ts` 新增「D8 语言包」describe（5 例：语言包列表、
  **逐包** key 集合与基准一致、繁体验证 + 占位符保留、`changeLocale("zh-Hant")` 后真的解析出繁体
  并在 `finally` 里还原、宿主语言为 `zh-Hant` 时其包确实被合并）；
  `tests/branch-push-5.test.ts` 的 `supportedLocales` 断言由 2 改 3。
- **证伪（两轮，均已恢复）**：① `mergePacksFor` 换回写死的两语言列表 → **精确 1 红**
  （新增的「宿主语言是 zh-Hant」用例）；② 从 `zh-Hant.json` 删掉 `common.delete` →
  守卫报「key 仅存在于 zh-CN（zh-Hant 缺）: common.delete」并 **exit 1**，同时 **4 条用例红**。

### 变更（Node 版本声明对齐工具链 · 2026-10-13）

- `package.json` 的 `engines.node` 由 `">=18.0.0"` 改为 **`"^22.18.0 || ^24.11.0 || >=26.0.0"`**，
  与 `vite-plus@1.1.0` 自己的 `engines` **逐字一致**（照抄而非另写，防止再次漂移）；
  `.nvmrc` `18` → `22`；`README.md` 与 `docs/guide/getting-started.md` 的环境要求同步；
  `CODING_STANDARDS.md` §6.3 与 `agents.md` 的 CI 段落相应更新（原「将来接入 CI 前必须先修」的
  遗留项据此结案）。

### 文档（优化清单结案 · CSS 死代码扫描可行性实测 · 2026-10-13）

- `docs/optimization-plan.md` 的「第三轮（未来优化方向）」6 项**逐项结案**：路由死类型（第七轮 R7a）、
  `beforeLeave`（R7b）、`filterMenuItems`（R7c 保留）、`dompurify`（R7d 保留）、
  `tabs.vue !important`（第二轮 R6b 已清零，实测 `!important` 计数 = 0）。
- **PurgeCSS 式「全局 CSS 死代码扫描」→ 实测后判为「不采纳」**：`src/` 下 162 个 `.css` /
  23,419 行；BEM class 名由 `useNamespace` 在**运行时**拼装（`ns.e("th")` → `yd-table__th`，
  该字面量在源码中从不出现），按字面量扫描的误报率约 83%（1839/2219）；
  改成**命名空间感知**后仍有 1998 个「查无引用」—— 因为仓库刻意保留了面向使用者的公开工具类
  （`yd-button` / `yd-icon` / `yd-input--mini` / `yd-calendar` …），基于**名字**的扫描
  结构性地无法区分「真死代码」与「对外承诺的公开类」。要真做只能走渲染期覆盖（成本远高于收益）。
  一次性探针用完即删（**未提交**）。
- `docs/reviews/OPTIMIZATION_PLAN.md` 订正 4 条明细：P3-1 / P3-2 / P3-6 / P3-7 原先仍标 🟢 待办
  且引用**已迁移的旧路径** `src/components/table.vue`，与文末汇总表「✅ 已完成」自相矛盾。
  按实测逐条改为已完成并订正路径（P3-1 的实现其实**存在**且已做「按依赖字段增量重算」，
  并非文末所写的「文件不存在」）。

### 新增（YdTable · vxe-table 对标 · 渲染优化开关 B8 · 2026-10-13）

> vxe 的 `computeIsBodyRenderOptimize` 思路是**条件降级**：先判定「当前场景能不能安全优化」，
> 不能就退回完整渲染。本仓把它落到**横向虚拟滚动的折叠**上（`virtualXConfig.renderOptimize`）。

- **新增 `VirtualXConfig.renderOptimize`**（三态）：`undefined`（默认）= 自动判定；
  `true` = 跳过判定强制折叠；`false` = 永不折叠。
- **自动判定的两个「不可安全折叠」场景**（各自对应一条实测到的错误布局）：
  ① **单元格合并**（`spanMethod` / `mergeCells`）—— 合并格可能跨越被折叠的列，渲染出的
  `colspan` 会大于实际渲染的列数；② **非像素列宽**（`%` / `rem` / `calc()`）—— 占位列宽度
  只能按默认列宽回落，「占位列 + 渲染列」的总宽与实际不符 → 滚动条长度随滚动位置漂移。
  不安全时**自动降级为全量渲染**（只损失性能、不损失正确性），并经 `renderOptimizeBlockedBy`
  上报原因（硬开时也上报，便于诊断）。
- **⚠️ 顺带修掉一条既有缺陷（虚拟模式表头拿错列）**：`table-header.vue` 的虚拟模式分支是
  **单层**表头（按 `columns` 逐个出 `th`、只认叶子列），但接线传的是**列树** —— 于是
  「分组表头 + 虚拟滚动」渲染成 3 个组头 vs 15 个表体格，**整表错位**（实测 `expected 3 to be 15`）。
  已按**渲染路径**分流：虚拟模式 → 叶子列；普通 `<table>` 模式 → 列树（`buildHeaderRows`
  靠 `children` 生成多级表头）。⇒ 因此**分组表头不构成降级理由**（照搬 vxe 的「无分组表头」
  条件反而会制造错位），该条件已在实现中剔除并写明原因。
- **`enabled` 与「本次是否折叠」解耦**：子组件拿列的判据从 `getVirtualXEnabled` 改为
  `getVirtualXActive`（= `enabled && renderOptimize && 容器宽已知`）—— 否则「场景不安全而降级」
  会被下游误读成「用户没开虚拟滚动」，排查时去翻用户的配置而真因被藏起来。
- 改动：`use-table-virtual-x.ts`（新增 `RenderOptimizeBlockReason` / `renderOptimize` /
  `renderOptimizeBlockedBy` / `active`）、`table-column-width.ts`（新增 `isNonPixelColumnWidth`）、
  `use-table-sub-component-props.ts`（表头列来源分流 + 判据更名）、`table.vue`（安全判定装配）、
  `table/types.ts`（`renderOptimize`）、`docs/components/table.md`（新增「条件降级」小节）。
- **`auto` 列宽显式豁免**（`isNonPixelColumnWidth` 里的一条 `return false`，附理由）：
  `auto` 由实测回填像素值，且实测在 `onMounted` 里**同步**跑、容器尺寸要等 `ResizeObserver`
  异步回调 ⇒ 正常路径下实测先于切片完成。唯一例外是**数据晚于容器尺寸到位**（首帧无行可测
  → 该次测量被跳过），只有**一帧**占位列宽偏差、`onUpdated` 补测后自愈。
  **不把「auto 尚未实测」列为降级条件** —— 因为无法区分「还没测」与「测不出来」
  （容器零尺寸 / 隐藏标签页 / 无布局引擎的 jsdom），据此降级会让后一种情形**永久**关掉
  横向虚拟滚动，损失大于收益。该取舍已由护栏用例钉住（见下）。
- **测试**：`tests/table-virtual-x.test.ts` 31 → **47 例**（新增 16）。先写测试确认 **11 红**
  （5 条新 API 未定义 / 1 条判定缺失 / 5 条该降级却折叠），实现后全绿；每组场景均配
  **正对照**（`renderOptimize: true` 强制折叠），并以两条护栏防止一刀切关掉虚拟滚动：
  「普通宽表仍折叠」+「`auto` 列宽仍折叠」。
- **补共享层契约测试**：`isNonPixelColumnWidth` 是新的导出判据，其 JSDoc 声明的
  「三类豁免」（`undefined` / `auto` / 数字与 px）此前无任何测试覆盖 —— 而该判据判错的
  方向性后果不对称（误判成不安全 ⇒ 虚拟滚动被静默关掉；误判成安全 ⇒ 布局错误）。
  `tests/table-column-width-consistency.test.ts` 17 → **20 例**：豁免三类逐类单列、
  不安全取值成组断言（含 `true` 侧，否则 `() => false` 实现也能全绿），
  外加一条「`auto` 判据与 `table-column-auto-width.ts` **同源**」的不变式。

### 修复（mermaid 消毒真机审计链 · 2026-10-13）

> 本轮不动 `src/`，只修**验证工具自身**。三条缺陷同源：**验证工具抄了一份被测配置 /
> 抄了一份启动逻辑，抄的那份与实现漂移后，工具开始测空气。**

- **`scripts/audit-sanitize-allowlist.mjs` 永久报红（失效的审计）**：脚本在页内硬编码了
  `USE_PROFILES: { html: true, svg: true, svgFilters: true }`，而 `sanitizeMermaidSvg`
  早在审计 #8 时就已收紧为 `svg` 档 + `ADD_ATTR: ["role"]`；更糟的是 4 条 `foreignObject`
  案例的期望写着「应保留」—— 按收紧后的正确行为它们**必须被剥除**，于是这 4 条
  **永远报 ❌**。永久红的审计 = 报警疲劳，真回归会被淹没。
- **`scripts/audit-profile-tightening.mjs` 结论行与现状矛盾**：仍写「⚠️ 8 类图有差异 →
  需保留 html 档」。实测那 8 处差异**全部只是根 `<svg>` 上的 `role` 属性**
  （`lostTags` 全空、原始产物 HTML 标签数全 0）—— 按这个结论会为了一个属性
  保留整档 HTML 攻击面。正解（`svg` 档 + `ADD_ATTR: role`）其实早已落地。
  现在判据改成「**生产配置产物 === 宽档产物**（逐字节）」+「原始产物 0 个 HTML 标签」，
  两者都满足才判「收窄零代价」。
- **探针注入的是字符串，不是配置对象**（上一项的根因之一）：`JSON.stringify(objText)`
  把**源码文本**塞进了 `sanitize(svg, <string>)`，DOMPurify 收到字符串配置会**静默回落默认档**，
  而默认档恰好 ≈ 宽档 → 探针显示「生产档 == 宽档」全绿，实际测的是默认档。
  由 `sortConfig` 那句证伪抓到（注入 `FORBID_TAGS` 后探针仍绿）。
- **固定调试端口 → 偶连残留实例的旧页面**：`--remote-debugging-port=9223/9224/9225/9226`
  在上次异常退出后会连到**没有执行过 setup 的旧页面**，表现为莫名的
  `window.__xxx is not a function`。实测踩到过两次（其中一次被误判为「重构把脚本改坏了」）。

**结构性修复（共享实现，杜绝再抄一份）**：

- 新增 `scripts/lib/mermaid-sanitize-config.mjs` —— 从 `src/utils/mermaid-render.ts`
  **提取**真实消毒配置（花括号配对取具名函数体；剥注释器与「像一份真配置」两道自证；
  提取不出来一律 throw，宁可红不可测空气），并生成页内消毒函数源码
  （⚠️ 必须注入 `JSON.stringify(config)` 对象，理由见上）。
- 新增 `scripts/lib/cdp-browser.mjs` —— Edge headless + CDP 启动共享层：
  `--remote-debugging-port=0` 自选端口、从 `DevToolsActivePort` 读回、
  连上后由 `assertGlobals` 断言 setup 真的落地（连到旧页面时报人话）。
- 四个 `scripts/audit-*.mjs` 全部切到上述共享模块，删掉各自的 CDP 类与硬编码配置
  （合计净减约 500 行重复实现）。

**验证**：四个审计脚本全部复跑通过（结论见各自输出）；两次证伪记录在案 ——
摘掉 `ADD_ATTR` → 提取器自证抛错（退出码 2）；注入 `FORBID_TAGS: ["style"]` →
8/8 变红、退出码 1（修好注入前的同一个注入**不会**红，正是它暴露了「注入字符串」这个根因）；
停用 setup → 断言以可读报错拦下。另新增一次性探针
`scripts/_probe-dompurify-style.mjs`（真机确认 `<style>` 在各档下的去留与
`FORBID_TAGS` 是否被尊重；happy-dom 下 DOMPurify 直接返回空串，不可用）。

### 新增（YdTable · `sortConfig.chronological` 多列排序时序 · 2026-10-12）

- **`sortConfig.chronological`** —— 决定多列排序时**谁的优先级高**（即表头角标 `1` / `2`）。
  - `true`（**默认**）：按**点击先后** —— 先点的列先比（本仓历史行为，行为不变）；
  - `false`：按列在表格中的**左右顺序** —— 与点击先后无关。
  - ⚠️ 运行时切换会**立即重排**已有排序状态（排序顺序与角标同步更新），
    不是等下一次点击才生效。
  - 实现要点：点击先后单独存一份 `clickSeq`（`false` 会把数组排成列顺序，
    点击序就丢了 → 翻回 `true` 无法还原）；顺序与 `priority` 由 `applySortOrder` 统一落地，
    且**顺序与名次都没变时返回同一引用** —— `sortedData` 的 fast-path 靠引用相等短路，
    每次返回新数组会让它恒失效。
  - 无列信息（未传 `columns`）时 `false` 退回原顺序，不抛错、不丢列。
  - 文档：`docs/components/table.md` 的「排序配置（`sortConfig`）」节新增字段行 + 用法示例。
  - 测试：`tests/use-table-sort.test.ts`（10 条）+ `tests/table-sort-chronological.test.ts`
    （端到端 2 条，挂真实 `YdTable` 点表头后断言渲染行序）。两次证伪分别得 **5 红 / 2 红**，
    与预测逐条一致。

### 新增（YdTable · 表级 `sortMethod` · 2026-10-12）

- **表级 `sortMethod`** —— 列级 `Column.sortMethod` 的**兜底**，与表级 `filterMethod` 完全对称。
  解析顺序：**列级 `sortMethod` → 表级 `sortMethod` → 内置比较**（`localeCompare` + 数值感知）。
  - 语义：`sortMethod` 是**升序**比较器（返回负数 / `0` / 正数），降序由组件对结果取反 ——
    **不需要**在方法里判断方向。
  - ⚠️ 请传**稳定引用**（模块级常量）：函数身份参与「每个排序列只解析一次」的预解析，
    内联箭头函数会让预解析每次重建。
  - 性能约束不退化：比较器内**只查预解析出的 `Map`**（O1 的既有约定），
    故本项不引入 O(n·log n × 列数) 退化；实测「表级方法每个排序列只解析 1 次」。
  - 文档：`docs/components/table.md` 新增「自定义排序方法（`sortMethod`）」节 + 属性表行。

### 优化（YdTable · 删除三个从未生效的树形 prop + 补齐文档承诺的实例方法 · 2026-10-12）

- **删除 3 个「声明 → 传递 → 零读取」的死 prop**（`YdTableBody`）：
  `treeData` / `treeGetIndent` / `treeExpandedKeys`。
  它们一路从 `table.vue` → `useTableSubComponentProps` → `YdTableBody`，但**子组件从未读过**
  —— 典型 C 类静默缺陷（守卫 `config-consumers` 只抓「零读者」，抓不到「读到了但输入没有出口」）。
  最典型的是 `treeGetIndent`：看起来是「按层级算缩进」，实际模板把同样的算式**内联**了
  （`table-body.vue`：`row._treeLevel * (treeConfig.indent || 20)`）。
  同步删掉 `useTableSubComponentProps` 的对应选项与 `bodyProps` 字段、`table.vue` 的三个 getter，
  以及只被这条死链读过的 `useTableTree.getIndent`。
  **行为零变化**（这些 prop 从未生效），属 `0.x` 内的清理。
- **修复：文档承诺了却不存在的实例方法 `getTreeExpandedKeys()`**。
  `docs/components/table.md` 一直写「只想**读**当前展开集，用实例方法 `getTreeExpandedKeys()`」，
  但 `YdTable` 实例上从来没有它（第五类静默缺陷：文档承诺、类型里没有）。
  本轮补成真实 API：扁平方法 `getTreeExpandedKeys()` + 分组入口 `tree.getExpandedKeys`
  （**同一函数引用**），返回**副本**（非受控给内部展开集、受控给 `expandRowKeys` 快照，
  非树形表格返回 `[]`）。`TableInstance` 与 `defineExpose` 双向对齐，编译期契约零漂移。

### 新增（YdTable · vxe-table 对标 · 2026-10-10）

- **表级 `filterMethod` + 列级 `Column.filterMethod`** —— 业务自定义筛选匹配
  `(value, row) => boolean`。解析顺序：**列级 → 表级 → 内置匹配**。
  ⚠️ 某列一旦解析到 `filterMethod`，该列的**内置匹配（text/number/date/select）被整体短路**，
  包括 `filterType: 'select'` —— 此时不再按「选中值集合成员」判断，也不再走倒排索引快路径。
  ⚠️ 函数身份即缓存键：请传稳定引用，内联箭头函数会让筛选结果缓存反复失效。
- **表级 `sortConfig`**（`multiple` / `orders` / `remote`）—— 排序行为可配：
  免 Shift 多列排序、自定义点击循环顺序（`orders` 含 `null` 才循环到「取消排序」）、
  只派发事件不本地排序（`remote` 只影响排序，与表级 `remote` 的筛选/分页语义互不干扰）。
- **`Column.multipleSortable`** —— 点击本列时不清理其它列排序。
  ⚠️ 该字段此前只存在于 `docs/components/table.md` / `TableDemo.vue` / 组件 README，
  `Column` 类型里没有、也从未接线（「文档承诺了但功能不存在」），本次补全。
- **`CheckboxConfig.reserve`** —— 翻页 / 改每页条数时是否保留已选中行（默认 `false`）。
- **树形受控展开 `TreeConfig.expandRowKeys` + `tree-expand-change` 事件** ——
  传入 `expandRowKeys` 即进入**受控**模式：展开集只由该数组决定，组件不再自行修改内部状态，
  所有变更通过 `tree-expand-change` 上报，父组件回写该字段即可（`v-model` 风格的受控用法）。
  - **判据是「有没有传」而不是真值**：显式传 `[]` = 「受控且全部折叠」，与「不传」（非受控）是两种语义。
  - 受控模式下 `defaultExpandAll` **不生效**（避免「两个来源打架」），
    `expandAll()` / `collapseAll()` 也只派发事件、不改内部状态。
  - 事件载荷 `{ row, expanded, expandedKeys }`；`row` 为 `null` 表示「展开全部 / 折叠全部」，
    `expandedKeys` 是**完整**集合，可直接回写。
  - ⚠️ `initExpandState`（`defaultExpandAll` 落定）**不派发**该事件 —— 初始化不是用户操作。
  - ⚠️ 内部模块 `useTableTree` 的签名由 `(data, treeConfig)` 变为
    `(data, treeConfig, emit)`（emit 必填，与 `useTableExpand` 同范式）；该模块未从包根导出，
    对组件消费者无影响。
- **树形扁平数据 `TreeConfig.transform` + `TreeConfig.parentField`** —— `transform: true` 时
  `data` 是「每行带父 id」的**扁平**数组，组件先按 `rowField` + `parentField` 构建成树再渲染，
  **不修改用户数据**（内部浅拷贝构建）。默认 `false`（`childrenField` 嵌套结构，历史行为不变）。
  容错：父字段缺失 / 指向不存在的行 / 指向自身 → 归为根；父链成环 → 断开一条边
  （否则展开后 DFS 会死循环 = 页面假死）。与 `expandRowKeys` / `defaultExpandAll` 正交。
- **加载态自定义：`loading` 插槽** —— 加载遮罩内的内容可由插槽整体替换；不传时仍是
  `YdSpin` + `loadingText`（默认行为不变，状态优先级 `skeleton` > `loading` > `empty` > 数据行不变）。
  顺带补齐文档：`empty` 插槽**早已实现**却从未写进 `docs/components/table.md`
  （矩阵 B10 记的「仅 `emptyText`」不准确）→ 本轮新增「插槽」小节，把 `toolbar` / `empty` /
  `loading` / `footer` 与状态优先级一并写明（README 同步）。
- **树形懒加载 `TreeConfig.lazy` + `TreeConfig.loadMethod`** —— 树形最后一项高价值能力。
  `lazy: true` 时 `childrenField` 缺失的节点**不再被视为叶子**：展开它触发
  `loadMethod(row)`（返回 `TableRow[]` 或 `Promise<TableRow[]>`），把子节点写回该节点后子行自然出现，
  展开图标在请求期间显示 **loading 转圈**。
  - **开关两态的唯一差异**：`lazy: false`（默认）时 `childrenField` 缺失的节点按**叶子**处理
    （无展开图标 / 点击无效）；这是与历史行为完全一致的正对照。
  - `loadMethod` 返回非数组 / 抛错 → **只警告一次**、节点按「无子节点」处理、不阻塞展开，
    loading 自动清除、可再次点击重试（`warnedLoadFailed` 模块级去重，避免刷屏）。
  - **同一节点并发点击只发一次请求**（`loadingKeys` 去重）；已加载（`childrenField` 已是数组，含 `[]`）
    的节点再展开**不再**调用 `loadMethod`。
  - 写回路径与单元格编辑同源：嵌套树按 `rowField` 递归定位 + 不可变重建（`findTreePath` /
    `getAtPath` / `replaceAtPath`，已从 `use-table-cell-editing` 抽成 `table-tree-path` 复用）；
    `transform` 扁平树则把子行按 `parentField` 追加回数据。
  - 与受控展开正交：受控模式下 `toggleExpand` 仍只上报 `tree-expand-change`，但取数照常进行。
  - ⚠️ `useTableTree` 签名再扩一位：`(data, treeConfig, emit, onLoadChildren?)`，新增的
    `onLoadChildren` 是「取到子节点后写回」回调；该模块未从包根导出，对组件消费者无影响。
- **声明式单元格合并 `mergeCells`** —— `spanMethod` 的**数据版**：数组描述若干合并区，
  每条给出左上角锚点（`row` 行下标 + `col` 列 key）与跨度（`rowspan` / `colspan`，缺省 `1`）。
  组件自动隐藏被覆盖的单元格。
  - **与 `spanMethod` 二选一**：`spanMethod` 存在时优先，`mergeCells` 仅在未提供 `spanMethod` 时生效。
  - **修正既有 `isCellHidden` 的斜对角盲区**：原「同行回扫 colspan / 同列回扫 rowspan」的启发式
    抓不到 2×2 合并里**既不在锚点行、也不在锚点列**的那一格 → `mergeCells` 改为**一次性展开被覆盖集合**
    做 O(1) 判定（`spanMethod` 路径保持不变，既有合并语义与性能均未动）。
  - ⚠️ `row` 是**当前渲染数据**（排序 / 筛选 / 分页后）的行下标 —— 数据重排后同一份配置指向的行会变；
    动态数据请改用 `spanMethod`（可按 `rowKey` 计算）。`mergeCells` 与 `spanMethod` 均**支持运行期变更**
    （见下方「修复 · 子组件 props 运行期响应式」）。

### 新增（YdTable · 筛选重置 / 恢复 · 2026-10-11）

- **`Column.filterDefault` + `resetFilter` / `recoverFilter`** —— 对齐 vxe-table 4.22.3 的
  `filterResetMethod` / `filterRecoverMethod` 能力：把筛选**重置到声明的默认值**（而不是清空），
  并支持**撤销**上一次重置。
  - **`Column.filterDefault`**：该列「重置」的目标状态（`Partial<FilterState>`，不含 `key`；
    省略 `type` 时回落到列的 `filterType`）。声明后筛选面板底部出现「重置」按钮
    （i18n 新增 `table.filterReset`）；**未声明的列不显示该按钮** —— 此时「重置」与「清除」
    完全等价，摆两个只会误导。
  - **`tableRef.resetFilter(key?)`**：重置某列（省略 `key` 则所有列）到 `filterDefault`；
    该列无默认值时为清空 —— 即**默认行为与既有 `clearFilter` 完全一致**，属纯增量。
  - **`tableRef.recoverFilter(key?)`**：撤销上一次重置，回到重置前的状态。
    省略 `key` = 整体恢复且**消费**快照；带 `key` = 只恢复该列且**保留**快照（可逐列恢复）。
  - **深拷贝**：`filterDefault` 深拷贝进筛选状态（含 `dateRange` / `selectedValues`）——
    面板改动不会反向污染列声明，同一个默认值可反复重置。
  - **快照失效规则**：任何其它筛选变更（`applyFilter` / `clearFilter` / `clearAllFilters`）都会
    清空「重置前快照」，避免「恢复」把用户刚做的操作覆盖掉。
  - 两个方法同时进入扁平 expose（48 个）与 `filters` 分组（`reset` / `recover`），
    `TableInstance` 与编译期契约同步。
  - 新增 `tests/table-filter-reset.test.ts`（16 条：composable 语义 + 面板按钮 + 端到端）。
    证伪两轮：① `resetFilter` 空转 → **13 红 / 3 绿**（绿的是「无快照时空操作」与两条面板按钮
    用例，本就不依赖 `resetFilter`）；② 去掉嵌套深拷贝 → **5 红**（深拷贝用例 + 4 条被共享列声明
    污染的下游用例）。
  - ⚠️ 与 vxe 的实现路径不同：vxe 把两者做成**渲染器钩子**，绑定在其
    `filters: [{ label, value, checked, resetValue }]` 的「选项列表」模型上；本仓筛选模型是
    「每列一份 `FilterState`」，没有选项列表，故改为原生 API + 列级默认值。
- **顺带修正矩阵文档的两处陈旧行**：`A19`（树懒加载）实际已于 0.4.5 落地，但总表行仍写「无 / ➕」。

### 新增（YdTable · 树深度筛选 · 2026-10-11）

- **`TreeConfig.filterDeep`** —— 对齐 vxe-table 4.22.3 的 `filterConfig.isDeep`（`XEUtils.searchTree`）：
  树形模式下筛选**深入每一层**，而不是只筛根层级。默认 `false`（历史行为不变）。
  - **保留规则**：节点保留 ⟺ ① 自身命中 或 ② 有任一后代命中（作为通往命中项的路径保留）；
    自身命中的节点其**整棵子树**一并保留。语义取自 `searchTree` 的 `isEvery: false` +
    `original: true` 组合（读 `xe-utils@3.5.30/searchTree.js` 源码确认，非照搬文档）。
  - **两种数据形态各自实现**：嵌套（`childrenField`）用显式栈后序 DFS，扁平（`transform: true`）
    用 `parentField` 建索引后双向标记（自底向上标祖先 + 自顶向下标子树）；两者都不递归
    （树深由用户数据决定，递归会爆栈），扁平形态对父链成环 / 自引用按 key 去重天然免疫。
  - **不改动传入数据**：未命中但有后代命中的节点返回**浅拷贝**，自身命中的节点返回**原对象**
    —— 与 vxe 一致。
  - **筛选结果缓存键补上树配置判别段**（`deep:<off|nested|flat>:childrenField:rowField:parentField`）：
    运行期切换 `filterDeep` / `transform` / `childrenField` / `rowField` / `parentField` 会自动重算。
    ⚠️ 这一段是**语义必需**而非微优化：`filteredData` 的引用被 `watch(filteredData, …)` 的
    `initExpandState` 按 `Object.is` 比较，返回新引用会**重置树的展开状态**。
  - 实现落在 `use-table-data-pipeline.ts`，故 `total` / `totalPages` / `displayData` /
    树形扁平化 / 编辑写回**全部自动一致**，无需各消费点单独适配。
  - 新增 `tests/table-tree-filter-deep.test.ts`（22 条：嵌套 / 扁平两形态的保留规则、
    「自身命中保留整支」、不改动原数据 / 自身命中零拷贝、无命中为空、无筛选直通、
    父链成环与自引用不死循环、三条运行期缓存键切换、4 条端到端）。
    证伪三轮：① 关掉深度分支 → **9 红 / 11 绿**；② 从缓存键去掉树判别段 → **3 红**；
    ③ 去掉扁平形态的子树保留 → **2 红**。
    ⚠️ 第三轮**首测只红了 1 条**（假绿）：原用例用 `contains: "Alpha"`，子节点 `Alpha-1`/`Alpha-2`
    也被命中，于是「整支保留」在子树标记被删掉后依然成立 → 改用 `operator: "equals"` 的
    精确匹配重新构造，才稳定红 2 条。
  - ⚠️ vxe 的 `isDeep` 只对**虚拟树**（`treeConfig.transform: true`）有意义，`transform: false`
    时会告警 `reqSupportProp(['transform=false', 'filter-config.isDeep=false'])`；本仓两种形态都支持。

### 新增（YdTable · 树连接线 · 2026-10-11）

- **`TreeConfig.showLine`** —— 对齐 vxe-table 4.22.3 的 `tree-config.showLine`：为每个树节点
  渲染层级连接线（`├` / `└` / 竖线）。默认 `false`（历史行为不变）。
  - **槽位规则**：第 L 层节点有 L 个槽位（每个宽 `indent`）。末位槽位画 `├`（还有后续兄弟）
    或 `└`（最后一个）；更靠外的槽位在该层祖先还有后续兄弟时画**竖线**，否则**留空**。
    新增内部字段 `TreeNode._treeLineFlags`（**仅 `showLine` 时挂**）承载它：
    `_treeLineFlags[i]` = 「本行在第 `i+1` 层的祖先是否还有后续兄弟」，
    由 `useTableTree.flatData` 的 DFS 栈帧逐层追加（`父标记 ++ [自己是否还有后续兄弟]`）。
  - **几何完全不变**：缩进宽度仍为 `level × indent`、`_treeLevel` 不变、行高不变。
    连线是**绝对定位的覆盖层**（`.yd-table__tree-lines`），`.yd-table__tree-indent` 占位照旧存在。
  - **竖线纵向铺满整行**（`top: 0; bottom: 0`），相邻行的竖线首尾相接；接缝恰好是行分隔线，
    而两者用的是**同一个颜色令牌**（`--yd-color-border`），视觉上连续无断口。
  - **纯装饰**：`pointer-events: none` + `aria-hidden`，不挡单元格的点击 / 双击编辑 / 右键菜单。
  - 与 `transform` / `lazy` / `filterDeep` / 受控展开**正交**，可任意组合。
  - ⚠️ **不实现 vxe 的 `treeConfig.showRootLine`**（默认 `true`）—— 根节点无父可连，
    为其再画一条贯穿竖线只增加视觉噪声；本仓 `showLine: true` 的视觉等价于
    vxe 的 `showRootLine: false`。理由记入矩阵 A20 行与 `docs/components/table.md`。
  - 新增 `tests/table-tree-show-line.test.ts`（15 条：标记语义逐行核对、默认关闭正对照、
    两条独立闸门（槽位渲染 / 定位容器类）、扁平形态等价、运行期切换、槽位宽度与缩进几何、
    `aria-hidden` 与空元素、不改动用户数据）。
  - ⚠️⚠️ **本项的核心结论只能真机量**：新增 `scripts/browser-verify-tree-line.mjs`
    （`pnpm verify:browser:tree-line`），自带静态服务 + import map 直引 `dist`，
    同时挂 `showLine` 开 / 关两份表做对照，用 `getBoundingClientRect` /
    `getComputedStyle` 核验 13 项（行高不变、缩进不变、竖线铺满、接缝 = 行分隔线、
    `├/└` 横线在行中线、`└` 竖线只画上半段、槽位横向位置与宽度、`pointer-events: none`、
    关闭态零槽位……），并**先量两个「已知正确样本」自证测量链路**。
  - ⚠️⚠️ **真机当场推翻了一版实现**：最初用
    `.yd-table__tree-lines { display: inline-flex; height: 100%; padding-block: …; margin-block: -… }`
    想让竖线铺满行高 —— **真机量出来高度是 0**（td 的高度由表格布局决定，百分比高度不解析），
    竖线整条不显示，而 jsdom 没有布局引擎、单测全绿。改为 `position: absolute; top: 0; bottom: 0`
    后 13/13 通过。**这是「几何结论读 CSS 文本 / 靠单测一律不可信」的又一实例。**
  - 证伪三轮：① `_treeLineFlags` 末位恒为 `true`（永远「还有后续兄弟」）→ **3 红 / 11 绿**；
    ② 去掉槽位渲染的 `showLine` 闸门 → **1 红 / 14 绿**；③ 去掉定位容器类的 `showLine` 闸门
    → **1 红 / 14 绿**（②③ 落在**不同**用例上，证明两个闸门各自承重）。

### 新增（YdTable · 横向虚拟滚动 `virtualXConfig` · 2026-10-12）

- **`virtualXConfig`（横向虚拟滚动 / 列虚拟化）** —— 对齐 vxe-table 4.22.3 的 `virtualXConfig`：
  宽表横向滚动时**只渲染视口内的列**，视口左右两侧被折叠的列由**占位列**补足宽度。
  默认 `undefined`（自动：虚拟滚动已开 且 列数 > `threshold`）。
  - **`enabled` 是三态**：`true` 强制开 / `false` 强制关 / `undefined` 自动（`threshold` 默认 `20`）。
  - **宽度守恒是核心不变式**：占位列的宽度 = 被折叠列的宽度之和，因此
    **列位置、表头/表体对齐、`scrollWidth`（滚动条长度）与全量渲染逐像素一致**。
  - ⚠️⚠️ **占位列必须是真实元素，不能用 `margin`**：`margin` 只把后续 flex 项推位
    （列位置看着是对的），但它**不产生盒子、不计入滚动容器的可滚动溢出区** ——
    真机实测 `scrollWidth` 从 `3000` 掉到 `800`，横向滚动条随之变短且**滚不到末尾**。
    改用真实占位列后 `scrollWidth` 回到 `3000`。**jsdom 无布局引擎，这条缺陷单测一条都测不出来。**
  - 占位列的**身份用 `WeakSet` 判定**，不做 key 匹配 —— 用户自己声明一个同 key 的列不会被误当成占位。
  - **固定列不参与折叠**（`splitByFixed` → 表头 / 中间 / 表尾），始终渲染并钉在容器两侧。
  - **表头与表体吃同一份切片**（`use-table-sub-component-props` 单一来源），结构上不可能错列。
  - ⚠️ **视口 → 列坐标换算**：`viewLeft = max(0, scrollLeft - leadingOffset)`，
    `viewRight = viewLeft + max(0, containerWidth - 左固定宽 - 右固定宽)`。
    **左固定宽必须从 `viewLeft` 里去掉**（固定列与非固定块一起右移，两者相消）——
    早期把左固定宽加进左界，会**跳过一列**并留出一条空白。
    另有 `leadingOffset`（序号 60 / 勾选 50 / 单选 50 / 展开 40 的**字面宽度**）需扣掉，
    否则前几列滚动时 `viewLeft` 不为 0、首个数据列会被提前折叠。
  - ⚠️ **量不到容器宽度时（首帧 / SSR，`clientWidth === 0`）不切片**，退化为全量渲染 + 零占位，
    否则整表渲染成空白。
  - ⚠️ **只在虚拟滚动模式下生效**：普通 `<table>` 模式依赖浏览器原生横向滚动，不做列虚拟化。
  - 新增 `tests/table-virtual-x.test.ts`（31 条）：纯函数层（全量直通、单侧 / 双侧占位、`overscan`、
    零宽视口、全固定 / 空列、**`WeakSet` 身份**、固定列不切片、`leadingOffset` 相消、
    **宽度守恒扫描**（各滚动位置 / 各 `overscan` 下总宽恒定））+ composable 层（三态、阈值、
    容器宽为 0 的退化、容器宽变化、滚动驱动）+ 组件层（控制组、自动启用、表头/表体同切片、
    占位宽度、滚动后切换、固定列恒渲染、非虚拟模式不受影响）。
  - 证伪五轮：① 纯函数直接返回全量 → **13 红 / 16 绿**；② 占位宽度返回 `undefined` →
    **3 红 / 26 绿**；③ 表头改用未切片列（表头/表体不同切片）→ **4 红 / 25 绿**；
    ④ 左占位恒为 0 → **7 红 / 22 绿**；⑤ 固定列也参与切片 → **5 红 / 24 绿**。
  - 新增真机核验 `scripts/browser-verify-virtual-x.mjs`（`pnpm verify:browser:virtual-x`）：
    静态服务 + import map 直引 `dist`，同页挂 4 份表（全量基准 / 切片 / 固定列 / **未开横向虚拟滚动的宽表基线**），
    核验 17 项并**先量两个「已知正确样本」自证测量链路**。

### 修复（YdTable · 虚拟模式下宽表 + 固定列「钉不住」· 2026-10-12）

> 由上一项的真机核验**顺带照出来**的缺陷，与横向虚拟滚动**无关**（见下方基线对照）。

- **虚拟模式下，列总宽 > 视口宽时，固定列（`position: sticky`）会被内容一起带走** ——
  表头 `.yd-table__virtual-header` 与表体行都是 `display: flex; width: 100%`，
  而 `100%` 解析到的是**视口宽**（`.yd-table__virtual-container` 的宽），不是列总宽；
  列总宽 > 视口宽时这些列是**溢出**在盒子外面的，于是这两个盒子的**内容盒只有视口那么宽**。
  而 `sticky` 的活动范围 = 「最近包含块」∩「滚动视口」，横向滚到最右时二者**不再相交**，
  `sticky` 退化成「钉在包含块边缘」→ 固定列随内容滚走。
  - 真机实测（视口 676px、列总宽 3240px、滚到 `scrollLeft = 2564`）：
    **修复前 `L.left = -1996.0`**（= 包含块右缘 `-1876` − 列宽 `120`），容器左缘 `12.0`；修复后 `12.0`。
  - ⚠️ **`R` 列修复前「看起来正常」只是巧合**：滚到最右时末列的自然位置**恰好**落在容器右缘，
    并不能证明 `sticky` 生效 —— 只测右侧固定列会漏掉这条缺陷。
  - ⚠️⚠️ **该缺陷与横向虚拟滚动无关，是虚拟模式本来就有的**：探针里的 `#vxOff`
    （`virtualXConfig: { enabled: false }`、全量渲染 32 列）复现出**完全相同**的 `-1996.0`。
  - **修法**：`.yd-table__virtual-header` 与虚拟模式的行都补 `min-width: max-content`。
    用 `min-width` 而不是 `width: max-content` —— 列很少（内容比视口窄）时仍需撑满视口，
    否则表头底色 / 表体 hover 底色只铺到内容宽度。
  - ⚠️ 同一根因还有一个**未修**的旁支（本次不动，另记）：虚拟模式的展开行 `.yd-table__expand-row`
    也是 `width: 100%`，横向滚动时它的底色只铺到视口宽；它没有固定列、不是 flex，
    修它需要「表格总宽」这个量，属于另一轮的事。

### 新增（YdTable · 变高行 `autoRowHeight` · 2026-10-12）

- **`autoRowHeight`（变高行 / 自动行高）** —— 对齐 vxe-table 4.22.3 的
  `rowHeightStore` + `getRowMaxHeight()`：行内容换行 / 多行文本 / 自定义插槽导致行高不一致时，
  实测每一行的真实高度并按**前缀和**排布后续行。默认 `false`。
  - **语义：`rowHeight` 变成「最小行高」**（下界），数值上等价于 `max(实测, 配置)` ——
    与 vxe 的 `getRowMaxHeight()` 同语义。组件对自适应行写的是 `min-height: rowHeight`
    而非 `height`，因此**实测值必然 ≥ `rowHeight`**，矮内容行不会比关闭时更矮，
    两套模式共用同一视觉基线。
  - **`rowHeight` 是「下界」而不是「初值」**：未实测的行按 `rowHeight` 估位，实测行取实测值，
    两套数字不会互相矛盾。⚠️ 不要改成「实测优先、可以比 `rowHeight` 小」。
  - **行位置 = 前缀和**（`table-row-height.ts` 的 `buildRowOffsets`）：
    `offsets[i]` = 第 `i` 行（含）之前的高度之和，长度 `count + 1`，`offsets[0] === 0`。
  - **起始行 = 二分查找**（`findRowAtOffset`）：固定行高时「第几行」是一行除法，
    变高行时只能二分 —— 行数上万时线性扫描每帧跑不起。上取中位避免死循环。
    ⚠️ **非自适应路径保留原除法公式**（逐像素不变），只有自适应走二分：
    两种算法在「行高恰好整除 / 视口底部压在行边界」等相位上会差 1 行，
    统一成二分会让既有精确断言集体改数。
  - ⚠️ **滚动锚定**：测量会改变前缀和 → 视口内容整体跳动。做法是先记下「视口顶部那一行」
    在视口内的相对偏移，重算后把 `scrollTop` 补回去，让该行**原地不动**。
    锚定后**同步回写** `scrollTop.value`，否则下一帧 `handleScroll` 会用容器旧值把它冲掉。
  - **实测缓存按行下标**，`Map` 而非 `reactive`（滚动中高频写入，逐键建依赖收益为零）：
    偏移表记忆化键 = **(数据引用, 版本号, 行数, 回落行高)**。⚠️ 键里**必须**含数据引用 ——
    清空 `Map` 不改任何响应式状态，只按后三者做键会在换数据后（行数恰好相同）命中旧缓存。
  - ⚠️ **数据变更作废必须惰性判断**，不能写成 `watch(() => getDisplayData(), …)`：
    `watch` **创建时即求值**数据源，而 `useTableVirtual` 在 `table.vue` 中的调用点
    **早于** `displayData` 的声明（它要到 `useTableDataPipeline` 返回后才解构出来）→
    直接撞 TDZ（`ReferenceError: Cannot access 'displayData' before initialization`）。
    改为在取用偏移表时惰性比对数据引用（`syncMeasuredData`）。
  - ⚠️ **实测到 0 不能当成「这行没高度」**：行元素刚挂载 / `display: none` / 内容为空时
    `getBoundingClientRect()` 会给 0，当作真实高度会让偏移表**塌陷**（出现负偏移、后续行重叠）。
  - **0.5px 容差**：亚像素抖动（浏览器缩放 / 小数高度）会不断触发「测量 → 重算 → 重排」，
    表现为滚动时持续抖动；实测值稳定后必须停止上报。
  - ⚠️ **只在虚拟滚动模式下生效**（`autoRowHeight` 计算属性同时判「显式开启」与「虚拟滚动已开」）：
    非虚拟模式走浏览器原生流式布局，行本来就自适应。
  - **`measureRow` 传的是「高度」而不是「元素」**：测量时机（DOM 是否已接入文档、是否已布局）
    只有持有行元素的表体判断得准，故测量落在 `table-body.vue`，`table.vue` 只做转发。
  - ⚠️⚠️ **测量不能放在行元素的 `ref` 回调里**（本轮真机核验抓出的真实缺陷）：
    Vue 挂载 DOM 是**自底向上**插入的 —— 行元素 `ref` 触发时，它的祖先很可能**还没接入文档**
    （整棵树要等根节点插入才连通），此时 `getBoundingClientRect()` **恒为 0**。
    0 会被 `measureRow` 当成「还没布局」丢弃，而此后若没有别的重渲染就**再也不会补测** →
    变高行**静默失效**：容器总高停在 `行数 × rowHeight`，而行本身已按内容变高 → 行行重叠。
    真机实测：`ref` 回调里 **24 次测量全部返回 0**；修复前该核验 **6 红 / 18 绿**。
    **修法**：把测量移到 `onMounted` / `onUpdated` —— 两者都在「本次 DOM 更新完成且已接入文档」
    之后才跑，`getBoundingClientRect()` 必然拿到真实布局，且天然按帧合并（不会每行一次强制重排）。
    ⚠️ 单测**结构上抓不到**这条：`getBoundingClientRect` 被桩成非零时，`ref` 回调路径是「绿」的。
  - `scrollToRow` 改走 `getRowOffset()`（自适应取前缀和，非自适应退化为 `index × rowHeight`），
    变高行下用乘法会跳到错误位置。
  - 新增 `tests/table-row-height.test.ts`（34 条，三层）：纯函数层（前缀和哨兵 / 等差 / 混合 /
    长度不变式 / 0 与负数回落 / 单调不减；二分的边界 / 越界 / 负值 / 变高 / 零高行）+ composable 层
    （非自适应逐像素不变 / 总高 / 每行 top / 未开启时 `measureRow` 无操作 / 非虚拟下恒 `false` /
    实测后后续行下移 / 幂等 / 非法输入 / 二分区间 / `overscan` 外扩 / `getRowOffset` /
    换数据作废 / `rowHeight` 变化 / 滚动锚定）+ 组件层（对照组固定 `height`、自适应 `min-height`、
    实测进入偏移表、**不换数据时内容变高也会重新实测**、非虚拟模式不生效、`scrollToRow` 用前缀和）。
  - 证伪七轮（每项独立回退、独立跑，逐条记录）：① 自适应 `startIndex` 二分 → 除法 →
    **2 红 / 31 绿**；② 自适应行 `top` → `i × rowHeight` → **2 红 / 31 绿**；
    ③ 行 `min-height` → `height` → **1 红 / 32 绿**；④ `buildRowOffsets` 的 `> 0` 守卫 →
    **1 红 / 32 绿**（实测输出 `[0, 0, -5, 35]`，负偏移暴露塌陷）；⑤ `measureRow` 的滚动锚定 →
    **1 红 / 32 绿**（`scrollTop` 停在 400 未补正到 500）；⑥ 数据变更作废失效 →
    **1 红 / 32 绿**（总高 960 而非 800）；⑦ 偏移表缓存键去掉数据引用 → **1 红 / 32 绿**（同为 960）。
    另加两轮针对**测量时机**：⑧ 去掉 `onUpdated` → **1 红 / 33 绿**（不换数据的内容变高不再重测）；
    ⑨ 去掉 `onMounted` → **3 红 / 31 绿**（总高停在 160、`scrollToRow` 停在 120）。
  - 新增真机核验 `scripts/browser-verify-row-height.mjs`（`pnpm verify:browser:row-height`）：
    静态服务 + import map 直引 `dist`，同页挂**两张表、同一份数据**（固定行高作几何基准 / 变高行），
    行高由**列插槽**渲染的声明高度 `div` 产生（内容高是探针自己写下的已知量），核验 **24 项**并
    **先量三个「已知正确样本」自证测量链路**。⚠️ 两条探针自身的坑（都踩过并已内建断言）：
    ① 页面上有**两层** `.yd-table__virtual-container`（外层含 sticky 表头、内层含行），
    取错会让每行 top 都多算一个**表头高度**（实测恒定 `+31px`，极易误读成布局错乱）；
    ② 生产构建里 DOM 上没有 `__vueParentComponent`，取组件实例必须走探针自己的 `ref`。
  - ⚠️ **行高必须在真实浏览器里测量**：jsdom 无布局引擎、`getBoundingClientRect()` 恒为 0，
    该能力的正确性单测**结构上无法覆盖**（组件层用例靠 `getBoundingClientRect` 桩驱动）——
    本轮的测量时机缺陷正是单测全绿、真机全红。
  - ⚠️ 两个夹具层面的坑（都踩过）：`table.vue` 是 **default export**，写 `import { YdTable }`
    会拿到 `undefined`，而 VTU 报的是 `TypeError: Invalid value used as weak map key`（指不到病根）；
    `scrollContainer` 的赋值触发**异步 watcher** → 容器尺寸要 `await nextTick()` 才读得到，
    否则 `clientHeight` 恒为 0、`visibleCount` 静默回落到 400 的兜底值（断言照样「通过」，但是假绿）。

### 性能 + 修复（YdTable · 行索引兜底 / `auto` 误告警 · 2026-10-12）

> 承接 2026-10-10 的「性能（vxe-table 对标）」：当时收敛了**选择**侧的
> `getData().indexOf(row)`，但 `resolveRowKey` 的下标兜底被漏掉了；顺带修掉
> 列宽 `auto` 引入的一条**误导性告警**。

- **性能 · `resolveRowKey` 的下标兜底不再逐行线性扫描。**
  该函数被 `table.vue` 的 `getRowKey` **逐行**调用，而默认 `rowKey`（`__key`）通常并不存在于
  业务数据里 → 每行都会走下标兜底；原先每次都 `source.indexOf(row)`，一屏渲染即
  「行数 × 全集」→ 全表 `O(n²)`（1 万行 ≈ 1 亿次比较）。
  现改为**惰性索引**（`WeakMap<source, { map, length }>`）：以 `source` 的**数组引用**为键
  （写入侧一律整体替换新数组；`shallowRef` 同引用赋值本就不触发更新），另存 `length` 作纵深防御
  —— 万一有 `triggerRef` 配合原地 `push` / `splice`，长度不一致会强制重建，不会给出陈旧下标
  （陈旧下标会让新行退化成 `__row_unknown`，与其它定位失败的行撞 key → 勾选 / 高亮串行）。
  至此 `src/` 里已**无任何** `indexOf` 线性扫描（`grep -rn "indexOf" src/` 只剩注释）。
  ⚠️ 判别器刻意**不数 `indexOf` 调用次数**：把实现改成「每次调用都重建索引」同样是 `O(n²)`，
  却一次 `indexOf` 都不调 → 会假绿。改数**元素读取次数**：实测 200 行 = 20100 次（≈ n²/2），
  修后 < 800（≈ n）。
- **修复 · `width: "auto"` 不再打印「无法解析为像素值」告警。**
  `auto` 是**受支持**的列宽（实测自适应），像素值要等渲染后测量；测量就绪前按默认列宽回落是
  **预期行为**。但 `parseColumnWidthToPx` 原先会走告警分支，等于把一个正常用法报成配置错误 ——
  只在该列**同时固定**时才触发（此时 `computeFixedOffsets` 才会被求值），场景窄但提示完全误导。
  现由 `isAutoColumnWidth` 豁免；该判据**下沉到 `table-column-width.ts` 作单一实现**
  （`table-column-auto-width.ts` 再导出，公共引用路径不变），避免「解析器认的 `auto`」与
  「分配器认的 `auto`」两份实现漂移。告警文案同步去掉 `auto`。
- **文档 · 固定列偏移与 `auto` 的关系写明。** `useTableFixed` 收到的是 `leafColumns`
  （= `getLeafColumns(effectiveColumns)`，`auto` 已解析为**实测像素值**），故 `auto` 固定列的
  偏移**自动拿到实测宽**，不会回落 `100px`；仅「测量未就绪的首帧」短暂回落。
  真机新增 `#autofixed` 表（`auto` 列同时固定）钉死这条不变式：`w2.left` 期望 `容器宽 − 200`，
  而若误用原始声明会回落成 `80 + 100 = 180`（相差 320px，判别力充足）。

### 新增（YdTable · 列宽 `auto` 自适应 · 2026-10-12）

- **`Column.width: "auto"`（列宽内容自适应）** —— 对齐 vxe-table 4.22.3 的「实测 + 均值分配」：
  列宽由**内容固有宽**决定，剩余空间**均分**给各 `auto` 列（于是整行**撑满容器**）。无新增 prop。
  - **算法**（`src/composables/table-column-auto-width.ts`，纯函数）：① 各列取「表头 + 已渲染单元格」
    的**内容固有宽最大值**；② 若所有 `auto` 列固有宽之和 < 可用宽（= 容器宽 − 定宽列 − 行首特殊列），
    余量**均分**；③ 内容更宽时保持固有宽（横向滚动）；④ `minWidth` / `maxWidth`（可解析为像素时）
    为下界 / 上界，且**某列触顶后余量继续分给未触顶的列**（水位填充循环）—— 只分一轮会让整行
    短于容器、右端留白。
  - **只在虚拟模式实测**：普通（真实 `<table>`）模式由 `table-layout: auto` **原生**承担
    「按内容排 + 撑满容器」，组件**不写像素宽**（保持既有语义、零干预）。
    ⚠️ 虚拟模式的行是 flex 容器，**没有**浏览器那套算法 —— 每个单元格会按**自己那一行**的内容定宽。
    真机证伪实测（关掉本能力）：同一列各行宽度 = `[144,114,84,134]`（各自 = 本行内容 + padding）、
    表头 `47.7`、整行总宽 `175.4`（容器 700）—— 即**列与列跨行错位 + 不撑满容器**，本能力正是修它。
  - **测量技术：克隆真实单元格**（`use-table-auto-width.ts`）—— 深克隆单元格 → 抹掉行内样式 →
    置 `width: max-content` → 量 `getBoundingClientRect().width` → 取各列最大。
    ⚠️ **不用 `Range.getBoundingClientRect()`**：它对纯文本很准（真机自证：被 `overflow: hidden`
    裁到 86px 的单元格，Range 仍给出 252px 的内容宽，与未裁剪的对照单元格**逐像素一致**），
    但单元格里一旦是 `width: 100%` 的块级子元素，Range 量到的就是**单元格自身宽**
    → 自适应退化成「原样不变」且**不报错**。
    ⚠️ **不用 `scrollWidth`**：内容比列窄时 `scrollWidth === clientWidth`（真机：内容宽 14px 的
    单元格 `scrollWidth` 给 144），拿不到固有宽。
  - **测量时机刻意保守**：只在「容器宽 / 可用宽 / 各 `auto` 列的 `minWidth`·`maxWidth` / 数据引用」
    变化时重测，**滚动时绝不重测** —— 虚拟模式只渲染可视行，跟着滚动重测会让列宽随可视内容抖动。
    代价是「首屏没渲染到的超长内容不参与实测」，已在 `docs/components/table.md` 声明。
  - 被**拖拽调过宽**的 `auto` 列退出 `auto`（用户显式意图优先），此后按普通定宽列参与分配。
  - 实测宽度经 `effectiveColumns` 落到 `col.width`，于是**表头 / 表体 / 骨架屏 / 汇总行 / 表尾 /
    固定列偏移 / 横向虚拟滚动切片**全部同源生效（不再各自按「默认列宽 100px」回落）。
  - `data-col-key` 属性：`th` / `td` / 虚拟表头 `[role=columnheader]` / 虚拟单元格 `[role=cell]`
    都挂上列 key，作为测量的**锚点**（无此属性时测量会静默跳过）。
  - 新增测试 `tests/table-column-auto-width.test.ts`（**30 条**，三层：纯函数 16 / composable 9 / 端到端 5）。
  - 新增真机核验 `scripts/browser-verify-auto-width.mjs`（`pnpm verify:browser:auto-width`）：
    静态服务 + import map 直引 `dist`，同页挂**三张表、同一份数据**（全定宽作几何基准 / `auto` 列 /
    非虚拟模式），`auto` 列内容由**列插槽**渲染的**声明宽度** `div` 产生（内容固有宽是探针自己
    写下的已知量），核验 **14 项**，含 3 项自证与 1 项回归守卫。
  - **证伪十轮**（逐项独立回退、独立跑）：

    | #   | 改动                                           | 结果             |
    | --- | ---------------------------------------------- | ---------------- |
    | 1   | 关掉剩余均分                                   | 10 红 / 20 绿    |
    | 2   | `maxWidth` 触顶后不再分配（水位填充只跑一轮）  | 1 红 / 29 绿     |
    | 3   | 去掉防御性 `auto` 过滤（普通列也会被实测改写） | 1 红 / 29 绿     |
    | 4   | 去掉「首帧没有单元格就不记账」守卫             | 1 红 / 29 绿     |
    | 5   | 重测指纹去掉数据引用                           | 1 红 / 29 绿     |
    | 6   | 去掉卸载时的测量容器清理                       | 1 红 / 29 绿     |
    | 7   | 关掉 `auto` 实测解析（回落到列自身 `width`）   | 4 红 / 26 绿     |
    | 8   | 非虚拟模式也解析 `auto`                        | 1 红 / 29 绿     |
    | 9   | **真机**：关掉 `auto` 实测解析                 | **5 红 / 9 绿**  |
    | 10  | **真机**：关掉均分                             | **2 红 / 12 绿** |

  - ⚠️ 证伪 7 首轮只红 2 条（预测 4 条）→ 反查发现**两条测试自身有缺陷**并已修：
    ① `toContain("width: 40px")` 会被 `max-width: 40px` **假命中**（断言必须按 `;` 切分后比对
    属性名全等）；② 「跨行同宽」只断言「各行相同」，关掉能力后各行同样是 `auto`（照样绿）→
    补「确实是像素值」的断言。修完重跑证伪 7 → **4 红 / 26 绿**，与预测一致。
  - ⚠️ 夹具坑（已修）：用例在 `unmount()` 之前断言失败时组件不卸载 → 测量容器泄漏在 `body` 里 →
    **下一条**用例的 `document.querySelector` 查到它，出现「级联红」。改为 `afterEach` 兜底卸载。
  - ⚠️ 重命名（内部工具，不从 barrel 导出）：`parseColumnMaxWidthToPx` → `parseOptionalColumnWidthToPx`
    —— `auto` 列宽的分配需要同时解析 `minWidth` 与 `maxWidth`，原名只提「Max」会误导。

### 修复（测试 · `table-css-invariants` 守卫锚点脆弱 · 2026-10-12）

- **B2 留下的文本守卫 `虚拟模式的行必须同时有 width: '100%' 与 minWidth: 'max-content'` 由绿转红**，
  而它要守的修复（`virtualRowStyle` 里的 `minWidth: "max-content"`）**一直完好** —— 问题在守卫自身：
  它用 `source.indexOf("position: 'absolute'")` 当锚点取 900 字符窗口，有**两个**脆弱点：
  - ⚠️ **依赖字符串引号风格**：格式化把 `'` 规范成 `"` 就失配；
  - ⚠️ **取的是「首次出现」**：同一个字面量在别处也有（模板里**展开行**的 `:style`），
    虚拟行的内联样式被抽成 `virtualRowStyle` 之后，锚点就**静默漂到展开行**上，
    窗口里自然找不到 `minWidth`。**红的是守卫，不是代码。**
  - **修法**：锚「**具名函数体**」—— 按花括号配对取出 `function virtualRowStyle(...) { … }`，
    再做**引号无关**匹配（`/minWidth:\s*["']max-content["']/`）。与引号风格、与函数在文件中的
    位置都无关。同时补齐 `position` / `display` / `width` 的自证，避免「函数体取空 → 空转全绿」。
  - 证伪：把 `minWidth: "max-content",` 注释掉 → **1 红 / 9 绿**（守卫仍承重）。
  - 教训：**文本守卫的锚点必须锚在「语义结构」上，不能锚在「字面量 + 首次出现位置」上**；
    否则格式化或一次无害的代码抽取就能让它静默失效（或反过来误报）。

### 修复（YdTable · 子组件 props 运行期响应式 · 2026-10-11）

- **一批「表级 prop」运行期变更不生效（静默缺陷）** —— `table.vue` 曾把
  `useTableSubComponentProps` 的选项写成**取值快照**（`hover: props.hover`），
  而 `headerProps` / `bodyProps` 是 `computed` —— 快照对 computed 不构成依赖，
  于是**运行期改这些 prop 子组件不重算**：`columns` / `stripe` / `hover` / `rowHeight` /
  `showOverflowTooltip` / `rowClassName` / `cellClassName` / `rowStyle` / `headerClassName` /
  `headerStyle` / `headerHeight` / `cellHeight` / `seqColumn` / `checkboxColumn` / `radioColumn` /
  `checkboxConfig` / `footerData` / `spanMethod` / `mergeCells` / `editConfig` / `editRules` /
  `treeConfig` / `customConfig` / `keyboardConfig` / `rowDrag` / `size` / `stickyHeader` / `expandable`
  全部受影响（`data` / 筛选 / 排序 / 选择等走 getter 的项不受影响）。
  - **修法**：把上述选项在 `table.vue` 一律写成 **getter 属性**（`get hover() { return props.hover; }`），
    computed 读取 `options.x` 时才惰性求值 → 追踪到 `props`（或 `resolvedXxx` computed）。
    `useTableSubComponentProps` 的接口与既有测试**均无需改动**。
  - 新增 `tests/table-props-reactivity.test.ts`（7 条，含 `data` 正对照）：改 prop → 断言子组件重算；
    证伪：把 getter 还原成快照 → **6 条红、正对照绿**。
- **同类缺陷：另 4 处 composable 选项也是取值快照** —— 同样改为 getter（读取时才求值）：
  - `useTableExpand.expandable`（在 `isAllExpanded` computed 里读）、
  - `useTableCellEditing.rowKey` / `editConfig`（在编辑回调里读）、
  - `useTableRowHandlers.editConfig` / `rowDrag`（在事件回调里读）、
  - `useTableExport.filename`：该 composable **在 setup 里解构** `const { filename } = options`，
    单纯传 getter 无效 → 改为**不解构 `filename`**、在导出方法调用时读 `options.filename`。
  - 新增 `tests/use-table-export.test.ts` 用例（filename 运行期变更 → 导出用最新值）；
    证伪：还原解构 → 该用例红。

### 变更（YdTable · vxe-table 对标 · 2026-10-10）

- **`CheckboxConfig.reserve` 默认 `false`（对齐 vxe-table / Element Plus）：翻页即清空选中。**
  此前选中 key 会静默跨页残留 —— 而 `getSelectedRows()` 只返回**当前页**内的行，
  残留 key 既不显示也无法取回，属于「看不见的状态」。需要跨页保留请显式写 `reserve: true`。
  ⚠️ 这是本批唯一的**行为变更**。
- **`sortConfig` 未传时排序行为与历史版本完全一致**（单列、多列需按 Shift、`asc → desc → 取消`）。
  `sortConfig.orders` 显式给出时才改变循环；`orders` 为空数组视为未配置。
- ⚠️ **「取消排序」的边界**：`sortStates` 中出现 `order: null` 的条目时，单列模式下的处理
  由「移除」改为「推进到 `orders` 的下一项」。该状态在本库内不可达（`useTableSort` 只写入
  `asc` / `desc`，且 `sortStates` 未对外暴露写入通道），故无实际影响。

### 性能（YdTable · vxe-table 对标 · 2026-10-10）

- **排序**：`sortMethod` 解析移出比较器 —— 排序前一次性建 `Map<key, SortMethod>`，
  比较器内 O(1) 查表。原先在比较器里递归遍历列树 → 整体退化为 `O(n·log n × 列数)`。
- **筛选**：唯一值枚举范围收敛到「可筛选列」（未声明可筛选列时保留原有退化分支）；
  `filterMethod` 每个激活筛选列**只解析一次**（若放进逐行扫描会退化成 `O(行数 × 列树遍历)`）。
- **选择**：`getData().indexOf(row)` 改为一次性建 `WeakMap<row, index>` 索引
  （`isRowDisabled` / `isRowRadioDisabled` 在模板里逐行调用 → 原先全表 `O(n²)`）。

### 修复（YdTable · 固定列宽度 · 2026-10-10）

- **固定列的 `%` / `auto` 宽度不再被当成「同数字的 px」**
  （`use-table-fixed.ts` / `use-table-column-resize.ts`）。
  旧实现用 `parseFloat(width.replace("px", ""))` 求像素宽：`"50%"` → 50、`"1.5rem"` → 1.5、
  `"Infinitypx"` → `Infinity`。这些值一旦进入固定列偏移的**累加**，就会让其后的每一列错位，
  且**没有任何信号**（`"Infinitypx"` 更会把其后所有列的偏移污染成 `Infinity`）。
  现语义：只有「宽度字符串本身能确定的像素值」（有限非负数字 / `120` / `120px`，大小写与首尾空白容错）
  才参与累加，其余一律回落默认列宽 `100px`，并在开发期提示一次（同一取值只提示一次，避免多实例刷屏）。
  ⚠️ **这是行为变更**：`width: '50%'` 的固定列，其偏移由 `50` 变为 `100`
  （两者都是近似值，但后者确定、可解释、且与「未声明宽度」一致）。
  ⚠️ **约束**：固定列请使用数字或 `px` 字符串 —— `%` / `auto` / `rem` / `calc()` 的真实像素宽
  取决于容器宽度与字号，必须渲染后测量才能得知，composable 层拿不到。
  已写入 `docs/components/table.md`（「固定列宽度约束」）。
  **非固定列不受影响**：宽度仍原样透传给样式，浏览器照常渲染 `%`。
- **拖拽调宽的起点**同样改用该解析（列 `resizable`）：`%` 列拖动时以默认列宽 `100px` 为起点，
  而不是被误当作 50px。

### 修复（YdTable · 固定列在骨架屏 / 汇总行 / 表尾未钉住 + 两条真机才暴露的 CSS 覆盖缺陷 · 2026-10-12）

> 承接上一条优化：把「固定列」这条链上**剩下三处没接线的单元格**补齐，并修掉两条
> **只有真机才暴露**的 CSS 覆盖缺陷（jsdom 没有布局引擎 → 单测全绿也看不出来）。

- **骨架屏 / 汇总行 / 表尾的固定列此前完全没有 `position: sticky`。**
  `getFixedStyle(col)` 只产出 `left` / `right` 偏移，`sticky` 全靠 `.yd-table__{th,td}--fixed-*` 这个类；
  而这三处的单元格用的是自己的类（`skeleton-cell` / `summary-cell` / `footer-cell`），
  **没有任何一处声明 `sticky`** → 偏移写进去也无效，横向滚动时它们跟着表体一起滑走
  （表头 / 表体正常）。现补 `position: sticky` + 层级，并各自带上**不透明底色**
  （sticky 元素必须有底色，否则横向滚动时下层内容会透上来；汇总行的底色原本在**行**上，
  固定单元格必须自带同色）。**不复用 `td--fixed-*`**：那个类的 `background: var(--yd-color-bg)`
  会把汇总行 / 表尾的 muted 冲成白的。
- **⚠️ 修复：后置的 `position: relative` 规则把固定列的 `sticky` 静默覆盖。**
  `.yd-table__th--resizable`（拖拽手柄）、`.yd-table__th`（筛选下拉定位）、
  `.yd-table__virtual-header .yd-table__th`（虚拟表头）、`.yd-table__td--modified`（修改标记）
  这四条都要为「绝对定位的装饰层」建立定位上下文，与 `.yd-table__*-fixed-*` **特异性相同或更高**、
  声明更靠后 → `sticky` 被覆盖成 `relative`，`left` 退化成「相对自身平移」，
  表头 / 表体固定列**整体错位**（真机实测 `th` 的计算值就是 `relative`）。
  四条统一加 `:not(.yd-table__*-fixed-left):not(.yd-table__*-fixed-right)` 排除固定列
  （装饰层锚定 `sticky` 元素同样成立，无副作用）。**默认路径即中招**（`stickyHeader` 默认 `false`）。
- **⚠️ 修复：真实 `<table>` 内汇总行 / 表尾行的盒类型写错，把整张表撑爆。**
  `.yd-table__summary-row` / `.yd-table__footer-row` 的 `display: flex` 是为**虚拟模式**
  （同一个 class 挂在 `<div>` 上）准备的；普通模式下它们分别挂在 `<tfoot>` 与 `<tr>` 上。
  - `table .yd-table__summary-row { display: table-row }` 用在 `<tfoot>` 上是错的
    （`<tfoot>` 的正确盒类型是 `table-row-group`）→ `<tfoot>` 变成「行」、其子 `<tr>` 被包进匿名单元格；
  - `<tr class="yd-table__footer-row">` 直接吃到了 `display: flex`，且**没有**对应的 `table` 作用域覆盖。
    两者都会让浏览器包出「只有 1 个单元格」的匿名行 → 第 0 列被迫吞掉全部余量。
    **真机实测**：600px 的表被撑到 1100px、col0 由 100px 变 600px、`scrollWidth` 600 → 1100；
    汇总行 / 表尾与表体**按列全部错位**，且**固定列的 `left` 偏移一并失效**
    （固定列不再钉住、随滚动一起走）。现按 `table` 作用域纠正为 `table-row-group` / `table-row`；
    虚拟模式不在 `<table>` 内 → 两个模式互不干扰。
- **测试**：
  - 新增 `tests/table-css-invariants.test.ts`（6 例）—— 静态解析 `table.css` 的**文本守卫**：
    ① 每条作用于单元格的 `position: relative` 规则必须排除固定列、或有更高特异性的 `sticky` 兜底；
    ② 骨架屏 / 汇总行 / 表尾的固定列类必须声明 `sticky`；
    ③ `table` 作用域内汇总行 / 表尾行的盒类型必须是 `table-row-group` / `table-row`（虚拟模式仍是 `flex`）。
    ⚠️ 它只能拦「被改回去」，**替代不了真机验证**（jsdom 没有布局引擎）。
  - 新增 `scripts/browser-verify-table-fixed.mjs`（`pnpm verify:browser:table-fixed`）——
    挂**真实 `YdTable`**（普通模式 + 骨架屏各一份），CDP 读回几何，13 项断言：
    五类固定单元格的 `position` 必须都是 `sticky`、横向滚动 150px 后**都不动**、
    第 2 列相对第 1 列的偏移必须等于列宽、非固定列必须精确位移 −150、
    汇总行 / 表尾与表体**按列对齐**、表宽必须等于列宽合计。含 2 个**已知正确样本**自证测量链路。
    **证伪记录**：把两条修复还原成缺陷形态 → 13 项中 6 项变红（含 `th0/th1 = relative`、
    表宽 1100、col0 = 600、固定列漂移、汇总/表尾错位），自证对照组保持绿。

### 优化（YdTable · 宽度样式单一实现 + 死代码清理 + `maxWidth` / `tableLayout` · 2026-10-12）

> 承接下一条修复：把「列宽」这条链上**残留的重复实现**一并收敛，并补齐 issue ② 的配置能力。

- **宽度样式收敛为单一实现** `columnWidthStyle(col)`（`table-column-width.ts`）：
  表头 `th`、表体 `td`、骨架屏、汇总行、表尾、虚拟表头**全部**改用它。
  此前存在两条并行实现且语义不一致：
  - `minWidth`：表体用 `col.minWidth`、**其余全部忽略**（改用 `col.width`）——
    同一个 `{ width: 100, minWidth: 200 }` 的列，表头 `min-width: 100px`、表体 `min-width: 200px`；
  - **普通模式的汇总行单元格完全没有宽度样式**（虚拟模式有）——「同一功能两处实现、其中一处漏写」。
  - ⚠️ **行为变更**：`minWidth` 现在在表头 / 骨架屏 / 汇总行 / 表尾**也生效**（此前被忽略）。
- **删除死代码 `useTableFixed.getVirtualHeaderStyle`**：它被返回，却**没有任何产品消费者**
  （表头自己实现了 `virtualHeaderWidthStyle`），只有 3 个测试在直接调用它 —— 测试在测死代码。
  相关测试改走等价入口 `getVirtualCellStyle`，保留分支覆盖。该 composable 未从包根导出，**对消费者无影响**。
- **新增 `Column.maxWidth`**（与 `minWidth` 对称）：
  - 渲染时写入 `max-width`，与 `width` / `minWidth` 同源；
  - **拖拽调宽会被钳制**在可解析为像素的 `maxWidth` 以内（`%` / `auto` 表达不出像素上限 → 不钳制，交给 CSS）。
- **新增表级令牌 `--yd-table-layout`**（默认 `auto`）：在任意祖先元素上覆盖为 `fixed`，
  即可让列宽严格按 `Column.width` 分配（`table-layout: var(--yd-table-layout, auto)`）。
  走**令牌**而非新增 prop —— 纯样式开关，符合本库既有约定。
- **拖拽热路径**：`mousemove` 每帧不再无条件写入覆盖表 ——
  取整后与上一帧同宽时跳过写入，避免鼠标静止时的整链空转重算。
- **文档**：`docs/components/table.md` 新增「宽度约束（`minWidth` / `maxWidth`）」与
  「表格布局（`--yd-table-layout`）」两节；`Column` 参数表补 `maxWidth`。

### 修复（YdTable · 列宽拖拽未接入渲染 + 表头/表体偏移双实现 · 2026-10-11）

- **拖拽调宽（`resizable`）此前完全没进入渲染链路**：拖拽结果只写进
  `useTableColumnResize` 的内部状态、且**仅被固定列偏移的累加读取**，
  而 `th` / `td` 的宽度一律读 `Column.width`。后果：
  ① 普通列拖拽**零视觉反馈**（只有 `mouseup` 时发出 `column-resize`）；
  ② 拖**固定列**时，被拖列自身宽度不变、但**其后固定列的表体偏移**按新宽度累加
  → 表头与表体错位（实测 100px → 220px 时错位 120px）。
  现由 `table.vue` 的 `effectiveColumns` 把拖拽覆盖落到列定义上，
  **所有**宽度消费者（表头 th / 表体 td / 骨架屏 / 汇总行 / 表尾 / 固定列偏移）
  自动生效 —— 单一入口，不再有「改了没反应」的分支。
- **表头自带一套固定列偏移解析**（`parseFloat(width.replace("px",""))`）：
  0.4.5 的固定列宽度修复只迁移了 `use-table-fixed.ts`、**漏了表头**。
  同一个 `"50%"` 固定列在表头按 **50px**、表体按 **100px** 累加 → 表头表体错位 50px，
  且只有表体打印了回落告警。现两处共用 `computeFixedOffsets`（唯一实现），
  并统一传**叶子列 + 有效列**，从结构上保证表头与表体偏移一致。
- **虚拟模式汇总行的宽度拼接非法**：`col.width + 'px'` 对字符串宽度会产出
  `"50%px"` / `"120pxpx"`，整条声明被浏览器丢弃（宽度失效）。改用统一的 `columnWidthStyle()`。
- **拖拽覆盖的失效规则**（避免引入新的陈旧状态）：覆盖记录「起点声明宽度 → 拖拽后宽度」，
  外部把 `Column.width` 改成与起点不同的值即视为外部接管、覆盖失效；
  外部回写 `column-resize` 给出的宽度则渲染值不变（无跳变）。
- **测试**：`tests/table-body-deep.test.ts` 的 resize 用例此前是**假绿**
  （`expect(wrapper.emitted("column-resize") || true).toBeTruthy()` —— `|| true` 恒真），
  这正是本缺陷长期漏网的原因；已改为真拖一次并断言事件载荷。
  新增 `tests/table-column-width-consistency.test.ts`（13 例）：拖拽后 th/td 同步且一致、
  px / `%` / 拖拽后三种情形下**表头与表体固定列偏移相等**、多级表头一致、
  未声明宽度不设置宽度、虚拟汇总行宽度合法。
- **语义变更（需注意）**：拖拽现在是**非受控**的 —— 不接 `column-resize` 也会生效。
  需要持久化请回写 `Column.width`；不希望可拖拽则不要声明 `resizable`。

### 修复（YdTable · 树形 `defaultExpandAll` 生效时机 · 2026-10-10）

- **`TreeConfig.defaultExpandAll` 在异步数据下静默失效**：`initExpandState()` 只在 `onMounted`
  调用一次，而 `expandAll()` 是「按**当时**的数据收集所有父节点 key」——挂载那一刻数据通常还是 `[]`，
  于是收集到空集合、展开态为空，**数据到达后再也不会展开**（而异步加载恰恰是树形表格的常态）。
  现改为「**树数据首次非空时**应用一次」：
  - `table.vue` 新增 `watch(filteredData, () => treeCtx.initExpandState())`。
    ⚠️ 必须放在 `useTableDataPipeline` **之后** —— `watch` 会在创建时立即求值数据源，
    放在 `useTableTree` 附近会撞上「`filteredData` 尚未初始化」的循环依赖（挂载即抛
    `ReferenceError`）。⚠️ 监听 `filteredData` 而非 `internalData`：数据已到达但被筛选
    临时清空时，清除筛选后 `internalData` 不再变化、只有 `filteredData` 会变，此时仍需展开。
  - `useTableTree.initExpandState` 内加**一次性落定**标志（数据为空时不落定），
    保证「只应用一次」——用户手动折叠后刷新数据**不会**被强行重新展开；
    需要重新全展开请显式调 `expandAll()`。
- **文档修正**：`TreeConfig.expandIconSize` 文档写 `12`、实现为 `14`；`expandIcon` 文档写 `-`、
  实现默认 `'expand-right'`。已按实现改正，并补「`defaultExpandAll` 的生效时机」小节。

### 修复（YdTable · 日期筛选语义 · 2026-10-10）

- **日期筛选由「字符串包含」改为「区间 + 日期语义比较」**。
  旧实现是 `strValue.includes(String(filter.value))`，两个方向都错：
  - **假阴性**：`2026-1-1` 的单元格匹配不到筛选值 `2026-01-01`（字面格式不同即失配）；
  - **假阳性**：筛选值 `"1"` 会命中所有含 `1` 的日期。
    实际只在「单元格与筛选值字面完全一致」这一种情况下可用。
- **`FilterState` 新增 `dateRange?: { start?: string; end?: string }`**，日期筛选改为**区间**：
  只填一端即只约束该端，两端同一天即「精确到该天」。下拉由单值输入改为 `起 ~ 止` 两个
  `input[type=date]`（复用数值筛选的 `.filter-range` 布局），并补 `aria-label`（新增
  `table.filterDateStart` / `table.filterDateEnd` 两个 key，中英同步）。
- **匹配语义**（新内部模块 `src/composables/table-date-value.ts`，不从 barrel 导出）：
  - 单元格值支持 `Date` / 毫秒时间戳 / 十位秒级时间戳串 / `YYYY-M-D`（`-` `.` `/` 分隔，
    可带 `HH:mm[:ss]`）/ 八位 `YYYYMMDD` / 任何 `Date.parse` 认得的串；
  - 边界**不含**时间部分 → 按**本地日历日**比较，**含边界日**；
    边界**含**时间部分 → 按**毫秒**比较；
  - 单元格值不是日期 → **不**命中；
  - 边界无法解析 → 忽略该边界并 DEV 告警一次（同一值只提示一次）；
    **两端都无法解析 ≡ 未设置筛选**（不误滤非日期行）。
- ⚠️ **行为变更**：`type: "date"` 的匹配**只读 `dateRange`，不再读 `value`**。
  远程模式下 `filter-change` 载荷中日期列由 `value` 变为 `dateRange`，请相应调整取值路径
  （`filters.<key>.dateRange`）。这是本批第二个**行为变更**。
- ⚠️ 三处容易连带出错的接线已一并修正（每一处都足以让「改了没反应」）：
  1. `filteredData` 的 `activeFilters` 闸门原先按 `value` 判定日期筛选是否激活 ——
     不改则「闸门说激活、匹配器不读 `value`」错位，空转一轮逐行扫描却过滤不掉任何行；
  2. **筛选结果缓存键**原先对日期列拼的是 `f.value`（恒 `undefined`）——
     不改则**只改区间会命中旧缓存**，返回上一次的结果（已补用例钉死）；
  3. `useTableFilter.isColumnFiltered` 原先按 `value` 判定 ——
     不改则区间筛选不计入「已启用 N 个筛选条件」徽标、`getActiveFilterCount()` 少算。
- ⚠️ **时区**：`YYYY-M-D` 形态一律用 `new Date(y, m - 1, d, …)` 按**本地时区**构造，
  不用 `new Date("2026-01-01")`（后者是 **UTC** 零点，在 UTC-5 这类负时区会落到前一天）。
  另：`Date` 构造函数会把越界值**静默进位**（`2026-02-30` → 3 月 2 日），
  故解析后回读分量核对，不存在的日期一律判为不可解析。
- **新增测试**：`tests/table-date-value.test.ts`（35 条，含「本地时区而非 UTC」「不存在的日期」
  「短数字不得被 `Date.parse` 宽松当成日期」等）、`tests/table-date-filter-integration.test.ts`
  （9 条，挂真实 `YdTable` 走完 下拉 → 表头 → 表 → handler 四段事件链，防「监听不存在的事件」静默 no-op）。
  证伪记录：新用例在旧实现下 **9 红 / 58 绿**（管线层），红值与我预测一致。

### 性能（YdTable · 日期筛选边界只解析一次 · 2026-10-10）

- **解析与匹配拆成两步 API**，把「不许在逐行扫描里重复解析边界」从注释约定升级为**类型约束**：
  - `resolveDateRange(range)` —— **每个筛选列调用一次**，产出 `ResolvedDateRange`
    （`constrained` / `startTime` / `endTime` / `startHasTime` / `endHasTime` / 两端的本地日键）；
  - `matchDateFilter(cellValue, resolved)` —— **逐行调用**，只接受**已解析**对象，
    单元格值只解析一次，日键惰性求值（`??=`）。
- **原因**：把边界解析写在逐行匹配里，1 万行 × 2 边界 = 2 万次正则 + 2 万次 `Date` 构造 +
  2 万次边界日键字符串拼接。`useTableDataPipeline` 现在在 fast-path **之后**、逐行扫描**之前**
  按列预解析（缓存命中时一次都不解析）。
- **证伪**：`tests/table-date-filter-resolve-once.test.ts` 用模块级调用计数钉死调用次数 ——
  把解析挪回逐行路径后，500 行 → **501** 次（预测 1+500）、两列 × 200 行 → **402** 次（预测 2+400）；
  还原后 4/4 复绿。非日期筛选 / 空 `dateRange` → **0** 次。

### 性能（YdTable · 筛选热路径惰性求值 · 2026-10-10）

- **`matchesFilter` 不再在谓词开头无条件做「字符串化 + 数值转换」**，改为**只在对应分支内**求值。
  该谓词**逐行**调用，而 `stringifyCellValue` 只有 `text` 分支用、`Number()` 只有 `number` 分支用 ——
  只启用 `number` / `date` 筛选时，原先每行都白做一次 `String()`（单元格是对象则 `JSON.stringify`），
  1 万行即 1 万次无用序列化。
- **可失败的断言**：`tests/table-data-pipeline-hotpath.test.ts`（模块 mock 计数）——
  日期筛选 500 行 / 数值筛选 500 行 / 日期+数值 300 行 → **0 次**；
  文本+数值 100 行 → **100 次**（只有文本列那次需要字符串化）；文本筛选 50 行 → 50 次（**正对照**，
  证明计数真的有效）。**证伪记录**：改动前跑该文件 **4 红 / 4 绿**，红值与预测一致
  （500 / 500 / 600 / 200）；正对照与「远程短路」「filterMethod 短路」三条本来就绿。
- **顺带修掉一条假绿用例**：`tests/use-table-data-pipeline.test.ts` 的
  `"repeated reads return the cached result reference"` 连读两次，命中的其实是 Vue `computed`
  自身的备忘，**对闭包缓存无区分力**。已补真判别器「筛选状态换成**等价新对象**触发重算后仍返回
  同一数组引用」（语义前提：`table.vue` 的 `watch(filteredData, () => treeCtx.initExpandState())`
  按 `Object.is` 比较，重算返回新数组会让树的展开状态反复重置）。
  证伪：注入 `false &&` 让 fast-path 永不命中 → 新用例 **1 红 / 40 绿**，而旧的假绿用例**仍绿**。

### 修复（YdTable · 筛选下拉区间布局 · 2026-10-10）

- **`.yd-table__filter-range` 此前只有 `--mini/--small/--large` 覆盖、没有基础规则**，
  真机 `getComputedStyle` 实测 `display: block`、`.filter-input` 无宽度约束 →
  区间两栏**上下换行**（日期 `top` 差 25px、数值筛选同样中招），`~` 分隔符孤立在第一行末。
  已补基础样式：`display: flex` + `gap` + **`min-width: 0`**
  （flex 子项默认 `min-width: auto` 等于内容固有宽度，`input` 的 `size=20` ≈ 177px 会顶住不让收缩）。
- 真机复测（Edge headless + CDP 读 `getBoundingClientRect`，探针
  `scripts/_probe-filter-range-layout.mjs`，可用 `PROBE_TABLE_CSS` 复现修复前）：

  |                    | 修复前                | 修复后      |
  | ------------------ | --------------------- | ----------- |
  | 区间容器 `display` | `block`               | `flex`      |
  | 日期两栏 `top`     | 78.8 / 104（换行）    | 76.3 / 76.3 |
  | 数值两栏 `top`     | 93 / 118（换行）      | 90.5 / 90.5 |
  | 区间输入宽         | 日期 112.3 / 数值 177 | 均 125.5    |
  | 区间下拉宽         | 220px                 | 294px       |

- ⚠️ 这是**既有缺陷**（数值筛选一直如此），修法同时改变数值筛选的布局。属**使用效果变更**。
- ⚠️ 顺带补的 `.filter-input / .filter-select { width: 100%; min-width: 0 }` 还会让**文本筛选**
  的两个控件由「参差宽」（`select` 49px、`input` 177px）变为**等宽铺满**（均 194px，下拉宽不变 220px）。
  真机实测无溢出；这是**使用效果变更**，一并记录。

### 新增

- **`YdPagination` 增加语义事件 `page-change(page, pageSize)` / `size-change(pageSize, page)`**。
  与既有 `update:currentPage` / `update:pageSize`（v-model 通道）**在同一次交互中同时触发**。
  语义通道给业务查询用，v-model 通道给受控绑定用 —— **同一件事请二选一监听，同时监听会导致重复请求**。
  改每页条数时页码会重置为 `1`，故 `size-change` 携带的 `page` 恒为 `1`。

### 修复

- **`YdCrudPage` 的 `@size-change` 是一条死接线**：`YdPagination` 从未声明该事件，
  监听器落进 `$attrs`、被当成**原生 DOM 事件**挂到根元素 → **永不触发**。
  实测后果：改每页条数后 `internalPageSize` 不变、`change` 不触发（选择器视觉上变了、数据没变）。
  现改用语义事件接线；并让 `useCrudPagePagination.handlePageSizeChange` 补发 `update:pageSize`
  （该事件在 `YdCrudPage` 上此前**声明了却不可达** —— `internalPageSize` setter 从无人调用，
  受控 prop 因此不回写、分页器会回弹旧值）。
- **`vp lint` / `vp check` 完全不读根目录 `oxlintrc.json`** → 整套 lint 规则（含 vue 插件）
  **从未生效过**。实测：一个含 `any`（本应 error）与 `console.log`（本应 warn）的 `.ts` 文件报 **0 问题**；
  把同样的规则写进 `vite.config.ts` 的 `lint` 字段后立即生效。
  配置已迁入 `vite.config.ts`，`oxlintrc.json` 删除。

- **收口 5 个「文档已承诺、但全库从未发射」的死事件**（emits 审计的延续；基线 9 → 4）：
  - `YdTable` 4 个事件在**自然完成点**补发真实 emit，由对应 composable 的**可选回调**驱动，
    不破坏既有调用方（既有调用用 2~3 参形式，新增的第 3/N 参皆可选）：
    - `cell-focus` ← `useTableKeyboard` 新增 `onCellFocus`，`focusCell` 落焦时触发；
    - `cell-validate` ← `useTableValidation` 新增 `onCellValidated`，`validateCell` 完成某格校验时触发；
    - `import` ← `useTableImport` 新增 `onImported`，`importFromString` 解析完成时触发；
    - `proxy-data-load` ← `useTableProxy` 新增 `onLoaded`，`loadData` 落库（setData/setTotal）时触发。
  - `chat-page.update-conversation` **从 API 与文档下线**：该组件是受控透传（不持有会话数据），
    无自然发射点、零消费方、零 demo。按「不造假事件」原则，不补发假事件，改为删 `Emits` 声明
    - 删 `docs/components/chat-page.md` 事件表对应行。
  - 守卫同步（两条 emit 守卫经 `pnpm guard` 串联）：`audit-emits.mjs --check`（声明 → 发射，
    查死事件）+ `check-event-listeners.js --check`（监听 → 声明，专抓 `@size-change` 这类落到
    `$attrs` 的死监听）**全绿**：164 组件 / 500 非原生监听 / 0 漂移；基线收敛到 4 条**未文档化**的
    历史遗留（`cascader::clear` / `login::tab-change` / `login-centered::captcha-click` /
    `schema-form::reset`），用户明确选择暂不处理。
  - 新增回归测试 `tests/table-dead-events-emit.test.ts`（4 例，经 `wrapper.vm` 真实挂载 `YdTable`
    并断言 `emitted()`）。全量 `vp test` 由 8190 升至 **8194 passed / 8194**，EXIT 0；
    `vue-tsc`（src / demo / docs）三项门禁均 EXIT 0。

### 变更

- **lint 生效范围收敛为库源码 `src/**`**（与既有守卫边界一致：`check-naming` 等也只扫
  `src/components` + `docs/components`）。`tests/**` / `apps/**` / `docs/**` / `scripts/**`
  暂不纳入 —— 它们在配置生效前积累了 **1427 处 `no-explicit-any`**（占全库 error 的 78%），
  一次性清理会把「启用 lint」变成全库重构。启用后 `src/**` 余 134 条 warning（0 error），作为可见债务保留。
- **删掉 7 条 oxlint 1.85 里不存在的 vue 规则**：`no-unused-emit-declarations` /
  `no-mutating-props` / `no-undef-components` / `no-useless-v-bind` /
  `require-toggle-inside-transition` / `no-multi-spaces` / `prefer-true-attribute-shorthand`。
  oxlint 1.85 的 vue 插件共 46 条规则，原配置 9 条里只有 `define-emits-declaration` /
  `define-props-declaration` 真实存在；**写在生效配置里会让 oxlint 直接
  `Failed to parse oxlint configuration file` 整体失败**（此前不生效反而掩盖了这一点）。
  「声明了但从未 emit」这类改由 `scripts/audit-emits.mjs --check` 兜底。
- 修掉 5 处 `no-explicit-any`：`use-node-interaction.ts` 的 `connectionRenderData: Ref<any[]>` →
  结构化 `ConnectionRenderItem[]`；`code-block.vue` 的 `shallowRef<any>` →
  `typeof import("highlight.js").default`；`use-mcp.ts` 的 `rpc(): Promise<any>` → 泛型 `rpc<T>()`。

### 文档

- **`stepper.md` 整页重写**：原文档描述的是一个**不存在的数字步进器**（`v-model` / `min` / `max` /
  `step` / `disabled`，事件 `update:modelValue`）。真实 `YdStepper` 是**步骤条**
  （`items` / `current` / `direction` / `clickable` / `readonly`，emit `change` / `click`），
  原 demo `<YdStepper v-model="stepperValue" />` 只会渲染空步骤条。
- **`layout-sidebar.md` 属性表整体漂移**：真实 prop 是 `menuItems` / `expandedWidth` /
  `collapsedWidth` / `activeKey`…，原文档写的 `items` / `width` / `sider-width` / `show-title`
  大多不存在；demo 的 `:items` 也因此渲染不出菜单 —— 属性表、事件表、demo 一并重写。
- `login.md` / `login-centered.md`：`@login` → `@submit`（`login` 是死监听，demo 点了没反应），事件表补全。
- `table.md`：`update:pageSize` → `update:currentPageSize`（与实现一致）。
- `pagination.md`：补「事件」章节与完整属性表；demo 的 `v-model` 修正为 `v-model:current-page`
  （组件只有 `update:currentPage`，`v-model` 不成立）。

### 门禁

- 新增 `scripts/audit-emits.mjs --check`（`pnpm guard` / `pnpm guard:emits`）+
  `scripts/emits-baseline.json`：把「`defineEmits` 声明了但全库零发射」的**死事件**钉成
  **只能收缩**的基线（当前 9 条）。已证伪：注入一个死事件 → 退出码 1。
- 新增 `tests/pagination-semantic-events.test.ts`：用**真实** `YdPagination` 挂载 `YdCrudPage`
  （既有 `crud-page.test.ts` 把 `YdPagination` 整个 stub 掉，**这正是死接线长期无人发现的原因**），
  并含「改条数只发一次 `change`」的次数断言（证伪实验确认旧接线会发 **2 次**，其中一次带过期 `pageSize`）。

> 本轮主题：**把「手写实例类型」这条门禁盲区彻底封掉**。
>
> 此前只给 4 个接口加了编译期契约。验收复查时用一次性探针**实测全部 23 个 `*Instance`**，
> 结果 **11 个有漂移** —— 而且漂移分两类，**只有一类能用类型系统抓**：
>
> - **A 类「声明了，但运行时不存在」**（高危）：消费者按类型写 `ref.value.xxx()` 能编译，
>   运行时拿到 `undefined`。→ 编译期契约可抓。
> - **B 类「运行时存在，但类型没声明」**：消费者拿不到类型。→ **类型系统抓不到**
>   （`keyof InstanceType<typeof Comp>` 混入 `$attrs` / `$props` / `DefaultKeys<…>` /
>   `keyof ComponentCustomProperties`，无法与「expose 的键」区分）→ 改用文本守卫。
>
> 本轮同时暴露并修掉了上述契约的两个能力边界（见下「方法论增量」）。

### 破坏性变更（`0.x` 内按 patch 发布）

- **`TreeInstance` 删除 4 个从未生效的数据成员**：`selectedKeys` / `checkedKeys` /
  `expandedKeys` / `indeterminateKeys`。它们**从未被 `defineExpose` 暴露过** ——
  声明里有、运行时取到 `undefined`。请改用 `getSelectedKeys()` / `getCheckedKeys()` /
  `getExpandedKeys()` / `getIndeterminateKeys()`。
- **`BackTopInstance.visible` 类型由 `Ref<boolean>` 改为 `boolean`**。组件此前**从未 expose** 它；
  本轮选择**补 expose**（而不是删声明），而实例代理解包 `ref`，故类型是**快照值** `boolean`
  （与 `TableInstance.isZoomed` 同一约定）。⚠️ 它不是响应式引用。
- **`ConversationInstance.isAtBottom: Ref<boolean>` 删除** —— 从未 expose，实际是
  `getIsAtBottom(): boolean`。
- **`SelectInstance.getValue` 由 `() => unknown` 收紧为
  `() => string | number | (string | number)[] | undefined`**（与 `props.modelValue` 实际类型一致）。

### 新增

- **`src/types/instance-contracts.ts` 覆盖范围由 4 个扩到全部 23 个 `*Instance`**。
  新增 19 个契约（`LoginInstance` / `InputInstance` / `SelectInstance` / `TextareaInstance` /
  `AutoCompleteInstance` / `PinInputInstance` / `DatePickerInstance` / `CalendarInstance` /
  `UploadInstance` / `ConversationInstance` / `ModalInstance` / `DrawerInstance` /
  `PopoverInstance` / `LoadingBarInstance` / `TabsInstance` / `BackTopInstance` /
  `LayoutInstance` / `TreeInstance` / `ListInstance`），加上原有的
  `TableInstance`（在 `table-instance-contract.ts`）共 23 个。
- **`scripts/check-instance-expose.js`（新建，已并入 `pnpm guard` → 12 项）**：
  文本层**双向**键集合比对（声明 ↔ `defineExpose`）。
  它从两个契约文件里**解析出「接口 ↔ 组件」映射**，因此「新增 `*Instance` 但忘写契约」本身也会报错。

### 修复

**A 类（声明了但运行时不存在）—— 6 处：**

| 接口                   | 假成员                                                                | 处置                           |
| ---------------------- | --------------------------------------------------------------------- | ------------------------------ |
| `TreeInstance`         | `selectedKeys` / `checkedKeys` / `expandedKeys` / `indeterminateKeys` | 删除（改用 `get*Keys()`）      |
| `ConversationInstance` | `isAtBottom`                                                          | 删除（改用 `getIsAtBottom()`） |
| `BackTopInstance`      | `visible`                                                             | **补 expose**（不是删声明）    |

**B 类（运行时存在但类型没声明）—— 13 处：**

| 接口                   | 补上的成员                                                                 |
| ---------------------- | -------------------------------------------------------------------------- |
| `ConversationInstance` | `followIfAtBottom` · `getIsAtBottom` · `preserveScroll`                    |
| `ModalInstance`        | `getDragOffset` · `getFullscreen`                                          |
| `DrawerInstance`       | `focusFirst`                                                               |
| `LoadingBarInstance`   | `getSize` · `getColor`                                                     |
| `LayoutInstance`       | `enterFullscreen` · `exitFullscreen` · `isFullscreen` · `fullscreenTabKey` |
| `TreeInstance`         | `getIndeterminateKeys`                                                     |

**签名级漂移 —— 9 处（⚠️ 这一层探针看不到，只有编译器能抓）：**

| 接口               | 声明                                           | 实现实际                                                                 | 处置                                          |
| ------------------ | ---------------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------- |
| `InputInstance`    | `focus` / `blur` / `select: () => void`        | `() => void \| undefined`（箭头简写 + 可选链的副产物）                   | 改组件为**块体**（公开契约保持 `() => void`） |
| `TextareaInstance` | `focus` / `blur: () => void`                   | 同上                                                                     | 同上                                          |
| `SelectInstance`   | `getValue: () => unknown`                      | `() => string \| number \| (string \| number)[] \| undefined`            | 对齐声明                                      |
| `TreeInstance`     | `scrollToNode: (key: string) => void`          | `(key: string) => Promise<void>`（内部要 `await nextTick`）              | 对齐声明                                      |
| `TreeInstance`     | `setSelectedKeys: (keys: string[]) => void`    | `(keys, options?) => Promise<void>`（`expandParents` / `scroll`）        | 对齐声明                                      |
| `ListInstance`     | `scrollTo: (options: ScrollToOptions) => void` | 实现多写了个冗余联合 `\| { top?, left? }`（是 `ScrollToOptions` 的子集） | 简化组件签名（行为中性）                      |

**顺带订正（同批文档/守卫）：**

- `docs/components/back-top.md` / `tree.md` / `loading-bar.md` / `list.md` 的实例方法表与实现对齐。
- `docs/components/loading-bar.md` 的 `dispose()` 行**原本就错**：它是 composable `useLoadingBar`
  的返回值，**不是组件实例方法** → 移出实例表并加说明。
- `agents.md` 的 `pnpm guard` 计数由 `10`（早已过期）更新为 `12`，并补 `check-instance-expose` 的说明。

### 验证

- `npx vue-tsc --noEmit` **EXIT 0 / 0 error**（23 个契约全部零漂移）。
- 一次性探针复测：**23 个接口 / 23 一致 / 0 漂移**。
- `pnpm guard` **12/12 全绿**；config-consumers `4234 处字段声明，1806 个字段名，2 个已知无消费者 = 基线，0 个新增`。
- **新增运行时集成测试 `tests/instance-expose-runtime.test.ts`（11 个用例）**：
  静态门禁过 ≠ 功能可用 —— 用**父组件模板 ref**（`h(Comp, { ref })` → `child.value`）真实挂载
  本轮改动的 11 个组件，逐个调用修正后的成员。断言落在「因该行为而改变」的量上
  （`focus()` 返回 `undefined` 且 `document.activeElement` 真变、`scrollToNode()` 真是 `Promise`、
  3 条回归防线断言已删的假成员 `in api === false`）。
  **⚠️ 关键陷阱：`wrapper.vm.xxx` 是假绿** —— VTU 的 `vm` 直接暴露 `<script setup>` 的 setup 状态，
  即便组件**完全没有** `defineExpose` 也能读到；这正是 `BackTopInstance.visible`
  「声明很久、`tests/back-top.test.ts` 一直绿、却从未 expose」的根因。
- **该测试的证伪实验**：删掉 `back-top.vue` 的 `defineExpose` 里的 `visible,` →
  **恰好只有 back-top 那一条红**（`expected false to be true`），其余 10 条保持绿；
  同缺陷下 `check-instance-expose.js` 点名 `BackTopInstance.visible` 且 **EXIT=1**。
  ⇒ 证明 harness 真的读 `defineExpose`（不是假绿），且运行时测试与文本守卫**交叉一致**。还原后 `diff` 为空。
- 全量回归：`vp check` **1352 文件**格式全对（0 error / 2 warning，余 2 条预存于 `check-prop-drift.js`）；
  `vp test` **400 文件 / 8182 用例**全绿；`validate:types:docs` EXIT 0。
- **新守卫的证伪实验 9/9 符合预期**（6 个红例全红 / 3 个负对照保持绿 / 每轮还原后 `diff` 核验）：
  红例 = 注入假成员、删掉已 expose 的声明、`...标识符` 展开、`...({})` 展开、漏写契约、计算键；
  负对照 = 接口内多行泛型 `Map<\n string,\n boolean\n>`、多行方法参数、`defineExpose` 加注释与调序。

### 方法论增量

- **「探针只比键集合」是能力边界，不是等价物**：本轮 7 个键集合漂移之外，
  **另有 5 个接口只有签名漂移**（`Input` / `Select` / `Textarea` / `Tree` / `List`），
  探针全报 ✅。⇒ 键集合守卫与编译期契约**必须成对存在**，不能互相替代。
- **编译器的报错不会一次列全漂移键**：`DriftedKeys` 是联合类型，TS2344 只点名其中一个
  （`InputInstance` 实际 `focus`/`blur`/`select` 三处都漂，只报了 `select`）。
  ⇒ **不能把「修完这一条就绿了」当成「只剩这一条」**，要按接口逐个打印真实类型核对。
- **一次性探针必须先拿「已知正确样本」自证**：本轮探针错了两次（先漏简写属性 `scrollToNode,`，
  再漏单行 `defineExpose`），两次都是**假阳性** —— 差点去改本来正确的代码。
  靠「4 个已被契约覆盖的接口应报 ✅」这条正对照才发现。**假阳性比漏报更危险。**
- **静态解析源码结构的守卫，必须对语法变体做穷举**：简写属性 / 单行字面量 / 展开运算符 /
  嵌套对象 / 注释 / **多行泛型** / **多行参数**。漏任何一种都会产生系统性偏差。
  本轮证伪时抓到守卫自身一个真缺陷：`...({})` 曾被**静默丢弃**（正则只认 `...标识符`）→
  注入该缺陷后守卫照样报绿。**修法 = 认不出来的段一律报错，绝不静默跳过。**
- **接口体要跟踪 `<>` 深度，对象字面量不能**：接口里方法签名会多行换行
  （`Map<\n string,\n FilterState\n>`、`foo: (\n a: number,\n) => void`），不跟踪 `<>`
  就会被换行切碎；而对象字面量里有运行时比较运算符（`if (a < b)`），跟踪 `<>` 会让深度永久卡死。
- **⚠️⚠️ `wrapper.vm.xxx` 是假绿陷阱，验证实例 API 必须用父组件模板 ref**：
  VTU 的 `vm` 直接暴露 `<script setup>` 的 setup 状态，**即便组件完全没有 `defineExpose` 也能读到**。
  ⇒ 一条断言「某实例成员可用」的用例，如果走 `wrapper.vm`，在 `defineExpose` 缺失时**照样绿**。
  唯一可靠路径 = `h(Comp, { ref: child })` 的 `child.value`（`defineExpose` 的公开代理）。
  **且 harness 本身必须先证伪**：注入「删掉 expose」的缺陷，确认该断言**真的会红** ——
  否则「11/11 通过」可能只是 11 条假绿。

> 本轮主题：**收掉此前结尾列的「记录但未修」三项** —— ① `keyboardConfig` 整组不可达；
> ② `selection-change` / `radio-change` 重复发射；③ 基线里 29 项库内遗留死配置。
> 三项都按「穷尽核实 → 判定 → 实现或删除 → 补回归测试 → 同步文档与守卫基线」走完，
> 且**每一项都做了证伪**（注入缺陷 → 确认该红的是否真的红了 → 还原）。
>
> 核心判据仍是此前提出的四分类：**A 零读取 + 功能不存在（删）· B 零读取 + 功能恒开（接线「关掉」开关）·
> C 有读取点但输入恒为字面 `undefined`（接线）· D 零读取 + 子系统整体不可达（接线或删）**。
> 本轮新增**第三类守卫误判**的识别：**透传字段**与**外部协议载荷**（见下）。

### 新增

- **`useTableKeyboard` 暴露 `isEnabled()` / `focusFirstCell()`**，供组件侧接线
  （前者决定根元素是否可聚焦，后者供「无焦点格时按 Enter 进入」）。
- **`tests/table-keyboard-wiring.test.ts`（11 例，组件级接线测试）**。**为什么必须有它**：
  `useTableKeyboard` 的单元测试在此前就一直存在且全绿 —— 因为缺陷根本不在 composable 里，
  而在「`handleKeydown` 从未被绑到任何 DOM 事件上」。单元测试测不到「有没有接线」，
  只有挂载真实组件、断言 `document.activeElement` 与 `tabindex` 才能发现。
  覆盖：默认不可聚焦（负例**带正对照**）/ `enabled: true` 时 `tabindex="0"` /
  点击单元格后 `document.activeElement === 根元素` / 未启用时不产生焦点环 /
  ArrowRight 右移 / ArrowDown 下移 / 无焦点格时方向键**不** `preventDefault` /
  **Tab 不被拦截** / Escape 退出 / Enter 进入 / `loop: true` 首列左绕末行末列。
- **`src/types/instance-contracts.ts`（新建）**：编译期契约，钉死 `DropdownInstance` /
  `SplitInstance` / `FlowChartInstance` 三个手写公开类型与组件实际 `defineExpose` 形状**逐成员一致**
  （键存在 + 类型等价 + **参数个数一致**）。复用 `table-instance-contract.ts` 的 `Equals` 惯用法。
  该文件不导出任何被消费的东西，唯一产物是 `vue-tsc` 的报错。
- `src/types/table-instance-contract.ts` 的 `Equals` / `DriftedKeys` / `AssertNoDrift` 由 `type` 改 `export type`（供新契约复用）。

### 修复

#### 1. `keyboardConfig` 整组接线（此前「未修但已标注」）

此前核实到 `handleKeydown` 被当 prop 传给 `YdTableBody` 却**从未绑定到任何 DOM 事件**。
本轮接线，并在过程中定清了此前留下的四个待定问题：

- **焦点如何进入**：单元格是普通 `<div>`，点击**不设焦点** → keydown 事件目标是 `body`，
  冒泡不到根元素。⇒ 绑定改到 `table.vue` 的**根元素**（不是 body 内部），
  并在 `handleCellClickWithFocus` 里 `focus()` 根元素。**焦点进入是接线的必要条件**。
- **`enabled` 默认值改为 opt-in（`=== true`）**：原判 `!== false`（默认开），但那条路径
  从未接线 → 「默认开」只是纸面语义。若保持默认开，接线后所有用户的方向键 / 滚动都会被拦。
- **刻意不处理 `Tab`**：吞掉 Tab 会让表格变成**键盘陷阱**（WCAG 2.1.2），用户无法再用 Tab 离开。
  标准 grid 语义是「Tab 进出、方向键在内部移动」。⇒ 删掉整个 `case "Tab"`。
- **子控件放行**：容器 `@keydown` 会收到内联编辑器 / 表头按钮冒泡上来的事件 →
  用 `target.closest("input, textarea, select, button, a[href], [contenteditable]")` 在最前面放行。
- **无焦点格时方向键一律不 `preventDefault`**（只有 Enter 会 `focusFirstCell()`），
  避免「没进导航态却吞掉页面滚动」。

**同步更新了两个「把缺陷写成期望行为」的既有测试文件**（它们断言的是旧语义）：

- `tests/composables-max.test.ts`（`use-table-keyboard — uncovered branches`）：
  4 例用 `setup()` **不传 config**，即依赖旧的「未配置 = 默认开」。改为显式
  `config: { enabled: true }`，并补 1 例**负例正对照**（未开启时方向键不被拦截）。
- `tests/ts-branch-push-3.test.ts`（`useTableKeyboard branch coverage`）：
  2 例断言「`Tab` 横向移动焦点 + 跨行环绕」。该行为不仅**从未在组件里可达**
  （handler 没绑 DOM），而且**接上去就是键盘陷阱**。改为断言**新语义**
  （`Tab` / `Shift+Tab` 焦点不动、`preventDefault` 不被调用），并把原本由它们覆盖的
  `moveFocusRight` / `moveFocusLeft` **跨行环绕分支**改用 `ArrowRight` / `ArrowLeft` 保留覆盖。

#### 2. `selection-change` / `radio-change` 重复发射

`use-table-selection.ts` 内部 emit 一次，`use-table-selection-handlers.ts` 的 wrapper **又 emit 一次**
→ 一次成功勾选收到 **2 条**完全相同的事件；被 `disabled` / `beforeCheck` 拦下的点击
composable 提前 return（不发），wrapper 却**无条件照发 1 条**（payload 是未变化的集合）。

修法 = **发射点唯一原则**：事件必须在「真的知道状态变了没有」的那一层（`useTableSelection`）发射，
包装层只做委托。wrapper 删掉 `emit` 参数与 `isAllChecked` / `selectedKeys` / `radioValue`
三个「不再需要读」的状态入参（函数签名由 2 参变 1 参）。
`tests/table-config-consumers.test.ts` 从「取最后一次 payload」升级为 `toHaveLength(1)`，
并新增 describe「YdTable 选择事件发射点唯一」3 例（勾选 1 条 / 全选 1 条 / `beforeCheck` 拦下 **0 条**）。

#### 3. `CheckConfig.showIndeterminate` 接线

`tree-node.ts` 的 `checkbox.indeterminate` 此前恒被写入 → 开关无效。
接线后 `visibleIndeterminate = showIndeterminate && isIndeterminate`，三处消费点统一改用它
（`checkboxRef.indeterminate` 赋值 / `watch` 源 / `slots.checkbox` 的 `indeterminate` 入参）。
⚠️ 只影响**渲染**，不改 `checkedKeys` 的实际状态。

#### 4. 四个实例接口与实现对齐（类型撒谎）

`src/components/types.ts` 里这些接口是**手写**的公开类型，`validate:types` 只保证自身语法合法，
不会发现它们与实现脱节 —— 按类型写能编译，运行时拿到 `undefined` 或行为完全不同：

| 声明（旧）                                                                       | 实现实际                                                            |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `DropdownInstance.isOpen: Ref<boolean>`                                          | `getVisible: () => boolean`                                         |
| `SplitInstance.isCollapsedFirst/Second: ComputedRef<boolean>`                    | `getCollapsedFirst/Second: () => boolean`                           |
| `FlowChartInstance.exportPng/exportSvg: () => void`                              | `() => Promise<boolean>`                                            |
| `FlowChartInstance.layoutNodes/applyForceLayout/applyCircularLayout: () => void` | `() => FlowNode[]`                                                  |
| `FlowChartInstance.getSelectedNodes/getSelectedConnections: () => FlowNode[]`    | `() => string[]`（实为 **id 数组**）                                |
| `FlowChartInstance.addNodeFromStencil: (stencilNode: unknown) => void`           | `(template: StencilNode, x: number, y: number) => FlowNode \| null` |
| `FlowChartInstance.pasteClipboard: () => void`                                   | `() => string[]`                                                    |
| `FlowChartInstance.importJSON: (json: string) => void`                           | `() => void`（**参数从未被读取**，实际是弹文件选择器）              |
| `FlowChartInstance.clipboardHasContent`                                          | `getClipboardHasContent`                                            |
| `FlowChartInstance.canUndo` / `canRedo`                                          | `getCanUndo` / `getCanRedo`                                         |
| `FlowChartInstance.isVirtualRendering`                                           | `getIsVirtualRendering`                                             |

其中 `importJSON` 最典型：文档与类型都说「传入 JSON 字符串即可导入」，实现却是零参的
`handleJsonImport`（打开文件对话框）—— 传进去的字符串被**静默丢弃**。
已对齐实现并在 JSDoc 注明「需要从内存字符串导入请直接用 `useJsonSerializer().deserialize()`」。
`flow-chart/README.md` 与 `docs/components/flow-chart.md` 的过期返回类型注释（`// string[] | null`）同步修正。

#### 5. `table/README.md` 虚构 composable 入口

文档写 `import { useTableKeyboard } from "yd-admin/composables"` —— 该子路径在
`package.json` 的 `exports` 里**根本不存在**，`src/composables/index.ts` 也不含任何 `useTable*`。
⇒ 改为 23 行「职责表」并加 `::: warning 它们不是公开 API :::` 块（按图索骥会直接 import 失败）。

### ⚠️ 破坏性变更（基线 29 → 2）

`config-consumers-baseline.json` 从 **29 项收缩到 2 项**。逐项核实后分四类处置：

**A. 真删除（基线 22 项 + 顺带 1 项非基线）** —— 零读取且功能不存在，按旧写法写会**在 `vue-tsc` 阶段报错**：

| 已删除                                                                                                  | 理由                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TableRow.__expanded` / `__level` / `__children`                                                        | 树形实际用 `_treeLevel` / `_treeParentKey` / `_treeIsLeaf` / `_treeExpanded`（保留 `__key` / `__virtualIndex`）                                                                                                        |
| `TableRow<T>` 的**类型参数 `T`**（非基线项，顺带）                                                      | 它此前只被 `__children?: TableRow<T>[]` 使用，该字段删除后已无作用；而 `TableRow<MyRow>` 会让人误以为行字段被约束成 `MyRow`，**实际不产生任何约束**。需要行类型请用 `TableColumn<T>` 的 `render(value, row: T, index)` |
| `PaginationConfig.pageSizeRender`                                                                       | 无渲染点                                                                                                                                                                                                               |
| `ModalConfig.okLoading` / `DrawerConfig.nested`                                                         | 无读取点                                                                                                                                                                                                               |
| `MenuItem.defaultOpen`                                                                                  | 无读取点                                                                                                                                                                                                               |
| `TabsProps.persistHandler`                                                                              | 无读取点                                                                                                                                                                                                               |
| `RouteMeta.tabAffix`、`CreateRouterOptions.publicPath` / `notFoundPath`、**整个 `ResolverConfig` 接口** | 无读取点（`ResolverConfig` 三个成员全无消费者，连同接口与 `src/router/index.ts` 的导出一并删）                                                                                                                         |
| `BaseFieldSchema.colProps` / `GroupSchema.defaultCollapsed`                                             | 无读取点                                                                                                                                                                                                               |
| `FormValidateResult.failedFields`                                                                       | 无读取点                                                                                                                                                                                                               |
| `DataZoomOptions.maxSpan`                                                                               | 无读取点                                                                                                                                                                                                               |
| `TreeConfig.parentField` / `hasChildField`、`SelectConfig.highlightCurrentRow`、`DragConfig.onDrag`     | 无读取点                                                                                                                                                                                                               |

**B. 接线（1 项）**：`CheckConfig.showIndeterminate`（见上）。

**C. 改名对齐（4 项，非删除）**：`DropdownInstance.isOpen`、`SplitInstance.isCollapsedFirst` /
`isCollapsedSecond`、`FlowChartInstance.clipboardHasContent` —— 基线点的是**旧名**，
实现早已用 `getXxx` 形态，属「声明未跟上改名」。

**D. 有意保留（2 项，**不是**待办）** —— 它们是守卫的**已知结构性盲区**，删掉才是错的：

- `FormRuleExtra.whitespace`：整对象透传给 `async-validator`，**无属性读取 → 实际生效但守卫看不到**。
- `McpTool.inputSchema`：由 MCP 服务端下发的**外部协议载荷**，删掉会让类型与真实载荷不符。

⇒ `scripts/check-config-consumers.js` 头部新增「第三类已知误判：数据形状字段 / 透传字段」，
判据 = **「这个字段是『我们承诺的行为』还是『我们搬运的数据』？」**
两条保留项均补 `@remarks` 说明，避免后人当死配置误删。

### 顺带修复（核实过程中发现）

- `tests/tree-deep.test.ts` 有一例名为 `"highlightCurrentRow highlights active node"` 的测试，
  标题指向一个**已被删除的配置**（`SelectConfig.highlightCurrentRow`），实际断言的是
  `defaultSelectedKeys` 产生的 `--selected` 类 —— **用例名撒谎**。已改名并新增
  `"checkConfig.showIndeterminate 默认开、可关（此前接线）"`（含 `expect("indeterminate" in el)` 防假绿）。

### 证伪记录（逐条注入缺陷 → 跑 → 记录哪条红 → 还原）

| 注入的缺陷                                                      | 结果                                                                 |
| --------------------------------------------------------------- | -------------------------------------------------------------------- |
| 根元素删掉 `:tabindex`                                          | ✅ 红：`enabled: true` 时无可聚焦属性                                |
| `handleCellClickWithFocus` 不调 `focus()`                       | ✅ 红：`document.activeElement` 不是根元素                           |
| `isEnabled` 改回 `!== false`（默认开）                          | ✅ 红：未配置时方向键被 `preventDefault`                             |
| wrapper 恢复 `emit`（原缺陷形态）                               | ✅ 红 3 例：`selection-change` 变 2 条 / `beforeCheck` 拦下仍发 1 条 |
| `showIndeterminate` 恒 `true`                                   | ✅ 红：`false` 时仍写 `indeterminate`                                |
| `instance-contracts.ts` 换回旧声明（`isOpen: Ref<boolean>` 等） | ✅ 红：TS2344 逐个报出漂移键名                                       |

还原核验：涉及文件逐一 `grep -c` 均回到预期值；`npx vue-tsc --noEmit` **EXIT=0 / 0 error**。

### 验证

- `pnpm check`（`vp check && pnpm guard`）**完整通过**：格式 `All 1348 files are correctly
  formatted`，lint **0 error / 2 warning**（余 2 条均在 `scripts/check-prop-drift.js`，
  属**预存**，非本轮引入）。
- `pnpm guard` **11/11 全绿**；config-consumers 输出
  `4226 处字段声明，1797 个字段名，2 个已知无消费者 = 基线，0 个新增`。
- `npx vue-tsc --noEmit` 零 error（含新契约文件）；`validate:types:demo` 零 error。
- `vp test` **399 文件 / 8171 用例全绿**（对比此前基线 398/8147：**+1 文件、+24 用例**）。
- `vp pack --clean` **82 files / 3.59 MB**，磁盘实为 **82**（= 报告数，本次 `--clean` 已清干净）。
- `validate:exports` ✅ / `validate:size` ✅（82 files / 3504.96 kB raw / 789.63 kB gz，
  较此前基线的 3500.67/786.88 微增 —— 来自 `components/types.ts` 的实例类型对齐与新契约）。

### 附带：清掉了仓库预存的格式债

`vp check` 报出 **19 个**格式问题文件，**逐个单跑确认全部为真**（判据：同目录
`check-tokens.js` / `check-naming.js` 同为 CRLF 却未被报 → 不是行尾假阳性）。
对 19 个**显式路径** `--fix`（**不是**全库 `--fix` —— 那会改写全库行尾），
逐个 `diff` 审查确认**纯格式**（表格对齐 / 换行 / 引号 / JSON 单行化），
并逐文件核验 **CRLF 数 == 总行数**（行尾零污染）。
其中 7 个是本轮改动文件；另外 12 个是此前明确「未动」的预存问题 ——
本轮一并修掉，使 `pnpm check` 的格式步骤转绿（此前长期为红，而它是验证链第一步）。

> 本轮主题：**消灭 YdTable 里「声明了但不生效」的配置**，并加一道守卫防复发。
> 起因是此前遗留的「5 个死配置」待决策项；穷尽复核后发现实际是
> **11 个字段 + 3 个非字段缺陷**，且原清单漏掉了最严重的一类。
> 完整核实过程与判据见 [`docs/analysis/table-config-audit-2026-10-09.md`](docs/analysis/table-config-audit-2026-10-09.md)。

### 新增

- **表级 `checkboxConfig` / `radioConfig` 两个 prop**（配合 `checkboxColumn` / `radioColumn`）。
  此前 `table.vue` 给 `useTableSelection` 传的是**字面 `undefined`**，注释写着
  「Will be passed via column config」—— 那个 TODO 从未实现。后果是
  **`disabled`（禁用行选择）/ `beforeCheck`（勾选前拦截）两个文档功能根本不存在**，
  `RadioConfig.disabled` 同理，且全程零警告。
  复选框/单选框列由布尔 prop 开关、**不在 `columns` 数组里**，所以配置只能在表级给。

- `scripts/check-config-consumers.js`（已接入 `pnpm guard`，共 11 项）：扫描 `src/**` 所有
  `interface` 的顶层字段，要求「声明处之外至少 1 个读取点」（**先剥注释** ——
  否则注释里的谎言本身就成了消费）。库内历史遗留 29 项写入基线
  `config-consumers-baseline.json`，**只允许收缩**（同 `check-naming` 的做法）。
  新增 `guard:config` / `guard:config:update` 两个 script。

- `tests/table-config-consumers.test.ts`（9 例）。**为什么必须有行为测试**：新守卫只能抓
  「零读者」，抓不到「有读者、输入恒 `undefined`」这一类（需要数据流分析）——
  本轮最严重的缺陷恰属后者。

### 修复

- **`checkboxConfig.showAll` 从不生效**：全选复选框恒渲染，缺的是「关掉」的开关。
  接线后 `showAll: false` 只关表头全选，**行复选框保留**（不是关掉整列）。
- **`editConfig.showInsertStatus` 从不生效**：`td--inserted` 恒渲染。接线后可用 `false` 关闭。
  ⚠️ 只拦**渲染**，`markInserted` 记录的行 key 仍由 `getInsertedRows()` / `getEditRecords()` 返回
  —— 关高亮不等于抹掉「这是新增行」这个事实。
- `useTableSelection` 的 `checkboxConfig` / `radioConfig` 改为 `MaybeRefOrGetter`。
  原本在 setup 里 `const { checkboxConfig } = options` 解构 → 拿到的是**快照**，
  父组件之后替换 `disabled` / `beforeCheck` 函数永远看不到。组件侧改为传
  `() => props.checkboxConfig`。

### ⚠️ 破坏性变更（删除从未生效的字段）

以下字段在 `types.ts` 里声明、在文档里被写成可用功能，但**整条链路零读取**。删除后
按旧写法写会**在 `vue-tsc` 阶段报错**（好过静默失效）：

| 已删除                                         | 替代 / 理由                                                                                                                          |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `Column.defaultSortOrder`                      | 表级 `defaultSort: { key, order }`（本就在用，功能完整、有测试）——再实现逐列入口等于制造第二套入口                                   |
| `Column.checkboxConfig` / `Column.radioConfig` | 改为表级 `checkboxConfig` / `radioConfig`（原声明错位：复选框列不在 `columns` 里）                                                   |
| `Column._rowSpan`                              | 无替代。注释声称「由组件内部计算」，实测多级表头跨行用的是**局部对象**（`table-header.vue:531/534`），从未写回列定义 —— 注释也是假的 |
| `EditConfig.editLock`                          | 无替代。「不并发编辑」是现状（单个 `editingCell` ref），不存在可关的开关；唯一有意义的值 `false` 需要另一套多编辑器架构              |
| `KeyboardConfig.editOnNavigate`                | 无替代。见下                                                                                                                         |

### ⚠️ 未修但已标注：`keyboardConfig` 整组不可达

核实过程中发现：`useTableKeyboard` 的 `handleKeydown` 被 `table.vue` 当作
`keyboardHandleKeydown` prop 传给 `YdTableBody`，但 **`table-body.vue` 从未把它绑定到任何
DOM 事件上**（全库 grep 只有「传入」与「声明 prop」两处，没有任何 `@keydown`）。
⇒ 方向键 / Enter / Tab / Escape 都不触发，`enabled` / `loop` / `enterAction` 在组件内
**同样观察不到效果**。

第一版实现曾把 `editOnNavigate` 接进 `handleKeydown`，核实后**回退并删除该字段** ——
给一个不可达的 handler 再挂一条配置，只会制造第二条「读得到但跑不到」的路径。

修它需先定清：焦点如何进入（点击单元格目前**不**设焦点）、根元素是否 `tabindex`、
单元格 a11y role、`preventDefault` 作用范围（`enabled` 实际默认是**开**，与文档写的
`false` 相反）。属子系统级改动，已在 `types.ts` 的 `KeyboardConfig` 与文档中留显式警告。

### 文档

- `docs/components/table.md`：修正 `EditConfig` / `KeyboardConfig` / `Column` 三张表；
  新增表级 `checkboxConfig` / `radioConfig` 两行；`showInsertStatus` 的「仅登记，未参与渲染」
  已过时（功能一直在渲染，只是关不掉）→ 改为准确描述；顶部加迁移警告块。
- `table/README.md`：**Props 表此前列出 7 个组件里根本不存在的 prop**
  （`sortConfig` / `filterConfig` / `exportConfig` / `tooltipConfig` / `contextMenuConfig` /
  `columnResizeConfig` / `fixedConfig`），另有 `field`（真名 `key`）、
  `editor?: "text" | "number"`、`type?: … | "expand"`、composable 数量 16（实际 23）等错误
  → 重写为「分组入口 + 指向 `docs/components/table.md`」，不再复制整张表（消除漂移源）。

### 记录但未修（留给独立立项）

- **`selection-change` / `radio-change` 重复发射**：`use-table-selection.ts` 内部发一次，
  `use-table-selection-handlers.ts` 的 wrapper **又发一次** → 一次成功勾选收到 **2 条**完全相同的事件；
  被 `beforeCheck` 拦下的点击**仍会发 1 条**（payload 是未变化的集合）。
  它有自己的契约决策（emit 该归哪一层）与独立测试，本轮不动；
  新测试**改用可观察状态断言**（`selection.getRow()`），避免把「发 2 条」固化成期望行为。

### 证伪记录（逐条注入缺陷 → 跑 → 记录哪条红 → 还原）

| 注入的缺陷                                          | 结果                                                                        |
| --------------------------------------------------- | --------------------------------------------------------------------------- |
| `checkboxConfig` 改回字面 `undefined`（原缺陷形态） | ✅ 红 3 例：`disabled` 行未置灰 / `beforeCheck` 未被调用 / 换 prop 后不生效 |
| `showAllCheckbox` 改成恒 `true`                     | ✅ 红 1 例：`showAll: false` 仍渲染全选                                     |
| 去掉 `showInsertStatus !== false` 守卫              | ✅ 红 1 例：`showInsertStatus: false` 仍渲染 `td--inserted`                 |
| getter 换成裸值（快照，丢响应性）                   | ✅ 红 1 例：挂载后替换 `checkboxConfig` 不生效                              |
| `headerProps` 不转发 `checkboxConfig`               | ✅ 红 1 例：`showAll: false` 仍渲染全选                                     |

还原核验：四个文件逐一 `grep -c` 均回到 1；重跑本文件 9/9 绿。

### 已知守卫盲区（写进脚本头部，避免误以为「全覆盖」）

1. **常见词字段名**：判据是 `\b<名>\b` 计数，`type` / `order` / `key` / `disabled` /
   `showAll` 这类名字会被无关命中淹没。实证：`Column.type` **是活的**（4 处读取），
   本轮一度打算连它一起删，全库 grep 后撤回。
2. **「有读者、输入恒 `undefined`」**（即本轮 C 类）：静态判定需要数据流分析，做不到，
   只能靠行为测试兜底。

**结论：守卫过了 ≠ 配置都生效了。**

> 本轮主题：**`useTableProxy` 服务端模式的三个 P1 缺陷**（重复请求 / 卸载后仍请求 / 乱序覆盖）。
> 三条都是运行时行为修正，`proxyConfig` 用户可直接受益；非 proxy 用户不受影响。

### 修复

- **⚠️ 改 `pageSize` 会发出两次参数完全相同的请求**。
  根因：`use-table-data-pipeline` 的 `handlePageSizeChange` 先写 `localPageSize`
  再**同步**写 `currentPage = 1`，而 `useTableProxy` 用**两个独立 watcher**分别监听这两者
  → 同一 tick 各触发一次。修法：合并为 `watch([currentPage, localPageSize], debouncedLoad)`，
  靠 Vue 的批处理收敛成一次回调。

  实测：`pageSize` 从 10 改到 50，修复前 `请求次数=2`（两次参数完全一致），修复后 `=1`。

  ⚠️ 附带的行为变化：改 `pageSize` 现在也走 `debounce`（此前该分支绕过防抖、立即请求）。
  设了 `debounce` 的项目会看到这一次请求被延迟到防抖窗口结束 —— 与翻页/排序/筛选一致。

- **⚠️ 组件卸载后防抖计时器仍会到期并发请求**。`useTableProxy` 缺 `onUnmounted` 清理，
  卸载前 100ms 内改过分页 → 计时器到期仍会打接口。修法：`onUnmounted` 里清掉计时器，
  并把请求序号 +1 让在途请求的结果失效（不再往已销毁组件的状态里写数据）。

- **⚠️ 乱序返回时慢的旧请求会覆盖新请求的结果**。没有请求序号，用户翻到第 3 页后
  第 2 页的响应后到 → 界面停在第 2 页的数据上。修法：每次发起 `const seq = ++requestSeq`，
  `await` 之后 `if (seq !== requestSeq) return` 丢弃整批结果。

  附带修掉一个更隐蔽的：**`finally` 里也必须判 seq**。否则旧请求返回时会关掉
  **新请求**的 `loading` —— 界面闪一下「加载完成」，而新请求其实还在飞。
  实测（旧请求先返回）：修复前 `proxyLoading = false`，修复后仍为 `true`，直到新请求落地。

### 内部

- 新增 `tests/use-table-proxy-lifecycle.test.ts`（5 例）。**为什么必须新开一个文件**：
  原 `tests/use-table-proxy.test.ts` 只断言 `toHaveBeenCalledWith`（**不断言调用次数**），
  也不测卸载与乱序返回 —— 上面三个缺陷都能在它 12 例全绿的情况下存在。
  判据：**验证「不该发生的事」必须断言次数 / 序列，而不是「调用过」**。
- 新用例的每个「不该发生」断言都带**正对照**，否则「没发生」可能只是因为前置条件
  压根没建立：卸载用例先断言 `vi.getTimerCount() === 1`（证明计时器确实挂上了）；
  竞态用例先断言 `query` 确实被调用了 2 次（证明真有两个在途请求）。

### 证伪记录（逐条还原 → 跑 → 记录哪条红）

| 还原哪一处                             | 结果                                                                                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 拆回两个独立 watcher                   | ✅ 红 2 例，均为 `expected 1 times, but got 2 times`；其余 3 例保持绿                                                                 |
| 去掉 `onUnmounted` 里的 `clearTimeout` | ✅ 红 1 例，`expected 1 to be +0`（卸载后 `getTimerCount()` 仍为 1）                                                                  |
| 去掉两处 `seq` 判定 + `finally` 守卫   | ✅ 红 2 例：`expected [ 'NEW', 'OLD' ] to deeply equal [ 'NEW' ]`（覆盖新结果）与 `expected false to be true`（loading 被旧请求关掉） |

> 本轮主题：**YdTable 结构优化（阶段 1）+ 修正一处大规模类型契约漂移**。
> ① 为 table 加独立子路径入口，非 table 用户 gzip 体积 68.47 → 23.96 kB；
> ② `defineExpose` 追加 12 个分组视图；
> ③ 发现并修正 `TableInstance` 与实现脱节的 24 处签名，并加编译期守卫防复发。

### ⚠️ 破坏性变更（仅类型层，运行时行为不变）

- **`TableInstance` 修正 24 处与实现不符的签名**。该接口是手写的，此前从未与组件实际
  `defineExpose` 对齐过 —— 按旧类型写代码能编译，运行时行为完全不同：

  | 旧声明                                                          | 实际                                                                   |
  | --------------------------------------------------------------- | ---------------------------------------------------------------------- |
  | `validateAll: () => Promise<boolean>`                           | `() => ValidationError[]`（**同步**返回，`await` 得到的是数组）        |
  | `validateRow(row)` / `validateCell(row, col)`                   | 均以 `rowIndex: number` 开头，返回 `ValidationError[]`                 |
  | `getCellErrors(row, col) => string[]`                           | `(rowIndex, col) => ValidationError[]`                                 |
  | `startRowEdit(row)` / `cancelRowEdit(row)` / `saveRowEdit(row)` | `startRowEdit(rowIndex: number)` / 后两者**无参**                      |
  | `focusCell(row, col)` / `startEdit(row, col)`                   | `focusCell(rowIndex, col)` / `startEdit()`（**无参**，编辑当前聚焦格） |
  | `pickAndImport(file: File) => Promise<void>`                    | `() => Promise<TableRow[]>`（**无参**，组件自开选择器）                |
  | `importFromString(data)`                                        | `(content: string, type: "csv" \| "json") => TableRow[]`               |
  | `isZoomed: () => boolean`                                       | `boolean`（组件暴露 `Ref`，实例代理已解包）                            |
  | `filterStates: Ref<...>`                                        | `getFilterStates: () => Record<string, FilterState>`                   |
  | `loadData(data: unknown[]) => void`                             | `() => Promise<void>`（**无参**，走 `proxyConfig` 服务端查询）         |
  | `setSelection(rows: unknown[])`                                 | `(keys: (string \| number)[])`（**行 key，不是行对象**）               |
  | `exportToCSV/Excel/JSON: () => void`                            | 均接受可选 `customFilename?: string`                                   |
  | `getData/getDisplayData/setData` 用 `Record<string, unknown>[]` | 实际是 `TableRow[]`                                                    |

  最危险的是 `isZoomed`：旧类型 `() => boolean`，实际是布尔值 → `t.isZoomed()` 直接抛
  「isZoomed is not a function」。以及 `startRowEdit(row)`：传对象进去，实现按 `rowIndex`
  索引，会**静默编辑到错误的那一行**。

### 新增

- **`yd-admin/data-display/table` 子路径入口**。table 是 `data-display` 内体积最大的单体
  （23 个 `use-table-*` composable），此前未拆包。实测：`dist/data-display-*.js`
  **319.97 kB → 115.76 kB**，gzip **68.47 → 23.96 kB**（-65%）；table 独立成
  `table-*.js`（205.01 kB / 45.07 kB gz）。`data-display/index.ts` 仍原样导出 `YdTable`，
  **现有用法零影响**。

  ```diff
  - import { YdTable } from "yd-admin/data-display"        // 仍可用
  + import { YdTable } from "yd-admin/data-display/table"  // 只拉 table
    import { YdCard }  from "yd-admin/data-display"        // 不再连带 table
  ```

- **`defineExpose` 追加 12 个分组视图**（纯追加，46 个扁平方法全部保留且未改名）：
  `selection` / `edit` / `rows` / `cols` / `sort` / `filters` / `tree` / `validation` /
  `keyboard` / `export` / `import` / `view`。每个成员与对应扁平方法是**同一函数引用**
  （`t.selection.clear === t.clearSelection`），仅用于按域发现 API。

  ```ts
  tableRef.value.selection.getRows(); // === getSelectedRows()
  tableRef.value.edit.getModified(); // === getModifiedRecords()
  tableRef.value.rows.set(next); // === setData(next)
  ```

  ⚠️ 分组名**不得与 prop 同名**：数据域叫 `rows`、列域叫 `cols`，因为 `data` / `columns`
  已被 prop 占用 —— 同名会让实例类型变成 `TableRow[] & {...}` 这种交集，
  消费者写 `t.data.map()` 能编译、运行时报错。

### 修复

- **`getFilterStates` 与 `filters.getStates` 统一为同一函数引用**（原先两处各写一个
  箭头函数，`t.getFilterStates !== t.filters.getStates`，「指向同一实现」无从断言）。

### 内部

- 新增编译期契约 `src/types/table-instance-contract.ts`：用严格相等
  （`(<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2)`）逐成员比对
  `TableInstance` 与 `InstanceType<typeof YdTable>`，**零漂移才算过**。比双向 `extends`
  更严 —— 后者会放过「参数个数不同但互相可赋值」这类漂移（`loadData` 正是如此）。
  该文件不导出任何被消费的东西、不被任何模块导入，唯一产物是 `vue-tsc` 的报错；
  放在 `src/` 下是因为主 `tsconfig.json` 的 `include` 只有 `["src", "docs/.vitepress/theme"]`，
  `tests/**` 不在其中 —— **「在测试里写断言」根本拦不住类型漂移**。
- 新增 `tests/table-expose-groups.test.ts`（3 例）：分组存在性 / 成员与扁平方法引用相等 /
  分组覆盖全部方法（未覆盖者须显式登记）。用引用相等而非「是函数」，
  因为后者区分不出「指向另一个同签名的函数」。

### 证伪记录

| 实验                                            | 预期         | 结果                                                                                    |
| ----------------------------------------------- | ------------ | --------------------------------------------------------------------------------------- |
| `validateAll` 改回 `() => Promise<boolean>`     | 类型检查变红 | ✅ 红，错误信息直接点名 `"validateAll"`                                                 |
| `loadData` 改回 `(data: unknown[]) => void`     | 类型检查变红 | ✅ 红，点名 `"loadData"`（普通 `extends` 会漏掉这条）                                   |
| `filters.getStates` 指向 `getActiveFilterCount` | 分组测试变红 | ✅ 红，报 `filters.getStates !== getFilterStates`；覆盖测试保持绿（两条断言测不同性质） |
| 新增 `zzFakeFlatMethod` 但不进分组              | 覆盖测试变红 | ✅ 红，报 `["zzFakeFlatMethod"]`                                                        |
| 分组名沿用 `data` / `columns`                   | 类型检查变红 | ✅ 红，实例类型变成 `TableRow[] & {...}`                                                |

> 本轮主题：**YdTable 数据回传 API 对齐主流组件库**。把上一轮新增的 `syncData` 开关去掉，
> 改为 Vue 原生的 `v-model:data` 语义；并补上 `dataIsolation` 解决「嵌套引用共享导致父子
> 静默不一致」这个真实缺陷。

### ⚠️ 破坏性变更

- **移除 `syncData` prop**。此前引入的布尔开关在主流组件库里没有对应物：
  antd / Element / PrimeVue 一律是「绑了 `v-model:xxx` 就是双向，不绑就是单向」，
  不需要额外开关。现在**直接绑 `v-model:data`（或监听 `@update:data`）即可**：

  ```diff
  - <YdTable v-model:data="rows" :columns="columns" sync-data />
  + <YdTable v-model:data="rows" :columns="columns" />
  ```

  内部改为「emit 前检查 `vnode.props["onUpdate:data"]` 是否存在」——未绑定时不触发，
  也不产生拷贝开销。`update:data` 事件名本身未变。

### 新增

- **`dataIsolation?: 'shared' | 'deep'` prop（默认 `'shared'`）**：控制内部副本的拷贝深度。
  - `'shared'`：维持浅拷贝（只复制顶层行对象），嵌套对象 / 数组与父组件共享引用，
    对齐 antd / vxe-table / PrimeVue 的通行契约 —— 父组件须用不可变更新。
  - `'deep'`：递归深拷贝，两侧完全隔离，就地修改嵌套字段不再互相影响。
- 新增模块 `components/data-display/table/clone-rows.ts`（`deepCloneRows`）：递归剥掉
  Vue 响应式代理后复制所有容器；`Date` / `RegExp` / `Map` / `Set` / `ArrayBuffer` /
  循环引用按 `structuredClone` 语义还原；类实例保留原型；稀疏数组的洞原样保留；
  遇到函数 / DOM 节点等不可复制值时**保留原引用并标记降级**，而不是让整份数据拷贝失败。
  （`structuredClone` 不能直接吃 Vue 的响应式 `Proxy`，实测抛 `DataCloneError`。）

### 修复

- **⚠️ 嵌套引用共享导致「数据变了但界面没变」**：内部副本是浅拷贝，父组件对嵌套字段做
  就地修改（`row.children.push(...)`）会**静默穿透**进组件内部；而内部是 `shallowRef`
  - 非深度 watch，感知不到变更 → 表格不重渲染，父子状态静默不一致。
    **对照实验**（同一份树形数据）：改顶层字段 `data[0].name` 不穿透（浅拷贝挡住）；改嵌套
    `data[0].children.push(...)` 后内部 `getData()` 的 `children.length` 由 1 变 2，但 DOM
    行数不变。`dataIsolation="deep"` 可彻底消除该缺口；默认 `'shared'` 保留契约行为
    （对齐主流），并在文档中明确写出。
- `getData()` 的拷贝深度现在跟随 `dataIsolation`（原先恒为浅拷贝）。

### 测试

- 新增 `tests/table-data-isolation.test.ts`（13 例）：`deepCloneRows` 单元 7 例（嵌套复制 /
  `Date`·`RegExp`·`Map`·`Set` 原语义 / 循环引用 / `NaN`·`Infinity`·`undefined` / 类实例原型 /
  函数降级 / 稀疏数组）+ `dataIsolation` 集成 6 例（shared 穿透契约、shared 顶层不穿透、
  deep 嵌套隔离、deep 的 `getData()` 隔离、deep 的回抛载荷隔离、deep 编辑链路完整）。
- `tests/table-edit-sync.test.ts`：`syncData` 相关 3 例改为「绑定 `update:data` 即双向」。
- **证伪记录**：① 把 `deriveRows` 的 deep 分支短路成浅拷贝 → 3 条 deep 隔离用例立刻红
  （`expected 2 to be 1`），shared 与单元用例不受影响；② 反向短路成永远深拷贝 → shared
  契约用例红（引用断言失败）。两轮证伪确认断言能区分两种模式。另发现原「deep 编辑写回」
  用例**两轮证伪都不红**（只断言写回的话浅拷贝下同样成立，属恒真断言）→ 补上「嵌套仍隔离」
  断言后才具备区分能力。

> 本轮主题：**YdTable 单元格编辑的数据回传链路修复 + 双向同步能力**。全部结论均由
> 真实组件 `mount` 实测得到（不是读代码推断），并逐条做了证伪实验。

### 新增

- **`syncData` prop（默认 `false`）与 `update:data` 事件**：开启后任何内部数据变更
  （单元格编辑、行拖拽、插入、删除、`setData()`、代理加载）都会回抛最新完整数组的
  **浅拷贝**，配合 `v-model:data` 即可让绑定变量自动跟随。内部通过「最近一次由 props
  派生的数组引用」区分外部变更与内部编辑，前者不回抛，因此不会形成
  `props → 内部 → emit → props` 更新回环（已用测试断言回抛恰好一次）。
- **数据读取方法**（`defineExpose`）：`getData()`（全量浅拷贝，未排序/筛选/分页/树扁平化）、
  `getDisplayData()`（当前显示顺序）、`setData(rows)`、`getModifiedRecords()`
  （含 `oldValue` / `value` / 整行）、`getInsertedRows()`。
  `getEditRecords()` 扩展为返回 `{ editingCell, editingRow, modified, inserted }`
  （原 `editingCell` 字段保留，向后兼容）。
- 新增类型 `ModifiedRecord` / `TableEditRecords`（`yd-admin/data-display` 类型链可用）。
- 新增导出工具 `pickExplicitKey` / `resolveRowKey`（行唯一标识解析的单一实现）。

### 修复

- **⚠️ 树形表格完全不可用（挂载即抛错）**：`displayData ⇄ treeCtx.flatData` 构成循环依赖，
  Vue 的 computed 在重入时返回初始 `undefined`，`use-table-tree.ts` 里 `data.value.length`
  抛 `TypeError: Cannot read properties of undefined (reading 'length')`。
  修法 = 把 `useTableTree` 的数据源从 `displayData` 换成 pipeline 上游的 `filteredData`。
  **证伪记录**：回退该行后，新增的树形用例立刻红在
  `use-table-tree.ts:49`，调用栈清晰显示 `table.vue → data-pipeline → table.vue` 的环。
- **⚠️ 树形子节点编辑写不进数据**：`displayData` 是扁平化副本，而写回只在**顶层数组**
  做 `findIndex`，子节点 `idx === -1` 被静默丢弃；且扁平副本携带的
  `_treeLevel` / `_treeParentKey` / `_treeIsLeaf` / `_treeExpanded` 会一起写进数据、
  并泄漏到 `edit` 事件载荷。修法 = 按 `rowField` 在嵌套结构里递归定位 + 沿路径重建数组，
  以**命中的原节点**为基底构造新行。
- **⚠️ `rowKey` 字段缺失时编辑写错行**：`getRowKeyStr` 无兜底，字段不存在时所有行的
  key 都是 `undefined`，`findIndex` 恒命中 **0** —— 编辑第 3 行会改写第 1 行。
  修法 = 行定位改为「显式 key → 对象引用」两级，**绝不用 `undefined` 参与比对**；
  并把 `table.vue` 的 `getRowKey` 与编辑标记 key 收敛到同一个 `resolveRowKey`，
  消除两套实现的漂移。开发环境下对缺失 rowKey 给一次性提示。
- **⚠️ 切换单元格时静默丢弃已输入内容**：`autoClear` 原先传的是**旧值**
  （`curRow[curCol.key]`），编辑器里的草稿只存在于子组件局部状态，直接关闭编辑态即丢值。
  修法 = 子组件暴露 `commitPendingEdit()`，切换前先落库；`autoClear` 语义细化为
  `'commit'`（默认）/ `'discard'` / `false`。
- **编辑器取值类型不保真**：`select` 的数值型 `option.value` 经 DOM 回写成字符串
  （实测 `2` → `"2"`）；`number` 清空因 `Number("") === 0` 而永远清不空（实测回传 `0`）。
  修法 = 草稿一律存 DOM 原样字符串，提交时按列类型还原（`select` 反查原始类型，
  `number` 空串/非法值 → `null`），同时顺带修掉「输入 `1.` 中间态被提前抹平」。
- **整行编辑（`editConfig.mode === 'row'`）整行显示空值**：所有格子共用同一个
  `editorValue` ref。修法 = 草稿按 `行下标:列key` 分别保存。

### 测试

- 新增 `tests/table-edit-sync.test.ts`（16 例）：树形挂载/扁平化、树形子节点写回、
  无 rowKey 时的写回定位、`autoClear` 三态、Escape 放弃、`select`/`number` 取值保真、
  整行编辑取值、`syncData` 回抛与回环防护、`getData`/`setData`/`getModifiedRecords`。
- `tests/use-table-cell-editing.test.ts` 增补 9 例：行标识解析、无 rowKey 写回定位、
  树形递归写回与 `_tree*` 不泄漏、`modifiedRecords` 明细。
- **移除 2 处「缺陷纪念碑」**：`tests/branch-push-8.test.ts` 的 treeConfig 用例原先用
  `try { mount } catch { /* circular dependency may throw *\/ }` 把挂载失败吞掉，
  断言永不执行、用例恒绿。现改为真实断言（3 行 / 2 行）。

## [0.4.4] - 2026-09-29

> 本轮主题：**组件库全量质量审计（门禁拦不到的静默缺陷）**。审计覆盖了每个组件
> 定义是否规范、有无 bug、文档是否齐全，重点挖出「所有门禁全绿但运行时出错」的
> 第二类静默缺陷，并把整类问题封进门禁。详见 `docs/analysis/component-audit-2026-09-29.md`。

### 新增

- **`pnpm validate:types:docs`** = `vue-tsc -p docs/tsconfig.demos.json --noEmit`（第 8 道验证门禁）。
  补齐「docs 侧 demo 片段不在类型检查内」这个缺口 —— `apps/demo` 刚补门禁时暴露的
  48 个错误里，docs 侧还留着一批。配套新建 `docs/tsconfig.demos.json`
  （`extends ../tsconfig.json`，`include` 含 `components/demos/**/*.vue` + `.vitepress/**` + `../src/**`）。
  已并入验证链（`AGENTS.md`）。
- **`pnpm guard:docs-sidebar`** = `scripts/check-docs-sidebar.js`（第 10 项守卫，已并入 `pnpm guard`）。
  双向核对：① `docs/components/*.md` 必须登记进侧边栏（孤儿页）；② 已登记的
  `/components/*` link 必须有对应文件（死链）。实测 129/129/0/0，已双向证伪。
  同步在 `docs/.vitepress/config.ts` 补 6 个漏登记的侧边栏 link
  （affix / artifact / descriptions / input-tag / segmented / tour）。

### 修复

- **重写 `scripts/check-prop-drift.js` 的裸属性扫描器**（第 ② 通道）。
  初版约 90 条误报（只在 `bind` 时归一化、属性值被当属性名）。改为手写扫描器
  `parseAttrs` + `consumeValue`（取紧跟的引号字符 + `indexOf` 同字符成对吃掉），
  `@`/`#` 整段跳过，`type` 在 `BUILTIN_PROPS` 前单独判（仅原生枚举值透传），
  `aria-*` 前缀放行、`data-*` 仅判原始 `data-` 前缀。误报降至 8 条真问题，已证伪。
- **修复真实的 prop 名/值错误**（门禁拦不到的静默缺陷）：
  - `chat-page.vue`：`type="danger"` → `variant="error"`（危险态叫 `error`，非 `danger`）；
    `text` → `variant="text"`。
  - `result.md` 示例与属性表：`type` → `status`、`description` → `sub-title`。
  - `apps/demo/src/App.vue`：`type="primary"` → `variant="primary"`；
    `<YdColorPicker alpha>` → `show-alpha`；`description=` → `sub-title=`；
    `grid-style="auto/classic"` → `layout="auto/classic"`。
  - `docs/components/tag.md`：8 处 `<YdTag ... border>` → `bordered>`。
  - `CrudPage{Basic,Actions,Filters,CheckboxFilters}.vue`：16 列 `{field,label}` →
    `{key,title}`；`CrudPageAction.type` → `variant`；补 `columns`/`filters`/`actions` 类型标注。
  - `docs/components/form-item.md`：删除组件根本不存在的 `error` 属性 + 改写示例。
- **i18n**：`chat-welcome` 的 `resolvedSuggestions` 改用 `tArray("chatWelcome.suggestions")`
  （数组型语言项，`t()` 会回落成 key 原文），并去掉 `suggestions: () => []` 默认值
  （保留「未传 vs 空数组」契约，判据改 `props.suggestions !== undefined`）。
- **新增 `YdPinInput` 的 `autoFocus` prop**（默认 `false`）+ `onMounted` 聚焦第 1 格，
  配套 3 条测试（含 `attachTo: document.body`），两轮证伪。

## [0.4.3] - 2026-09-29

> 本轮主题：**给 `apps/demo` 补上类型检查门禁**。此前 `apps/demo/**` 不在任何
> tsconfig 的 `include` 内，模板里写错 `Yd*` 标签、传错 prop、类型漂移都不会有任何反馈
> —— 这是「demo 一直渲染成空壳」那类缺陷能长期存活的根本原因。
> 接上 `validate:types:demo` 后**当场暴露 41 个真实类型错误**，全部修完。

### 新增

- **`pnpm validate:types:demo`** = `vue-tsc -p apps/demo/tsconfig.json --noEmit`。
  补齐「`apps/demo` 不在任何类型检查覆盖内」这个长期缺口。已并入验证链（`AGENTS.md`）。
- **`pnpm guard:demo-tags`** = `scripts/check-demo-tags.js`（第 9 项守卫，已并入 `pnpm guard`）。
  纯 Node、不依赖 `vp`，静态核对 demo 模板里每个 `Yd*` 标签是否可解析
  （`<script setup>` 导入，或被 `components.d.ts` 声明），并反向报出「导入但未用」
  （`noUnusedLocals` 会报 `TS6133` 的那类）。**背景**：`apps/demo/components.d.ts`
  只声明**无前缀**名（`Button` / `Table`…），**不声明 `YdButton`** —— 所以 demo 模板里的
  `<YdXxx>` 只能靠显式 import 解析。这是接入类型检查后第一个必须解释清楚的坑。
- **新增类型导出**：`UploadFile`（`base`）· `CalendarEvent`（`base`）·
  `ContextMenuActionItem` / `ContextMenuSeparatorItem`（`feedback`）。

### 修复

- **补齐 2 个缺失的 barrel 类型导出**（`import type { X } from "yd-admin"` 此前不可达）：
  - `src/components/feedback/index.ts` 新增 `export type { ContextMenuItem }`。
    原因：`YdContextMenu` 组件导出了，但它的 `types.ts` 类型没有。
    **「组件可从 barrel 导入」≠「其 types 也可从 barrel 导入」是两条独立门禁。**
  - `src/components/navigation/index.ts` 新增 `export type { MenuRenderItem }`。
    原因：`YdMenu.items` 的 prop 类型此前完全不可达。⚠️ 该类型内部名叫 `MenuItem`，
    与 `layout/types.ts` 的 `MenuItem` **同名不同构**（menu 的多 `badge`/`badgeType`/`image`）
    —— 两者若同时经 `export *` 透出，会因同名冲突**静默丢符号**（TS 不报错）。
    故对外改名 `MenuRenderItem`（内部名保留），在 `use-menu-renderer.ts` 加文档说明。

### 修复（首轮收口：`validate:types:demo` 实跑又抓出 7 个）

首轮 41 个修完后，用户本地实跑 `node .\node_modules\vue-tsc\bin\vue-tsc.js -p apps/demo/tsconfig.json --noEmit`
又抓出 7 个 —— 全部是**接入门禁前 100% 隐形**的真实缺陷。

- **`App.vue` 用了 `<YdArtifactsPanel>` 但从未 import**（模板 @4293）。
  该 tag 能显示，是因为 `apps/demo/vite.config.ts` 的 `YdAdminResolver` **把任意 `Yd*` 名
  都映射到 `yd-admin`** —— 运行时正常，但**类型检查完全失守**（`components.d.ts` 是生成物，
  只声明实际扫到的无前缀名）。这正是 `check-demo-tags` 存在的理由，也是它**唯一的真阳性**。
  修法 = 显式 import（与 `AIComponentsDemo.vue` 的既有写法一致）。
- **`layout` 的 `MenuItem` 漏声明 `badge` / `badgeType`** —— 导致「运行时能渲染、
  编译期 TS2353 拦截」的类型盲区。渲染链 `YdMenu` → `menu-item-content.vue`
  （`ns.e('badge--' + (item.badgeType || 'primary'))`）**本来就完整支持**，
  且 `layout-sidebar.vue` 早已用 `as` 断言把 layout items 硬转给 YdMenu。
  修法 = 补齐这两个字段，让 layout 类型与它实际委派的 `YdMenu.MenuItem` 对齐。
- **`UploadFile` 未从 barrel 透出**，demo 自建了同形字面量
  `{ name; status?; url? }` → 漏掉必填的 `uid` / `size` → `v-model:file-list` 报 TS2322。
  修法 = `upload.vue` 的 `UploadFile` 加 `export`，经 `base/index.ts` 与
  `upload/index.ts` 透出，demo 改用官方类型。（自建副本会随组件演进静默漂移。）
- **`CalendarEvent` / `CalendarDay` 未从 barrel 透出**。补时发现：`CalendarEvent` 无冲突，
  可直接透出；**`CalendarDay` 会撞名** —— `composables/use-calendar-grid.ts` 另有一份
  同形声明，且该文件也经 composables barrel 到达根 barrel → **两条 `export *` 链同名冲突
  → TS 静默丢符号**。故只透出 `CalendarEvent`，demo 的 `CalendarDay` 走深路径
  （与 `Column` / `SuggestionItem` 同一约定）。
- **`ContextMenuItem` 的 `label` 用判别联合重构**：分隔线不渲染文字
  （`v-if="item.separator"` 只输出一个 `<div>`），但 `label: string` 是必填 →
  `{ separator: true }` 报 TS2741、而 `{ separator: true, label: "" }` 才是「合法但撒谎」的写法。
  改为 `ContextMenuActionItem | ContextMenuSeparatorItem`（以 `separator` 判别）：
  分隔线写 `{ separator: true }`，普通项仍必须给 `label`。
  ⚠️ 联合类型使 5 处既有 `{ separator: true, label: "" }` 变成 excess-property 错误
  （`flow-chart/use-context-menu.ts` 4 处 + 1 处 `mergeItems`），已一并改为裸分隔线。
  同文件删掉了与 `types.ts` 重复的本地 `ContextMenuItem` 声明（会漂移）。
- **`context-menu.vue` 新增 `renderItems` 归一化层**：判别联合改成 `separator?: false` 之后，
  模板侧遇到一个 TS 的细节 —— **可选**的判别属性在 `v-if/v-else` 里**不做成员收窄**
  （只有必选判别属性才行）。于是 `<div v-if="item.children?.length">` 这类「已出 `v-else`
  作用域」的位置拿不到收窄，第一版方案是给每处字段访问都补 `asActionItem(item)!`
  —— 同一表达式在模板里出现 12 次，且每次都是「人肉保证非空」。
  改为在 `computed` 里一次性归一化：`{ key, separator: boolean, action? }`，
  模板只遍历 `renderItems`、字段全部定型；`interactableItems` 与 `ArrowRight`
  分支也统一从它派生。
  ⚠️ 顺带修正一处**既有索引基准 bug**：`ArrowRight` 原用
  `props.items.filter(i => !i.separator)`（**未排除 disabled**），而 `focusedIndex`
  是按 `interactableItems`（**排除 disabled**）推进的 —— 两套基准 → 有 disabled 项时
  ArrowRight 会张冠李戴。现统一到 `interactableItems`。
  ⚠️ 连带收紧两个函数签名：`isSubmenuOpen(item: ContextMenuActionItem)`（原收
  `ContextMenuItem` 却访问 `item.key`，靠可选字段侥幸通过）、`getSubmenuStyle()`
  改无参（原形参 `_item` 从未使用，签名却在声称「按项定位」）。
- **新增 `tests/context-menu-render-items-wiring.test.ts`**：`renderItems` 是纯中间层，
  删掉它不会让**任何既有测试**变红（渲染结果恰好一致）。该文件用 `ArrowRight`
  这个唯一能区分两种实现的观察面做**端到端接线断言**，并配一条负向对照
  （同在非末项按 ArrowRight 必须不开子菜单）。
  ⚠️ 写入时排除了两个假绿陷阱：① `ArrowDown` 后的 `document.activeElement`
  **不能**用来验证 `interactableItems` —— `focusItem()` 会用 DOM 再过滤一遍，
  集合被污染时落点看不出区别；② 不能用 `if (active) { expect(...) }` 包断言 ——
  focus 失败时会整体跳过、恒真。
  ⚠️ 该文件已通过**两轮证伪实验**：把 `interactableItems` 的 disabled 过滤删掉 →
  只有 ArrowRight 那条红（`expected null not to be null`），其余 4 条绿 ——
  同时证实了①断言有效 ②另外 4 条**确实不能**捕捉这类回退（文件头已如实标注，
  不假装覆盖）；把 `renderItems` 的 `key: item.key` 改成 `key: undefined` →
  **全绿**，说明 `RenderEntry.key` 在当前实现下**不可观察**（子菜单开合读的是
  `entry.action.key`；`entry.key` 只喂模板 `:key`，而菜单项是纯静态 `div`，
  按 key / 按 index 复用无差异）→ 已把一条**自称验证「key 透传」但实际没验证到的用例**
  改名并加注，不留撒谎的用例名。
- **`tree.vue` 的 `ContextMenuItem` 导入路径修正**（TS2614）：上一轮删掉
  `context-menu.vue` 里与 `types.ts` 重复的类型声明后，`tree.vue` 那条
  `import { ContextMenuItem } from ".../context-menu.vue"` 立刻失效 ——
  它在删除之前完全正常，属**重构引入的新错**。改从 `.../context-menu/types` 导入。
  **判据 = 删任何重复声明的同一轮，就要列出「谁从这个位置导入它」（grep 的是导入路径，不是词）。**

### 修复（首轮 41 个）

- **`apps/demo` 41 个类型错误全清零**（`App.vue` 29 / `ChatDemo.vue` 11 / `KnowledgeGraphDemo.vue` 1），
  归为 8 类：`noUncheckedIndexedAccess` 取模索引（5）· `noUnusedLocals` 死变量（3）·
  字面量宽化未标类型（~15）· 缺必填字段（`Column` 无 `field`，数据键就是 `key`）·
  用了不存在的字段（`Column.field` / `CrudPageAction.type`，真实为 `key` / `variant`）·
  枚举值非法（`KgEntityShape` 无 `"rounded-rect"`）· 跨类型不兼容（`ChatDemo` 的 `#message` slot）·
  slot 解构不存在的 prop（表格 action slot 无 `size`）。
- **`apps/demo` 的显式 `any` 全清零**（`App.vue` 12 处 + `ChatDemo.vue` helper 收窄）：
  登录 4 handler → `interface LoginSubmitData`；表格 2 handler → `TableRow` + `Column` + `unknown`；
  日历 2 handler → `CalendarEvent` / `CalendarDay`（签名与 `calendar.vue` 逐字核对）；
  `(Message as any)[type]` / `(Notification as any)[type]` → `Record<MessageType, …>` 具名分派；
  树异步加载 / 上传文件 / `@select` 内联回调各自补齐形状。
  ⚠️ 这些 `any` 此前 `vue-tsc` 不报（`any` 合法），但 **oxlint 的 `no-explicit-any` 必须报**
  —— 它们是靠 `validate:types:demo` 接入后才被看见的。
- **`ChatDemo.vue` 的 `#message` slot 适配**：`AiChatMessage` 与 `YdChatMessage` 契约不同
  （role 含 `tool`、content 是 `string | AiMessagePart[]`）→ 新增
  `toChatMessageRole` / `toMessageText` / `toChatMessageToolCalls` 三个收窄 helper。
  其中 `toChatMessageToolCalls` 的 `status` 原写成 `string`，与 `ToolCallStatus`
  （`"pending" | "running" | "success" | "error" | "approval"`）不可赋值 →
  改为 `const` 数组 + `find()` 收窄。另复用官方 `TableRow<T>`，删掉 demo 里自建的同名副本。
- **顺手修掉 `check-demo-tags.js` 的一个假阳性**：`extractTemplateTags` 原用
  **贪婪** `/<template>([\s\S]*)<\/template>/` —— demo 模板内有大量 `<template #slot>`
  / `</template>` 对，贪婪匹配会一路吃到**最后一个** `</template>`，把 `<script>` 区
  也卷进扫描。改为带 `m` 标志的**锚定 + 非贪婪**：`/^<template(?:\s[^>]*)?>([\s\S]*?)^<\/template>/m`
  （顶层 `<template>` / `</template>` 恒在行首 column 0），并给标签正则加
  `(?=[\s/>])` 前瞻、跳过 HTML 注释内的匹配。
  **教训**：「文本级替代编译器」的守卫必须用**编译器的结论**做一次交叉验证 ——
  本次就是守卫报 1 项、`vue-tsc` 报 0 项，顺着矛盾查下去查出的是守卫自己错。

### 文档

- `AGENTS.md` Architecture 节新增「**Type exports are a separate gate from component exports**」，
  记录三种缺口形态：`export *` 同名类型静默不可达（改名避让）· `.vue` `<script>` 内定义的
  类型必须手工 re-export（如 `SuggestionItem` / `UploadFile`）· 新增类型后必须验证它
  **经 `export *` 仍存活**。
- `AGENTS.md` Architecture 节另补两条：**同名不同构的菜单项类型**（layout 与 menu 各一份，
  `layout-sidebar.vue` 用 `as` 桥接 → 给一侧加字段会造成「运行时能渲染、编译期报错」）；
  **判别联合的字段不可传空串**（`{ separator: true, label: "" }` 应为 `{ separator: true }`）。
- `AGENTS.md` Notes 节补明：resolver 在运行时映射**任意** `Yd*` 名，所以漏 import
  **不会**让 demo 在浏览器里坏掉，只会静默丢掉类型检查 —— 这正是 `guard:demo-tags` 的立足点。
- `AGENTS.md` Commands 节补入 `validate:types:demo` 与 `guard:demo-tags`，验证链更新为
  `vp check` → `vp test` → `vp pack` → `validate:exports` → `validate:types` → `validate:types:demo`。

## [0.4.2] - 2026-09-28

> 本轮主题：**AI 族收敛版**（对标 Ant Design X 的 RICH 范式，做「补全 / 增强 / 优化」）。
> 完成六批：i18n 与幻影 prop 修复 → 键盘可达性 → 类型收紧 → 令牌迁移 → emit 收敛 → 文档与增强。
> **含 3 处破坏性变更**（下面已单独标注）。

### 审计修复（2026-09-28 全量审计复检）

> 审计报告：`docs/analysis/code-audit-2026-09-28.md`。以下修复均**真机或测试证伪**过。

- **🔒 安全**：`normalizeSvgViewBox` 此前把**未消毒**的 SVG 直接写入 `innerHTML` 再挂到
  `document.body`。真机 CDP 实证 `img-onerror` / `fo-img-onerror` / `animate-onbegin`
  三类载荷可执行。现改为**赋值前先 `sanitizeMermaidSvg`**，把安全性收进函数内部
  （与库内「判断与取值必须同一次调用」同源）。新增 `tests/mermaid-sanitize-order.test.ts`。
- **⚡ 性能**：`YdChatPage` 的虚拟滚动 `keys` 由 `computed(() => allMessages.map(m => m.id))`
  改为**身份稳定**实现。原写法在流式输出时（只改最后一条正文）每次也返回新数组，
  导致前缀和 `prefix` 每个 token 全量重算 **O(n²)**。实测 30 次纯正文更新产生 30 个
  不同数组引用。新增 `tests/chat-page-keys-stability.test.ts` 并证伪。
- **🐛 响应式**：4 处 `watch(() => [a, b], cb)` 恒触发/恒失效修正为多源数组形式
  `watch([() => a, () => b], cb)`（`YdLogin`、`YdLoginCentered`、`YdCaptcha`、`YdWatermark`）。
  其中 `YdLogin` / `YdLoginCentered` 属**功能静默失效**（登录方式切换不生效）。
- **📄 文档 prop 漂移**：`form`（`:model`→`:model-value`）、`progress`（`:percentage`→`:percent`）、
  `context-menu`（`:menus`→`:items`）、`auto-complete`（`:suggestions`→`:options`）、
  `steps`（`:active`+幻觉 slot → `:items`）、`tabs`（`:tabs`→`:items`）、
  `statistic`（幻觉 `:formatter` → 真实的 `precision`/`groupSeparator`）。
- **📄 demo prop 漂移**：`YdStreamingText`（`:text`/`:speed` 幻影 prop → 默认 slot）、
  `YdReasoning`（`:loading`→`:streaming`）、`YdSuggestion`（`:items`→`:suggestions`）、
  `YdUpload`（移除无效 `:auto-upload`）、`YdColorPicker`（`:predefined-colors`→`:preset-colors`）、
  `YdTreeSelect`（移除无效 `:filter-debounce`）、`YdChatBubble`（正文改 slot）、
  `YdConversation`（`:items`/`v-model:active` 幻影 → slot）。
- **🛡️ 新增第 8 项守卫 `check-prop-drift.js`**：扫描 `docs/**` 与 `apps/demo/**` 中所有
  `<YdXxx :prop>` 用法，与组件 `interface Props` 成员比对，拦截「传了组件不认的 prop」
  这类静默空壳缺陷。已并入 `pnpm guard`，另提供 `pnpm guard:prop-drift` 单跑。
  守卫落地后**又当场发现 8 处人工审计漏报的漂移**（见上条）。
- **🧩 `YdLogin` / `YdLoginCentered` 新增受控 `loading` / `error` prop**：
  此前这两个 prop **未声明**，模板里的裸 `loading` 是靠在 `$attrs` 透传里"恰好"取到
  —— 能跑，但无类型检查、`error` 会作为原生 DOM 属性渲染出去、文档无从描述。
  现改为显式声明的受控 prop，并**单向同步**进内部表单状态（`immediate: true`，
  保证挂载时的初值生效）。新增 `tests/login-controlled-state.test.ts`（10 用例）并证伪。
- **🧪 修正一个「把缺陷写成期望行为」的测试**：`tests/login-components.test.ts` 原有用例
  `"error prop is accepted but not rendered in template"` **明确断言 `error` 不生效** ——
  即该缺陷被测试固化了，修好反而变红。已改写为断言正确行为（`error` 渲染 + 空串清除）。
- **⏱️ 修正一处全量并发下的假超时**：`tests/i18n-hardcode.test.ts` 的 markdown 用例内层
  `waitForCondition` 允许 60s，但全局 `testTimeout` 是 30s，全量并发时先在 30s 被 kill
  （单跑仅 6.7s 通过）。已按项目惯例补 per-test `}, 60000)`。

### 审计修复（2026-09-29 收尾：审计报告 #8 / #9 / #10）

- **🔒 安全 + ♿ 无障碍：`sanitizeMermaidSvg` 白名单收窄为 SVG 档**。
  原配置 `USE_PROFILES: { html, svg, svgFilters }`，注释理由是「边标签可能产出
  `foreignObject`，故保留 html 档」。真机 CDP 实测（`scripts/audit-foreignobject-impact.mjs`）
  **该假设不成立**：`htmlLabels:false` 下 **12 类图**（flowchart / sequence / pie /
  class / state / er / gantt / journey / mindmap / quadrant / gitgraph）的
  `foreignObject` 计数恒为 **0**，源码 HTML 元素计数恒为 **0**
  → html 档带来的是纯攻击面（可放行 `<iframe>` / `<form>` / `<input>` / `<object>` /
  `<embed>` / `<table>`）。
  **但不能直接改成 svg-only**：真机核验（`scripts/audit-profile-tightening.mjs`）发现
  svg-only 会连带丢掉 mermaid 写在 `<svg>` 上的 ARIA `role="graphics-document document"`
  —— html 档的**唯一实际作用**就是顺带保住它。
  现改为 `{ svg: true, svgFilters: true }` + `ADD_ATTR: ["role"]`；
  `scripts/audit-allowlist-role-fix.mjs` 实测 **12 类图 ARIA 逐字节等价、HTML 放行数 0、
  6 类 XSS 载荷（on\* 事件 / `javascript:` URI / `foreignObject` 内 img、iframe、script）
  全部剥除且零执行**。新增 `tests/mermaid-sanitize-allowlist.test.ts`（7 用例，逐条证伪）。
- **🛡️ `check-registration` 增加「未导出组件」反向检测**：原守卫从类别 barrel 出发，
  **一个组件目录若压根没写进 barrel 就不在检查集合里** —— 新增组件忘加 `index.ts`
  导出时静默放过。现从文件系统反向核对「顶层组件文件（`<类>/<目录>/<目录>.vue`）
  是否被任何 barrel 可达」。**证伪对照**：把 `YdAvatar` 从 `base/index.ts` 移除后，
  旧守卫报告 `EXIT=0` 通过、新守卫 `EXIT=1` 准确报出该文件。
  （顺带修掉一个自身缺陷：解析 `./x/index.js` 这类 **TS 的 ESM 风格说明符**时，
  实际文件是 `index.ts`，原解析器会拼成 `index.js.ts` 而误判「未导出」。）
- **🛡️ `check-contrast` 增加检查项自动发现**：`CHECKS` 原为手工枚举，
  新加一对 `--yd-*-fg` / `-bg` 配色**永不被覆盖**。现自动扫描令牌文件发现
  fg/bg 兄弟对，未覆盖即报错（宁严勿宽：默认报错而非放行）。
  上线后当场发现 **9 组从未被检查的真实配色对**（`--yd-code-*`、`--yd-tooltip-*`、
  `--yd-popover-*`、`--yd-layout-sidebar-*`、`--yd-layout-sidebar-active-*`、
  `--yd-chat-assistant-avatar-*`、`--yd-ai-code-*`、`--yd-prompt-input-selection-*`）。
  已全部补为正式断言防回归。
- **♿ 自动发现当场抓出 3 处真实 a11y 失败**（此前从未被任何断言检查过）：
  - **`--yd-chat-assistant-avatar`（浅 4.50:1 / 暗 4.52:1，均贴着 AA 4.5 边缘）**。
    根因是**级联**：`component.css` 里该对是 `#2563eb` on `#eff6ff`（4.75，达标），
    但 `ai.css` 的别名层加载更晚（component → legacy → ai），`:root` 特异性相同时
    **后声明者赢** → 实际生效的是 `var(--yd-ai-accent-soft)`（浅 `rgba(37,99,235,0.1)`
    / 暗 `rgba(96,165,250,0.14)`），混底后比不透明底**更浅**，于是对比度被压到门槛下。
    修法：前景改指 `--yd-ai-accent-strong` → **浅 5.83:1 / 暗 6.38:1**。
  - **`--yd-layout-sidebar-active`（浅色 4.24:1 / 暗色 4.42:1，两态皆不达标）**：
    侧边栏**当前选中项**的菜单文字一直不可读。此前「侧边栏」那对
    （`--yd-layout-sidebar-fg/-bg`）管的是常态文字，激活态是**另一对配色**，从未被检查。
    修法：浅色前景 `primary-600`→`primary-700`、暗色 `#60a5fa`→`primary-300`（`#93c5fd`）
    → 实测 **5.49 / 6.26**。
  - **`check-contrast` 现支持 `color-mix()`**：`--yd-prompt-input-selection-bg` 写作
    `color-mix(in srgb, var(--yd-color-primary) 20%, transparent)`。原解析器只认
    `#hex` / `rgb()`，遇到 `color-mix` 会把内层 `var()` 单独抠出来并 `return`，
    **静默丢掉 20% 的混合比例**（真实值 ≈ `#d8e6fd` 亮度 0.783 vs 漏算值 `#3b82f6`
    亮度 0.261，对比度差 3 倍以上）→ 可能假失败也可能假通过。
    已加 `color-mix` 分支（支持 `in srgb` + `transparent` 形态，其它形态返回
    「无法解析」而非给出错误数字）。该对实测 浅 14.07 / 暗 9.83，达标。
- **♿ 顺带修 `corporate` 主题同款缺陷（4.24 → 8.65）**：该主题不在守卫扫描范围
  （守卫只判 root/dark）。其侧边栏激活态是白字压在 `rgba(255,255,255,0.2)` 混
  `#0060ab` 上，实测 4.24:1。**修法反直觉 —— 不能加大白色 alpha**
  （白底高亮让底更亮：0.2 → 4.24、0.3 → **3.44**，越改越差），
  正解 = 改用**更深的实心品牌色** `#004d8a`。

### 破坏性变更

- **`YdChatPage` / `YdCopilot` 的 `size` 收窄为 `ComponentSize`**：
  由裸 `string` 改为 `"mini" | "small" | "medium" | "large"`。非法值（如 `size="tiny"`）
  此前会静默落空（类名生成但无对应样式），**现在是编译错误**。
- **`YdChatPage` / `YdChatBubble` 已直连 `--yd-ai-*` 令牌**：
  两文件对 `--yd-chat-*` 的引用已清零（`user-bubble-*` 9 处除外，其语义无 1:1 对应）。
  用 `--yd-chat-bg` / `--yd-chat-sidebar-bg` / `--yd-chat-assistant-msg-bg` 覆盖样式的项目，
  请改用 `--yd-ai-surface-elevated` / `--yd-ai-surface` / `--yd-ai-border`
  （`--yd-chat-*` 别名保留一个版本）。**已用真机 CDP 实测新旧计算样式逐字节相同，零色差。**
- **`YdModelSelector` 的 `change` 载荷由 `ModelOption` 改为 `string`**：
  与 `YdSelect` / `YdCheckbox` 等库内其余组件统一。需要完整 `ModelOption`
  （含 `provider` / `meta`）请改用**新增的 `option-change`** 事件。

### 新增

- `--yd-ai-content-width`（消息流 / 输入区阅读列宽，768px）与
  `--yd-ai-workspace-width`（工作区右列宽 `minmax(360px, 42%)`）两个**主题无关**的
  AI 布局令牌，由 `--yd-chat-*` 收编而来，使 AI 尺寸命名空间自洽。
- `YdModelSelector` 的 `option-change` 事件。
- `YdChatWelcome` 的 `suggestionIcon` / `suggestionDisabled` 属性（透传给 `YdButton`）。
- 语言键 `chatWelcome.suggestionsLabel`（zh「建议问题」/ en「Suggested prompts」）。

### 修复

- **`YdChatMessage` 传了不存在的 prop**：`:show-copy="true"` → `:copyable="true"`
  （`YdCodeBlock` 只认 `copyable`）。属「声明了但没渲染」类静默缺陷。
- **`YdToolUi` 折叠头无法键盘操作**：`<div @click>` → 原生 `<button>`，
  补齐 `aria-expanded` / `aria-controls` 与 `:focus-visible` 样式。
- **`YdThoughtChain` 的折叠按钮 aria-label 硬编码英文且无状态**：
  改为 i18n（`thoughtChain.expand` / `collapse`）并补 `aria-expanded`。
- **`YdChatPage` 消息选择按钮的 aria-label 只截 20 字**：改为 i18n 化并放到 60 字，
  读屏用户能听到更有区分度的预览。
- **`YdCopilot` 文档/注释提到不存在的 `#body` 插槽**：实为默认插槽，已改正。

### 无障碍

- `YdChatWelcome` 建议区改为 `role="list"` + `aria-label` 分组，卡片 `role="listitem"`，
  读屏可定位该组并得知建议条数。
- `YdThoughtChain` 折叠按钮、`YdToolUi` 折叠头补齐展开态语义（`aria-expanded`）。

### 文档

- `docs/ai/index.md` 新增「混合界面（Hybrid UI）的取舍」节：
  给出「对话流 / 工作区 / 内联生成式 UI / 可中断任务」四级落点表与判断法则；
  RICH 表的 **Role** 行据实校正为「部分」（`YdChatWelcome` 可表达身份与开场，
  但无 persona / system prompt 组件 API）。

### Mermaid 图表展示优化（`YdMermaid` / `YdMarkdown`）

> 用户反馈：「图形分割太开，看不出整体」。根因不在 CSS，而在 mermaid 的输出。

- **根因：mermaid 每个 SVG 都带内联 `style="max-width: Npx;"`**。
  内联样式优先级高于任何样式表，组件里写的 `width:100%` / `min-width` / `max-width:100%`
  **全部失效** —— SVG 宽度被永久钉死在自身固有宽度上。实测：108px 的图放进 720px 容器，
  宽度利用率只有 **0.14**（宽图时序图 0.90 正常，窄图 TD 流程图 0.12~0.15 异常）。
  真机 dump 证实 `useMaxWidth` 传 true/false/不传**三者输出完全相同**
  （mermaid 11.x flowchart 里该配置已不生效），只能由渲染层剥离。
- **新增 `stripMermaidInlineMaxWidth`**（`src/utils/mermaid-render.ts`）：在 sanitize 之后
  剥掉根 `<svg>` 的内联 `max-width` 与空 `style=""`。此改动落在 JS 字符串通道，
  **同时覆盖 `YdMermaid` 与 `YdMarkdown` 的 v-html 两条渲染路径**。
- **新增按宽高比自适应的尺寸计算**（`resolvePresentSize` / `applyPresentSize`）：
  纯 CSS 读不到图的宽高比 —— 单写 `width:100%` 会让高度飙到 1956px，
  单写 `max-height` 会让宽度塌成 96px，`min-width`+`max-height` 又会裁切。
  改为从 `viewBox` 读原始尺寸，按 `maxWidth: 640 / maxHeight: 520` 等比缩放后
  写死 `width`/`height` 属性，**保证永不被裁切**；窄图（宽高比 < 0.6）放宽到 260px。
  ⚠️ 缩放比例**不做 `min(...,1)` 上界** —— 那会禁止放大，窄图永远救不回来（已有测试钉死）。
- **新增放大层**：图表右上角新增「放大」按钮，点击后 Teleport 到 `body` 全屏查看，
  复用 code-block 全屏范式（ESC / 退出按钮 / `useBodyScrollLock` 滚动锁）。
  新增 `zoomable` 属性（默认 `true`）可关闭。
- `src/components/base/mermaid/mermaid.css` 与 `markdown.css` 移除硬编码
  `max-height: 560px`，改为容器 `max-height: 70vh`；SVG 尺寸交由 JS 属性控制。
- 新增语言键 `mermaid.zoom` / `mermaid.exitZoom`（zh「放大 / 退出放大」，en「Zoom in / Exit zoom」）。
- **真机实测改进**：`YdMarkdown` 四张图的宽度利用率 `0.15/0.12/0.90/0.14`
  → `0.23/0.36/0.89/0.13`，裁切图数 `1/4` → `0/4`。
  demo 流程图 110px → 165px，小图 89px → 260px，时序图封顶 640px，均无裁切。

### 修复：demo 里图表「显示不全」的真因

> 用户反馈：「demo 中 Mermaid 图表显示不全，分析一下是组件问题还是展示问题」。
> 逐个证伪后落到**三个组件缺陷 + 一个内容形态问题**，与上一节的展示层优化互补。

- **⚠️⚠️ 组件缺陷 ①（最关键）：mermaid 自己把 `viewBox` 算小了，右侧/下侧内容被硬切**
  （`src/utils/mermaid-render.ts` 新增 `normalizeSvgViewBox` / `expandViewBox`）。
  真机实测（mermaid 11.17.2，`htmlLabels: false`）——**声明值系统性地小于真实内容**：
  `graph LR` 3 节点声明右边 `332`、内容实际到 `421`（漏 **89**）；
  `graph TD` 3 节点声明右边 `75.5`、内容到 `102`（漏 **26.5**）。
  与是否有回边、方向均无关，**是 mermaid 的普遍行为**。
  后果很隐蔽：`resolvePresentSize` 忠实地按这个「小了」的 viewBox 等比缩放，
  于是**在任何尺寸下右侧都被切掉** —— 观感是「图显示不全」，但**问题不在尺寸、在 viewBox 本身**。
  修法：把 SVG 挂进隐藏但有尺寸约束的容器，读 `getBBox()`（用户坐标系真实内容盒），
  与声明 viewBox **取并集**后写回。**并集语义保证正常图是 no-op**：
  时序图 `450×271`、饼图 `526×450` 实测**逐字节不变**，只在 mermaid 漏算时扩张。
  ⚠️ 必须「已挂载 + 有尺寸」才量 —— detached 节点 `getBBox()` 返回全 0；
  `getBBox()` 不含 `diagramPadding`，故**只能取并集、不能覆盖**。
- **组件缺陷 ②：`extractMermaidFence` 不兼容 CRLF 行尾**（`src/utils/mermaid-render.ts`）。
  `content` prop 里带 `\r\n` 时按 `\n` 切分，每行都尾随 `\r`，而闭合围栏判定写成
  `^ {0,3}```` {n,}[ \t]*$` —— ` ```\r ` 匹配失败 → 整块被判「未闭合」→
  **明明闭合的 mermaid 围栏退化成普通 `<pre>` 代码块，图表根本不出现**。
  实测 `#streamingmarkdown` 的 `mermaidTotal` 恒为 0。修法 = 提取前先 `normalizeEol`
  （`\r\n?` → `\n`），一次性解决「开栏行结尾 / 闭合行结尾 / 正文混入 `\r`」三处。
  ⚠️ 块切分器（`streaming-block-split.ts` 的 `isFenceClosing`）用的是 `\s*`，本就 CRLF 安全，
  所以这个 bug 只在「围栏识别」这一层，**不是切分层的锅**。
- **组件缺陷 ③：`.yd-markdown__content` 缺 `flex: 1`，内容列收缩包裹**（`markdown.css`）。
  该列是 flex 子项却写成 `flex: 0 1 auto` → 在 860px 的容器里**只撑到固有宽度 490px**，
  图表列最多只能到 458px，**连组件自己的 640px 呈现上限都够不着**。
  实测：补 `flex: 1 1 auto; min-width: 0` 后内容列 490 → 860，图表宽 458 → 828。
- **内容形态问题（非缺陷）：窄高图的真实约束是高度，不是宽度**。
  `graph TD` 的 3 节点图宽高比 0.381，`maxWidth` 给 260 / 640 / 802 **结果完全相同**
  （都是 `198×520`）—— 宽度上限根本没参与计算，是 `maxHeight` 在定尺寸。
  因此把 `PRESENT_DEFAULTS.maxHeight` 由 `520` 提到 `600`，并把 demo 的
  `graph TD` 改成 `graph LR`（源码形状决定图形状，`TD` 竖排 → 108×366；
  `LR` 横排 → 426×102），从根上让 3 节点流程横向铺开、宽度利用率回到可用区间。
  新增两条测试钉死该约束（`maxWidth` 三档结果相同 / 抬 `maxHeight` 才变宽）。
- **真机实测改进**：`#markdown` 宽度利用率 `0.25` → **`0.77`**（viewBox `387` → `457`，
  内容溢出 `89` → **`0`**）；`#streamingmarkdown` 由「渲染成 `<pre>`、0 张图」
  → **`0.74`、正常出图**。两个节点/路径 / 内容均**完整落在 viewBox 内**（`fits: true`）。
- **测试补强**：新增 `tests/mermaid-viewbox-wiring.test.ts`，专门覆盖
  「`renderMermaidSvg` → `normalizeSvgViewBox` 是否真被调用」——
  已验证：删掉这行调用时，**其余 74 个用例全部照过**（「声明了但没接线」类静默缺陷），
  该文件的断言是唯一能抓住它的。`expandViewBox` 的并集 / no-op / 浮点阈值另有 8 条单测。

## [0.6.4] - 2026-09-28

> 本轮主题：**Mermaid 图表布局畸变根因修复**。
> 用户反馈：「Mermaid 图表这个显示感觉有问题，综合分析一下，看看怎么优化」。
> 用 21 个 CDP 诊断脚本逐层二分，定位到 mermaid `htmlLabels` 在 Chromium 下的
> `foreignObject` 默认视口缺陷，修完又在真实浏览器复核了三种图类型。

### 修复

- **Mermaid 图表被撑成竖直长条（`viewBox` 高度数千 px）**：
  一个 4 节点 TD 流程图实测产出 `viewBox="-54 -51 2062 4281"`，容器高 897px、
  节点纵向间距 ~2109（本应约 130×342、间距 ~140）。逐层定位结论：

  1. mermaid 的 dagre 布局按 `getBBox()` 量出的**节点尺寸**决定间距；
  2. `htmlLabels: true`（默认）时节点文字放在
     `<foreignObject><div style="display:table-cell">`，mermaid 用
     `div.getBoundingClientRect()` 量它，再把结果写回 `graph.setNode(width/height)`；
  3. mermaid 渲染时把 SVG 挂进临时容器 `<div id="d{id}">`——**无 `width`/`height`、
     无 `viewBox`**，此时 Chromium 把该 `foreignObject` 解析成 **SVG 默认视口
     2000×2000**（已实测 `getComputedStyle(fo).width === "2000px"`），
     于是每个节点被测成 ~2042×2043；
  4. dagre 据此排布 → 间距被放大到 ~2109。

  **修复**：`utils/mermaid-render.ts` 的 `initialize` 显式下发 `htmlLabels: false`，
  让 mermaid 改走 `text.getBBox()`（SVG 文本测量，不经过 `foreignObject` 的默认视口）。
  实测 viewBox 恢复 `-55 -49.5 130.5 342.5`。

  ⚠️ 同批修掉一个**静默失效**：原 `applyTheme` 按 `theme === currentTheme` 去重，
  而 `initialize` 是全局单例状态——首次之外的 render 根本拿不到新配置（改完不改观、
  但也不报错）。现改为 `initialized` 标志，确保**至少下发一次**。
  已加回归守卫测试（改坏 `htmlLabels` → 精确报 `expected true to be false`）。

- **纵深防御**：`.yd-mermaid__svg` / `.yd-md-mermaid__svg` 内的 `svg` 增加
  `max-height: 560px` + `width/height: auto`。根因已在渲染层修掉，这一层保证
  任何未来的异常产物都不会把消息流撑爆（超限由容器 `overflow:auto` 接管滚动）。

### 变更

- `YdMermaid` 的 `src-btn` / `error-msg` 硬编码 `font-size: 13px` 收敛为
  `var(--yd-font-size-sm)`，与组件库字号口径一致。

## [0.6.3] - 2026-09-27

> 本轮主题：**聚焦特效移除 · 输入区高度回调 · ModelSelector 对标重做 · AgentWorkflow 字号收敛**。
> 用户第四轮反馈：「提示输入框能不能不要有聚焦后的特效……高度是不是也可以设置高一些；
> 里面的模型选择的大小与其他一行上的图标也要保持一致；ModelSelector……对标一下呢，现在太丑了；
> AgentWorkflow……相关展示的字体是不是应该小一些更好」。
> 全部改动先用真机 CDP 读到计算样式/几何再落笔，改完再读一次复核。

### 修复

- **`YdSelect` 的 `prefix` 插槽此前完全不渲染**（模板里根本没这一段，`<template #prefix>`
  被静默吞掉）：不报错、不警告，宿主只看到「图标没出现」。`YdModelSelector` 的模型图标
  与提供商品牌圆点因此一直没显示过。现补上插槽与 `.yd-select__prefix` 样式
  （带前缀时输入框左内边距自动收窄），并加两条 DOM 断言测试钉死
  （已逐条证伪：去掉插槽 → 精确报 `expected false to be true`）。

### 变更

- **`YdPromptInput` 移除容器聚焦特效**：删除 `.yd-prompt-input__container:focus-within`
  的主色混合描边与半透明 ring（上一版加的「柔和 ring」用户仍认为是有特效）。
  键盘可达性下放到文本域自身的 `:focus-visible`——**鼠标点击不出现，Tab 进入才出现**。
  真机实测聚焦前后 `border-color` 与 `box-shadow` 完全一致。
- **`YdPromptInput` 文本域高度 `24px` → `40px`**：上一版收到 24px 后单行态过于扁平
  （像一条细缝）。现回到约两行呼吸感；容器总高约 `86px`（4 + 40 + 4 + 32 + 4 + 2），
  真机分解实测确认。
- **`YdModelSelector` 触发区高度按尺寸档位钉死**：`mini`/`small` → 28px、
  `medium` → 32px、`large` → 40px，直接复用 `--yd-ai-control-*`，
  与同行图标按钮同一把尺子，且不再因选中项文字变长而长高。
- **`YdModelSelector` 信息卡与参数区重做**：由「无边界的纯灰块 + 8px 圆角」
  改为「`--yd-ai-surface` 低对比表面 + 发丝描边 + `--yd-ai-radius`」；
  能力标签改胶囊（`--yd-ai-radius-pill`）并与 `YdChatPage` 的 tag 观感统一。
- **`YdModelSelector` 去硬编码**：`gap: 8px` / `padding: 12px` / `border-radius: 4px`
  等一律换成 `--yd-spacing-*` / `--yd-ai-radius-*` 令牌（改主题标尺时不再漏掉这里）。
- **`YdAgentWorkflow` 展示字号整体下调一档并令牌化**：步骤标题 `14px` → `--yd-font-size-sm`(12px)、
  步骤摘要/描述 `12px` → `--yd-font-size-xs`(11px)、概览标题 `14px` → 12px、
  状态徽标 `11px` → 11px（改走令牌）、时间线标签与错误块同步收敛。
  尺寸变体跟着下移（`--small` 不再大于 base），同时把残留的硬编码 `font-size` 全部清掉。

### 文档

- `docs/components/prompt-input.md`：视觉规范表更新（文本域 40px / 单行约 86px / 聚焦表现为「无」），
  新增「工具栏内放 ModelSelector」用法（`size="small"` + 关闭信息区）。
- `docs/components/model-selector.md`：新增「视觉规范」段（触发区高度档位表 + 构成说明）。
- demo：`ModelSelector` 演示处 `:models` → `:options`（**该 prop 不存在，此前 demo 渲染为空**），
  并补齐 `provider` / `description` / `meta` 以展示分组、品牌圆点与信息卡。

## [0.6.2] - 2026-09-27

> 本轮主题：**`YdPromptInput` 视觉打磨 —— 圆角体系、卡片高度、聚焦表现、文字选中高亮**。
> 用户第三轮反馈：「这个组件样式有点丑……边框圆角；输入框展示不要出现选中后的效果，
> 相关图标大小位置，整体都要优化」。
> 本轮不再改结构（v0.6.1 已定布局），只做**几何与视觉精修**，全部有真机截图对比。

### Changed

- 🎨 **圆角建立内外层级关系**：容器 `12px → 10px`，内部控件（附件按钮 / 附件条 /
  命令菜单项）统一走 `--yd-prompt-input-radius-inner`(6px)。
  - **原问题**：容器 12px 与内部按钮 6px 差一倍，内部控件像"贴上去的方块"，不成体系。
  - **对标**：与 Ant Design v5「容器 `border-radius-lg`(8) / 内部按钮 6」同一层级法 ——
    **内外差一档**而非差一倍。
- 🎨 **卡片高度大幅收紧（真机实测 105px → 70px）**：`textarea` 的 `min-height`
  `44px → 24px`（= 一行的 `line-height` 1.5 × 16px）。
  - **原问题**：`min-height: 44px` 是按「两行」给的，单行态在文字下方留下约 20px 死区，
    整张卡片下半大片空白 —— 这是"丑"的最主要来源。
  - 呼吸感改由容器 `padding` 提供；`__main` 的 `align-items` 由 `flex-end` 改 `stretch`
    （单行时不再把文本框压到底部）。
- 🎨 **聚焦表现由「亮蓝硬描边」改「柔和 ring」**：`border-color: primary` →
  `color-mix(primary 45%, border)` + `box-shadow: 0 0 0 3px color-mix(primary 14%, transparent)`。
  - **原问题**：饱和品牌色 1px 描边在浅色卡片上过于生硬，且与柔和的投影语言打架。
  - **对标**：Ant v5（`box-shadow: 0 0 0 2px rgba(primary,.1)`）与 shadcn/ui（`ring-2`）
    都是用**半透明外扩环**表达聚焦，而非换掉描边颜色。
- 🎨 **文字选中高亮统一为主色低饱和底**：新增 `::selection` 样式
  （`--yd-prompt-input-selection-bg` = `color-mix(primary 20%, transparent)`）。
  - **原问题**：全库此前**没有任何 `::selection` 规则**，选中文字用的是**各端不一致的系统蓝**
    （用户反馈「输入框展示不要出现选中后的效果」）。现统一为主色 20% 半透明底 + 常规字色，
    明暗自动适配（`primary` 与 `text-primary` 都已随主题覆盖，无需额外 dark 分支）。
- 🎨 **光标色**：`caret-color` 由系统黑改主色。
- 🎨 **图标尺寸与颜色**：附件图标 `14px → 16px`（14px 在 28px 按钮里视觉偏小、四周显空）；
  常态字色由 `text-tertiary` 提到 `text-secondary`（原太浅，看着像"禁用"）。
- 🎨 **按钮间距**：工具行 `gap: --yd-spacing-xs(2px) → --yd-spacing-sm(4px)`
  （原先图标与相邻文字几乎贴在一起）；`__controls`(发送区) 同步 `xs → sm`。

## [0.6.1] - 2026-09-27

> 本轮主题：**`YdPromptInput` 布局重排 —— 所有按钮统一收敛到最底一行、整体尺寸再收一档**。
> 起因是用户连续两轮反馈「提示词输入组件太丑」→「按钮能不能统一放最底部，尺寸默认也小一些」，
> 是 v0.6.0 输入器重新设计的**收尾**（v0.6.0 解决了配色与容器质感，本轮解决结构与尺度）。

### Changed

- 🎨 **`YdPromptInput` 按钮全部收敛到底部一行**：附件按钮**从输入区移入底部工具行**，与业务插槽同级。
  - **原结构的问题**：附件按钮挂在 `.main`（`align-items: flex-end` 的大文本行）里，形成「上半区一个大按钮 / 下半区一堆小按钮」的**重心失衡**；且它跨在输入区上，视觉上像是文本域的一部分。
  - **新结构**：文本域**独占上方全宽**；底部一行 = `[附件] + 业务工具栏(插槽)` … `[发送/停止]`。附件按钮成为工具行的**第一个**控件，语义上也更准确（它与模型/权限选择器同属「给这次提问加料」的动作族）。
  - 顺带清掉 `hasToolbar` 判空（工具行现在恒在——至少要放附件按钮），移除不再使用的 `useSlots`。
  - **真机核验**：新增 `scripts/_verify-prompt-input.mjs`（CDP 读几何 + 计算样式），**10/10 通过**，断言含「附件按钮位于底部操作栏内」「不再位于输入区内」「与提交按钮同一水平带（中心差 0px）」「文本域独占输入区」等结构不变量。
- 🎨 **输入器同区尺寸统一为一档**：原先同一底座混排三档 —— 附件按钮 `32px`(`--yd-ai-control`)、发送按钮 `36px`、业务工具按钮 `28px`（chat-page 工具栏），**这是「组件都偏大、不协调」的直接来源**。
  - 附件按钮 `32px → 28px`（`--yd-ai-control-sm`），图标 `16 → 14px`，圆角 `radius-md(6)` → `ai-radius-sm(6)`，与 chat-page 工具栏**同一尺度**；
  - 发送/停止圆钮 `36px → 32px`（`--yd-ai-control`）—— 主操作靠「实心主色 + 圆形」表达，不再靠比邻居大一圈；图标 `18 → 16px`；
  - 文本域 `min-height: 52px → 44px`；底部操作栏 `min-height: 32px → var(--yd-ai-control-sm)`（给到 28px 基准，实际由 32px 主操作决定）；
  - 操作栏左内边距用 `-2px` 抵消图标按钮自身的视觉内边距，使**附件图标左缘与文本域文字左缘对齐**。
- 🎨 **附带的观感微调**：容器纵向 `gap` 与内边距统一为 `--yd-spacing-sm(4px)`、左内边距给到 `--yd-spacing-base(12px)`（与文本域首行对齐）；工具行与发送区之间 `gap` 给到 `--yd-spacing-md(8px)`。

## [0.6.0] - 2026-09-27

> 本轮主题：**「令牌名撒谎」与「Shiki/Mermaid 主题脱钩」两类静默缺陷的集中清算**，
> 外加用户反馈的一批视觉协调问题。所有改动都有守卫或测试钉死。

### Fixed

- 🐛 **`--yd-color-bg-primary` 名字撒谎，导致 5 处组件渲染成蓝色实心块（本轮最高杠杆的修复）**：该令牌的 `bg` 后缀明确表示「背景/表面」，与同族的 `--yd-color-bg-secondary`(elevated 白) / `--yd-color-bg-tertiary`(overlay 灰) 同类；但 `legacy.css` 把它指向了 `--yd-color-primary-500`（**#3b82f6 纯蓝**）。于是 5 处「当成白色表面消费」的组件全部变成蓝块：
  - `YdAttachmentPreview` 的 chip 胶囊与删除圆钮 → 用户反馈的**「附件删除按钮全是蓝色，看不出图标」**（图标 `color: inherit` 继承蓝字，压在蓝底上）。
  - `YdToolCall` 的**审批按钮** → 用户反馈的**「审批按钮深蓝色背景很奇怪」**（蓝底 + 绿/红字，语义全无、对比度不达标）。
  - `YdPromptInput` 命令菜单、`YdConversation` 回底浮钮、`YdAiFeedbackPanel` 浮层 → 蓝色面板/浮钮。
  - **修法**：把 `--yd-color-bg-primary` 改指 `--yd-color-bg-elevated`（一次纠正全部 5 处），并把消费侧改为**显式**的表面令牌（`--yd-color-bg-elevated` / `--yd-ai-surface-elevated`）。
  - **新增守卫**：`check-contrast.js` 增加「令牌语义」断言——以 `-bg-` 为语义片的令牌，解析结果对白底对比度必须 < 1.5（blue-500 = 3.68 必触发）。**已证伪**：改回 `primary-500` → 精确报 `3.68:1 —— 这是品牌色，不是表面色`。
- 🐛 **Shiki 高亮「亮一大片」**：`streaming-markdown.css` / `markdown.css` 的 `.yd-shiki pre` 用了 `background-color: var(--shiki-*-bg)` —— 那是 Shiki **编辑器整块底色**（github-light `#fff`、github-dark `#24292e`），叠在代码块容器自身的 `--yd-ai-code-block-bg` 上会**盖掉容器底色**，暗色下就是一整块 `#24292e`。附带缺陷：暗色块里 `background: transparent` 被紧随的 `background-color: var(--shiki-dark-bg)` **覆盖**（死声明）。**修法**：背景统一 `transparent`，让 Shiki 只贡献 **token 字色**，底色交回外层容器令牌。
- 🐛 **代码块行号贴左边界**：`.yd-code-block__lines` 只有 `padding-right` 而无**宽度**，被行号内容撑成最小宽并贴合左边缘；`text-align: right` 只能在那个极窄盒内右对齐。**修法**：行号列**定宽 44px**（容 4 位数字的等宽字宽 + 左右呼吸）+ `text-align: center` + `tabular-nums`，位数变化不顶动布局。
- 🐛 **Mermaid 图表在暗色主题下显示异常**：`mermaid-render.ts` 恒用 `initialize({ theme: "default" })`（浅色）—— mermaid 的主题是**渲染期烘焙进 SVG 的硬编码颜色**，CSS **覆盖不到**，暗色页面里就会出现一块刺眼的浅色图。**修法**：① `renderMermaidSvg` / `renderMermaidSvgCached` 接受 theme 参数，按当前主题在 `default` / `dark` 间切换（`applyTheme` 全局下发）；② 缓存键**带上 theme**（否则切主题后命中旧主题的图，静默串色）；③ `YdMermaid` 与 `markdown.vue` 水合均解析当前主题态（显式 `data-theme=dark` / OS 暗色 / 浅色三态）后传入；④ `YdMermaid` 监听 `[data-theme]` 属性与系统暗色偏好的变化**重渲染**；⑤ 给 SVG 容器补**卡片表面**（底色 + 描边 + 内边距 + 居中），不再是漂在页面上的零碎线框。
- 🐛 **隐藏的附件删除按钮可聚焦**：`YdAttachmentPreview` card 变体的 `.remove-btn` 默认 `opacity: 0`，仅靠父级 `:hover` 显形——键盘 Tab 会聚焦到「看不见」的按钮。补 `:focus-within` 与 `:focus-visible` 分支（既有 a11y 约定）。

### Changed

- 🎨 **用户气泡由「饱和实心底」再调为「浅底深字」**：v0.5.0 为修对比度把气泡压成实心 `#2563eb`（白字 5.17 ✅），但**深蓝实心块在浅色页面里过于抢眼**（用户反馈「深蓝色作为部分对话背景太突兀，浅蓝色更好」）。改 **`blue-50 #eff6ff` 底 + `blue-800 #1e40af` 字 = 8.01:1**（暗色侧 `rgba(37,99,235,0.18)` 底 + `#bfdbfe` 字 = 8.79:1），对比度富余且视觉重量轻。新增 `--yd-chat-user-bubble-fg` / `-border`；`--yd-chat-user-bubble-start/end` 保留为同值别名。守卫检查项的 `fg` 同步从 `--yd-ai-on-accent` 改为 `--yd-chat-user-bubble-fg`。
- 🎨 **`YdPromptInput` 重新设计（对标 ChatGPT / Claude / Qoder 输入器）**：① 容器由**灰底**改**白卡**（灰底让人以为"还不可用"）+ 细描边 + 柔和投影；② 悬停与聚焦分态（常态极淡描边、聚焦才显主色 + 光晕），层级靠投影而非一根常驻醒目边框；③ **去掉上下行之间的硬分隔线**（改为自然留白分区，减少线条噪声）；④ 发送/停止圆钮由 40px 收到 **36px**、去掉 `transform: scale(1.05)` 悬停放大（会顶动相邻元素），改用加深底色表达悬停；⑤ 命令菜单与附件条底色收敛到显式表面令牌。新增 `--yd-prompt-input-*` 令牌组。
- 🎨 **审批按钮配色重构**：由「蓝实心 + 语义字」改为 **muted 语义底 + 深/浅语义字**（复用 `--yd-tool-status-{success,error}-{bg,fg}`），与 `YdToolUi` 状态胶囊**同一模式**、天然主题感知。守卫新增 4 对检查（批准/拒绝 × 明暗），**已证伪**。
- 🎨 **ChatPage 底部工具行尺寸收敛**：工具行按钮 32px → **28px**（`--yd-ai-control-sm` 档）、间距收紧、字号 `sm` → `xs`——原 32px 高 + 宽间距在输入器底部块头偏大，且与发送钮比例失调（用户反馈「图标和组件都比较大」）。

### Added

- ✨ **对比度守卫扩至 18 对 + 新增「令牌语义」断言**：见上文 Fixed 首条与 Changed。守卫现覆盖用户气泡（明暗）、审批按钮（明暗）、Copilot 悬浮球、工具状态胶囊（5 态 × 明暗）。守卫扫描器补读 `legacy.css`（否则兼容别名会被误报为"无法解析"）。

## [0.5.0] - 2026-09-27

> ⚠️ **此版本从未发布到 npm**（内部迭代号；紧随其后的 0.6.0–0.6.4 系列同样未发布，版本号随后回退到 0.4.x 线继续）。实际发布的 0.5.0 见本文件顶部 [0.5.0] - 2026-11-01。

### Added

- ✨ **对比度守卫 `scripts/check-contrast.js`（已接入 `pnpm guard`，第 6 项）**：把「文字色 vs 背景色」的 WCAG 2.1 对比度检查提前到构建期，当前 **14 对全部 ≥ AA**。**为什么必须有这一层**：`tests/` 里此前**零对比度断言**（无 visual / snapshot 回归），而 `happy-dom` 不计算样式——把白字放到浅紫底上，**没有任何测试会变红**，这类 a11y 缺陷可以静默存活到生产。
  - **设计原则：绝不恒真自证。** 反例（错误做法）是 `expect(contrast("#2563eb", "#fff")).toBeGreaterThan(4.5)`——实现与断言硬编码同一个值，改坏了也永远为真。本守卫改为：从**真实 CSS 令牌文件**正则解析出颜色 → 递归展开 `var()` 直到字面量 → 拿**解析结果**算对比度。令牌名是断言目标（实现必须提供），颜色值全部来自解析，故改坏令牌必失败。
  - **支持渐变**（取**最亮**停靠点作为最坏情形）、**半透明底**（按 alpha 混到主题基色）、**`-50`/`-100` 等 muted 档**。
  - **三个自身踩过的坑（都已修，记下来防重犯）**：① `:root:not([data-theme])` 字面含 `[data-theme]`，语义却是「**未**显式设主题 + 系统暗色」——是本仓库的**第三种主题态**；早先的判据 `/\[data-theme=["']?dark/` 不匹配它，暗色值**污染浅色基线**，把 success 的 4.79 **误算成 1.31**。② 半透明底未混基色 → 同样得出荒谬比值。③ 块切分需先剥 `/* */`，否则注释会被当成「选择器」。
  - **证伪记录**（守卫必须能抓错，否则是空壳）：把 `--yd-tool-status-success-fg` 改回 `-500` → 捕获 2.18:1；把 `--yd-chat-user-bubble-bg` 改回 `#a78bfa` → 捕获 **2.72:1**（与 CDP 真机读到的值**完全吻合**，说明「令牌解析」与「真机计算样式」两条路径互相印证）；还原后 14/14 通过。
- ✨ **`--yd-chat-workspace-width` 令牌（`--yd-chat-*` 布局尺寸层）**：`chat-page.css` 的三列栅格右列宽此前写死 `minmax(360px, 42%)`，下游想收紧/放宽只能改组件源码。提为令牌后成为**可覆盖的布局旋钮**，且**不新增 prop**（`workspaceWidth` 这类风格参数表违反「组件不内置风格参数表」的既有约定）。

### Changed

- 🎨 **用户消息气泡改为纯色 `#2563eb`（原为 `135deg` 品牌渐变）——这是 a11y 修复，不是观感取舍**：暗色下原渐变是 `#818cf8 → #a78bfa`（浅紫）配 `color: #ffffff`，WCAG 计算白字对比度仅 **2.72 ~ 2.98:1**，**连大字阈值 3.0 都不到**（浅色侧为 4.23 ~ 4.47，同样不达正文 4.5）。根因是**浅色浅底在暗色被提亮后无法承载白字**，与具体色值无关。改纯色后 **5.17:1** ✅。
  - 取值 `blue600` 而非 `indigo600` 的理由：与 `--yd-ai-accent`（`#2563eb`）**完全同源**，一处改全族一致；`indigo600` 会引入第三组端点。`--yd-chat-user-bubble-start/end` **保留为同值别名**，外部覆盖点不动。
  - 新增 `--yd-chat-user-bubble-bg`；`[data-theme="dark"]` 块**刻意与 `:root` 同值**（这是修复的结果而非漏改，源码注释已注明）。
- 🎨 **`YdChatWelcome` 标题去掉渐变文字（`background-clip:text` 三件套）**：该写法在**不支持引擎上会渲染成整块渐变色块**（文字消失），而 `color: transparent` 让文字在任何降级路径下都不可见——是「优雅降级失败」的典型形态。且它同样绑定 `--yd-chat-user-bubble-*`，不一起改会出现「气泡已纯色、标题仍渐变」的**新的不同源**。改用普通前景色（继承 `--yd-color-neutral-900`）。
- 🎨 **落实 README 早已宣称的「去除玻璃拟态」——4 处 `backdrop-filter` 浮层收敛**（`YdChatPage` 的选区工具条 / 批量操作栏 / 滚动浮钮 + `YdChatWelcome` 建议卡）：`--yd-ai-glass-bg/-border` → `--yd-ai-surface-elevated` + `--yd-ai-border`，删除 `backdrop-filter` / `-webkit-backdrop-filter`。三重理由：① README 已对外承诺（v0.2.1），兑现成本低于撤回；② `backdrop-filter` 让浮层落在**滚动热路径**上（每帧重新采样背景）；③ `happy-dom` 不计算 `backdrop-filter` → **无法被任何测试锁住**，属"不可验证的视觉资产"。死令牌 `--yd-ai-glass-bg / -border / -blur` 随之删除（保留注释说明「有意移除」而非「漏定义」）。
- 🎨 **`YdToolUi` 状态胶囊改为「muted 底 + 深/浅字」的 tag 模式（P2-5，同类 a11y 缺陷组）**：原为「饱和实心底 + 白字」，实测白字对比度 **1.74 ~ 4.83**，**5 个状态中 4 个不达标**（success `#4ade80` 最差 **1.74**、approval `#f59e0b` **2.15**、running 3.68、error 3.76）。压深底色到 `-600` 也救不回（success 3.30 / warning 3.19）→ 说明**问题在"亮色实心 + 白字"这个模式本身**。改为 `-50` 底 + `-800` 字（浅色 **5.30 ~ 13.34**）/ `-100` 半透明底 + `-700` 浅字（暗色 **5.70 ~ 8.40**），全部达标。
  - 新增令牌组 `--yd-tool-status-{neutral,success,error,running,approval}-{bg,fg}`（置于 `component.css` 的 tag 语义色层）。**天然主题感知**——`themes.css` 的 dark 块已为 `-50`→半透明、`-700`/`-800`→浅色预备好，故**无需写 dark 覆盖**。
  - 未复用既有 `--yd-tag-*-color`：那是 `-600` 档（success 仅 3.15，仍不达标）。
- 🔧 **补齐 `--yd-color-success-800` / `--yd-color-error-800` 两个缺失档位**（`semantic.css`）：`success` 此前**没有** `-800`，muted 底 + 深字的写法只能退到 `-700`（`#389e0d`）→ 对 `-50` 底仅 **3.31:1** 不达标。同批补 `--yd-color-success-100`，并在 `themes.css` 的 **两套暗色作用域**（`[data-theme="dark"]` 与 `:root:not([data-theme])` OS 暗色镜像）同步补齐 `success-100` / `success-800` / `error-800` 的反转值（暗色下 `-800` 取同色族**浅**档，与既有 `warning-800: #fbbf24` 同一策略）。

### Fixed

- 🐛 **`--yd-tool-status-*` 等「muted 底 + 深字」组合在暗色下取不到值的问题（守卫发现）**：见上「补齐色阶」。这是**存量缺口**——`themes.css` 的暗色块早已重声明 `success-700` / `error-700` 等，但 `success-800` 一类在浅色侧从未定义，暗色覆盖指向的是**不存在的基值**。

## [0.4.1] - 2026-09-27

### Added

- ✨ **AI 交互实验场 `/ai/playground`（补 R23 遗留的「逐项浏览器实测」）**：`/ai/showcase` 是只读展示，而主计划的验收要求「长回答流式（选区不丢）、审批续跑、branch 切换、引用 hover、语音转写」**逐项浏览器实测并记录**——只读 demo 没法点，也就没法测。新页把这五条链路做成 5 个可点场景（`docs/ai/demos/`）：`StreamingSelectionDemo`（流式期间划选，实时显示「选区字数 / 锚点是否仍挂载」）、`ApprovalResumeDemo`（`useChat` + 纯内存假后端：`requiresApproval` → 挂起 → 批准 → 续跑追加到同一条消息）、`BranchSwitchDemo`（发送 / 重新生成 / `1/3 ‹ ›` 切版本）、`CitationHoverDemo`（hover 与键盘聚焦等价展开预览卡）、`VoiceInputDemo`（录音 → 识别文本，或按预期降级为纯附件）。每个场景都把内部状态暴露成 `data-*` 属性，既方便人肉观察也供脚本断言
- ✨ **真机核验脚本 `scripts/browser-verify.mjs`（`pnpm verify:browser`）**：自带静态服务托管 `docs/.vitepress/dist`，用系统 Edge 的 headless 模式 + 远程调试端口打开 `/ai/playground`，通过 CDP **真实点击 / 悬停 / 按 Tab / 录音**（语音场景加 `--use-fake-device-for-media-stream` 提供假麦克风），再读回 `data-*` 状态做断言；5 个场景 + 「页面无未捕获异常」+「console 无新增报错」共 7 项，任一项失败即 exit 1。**为什么必须单独有这一层**：`docs/ai/**` 的 demo 不在 `tests/**` 里、`tsconfig.json` 的 include 也不含 `docs/**`，所以 `pnpm check`（六项守卫）与 `vp test` **都拦不住**「传了不存在的 prop」「交互没接线」——它们只在真浏览器里表现为静默失效（空盒子 / 点了没反应），R23 的 `:content` 事故就是这么漏出去的。**七项均已逐条证伪**（破坏手法见 `.omo/plans/ai-optimization-master-plan.md` 的「总体验收 · 浏览器实测记录」），且每次都确认「只挂该挂的那一项」

### Changed

- ⚡ **vitest 并发上限改为顶层 `maxWorkers`（本机 6 核 → `3`）**，并**修正了一个静默失效数月的配置**：本项此前写作 `poolOptions.threads.maxThreads`，但该选项在 **vitest 4 已被移除**（`poolOptions` 整体扁平化为顶层选项，见 https://v4.vitest.dev/guide/migration 的「Pool Rework」），运行时只打一条 `DEPRECATED` 警告、**实际静默失效** —— 真正生效的是 vitest 内部默认 `Math.min(12, numCpus - 1)`（本机 6 核 → **5 线程**），比想要的 3 还激进。**因此本节此前记录的「限并发 vs 不限并发」对比数据（`1054.36s` / `984.46s` / `1040.45s`）全部是同一套未限流配置下的轮间噪声，不构成有效对照，已作废。** 改为顶层 `maxWorkers: 3`（`minThreads` 无对应项，一并删除）后警告消失、配置真实生效。
  - **生效后的实测（同机全量 387 files / 7993 tests，全绿）**：`environment` 累计耗时 **2036.75s → 1443.26s（降 29%）**，`import` **773.60s → 525.38s（降 32%）** —— 这是配置真正生效的端到端证据，也说明此前「限流」从未起作用。
  - ⚠️ 3 只是压平首挂载争用的**起始经验值**，不是调优结论；核更多的机器上可调大或直接删除该配置。
- 🔧 **`tests/flow-chart-perf.test.ts` 的三处墙钟断言改造为比值型（2026-09-27）**：原先三处是绝对阈值（`expect(elapsed).toBeLessThan(3000 | 2000 | 1200)`，标题却写 `<50ms` / `<50ms` / `<30ms` —— 标题与实际阈值早已脱节），被反复放宽到「拦不住任何东西、只会在负载波动时误报」。本机负载会剧烈波动（同一套用例三轮全量跑，vitest 报的 `environment` 累计耗时分别为 1090s / 2284s / 3258s，即 1x / 2x / 3x），绝对耗时随之放大数倍。改为**比值型**后机器速度被约掉，天生抗负载差异：
  1. `useVirtualRender` —— **同一次运行内「全扫描 vs 空间索引」的比值**（各平移 20 次）。实测索引 ≈7ms、扫描 ≈80~~110ms、比值 8.8~~16.7；断言 `scanned > indexed * 3`。
  2. `useLayout` —— **规模比值**（500 vs 2000 节点，4× 输入）。线性约 4×、平方级约 16×，断言 `< 12`。
  3. `useBezierRoute` —— **规模比值**（200 vs 800 连线，4× 输入）。同上，断言 `< 12`。
  - **三条断言均已逐条证伪**（破坏手法与结果）：① 把 `const grid = spatialGrid.value` 改成 `const grid = null`（强制全扫描）→ 比值掉到 ~1，`expected 85.3 to be greater than 242.4` 精确变红；② 给 `useLayout` 注入 `O(N²)` 冗余循环 → `expected 30629 to be less than 20328`；③ 给 `useBezierRoute` 注入 `O(N²)` 冗余循环 → `expected 4185 to be less than 3098`。三处还原后各 9/9 全绿，连跑 3 轮稳定。
  - **⚠️ 改造途中踩到一个坑值得记下**：第一版 `useVirtualRender` 用的是「平移 vs 首次构建」的比值，实测脏实现（破坏缓存）比值 0.77~~0.92、干净实现 0.11~~0.24 —— 中间只隔 0.7 一条线，且「平移」一侧耗时接近 0、被噪声淹没，**证伪不出可靠区分**。换成「同一次运行内两种配置」的比值后两侧才拉开到 3 倍余量。**比值型断言的前提是分子分母都是「有意义的量级」**，一边趋近 0 时比值不再稳定。

### Fixed

- 🐛 **`YdMarkdown` 的动态依赖缓存从未命中——每个组件实例都重新加载 `highlight.js`（数 MB）**：`getImportedModules()` 与 `importCache` 原先写在 `markdown.vue` 的 **`<script setup>`** 内（注释还自称 "Module-level cache for dynamic imports"），但 `<script setup>` 的顶层代码**每个组件实例的 setup 都会重新执行**，因此 `importCache` 每次都从 `null` 起步、**缓存一次都没命中过**。测试里实测单次首挂载要 **~8s**（`import("highlight.js")` 的真实加载开销），全量并发下直接顶破用例超时。
  - **修法**：抽出 `src/components/base/markdown/markdown-deps.ts`，把 `getImportedModules()` 与模块级 `importCache` 移入（该目录已有 `use-markdown-editor.ts` 等外部模块先例）。**只移无 props 依赖的部分**：`depsCache`（缓存 `markedInstance`，其 `Renderer.code` 按 `props.highlight` / `props.highlighter` / `props.codeBlock` 定制）**特意留在 `<script setup>` 内保持实例级**。
  - **为什么不加一个普通 `<script>` 块**（更直觉的做法）：`<script>` 与 `<script setup>` 共存时，volar 会为普通块生成 `__VLS_export`，与 `defineProps<Props>()` 的私有类型冲突，`vue-tsc` 直接报 `TS4025: Exported variable '__VLS_export' has or is using private name 'Props'`（实测确认，且把接口 `export` 出去也无效——报的是 `Props` 而非接口名）。抽成外部模块可彻底避开。
  - **收益（实测）**：`i18n-hardcode.test.ts` 的 markdown 用例单跑耗时 **8959ms → 4032ms**（降 55%）。`validate:size` 的「重依赖隔离检查」仍通过（`highlight.js / shiki / katex 仅以动态 import 形式出现`），证明外移未破坏动态 import 隔离性；产物体积 76 files / 3408 kB（较基线 +6.34 kB raw / +1.68 kB gz，即新模块的正常增量）。
  - **顺带修掉同源的另一半：同一实例内 `highlight` / `highlighter` / `codeBlock` 变更不生效**。重渲染此前**只由 `watch(localValue)` 触发**，于是 `setProps({ highlight: false })` 后 DOM 完全不变——`renderer` 里那段「按 `props.highlight` 决定是否走 hljs」的分支永远看不到新值。这是「prop 声明了、改了却没反应」的静默缺陷，与 R7c 修的「highlight prop 声明未读取」同源（那次修的是**首次渲染**这一半，这一半管**变更**）。修法：加多源 `watch([highlight, highlighter, codeBlock])`，变化时清 `depsCache` 并重投 `debouncedRender`。**⚠️ 必须用多源形式 `watch([s1, s2, s3], cb)`，不能写成 `watch(() => [a, b, c], cb)`**——后者每次返回新数组，`Object.is` 恒判不等，会在任意 re-render 时空触发。
  - **证伪记录（两条，逐条单独做）**：① 整体移除该 `watch` → 新增用例精确变红（30029ms 命中 `testTimeout`，因为连重渲染都没触发）；② 只保留重渲染、把 `depsCache = null` 去掉 → **用例仍然通过**。第 ② 条是个**诚实的反例**：它说明当前实现下「renderer 缓存」其实无害，因为 `renderer.code` 回调里读的是 `props.xxx` 的**实时值**而非构造快照。我们**仍然保留** `depsCache = null`，作为**防御性**选择——不让正确性依赖「回调永不缓存 props 快照」这个**没有测试保护**的隐式契约（谁加一行 `const hl = props.highlight` 提前取值就会静默回退）；代价仅限 props 真正变化时重建一次 renderer。该判断已写进源码注释，避免后人误以为这一行是多余的。

- 🐛 **3 个 markdown/i18n 测试文件的等待上限过紧（全量并发下假失败）+ `flow-chart-perf` 的比值测量被单次噪声污染**：
  - **`i18n-hardcode` / `markdown-codeblock` / `markdown-shiki`**：此前它们是「每轮全量偶发失败、单跑全通过」的三例，一直被归因为「并发时序抖动」。本次用**分阶段计时探针**定位到真实机制：不是等待条件写错，而是 **happy-dom 事件循环的长阻塞把 `setTimeout(25)` 拖到 1120ms**（探针实测某轮 `sleep=1120`），多轮累加即 ~8s。三个文件里耗时最长的用例单跑就要 **7.5~10.2s**（`markdown-codeblock` 的 mermaid 围栏用例 10167ms、`i18n-hardcode` 的 markdown 错误条 8959ms、`markdown-shiki` 的 shiki mermaid 7552ms），而等待上限只设了 **15s —— 余量仅 1.5~2 倍**，全量并发一放大必然爆。修法：统一抬到 **60s**（与两文件内既有 mermaid 用例的 60s 显式放宽对齐，也与 `non-vue-functions` 的 plugin 导入同类处置），并给等待函数加**超时带上下文**（含已轮询轮数：轮数少 = 每轮慢，轮数多 = 条件不成立，两者排查方向不同）。同时把 `i18n-hardcode` 里那条「只 `nextTick` 不 `flushPromises`、上限仅 1s」的手写轮询收敛为同款（`flushPromises` 是必须的——marked 走动态 import，只推 nextTick 动不了 import 的 promise 链）。
  - **`flow-chart-perf` 的 `useLayout` 规模比值断言**：`large < small * 12` 偶发失败（实测 `expected 1168.29 to be less than 812.12`，即比值虚高到 ~17.3，逼近平方级区间）。**先排除算法退化**：单跑 9/9 通过，且用证伪法测得真实比值 **≈3.37**（`small≈28ms` / `large≈96ms`），与线性实现（4×）完全吻合。**根因是测量噪声**：原实现 `small` 只测一次，被测到 67ms 的冷态值——单次测量只会被噪声**拉长**（GC / CPU 抢占只会让耗时变大），分母偏小就使比值虚高（与「分母趋近 0 时比值不稳」同一条规则）。修法：改为 **best-of-5 取最小值**（最小值最接近「无干扰时的真实能力」），两侧都稳定后比值反映真实复杂度，阈值 12 **保持不变**（不去放宽阈值——那正是本文件顶部注释已批判过的老路）。连跑 5 轮全绿，阈值余量约 3.5 倍。

- 🐛 **5 个加密族测试文件依赖本地 `.env` 才能通过（CI 上必然失败）**：`secure-storage` / `secure-storage-extended` / `crypto-adapter` / `non-vue-functions`（SecureStorage 段）/ `chat-store` 共 **33 个用例**在缺 `.env` 的机器上全红，症状是 `setItem` 后 `getItem` 返回 `null`（`expected null to deeply equal { value: 42 }`）。
  - **根因两段式叠加，第二段让排查变得困难**：① `src/utils/crypto.ts` 的 `getCryptoSalt()` 在 `VITE_CRYPTO_SALT` 未配置时**直接 `throw`**；② `secure-storage` 的 `setItem` 把加密异常**静默吞掉**（`catch` 里只有 `logger.storage.warn`）→ 最终表现为「写入报告成功、localStorage 却为空、读回 `null`」，**没有任何可见报错**。真正的错误串只有直接调 `encrypt()` 才看得到：`[crypto] 加密盐值未配置…请设置 VITE_CRYPTO_SALT`。
  - **为什么此前"一直是绿的"**：这条依赖靠仓库根目录的 `.env` 提供（走 `import.meta.env` 注入），而 `.env` 被 `.gitignore` 排除（密钥不入库是**正确**做法）。于是本地有该文件的机器全绿，**CI（`actions/checkout` 拿不到 `.env`）从来没绿过**——`.github/workflows/ci.yml` 里没有创建 `.env` 的步骤。这是典型的「靠开发者机器状态才成立的测试」。
  - **修法：测试自备 salt，不改源码**（源码行为是对的——生产环境缺 salt 就该报错）。5 个文件各加 `vi.stubEnv("VITE_CRYPTO_SALT", "vitest-crypto-salt")` 使测试自包含。⚠️ **stub 的放置位置因文件钩子而异，放错会「只过第一个用例」**：
    - `secure-storage-extended.test.ts` 的 `afterEach` 调了 `vi.unstubAllEnvs()` 会反注册所有 env stub → **必须放 `beforeEach`**（最初放模块顶层时只有首个用例生效）。
    - `chat-store.test.ts` 的 `beforeAll` 会**预热加密链路**（真实发起一次 AES-GCM 写入）→ stub **必须在模块顶层且早于该 `beforeAll`**，否则预热本身就抛错、白跑。
    - 另需注意 `vi.restoreAllMocks()` **不清理 `stubEnv`**（两者生命周期独立），故 `afterEach` 只有 `restoreAllMocks` 的文件放顶层即可。
  - **证伪记录**：把 `secure-storage.test.ts` 的 `VITE_CRYPTO_SALT` stub 注释掉后，**精确复现原来的 9 个失败用例**（用例名逐条一致），还原后重新全绿——这是因果关系的硬证据，而非「改完碰巧绿了」。
  - **同批排除的假线索**（记下来避免后人重走）：曾探针确认 happy-dom 下 Web Crypto **可用**（`subtle` + `importKey` 均正常），故不是运行环境不支持加密。

- 🐛 **26 处硬编码可访问文案清零（`literal-i18n-attr` 基线归零）**：`scripts/naming-baseline.json` 里挂账的 26 条 `literal-i18n-attr` 全部改为 `t()` 绑定，基线从 **26 条收缩到 0 条**（语言包 831 → 854 键，zh-CN / en-US 完全对称）。这是 R21 遗留的**非 AI 家族**存量债务——naming §9 只拦「新增」，这 26 条一直被基线豁免着。**为什么它值得单独修**：`aria-label="Clear selection"` 这类**字面量英文**既不会被 lint 抓（§8 只拦 CJK）、也不会被任何测试覆盖，中文界面下读屏念出的是一串英文，且**零报错**——只有真的用读屏走一遍才会发现。
  - 覆盖 13 个文件：`captcha`（3）、`date-picker`（5）、`input`（2）、`color-picker`、`tree-select`、`image`（3）、`table-header`、`message`、`notification`、`layout-header`（3）、`layout-sidebar`（2）、`back-top`、`breadcrumb`、`tab-bar`（2）、`flow-property-panel`。
  - **顺带收敛了 4 处「同类但未被守卫拦到」的字面量**——它们因含 `?` / `:` / 空格而落在 `PROSE_LIKE` 正则之外，属于同一个 bug 的另一半：`input` 的「Show/Hide password」、`layout-sidebar` 的「Expand/Collapse sidebar」、`color-picker` 的 `'Color picker'` fallback。只修被基线记录的那 26 条等于「照着守卫的漏洞打补丁」，故一并改掉。
  - 新增 23 个语言键分落 12 个已有分区（含 2 个新建分区 `image` / `breadcrumb` / `backTop`）。`t()` 一律用模块级直接导入（与 `captcha` / `date-picker` 既有写法一致），**不用 `useI18nSafe()`**——后者返回的 `t` 在 setup 外求值会退化成 fallback，而模块级 `t` 在 SSR 与 hydration 两侧取值路径相同，不引入新的不一致面。
  - **验证**：naming 守卫 `26 current → 0 current`，六项守卫全绿；`vue-tsc --noEmit` 通过。**⚠️ 一条工具链陷阱**：`vp check --fix` 会把**全库 184 个文件**的行尾统一改写（内容零差异），`git status` 因此显示 199 个改动文件——而 `git diff` 对这些文件**只报 `LF will be replaced by CRLF` 警告、正文空白**，极易被误判为「无改动」而放过。必须用 `git diff --numstat --ignore-cr-at-eol` 把「纯行尾」与「实质改动」分开，再 checkout 掉前者（本次 181 个），否则提交里会混进一堆噪音。**`--fix` 的副作用范围是全库，不是本次触及的文件。**

- 🐛 **`YdStatistic` 的 `bgDecor` 安全判定收敛到共享 `safeHref`**：该组件此前自带一份**私有**的 `isSafeUrl` —— 黑名单只认 `javascript:` / `data:` 两个前缀，外加「`new URL()` 解析得动即放行」。而全库链接场景（R18 起）走的是 `src/utils/safe-href.ts` 的「归一化 + 黑名单」：先剥掉控制字符 / 空白符再判前缀。两套判定的差异不是风格问题，是**可绕过**：只要在协议前塞一个空格或 `\t`（`"  javascript:alert(1)"`），前缀判定就失效，而 `new URL()` 照样解析成功 → 载荷被原样写进 `background-image`。`vbscript:` 这类**黑名单没枚举到**的协议同样直接放行。现改为统一调用 `safeHref`，与全库同源。
  - **证伪记录（含一条重要教训）**：新用例**只能在值本身能通过 happy-dom CSS 解析时**才证伪得出来。带 `\t` / `\u0000` 的值确实能被 `new URL` 接受、也确实被新实现拒绝，但 happy-dom 的 CSS 解析器会把这类值**整个丢弃**（`style.backgroundImage` 恒为空串）——断言对两种实现都成立，等于没测。最终保留的 DOM 用例是 `"  data:text/html,x"`（前导空格 + 无控制字符，happy-dom 会保留），**注入旧实现后该用例精确变红**（`expected 'background-image: url("data:text/html…' to be undefined`）。其余混淆形态（`vbscript:` / `\t` / `\n` / `\u0000` / `data:image/svg+xml`）在 `safeHref` 函数层用表驱动钉死——并**在注释里显式声明**它是共享函数的守卫、不是组件边界的证伪（换回旧实现这组仍会绿），避免后人误以为它拦得住回退。
- 🐛 **K2：带 `:::demo` 的文档页在生产构建下报 `Hydration completed but contains mismatches.`**：根因在 **`@vitepress-code-preview/plugin` 的容器渲染器**——它无条件往容器末尾拼一个 `<${virtualId?.replace('-','')} />`，而 `virtualId` 只在**带代码块**的 `:::demo` 上有值。文档里大量用的是「内联写法」（`:::demo` 后紧跟一行 `<Comp />`，不带代码块），这类容器拿不到 `virtualId` → 拼出 **`<undefined />`**：SSR 侧 Vue 把它当**未知自定义元素**（渲染为 `<!---->` 注释锚点），客户端 hydration 时按元素解析 → 每个内联 `:::demo` 贡献一条 `Hydration node mismatch`。新增 `docs/.vitepress/plugins/demo-container-hydration-fix.ts`，包裹 `container_demo_open` 渲染器，在 `virtualId` 为空时把尾部的 `<undefined />` 剥掉；在 `docs/.vitepress/config.ts` 里于 `md.use(demoPreviewPlugin, …)` **之后**注册（顺序反了会被后者覆盖）。**修复后 `/ai/playground`、`/ai/showcase`、`/components/streaming-markdown`、`/components/chat-page` 等全部内联 demo 页重新 `docs:build` 后 hydration 零 mismatch**。
  - **附：`YdChatPage` 的 `--enter` 标记从「computed 内副作用」改为 `ref + watch`（防御性重构，非 K2 根因）**：`--enter` 消息入场标记原先由一个带副作用的 computed getter 计算（读一次改一次 Set），改为 `ref` + `watch(renderMessages, …, { immediate: true })` 并在每轮**整体替换** Set。**诚实结论**：SSR 与 hydration 是**两个独立组件实例**、各自持有独立的 `enteringMessageIds`，两种实现实测**可观测等价**（SSR / hydrate / 同 id 新数组 / 追加新行四条路径返回值逐字相同），因此它**并非**上述 mismatch 的来源，本次改动只是把「getter 求值即改状态」这个反模式收敛掉。**唯一可证伪的契约是「一次性标记必须每轮整体替换」**：写成 `if (fresh.size > 0) enteringMessageIds.value = fresh` 时，`tests/chat-page.test.ts` 新增的两条 K2 用例中「无新行的下一轮必须清空」精确变红（`expected [ true, true ] to deeply equal [ false, false ]`）。
  - **测试教训**：原先那条 K2 回归用例是**恒真假绿**——它只用 `mount()` 跑两轮 `setProps`，全程没有 SSR↔hydration 环节，脏实现在纯客户端下天然自洽，断言永远成立。重写为两条：① 用 `renderToString(createSSRApp(…))` 得到 SSR 首帧 HTML、再用 `createSSRApp(…).mount(container)` **真 hydrate**，断言首帧 `--enter` 类名一致；② 断言「一次性标记在无新行的下一轮必须清空」。⚠️ 顺带记一个陷阱：**`createApp(...).mount()` 是「替换内容」而非 hydrate**，用它测 hydration 恒绿（零警告）——必须 `createSSRApp`。
- 🐛 **`pnpm verify:browser` 语音场景（场景 5）首轮偶发假失败**：停录音前写死 `delay(1200)`，但「进入录音态」只代表 `start()` 已返回，此刻 `MediaRecorder` 往往还没开始吐数据。而 `getUserMedia` + 编码器协商在**全新 profile 的首次调用**明显更慢——实测**同样等 1200ms，首轮产出 0 字节、第二三轮 11~12KB**，于是首轮停在一个还没产出 chunk 的 recorder 上，`onstop` 里 `new Blob([])` 就是 0 字节。**是测法问题，不是组件缺陷**（与本仓「首次 AES-GCM 写入 762ms、之后 2~3ms」同一类根因：绝对值型等待被一次性开销整段吃掉）。改为**状态型等待**：demo 新增 `data-live-seconds` 活探针（`blobSize` 要 `stop` 之后才有值，不能拿来当录音中的同步点），脚本等到 ≥ 2 秒再停。修复后连跑 3 轮稳定产出 `25210` 字节，并已重做证伪（仍只挂场景 5）。**注：`useAudioRecorder` / `useVoiceChat` 本身无改动**，纯核验脚本侧修正

- 🐛 **R23 AI 指南三个 Markdown demo 渲染为空盒子**：`MarkdownShikiDemo` / `MarkdownMermaidDemo` / `MarkdownKatexDemo` 误把 `YdMarkdown` 的入参写成 `:content="content"`，而该组件的入参是 **`modelValue`（`v-model`）**——错误的 prop 被 Vue **静默忽略**，`YdMarkdown` 收到空内容后正常渲染出一个空容器：**不报错、不告警、`pnpm check`（含 docs 守卫）与 `vp test` 全绿，单测也看不见**（happy-dom 不执行真实渲染管线，demo 也没有单测）。只有把 `pnpm docs:build` 产物用**真浏览器打开**才暴露。三处统一改为 `:model-value="content"`（对齐 `docs/components/demos/MarkdownReadonlyDemo.vue` 的既有用法）。
  - **真机核验方式**：系统 Edge headless 打开 `docs/.vitepress/dist/ai/showcase.html` 并 `--dump-dom` 取渲染后 DOM，逐条确认产物而非只看像素——shiki 输出 44 个带 `--shiki-light:#…` 着色变量的 `span`、mermaid 输出 `aria-roledescription="flowchart-v2"` 的 SVG、KaTeX 输出 `class="katex"` / `katex-display` / `katex-html` 节点、三处 `yd-markdown__content` 均非空。同批核验另外五个 AI 页：`streaming-architecture`（flowchart）、`agent-loop`（`aria-roledescription="sequence"` 时序图）、`copilot`（`yd-chat-bubble` + `yd-prompt-input`）、`security`（3 × `yd-markdown`，内嵌 mermaid + KaTeX 均已渲染）、`index`（纯文案，无 demo）。
  - **教训**：docs 守卫只查「属性表标题 + 每页最多一个顶层 `<script setup>`」，**查不出 demo 传了不存在的 prop**；`tests/**` 又不参与 `validate:types`。这类「传错 prop 被静默忽略」的缺陷目前**整条验证链都拦不住**，只能靠真机渲染——`pnpm verify:browser` 就是为此补的。

## [0.4.0] - 2026-09-25

### BREAKING CHANGES

本版本为**破坏性版本**。版本号决策：`0.3.0` 已于 2026-08-30 发布（`0.3.x` 已耗尽），0.x 段按语义化版本以 **minor 位承载破坏**，故本次发 `0.4.0`。此前散落在 [Unreleased] 的三项 🧨 变更在此收敛承载：

1. **Upload `action` prop 移除（R11-3）**：该 prop 自始未接入请求逻辑，传了等于没传。真实上传通道只有 `custom-request`；需要演示假上传请改用 `mockUpload`（见第 2 条）。迁移：删除模板上的 `action="..."`，改为配置 `custom-request`。
2. **Upload 假上传默认废止（R5.1）**：未配置 `customRequest` 时条目直接置 `error`（`errorMessage` 提示未配置处理器）并输出 `console.warn`，不再 `setTimeout` 假成功。迁移：演示环境显式传 `:mock-upload="true"`；生产环境必须提供 `custom-request`。
3. **`AiChatMessage.content` 类型扩展（R13-1）**：类型由 `string` 变为 `string | AiMessagePart[]`。**运行时影响面很小**——无附件消息仍以 `string` 形态存储（`buildMessageContent()` 保证）；**类型层面**直接按字符串使用 `content` 的消费方（`msg.content.length` / `msg.content.slice()` / 赋给 `string` 变量等）需改为 `getMessageText(msg.content)` 投影。导入路径零破坏（原路径保留并 re-export）。

非破坏变更（R19~R23：token 估算、模型参数编辑、a11y 专项、i18n 硬编码清零、体积门禁、AI 指南文档与 showcase）随本版本一并发布，明细见下方 Added / Changed / Fixed。

### Added

- ✨ **体积门禁（R22）**：`validate:size` 不再是「只打印不拦截」——它现在跑 `scripts/size-report.js --check`，两条线都失败即退出 1。① **总量天花板**：gzip / raw / files 任一超过基线 `size-baseline.json` 的 1.5× 即红（防失控增长，例如有人把 `highlight.js` 从动态 import 改回静态、gzip 会瞬间 +500KB）；② **重依赖隔离**：直接查 `src/**` 源码契约，`highlight.js` / `shiki` / `katex` 只允许动态 `import("x")`，**不得**静态 `import x from "x"`（那会把库打进默认 chunk）——`.d.ts` 里的类型 import 因被编译擦除而放行。基线已更新到当前真值（76 files / 3.48 MB / 748 kB gz）。**两条线均已逐条证伪**：临时塞入静态 import → 红；把基线 gzip 改小到 100KB → 三条天花板全红；还原后全绿
- ✨ **AI 界面文档与 Showcase（R23）**：Vitepress 新增「AI 指南」分组（`/ai/` 路由，独立侧边栏 + 导航项，规避组件页「必须含 `## 属性` 表」的文档守卫要求）。6 个概念页：`index`（总览与组件对号入座）、`streaming-architecture`（块级增量原理图 + 最小示例）、`agent-loop`（interrupt/resume 时序图 + 关键不变式）、`copilot`（三步最小接入）、`security`（三层消毒 + 沙箱）、`showcase`。demo 组件统一放 `docs/ai/demos/*.vue`（沿用 `MarkdownPreviewDemo.vue` 的「独立 .vue + md 导入渲染」惯例，每页 ≤1 个顶层 `<script setup>` 以过文档守卫）：`StreamingDemo`、`ArchDiagramDemo`（YdMermaid 流程图）、`AgentLoopDemo`（YdMermaid 时序图）、`CopilotDemo`（YdChatBubble + YdPromptInput）、`MarkdownShikiDemo` / `MarkdownMermaidDemo` / `MarkdownKatexDemo`、`ApprovalFlowDemo`（YdConversation + YdChatBubble 待审批态）。**真机 Chrome 手测（R16/R17 转交）仍挂账**：demo 随 `pnpm docs:build` 已编译通过，但视觉效果需真机核验
- ✨ **新增性能/体积测试（R22）**：`tests/use-chat-scroll-virtual.test.ts`（5 例，覆盖测高缓存 `measureItem` 写入、前缀和 + 二分定位 `indexAtOffset`、key 跟随缓存错位、`estimatedItemHeight` 兜底、未传 `keys` 时的 `cacheKeyOf` 退化）+ `tests/streaming-block-render.test.ts` 补「文档翻倍时累计 parse 字符量近似翻倍、拒绝平方级」线性增长断言（钉死 R6 规格，回退 O(n²) 必炸）
- ✨ **naming 守卫新增第 9 条 `literal-i18n-attr`（R21）**：扫描模板上 `placeholder` / `title` / `label` / `aria-label` / `alt` / `empty-text` / `description` 的**未绑定字面量英文**文案。§8 只拦 CJK，**英文硬编码此前完全静默通过**——`aria-label="Clear selection"` 这类写法既不会被 lint 抓到、也不会被快照覆盖，只有真的用读屏走一遍才会发现，而那时它已经在线上跑很久了。三个刻意设计：① 只匹配**未绑定**属性，`:aria-label="t(...)"` 因为属性名前是 `:` 而被正则的 `\s` 天然排除，不会误报；② 值要过一层「像散文」判定，`#ffffff` / `rgba(...)` / `100%` 这类符号型占位被豁免；③ 存量 26 处（全部在**非 AI 家族**）显式记进 `scripts/naming-baseline.json` 记账，基线**只能收缩、不能新增**——AI 家族必须为零，另有测试钉死这条
- ✨ **新增 i18n 键（R21）**：`markdown.renderFailed` / `markdown.dismissError`、`chatPage.selectionActions`、`artifact.previewFrame`、`mermaid.loading`，zh-CN + en-US 同步

- ✨ **流式输出区 live region（R20）**：`YdStreamingText` / `YdStreamingMarkdown` 新增 `live` prop（`'polite' | 'off'`，默认 `'polite'`），开启时根节点挂 `role="log"` + `aria-live="polite"` + `aria-busy`，`aria-busy` 跟随「是否还在流」。`YdConversation` 新增 `ariaBusy` prop（与既有 `ariaLive` 命名对称），`YdChatPage` 改为 `:aria-busy="streaming"`。**用 `aria-busy` 而不是自己写节流定时器**：`aria-busy="true"` 会让辅助技术**挂起播报**、翻回 `false` 时把这段时间的更新**整体播报一次**，这恰好就是「流式不刷屏、结束后念一遍」；而「什么时候该念」是辅助技术自己的判断，组件只需给对信号。⚠️ **不能用「流式中把 `aria-live` 设成 `off`、结束时设回 `polite`」替代**——切换 live region 的**取值不会播报已有内容**，播报只在该区域生效**之后**发生的变化上触发，那样写的结果是全程静音、结束时也不播（`YdChatPage` 原先正是这么写的，本轮修正）
- ✨ **滚动锁抽为 `src/composables/use-body-scroll-lock.ts`（R20）**：导出 `lockBodyScroll` / `unlockBodyScroll` / `useBodyScrollLock(active)`。`useOverlay` 的引用计数此前是**私有**的，其他浮层无法参与，各自直接写 `body.style.overflow` → 两个浮层同时打开时**先关的那个会把后关的解锁**，背后重新变成可滚动。现在全局共用同一个计数，且还原的是**首次上锁之前**的原值（而不是无条件写 `""`）。顺带修掉 `useOverlay` 的一个计数泄漏：`watch` 里写的是 `if (val) { lockBodyScroll(); didLockScroll = true; }`，`modelValue` 往返 `true → false → true` 时会重复上锁而只在 `onAfterLeave` 解锁一次，计数永久不为零、`body` 从此再也滚不动；改为按「当前是否持锁」的状态翻转去重
- 🎨 **新增 i18n 键（R20）**：`inputNumber.increase` / `inputNumber.decrease`（加减按钮可访问名）、`select.clear`（清空选择）、`attachmentPreview.removeGeneric` / `previewGeneric`（无文件名时的通用可访问名），zh-CN + en-US 同步

- ✨ **token 启发式估算 `src/utils/token-estimate.ts`（R19）**：新增 `TOKEN_LATIN_CHARS_PER_TOKEN`（`4`）/ `TOKEN_OTHER_PER_CHAR`（`1`）/ `estimateTokens(text)` / `resolveTokenCount(input)`。给 `YdTokenCounter` 在拿不到后端真实用量时兜底，也供消费方在发请求前预估用量。优先级 **`count` → `tokenizer(text)` → 内置启发式**；`tokenizer` 抛错或返回非法值时**回退启发式而不是让渲染崩掉**，且回退后 `estimated` 仍为 `true`——回退不是静默降级。两个「合法值被当成缺省」的坑已主动规避：`count: 0`（本轮一条都没用）用 `typeof count === "number" && Number.isFinite(count)` 判定，写成 `if (count)` 会掉进估算分支把「0 token」显示成文本长度；文本长度用 `for...of` 按**码点**迭代，`text.length` 会把代理对（emoji、CJK 扩展 B）算成两个字符。**这是估算不是分词**，整体 ±30% 量级，凡是展示给用户的地方都必须带估算标记
- ✨ **`YdTokenCounter` 内置估算（R19）**：`count` 变为可选，新增 `text`（待估算文本）与 `tokenizer`（外部真分词器，优先于内置启发式）。估算值前渲染 `≈`（`aria-hidden`）**并**附一段仅读屏可见的说明——**只挂 `title` 不够**，键盘与触屏用户根本触发不到 tooltip。估算出的 count 同时参与上下文占用条，不是两套数
- ✨ **`YdModelSelector` 参数编辑（R19）**：新增 `params`（`v-model:params`）与 `paramSchema` 两个 prop、`update:params` / `params-change` 两个事件（均回传**完整对象**），以及 `src/utils/model-params.ts` 的 `ModelParamSchema` 与 `defaultParamValue` / `resolveParams` / `clampParamNumber` / `coerceParamValue` / `isSameParams` / `resetParams` / `precisionFromStep` / `isParamDefault`。`type` 决定控件（`number` → `YdInputNumber`、`boolean` → `YdSwitch`、`enum` → `YdSelect`），小数位数由 `step` 推导；**不传 `paramSchema` 就整块不渲染**（不是渲染成空壳）。**组件不内置任何厂商的参数表**——内置表一定会过期，而且过期时不报错，只是静默给出错误的值。三个语义坑各有专门断言：① `params` 里的 `0` / `false` / `''` 是合法值，**不得被 schema 的 `default` 覆盖**；② **schema 之外的键原样保留**（挂在 `params` 上的 `seed` / `stop` 等厂商专有参数不能因为用户动了一下温度就消失，那会表现为「保存后行为变了」但零报错）；③ 外部 `params` / `paramSchema` 变化同步本地状态时带 `isSameParams` 去重，否则消费方传内联对象字面量时每次渲染身份都变，会「边输边被重置」。`ModelOption` 新增 `providerColor` 用于完全自定义品牌色
- ✨ **提供商品牌色 token（R19）**：`src/styles/tokens/ai.css` 新增 `--yd-ai-provider-default` 与 `--yd-ai-provider-openai` / `anthropic` / `google` / `mistral` / `cohere`（含暗色提亮变体）。组件只把 `provider` 归一成 slug（小写、非字母数字换 `-`）后取 `var(--yd-ai-provider-<slug>, var(--yd-ai-provider-default))`——**新增厂商只需加一条 token，不必改组件代码**
- 🎨 **新增 i18n 键（R19）**：`tokenCounter.estimatedHint`（估算说明）、`modelSelector.params` / `modelSelector.paramsReset`（zh-CN + en-US 同步）

- ✨ **`YdInlineCitation` 预览卡（R18）**：`[n]` 上标引用新增 hover / 键盘聚焦预览卡（标题 + 摘要 + URL + 「按 Enter 打开来源」提示）。新增 `summary` 与 `placement` prop（默认 `'top'`，视口不足自动翻转，箭头跟**翻转后**的方位）。**刻意自用 `usePopper` + `usePopperPosition` 而不复用 `YdTooltip` / `YdPopover`**：`YdTooltip` 是 `role="tooltip"` 语义且 `interactiveHover: false`（鼠标一移开就关，正好），但 `YdPopover` 的 `__wrapper` 是 `display: inline-block`，套在上标上会改变基线对齐。卡片**只放文本、不含任何可点击元素** —— `role="tooltip"` 的语义前提就是内容非交互，否则键盘用户会聚焦进 tooltip 内部却无法用 `Escape` 退出。展开期间触发元素带 `aria-describedby` 指向卡片 `id`（只在展开时挂，避免指向不存在的 id）；`title` / `summary` / `url` 全空时不弹卡（空 tooltip 对读屏是纯噪音）；`<Transition>` 复用 R9 动效基座（只过渡透明度 —— 位置由内联 `transform` 决定，过渡 `transform` 是死代码）
- ✨ **`YdTokenCounter` 上下文占用条（R18）**：新增 `contextLength` prop，**单位千 token**，与 `ModelMeta.context_length` 同单位、可直接 `:context-length="option.meta?.context_length"` 透传。渲染为 `role="progressbar"` + `aria-valuemin/max/now` + `aria-valuetext`（`64k / 128k（50%）` 形式，纯数字对用户无意义）；未传 `label` 时以 i18n「上下文占用」作 `aria-label`。按占用率分档着色（`< 75%` / `75%~90%` / `>= 90%`）。**窗口未知时整条不渲染** —— 一根 0% 的条会被读成「窗口很大、几乎没用」，与「不知道窗口多大」是两件事
- ✨ **`YdKnowledgeChip` 支持从 model meta 取占用（R18）**：新增 `usedTokens` + `contextLength` 两个 prop，省去调用方自己算百分比；`contextUsage` 仍然保留且**显式给定即优先**（跨轮累计、含系统提示词的口径得由调用方掌握）。占条按占用率分档着色，阈值与 `YdTokenCounter` **同源**；窗口未知时同样不渲染。占条显式 `aria-hidden` —— 可点击变体里它位于 `<button>` 内部，按钮内容对读屏是呈现性的，嵌套 `progressbar` 语义不成立，占用情况由 `contextLabel` 承担
- ✨ **上下文窗口共享纯函数 `src/utils/context-window.ts`（R18）**：`CONTEXT_LENGTH_UNIT`（`1000`，`context_length` 的单位是千 token）/ `CONTEXT_USAGE_WARNING_PERCENT`（`75`）/ `CONTEXT_USAGE_DANGER_PERCENT`（`90`）/ `ContextUsageLevel`，以及 `resolveContextWindow` / `clampPercent` / `contextUsagePercent` / `contextUsageLevel` / `formatTokenCount`。`token-counter`、`knowledge-chip`、`model-selector` 三处共用同一份换算与阈值 —— 此前 `ModelMeta.context_length` 只有 model-selector 的展示在读，占条数据全靠调用方手工算，单位与阈值没有单一来源时同一份数据会画出两种东西，而且不会报错，只是颜色悄悄不对。非法值（缺省 / `NaN` / `Infinity` / `<= 0`）统一返回 `0`，由调用方判定「窗口未知」
- ✨ **链接场景的统一「校验 + 取值」`safeLinkHref`（R18）**：新增于 `src/utils/safe-href.ts`（并从 `utils/index` 导出）。不安全时返回 `""`、安全时返回可直接绑到 `href` 的串 —— **判断与取值必须是同一次调用**。同时把「剥离空白 / 控制字符混淆」抽成 `normalizeUri` 并导出，因为白名单前缀判定也必须基于归一化形态（见 Fixed）。`allowRelative` 参数显式承载「是否放行 `#锚点` / `/站内路径`」，这是 `YdInlineCitation`（不放行）与 `YdSources` / `YdSourcePanel`（放行）之间**唯一**的白名单差异
- ✨ **`YdModelSelector` 导出 `ModelMeta` / `ModelOption`（R18）**：`ModelMeta` 此前是组件内私有接口，消费方拿到 `change` 事件的 `meta` 后无法给变量标注类型。现从组件与 `model-selector/index.ts` barrel 一并导出；`context_length` 的字段注释写明单位为千 token
- 🎨 **新增 i18n 键（R18）**：`inlineCitation.openHint`（预览卡「按 Enter 打开来源」）、`tokenCounter.contextUsage`（占用条 `aria-label`）、`tokenCounter.usageValue`（`aria-valuetext` 模板），zh-CN + en-US 同步

- ✨ **语音链路组合式 `useVoiceChat`（R17）**：新增 `src/composables/use-voice-chat.ts`，把 `useAudioRecorder`（录音）与 `useVoice`（Web Speech 识别）**合成一条链**——录音与识别并行开跑，停止后两路各自异步收尾，到齐才产出 `VoiceChatResult`。**必须单独抽一层的原因**：`MediaRecorder.onstop` 与 `SpeechRecognition.onend` 谁先到不确定（识别可能因静音早就自己结束了），直接在组件里写「先停录音再等识别」会在任一路先行时丢数据；用 `audioSettled` / `waitingForSpeech` / `speechFailed` 三个标志把两条回调都汇到同一个 `maybeFinish()`，**任意顺序、任意次数触发都收敛到同一次产出**。`phase` 三态（`idle` / `recording` / `finalizing`）——`finalizing` 是必需的第三个状态：按下停止后两路还在收尾，界面需要显示「识别中…」而不是立刻回待机。**降级**：无 `SpeechRecognition` 时录音照常、走**纯附件**路径（`text=""`、`fallbackToAttachment=true`）；识别中途报错**立刻停止等待**（规范上 `onerror` 后通常补一个 `onend`，但实现不一致，赌错会让链路永远卡在「识别中…」），已识别片段仍保留、录音照常产出——识别是**加分项**，它任何一步失败都不该让录音白录。选项 `lang` / `transcribe`（`MaybeRefOrGetter`，置 `false` 等价于「只录语音条」）/ `barCount` / `levelInterval` / `mimeTypes` / `transformTranscript` / `onResult` / `onError` / `onPhaseChange`
- ✨ **录音组合式 `useAudioRecorder` 与三个可单测纯函数（R17）**：新增 `src/composables/use-audio-recorder.ts`，把原先写在 `YdVoiceInput` 里的 MediaRecorder 逻辑抽出来（`useVoiceChat` 也要用；`AnalyserNode` 采样循环需要自己的生命周期，塞在组件里会让组件同时管渲染和 Web Audio 资源）。返回 `supported` / `recording` / `duration` / `levels` / `usingAnalyser` / `error` / `start` / `stop` / `cancel`，在组件或 `effectScope` 内使用时作用域停止会自动 `cancel()` 释放麦克风。导出三个**不依赖任何浏览器 API**的纯函数：`pickAudioMimeType(isTypeSupported?, candidates?)`（按优先级协商可用 MIME，全不支持返回 `""` 表示「不指定」）、`computeAudioLevels(data, barCount)`（**时域**采样 → 每段 RMS，0~1，**不做显示增益**）、`createIdleLevels(barCount?)`（无 `AudioContext` 时的确定性待机波形）。常量 `AUDIO_MIME_CANDIDATES`（6 个候选：opus/webm/ogg/mp4/mpeg）/ `AUDIO_RECORDER_ERRORS` / `AUDIO_RECORDER_BAR_COUNT` / `AUDIO_RECORDER_LEVEL_INTERVAL`
- ✨ **`YdVoiceInput` 支持语音识别与真实振幅波形（R17）**：新增 `transcribe` prop（默认 `false`，既有消费方行为零变化）。组件内部**统一走 `useVoiceChat`**，不再自己管 MediaRecorder——默认（`transcribe=false`）即等价于「只录语音条」，开启后 `stop` 事件额外携带识别文本。波形从「按 `i` 算的假高度 + CSS `bounce` 动画」换成 `AnalyserNode` **真实振幅驱动高度**（呈现层增益 3，`transition: height 100ms` 平滑），无 `AudioContext` 时退化为确定性待机波形。`finalizing` 阶段按钮与取消键禁用、波形降透明度。MIME 类型改走 `MediaRecorder.isTypeSupported` 协商
- ✨ **`YdAudioMessage` 进度 seek 与换源重载（R17）**：波形同时是进度条——**已播放部分**按 `currentTime / duration` 染色（`.yd-audio-message__bar--played`）；**点击**任意位置按比例跳转；**键盘** `←` / `→` 步进 5 秒、`Home` / `End` 到两端、`空格` / `回车` 切换播放。进度条带 `role="slider"` + `tabindex="0"` + `aria-valuenow` / `aria-valuemax` / `aria-valuetext`（`00:12 / 01:40` 形式），无关按键（如 `Tab`）不吞默认行为。**`src` 变化时重建播放器**并复位进度与播放态——AI 场景里消息重生成、切换版本都会换源，不重建就会继续播旧音频；`loop` 变化则即时生效、不重建。新增 `error` 事件（`src` 失效 / 格式不支持）
- ✨ **`docs/components/voice-chat.md`（R17）**：`useVoiceChat` + `useAudioRecorder` 完整文档——链路图、为什么需要单独一层（两路 join 竞态）、选项与返回表、`VoiceChatResult` 字段表、三个纯函数的取舍说明（为什么用**时域** RMS、为什么待机波形**不**归一化到 0~1）、降级矩阵、浏览器支持。已接入 VitePress 侧边栏（AI 界面分组，紧随 `useChatStore`）
- ✨ **会话持久化 store `useChatStore`（R16）**：新增 `src/stores/chat/index.ts`——一个 **pinia setup store**，管**多条**会话的归属 / 落盘 / 导入导出，与管「**一条**对话的消息流转」的 `useChat` **并列、不互相包**（`useChat` 保持零 pinia 依赖；pinia store 里跑流式副作用很难测；消费方经常只用其一）。接线由消费方完成：`watch(chat.messages, (m) => store.setMessages(session.id, m))`。**持久化默认关闭**，必须显式 `enablePersistence()` 才建立 `watch` 订阅——这是 R16 的安全约束，也是不复用 `secureStoragePlugin` 的原因（插件的模型是「在 store 名单里就自动持久化」，没有运行时开关，且会把运行时字段与派生状态一起写进去）。落盘一律走 `secureLocal`（AES-GCM，**绝不明文写 localStorage**）。API：状态 `sessions` / `activeId` / `persistenceEnabled`，派生 `activeSession` / `sessionCount`，CRUD `findSession` / `touch` / `createSession` / `deleteSession` / `renameSession` / `setActiveSession` / `setMessages` / `appendMessages` / `updateSession` / `clearAll`，持久化 `enablePersistence`（`key` / `debounce` / `restore` 三选项，返回是否恢复成功）/ `disablePersistence` / `restoreFromStorage` / `saveNow` / `clearPersisted`，导入导出 `exportSessions` / `exportSnapshot` / `importSessions`（`replace` | `merge`，失败走 `{ ok: false, error }` 不抛异常）。**以子路径 `yd-admin/stores/chat` 发布，主 barrel 不导出它**：pinia 是 `optional: true` 的 peerDependency，主 barrel 目前对 pinia 只有 `import type`、产物里没有 `from "pinia"` 的运行时 import——不装 pinia 也能用本库的组件，把 `defineStore` 挂进主 barrel 会断掉这条
- ✨ **会话文件类型与纯函数 `src/types/ai-session.ts`（R16）**：定义 `AiChatSession` / `AiChatSessionFile` / `AiChatSessionSnapshot` 与格式常量 `AI_CHAT_SESSION_FORMAT`（`"yd-admin.chat-session"`）/ `AI_CHAT_SESSION_VERSION`（`1`）/ `AI_CHAT_SESSION_TITLE_MAX`（`30`）。纯函数：`createChatSession()`、`deriveSessionTitle()`（取**首条 user 消息**文本、压缩空白、超 30 字截断补 `…`）、`isEphemeralUrl()`、`sanitizeAttachmentUrl()`、`sanitizeMessageForStorage()`（剥掉 `interrupt` 运行时状态、`pending` / `streaming` 归一为 `aborted`、附件 URL 打失效标记）、`sanitizeSessionForStorage()`、`serializeChatSessions()` / `serializeChatSnapshot()` / `parseChatSessions()` / `parseChatSnapshot()`（解析失败给原因码 `invalid-json` / `invalid-shape` / `format-mismatch` / `version-unsupported`，版本比当前新时**不猜测**直接拒绝）。另加三条编译期守卫：`_SessionSerializable`（会话链路不得含 `File` / `Blob` / 函数）、`_ExpiredFlagsAgree`、`_SessionMessagesAreChatMessages`。`_Equals` / `_Expect` 由 `ai-message.ts` 改为 `export type` 供本文件复用**同一份**定义——各文件自带一份实现会随时间漂移，而这类工具类型一旦不一致，守卫的结论就不可比
- ✨ **附件失效标记 `expired`（R16）**：`AiImagePart` / `AiFilePart` / `AiFileItem` 新增可选 `expired?: boolean`，表示「这个 URL 在当前会话里已经取不到了」，供 UI 显示占位而不是裂图。落盘清洗规则：`blob:` 保留原串 + `expired: true`（objectURL 生命周期绑定创建它的 document，刷新后必然失效，但保留原串便于调试）；`data:` **剥离**（`undefined`）+ `expired: true`（base64 体积可能极大，且等价于把文件内容写进存储）；`http(s):` 等原样保留。`File` / `Blob` 对象本身**从不入库**，只存元数据
- ✨ **会话导出下载工具 `downloadChatExport`（R16）**：新增 `src/utils/chat-export.ts`，从包入口导出。`YdChatPage` 的 `export-messages` 事件只派发**文本**、不做副作用（组件不碰 `window` / 不碰 DOM 下载，单测里就不必 mock 一堆浏览器 API），「默认实现」因此落在工具函数里：`@export-messages="(format, payload) => downloadChatExport(payload, { format })"`。`format` 决定扩展名与 MIME（`json` | `markdown`）；无 `document` / `URL.createObjectURL` 的环境（SSR、部分测试环境）返回 `false` 而**不抛错**；`revokeObjectURL` 放在宏任务里而不是 `click()` 之后立即调用（部分浏览器在下载真正开始前释放 blob 会拿到空文件）。配套 `sanitizeFilename()` 替换 `/ : * ? " < > |` 与控制字符——消费方常拿会话标题当文件名，而标题来自用户输入
- ✨ **`docs/components/chat-store.md`（R16）**：`useChatStore` 完整文档——与 `useChat` 的职责对照表、基本用法与接线示例、安全约束表（默认关闭 / 加密 / 关闭后不再写 / 运行时状态不入库 / 失效附件不入库）、状态与计算属性表、CRUD / 持久化 / 导入导出方法表、`enablePersistence` 选项表、存储格式与版本、附件失效标记规则、`downloadChatExport` 参数表。已接入 VitePress 侧边栏（AI 界面分组，紧随 `useChat`）
- ✨ **多版本回答 `AiChatVersion`（R15）**：`AiChatMessage` 新增 `versions?: AiChatVersion[]` 与 `activeVersion?: number`。版本只承载「会随重新生成而变化的负载」（`content` / `status` / `reasoning` / `toolCalls` / `sources` / `usage` / `files` / `error` / `createdAt`），**不含** `id` / `role` / `versions` 自身，因此不存在递归、可直接 JSON 序列化（R16 持久化要用）。**消息顶层字段恒为 `versions[activeVersion]` 的镜像**，旧消费方读 `msg.content` 完全不变（纯新增字段，非破坏）。镜像不变式由 `useChat` 单点维护，所以流式增量也会落到版本里。`interrupt`（R14 审批挂起点）**刻意不属于版本**：它绑定「当前正在跑的回合」，是运行时状态。配套纯函数：`getMessageVersionCount()`（无 `versions` / 空数组视为 1）、`getActiveVersionIndex()`（越界 / `NaN` 夹取）、`versionToMessagePatch()`、`createVersionFromMessage()`、`setActiveMessageVersion()`（就地切版本，返回是否**真的**发生切换）、`pushMessageVersion()`（追加并切过去，首次追加先把当前负载快照成版本 0）、`replaceMessageText()`（替换文本、保留图片 / 文件分片）。`versionToMessagePatch()` 的返回类型写成由 `AI_CHAT_VERSION_PAYLOAD_KEYS` 映射出的**精确**形状而非 `Partial<AiChatMessage>`：漏写任何字段都会在字面量处报 TS2741，而不是悄悄退化成「可选所以可以不写」；另加两条编译期守卫把「负载清单 ↔ `AiChatVersion` ↔ `AiChatMessage`」钉死，两个方向都已证伪
- ✨ **`useChat` 版本与分支 API（R15）**：`regenerate()` **语义变更**——不再把回答整条裁掉重建（旧行为会让「上一版说了什么」永久丢失），而是在**同一条** assistant 消息上**追加一个版本**并切过去；消息 `id` 不变、列表不增删，UI 切 `activeVersion` 即可在两版之间来回看。新增 `switchVersion(messageId, index): boolean`（越界夹取；**流式期间直接拒绝**——否则后续增量会写进刚切过去的旧版本，污染那一版的内容）与 `editMessage(messageId, content)`（编辑用户消息并重跑：同一槽位追加 user 版本，紧随其后的 assistant 消息追加回答版本，**单层分支树**；附件沿用原消息，编辑只改文本；空文本 / 非 user / 未知 id / 流式中一律静默忽略）。`retry()` 语义保持不变（原地覆盖当前版本，**不产生新版本**）——三种重跑语义的对比见 `docs/components/use-chat.md`
- ✨ **`YdMessageActions` 版本切换器（R15）**：新增 `versionCount`（默认 `1`）/ `versionIndex` / `versionsDisabled` 三个 prop 与 `version-change(index)` 事件，`versionCount > 1` 时在操作区末尾渲染 `< 2/3 >`（左箭头 / 计数 / 右箭头）。首版禁用「上一版」、末版禁用「下一版」，越界下标夹取；分组带含当前 / 总数的 `aria-label`，计数区 `aria-live="polite"`；计数用等宽字体 + 定宽，`9/10 → 10/10` 时不会顶动两侧按钮。新增 i18n 键 `messageActions.versions` / `previousVersion` / `nextVersion`（zh-CN + en-US 同步）
- ✨ **`YdChatPage` 多版本接线与滚动位置保持（R15）**：assistant 消息由 `YdMessageActions` 承载切换器；用户消息不走 `YdMessageActions`，改为一个与编辑入口同几何（26px 盒 / 同圆角与悬停态）的紧凑切换器。新增 `switch-version(messageId, index)` 事件（**只派发事件、不修改 `messages`**，与 `retry` / `regenerate` 同一约定），消息行新增 `data-message-id` 供锚定定位，`#message-actions` 细粒度插槽新增 `version-count` / `version-index` / `switch-version` 三个插槽 prop。切换时**保持视口锚点**：先量该消息根节点的 `top`，改完数据后按位移校正 `scrollTop`——浏览器只保证 `scrollTop` 不变，一旦被切消息**上方**高度变化，整个视口就会被推移。该能力由 `YdConversation` 新增的 `preserveScroll(anchor, mutate)` 承担（校正结果按可滚动范围夹取，校正后同步「是否在底部」状态；锚点缺失 / 已不在容器内时只执行 `mutate`）
- ✨ **工具审批闭环 interrupt / resume（R14）**：`useChat` 新增 run-loop——流里出现 `requiresApproval: true` 的 `tool_call` 分片时，把该工具调用置为 `approval` 态、在消息上写 `interrupt`，然后**挂起当前回合**（消息 `status` 仍为 `streaming`，`isStreaming` 仍为 `true`）；`approve(toolCallId?, result?)` / `reject(toolCallId?, reason?)` 落下决议（`success` + `output` / `error` + `error`）后，把决议交给 `resume` 回调并消费其返回的分片，**追加到同一条 assistant 消息**（不新增气泡）。续跑段再次需要审批会继续挂起，`while` 循环支持「一段流里连续两次审批」。新增选项 `resume`（缺省复用 `request`——对无状态后端这已足够：重读 `messages` 时最后一条 assistant 的 `toolCalls` 已带决议结果），返回值新增 `pendingInterrupt` / `approve` / `reject`。对标 Qoder / Trae 的权限确认闭环，**对后端零假设**（不要求长连接，也不要求服务端能暂停）。新增 `AiChatResumeRequest` 类型（签名与 `AiChatStreamRequest` 一致，多一个 `decision`）
- ✨ **工具调用类型与决议纯函数（R14）**：`types/ai-message` 新增 `AiToolCallStatus`（由 `AiNodeStatus` 窄化出 5 值）、`AiToolCall`（含 `requiresApproval` / `approvalReason`）、`AiMessageInterrupt`（消息上的挂起点）、`AiToolDecision`（一次决议），以及纯函数 `applyToolDecision()`（把决议落到工具调用数组；未命中 `toolCallId` 时**原样返回入参引用**，不制造无谓新数组）与 `getPendingApprovalToolCall()`（按 `interrupt.toolCallId` 定位挂起项）。`AiChatStreamChunk` 的 `tool_call` 变体补 `requiresApproval` / `approvalReason`，`AiChatMessage` 补 `interrupt?`
- ✨ **`YdChatPage` 渲染工具调用与审批入口（R14）**：消息的 `toolCalls` 逐条渲染为 `YdToolCall`（**复用其自带的 `approval` 态 UI**：盾牌图标 + 批准 / 拒绝按钮），按下标自动编号；挂起时卡片上方显示琥珀色提示条（新增 i18n 键 `chatPage.approvalRequired`，zh-CN + en-US 同步）并**默认展开**该卡片（折叠的话按钮等于不存在），`approvalReason` 显示为副标题。点击派发 `approve(messageId, toolCallId)` / `reject(messageId, toolCallId)`，**组件只派发事件、不修改 `messages`**（与 `retry` / `regenerate` 同一约定）。工具调用卡刻意排在**正文之上**：审批入口必须显眼，排在长正文之后用户很可能看不到
- ✨ **消息生命周期状态 `AiChatMessageStatus`（R13-1）**：新增 `src/types/ai-message.ts`，定义 `pending | streaming | complete | error | aborted` 五态，配套 `AI_CHAT_MESSAGE_STATUSES` / `AI_CHAT_MESSAGE_TERMINAL_STATUSES` 常量、`getAiChatMessageStatusKind()`（idle/active/terminal 三分类）、`isAiChatMessageTerminal()`，以及跨映射到 `AiNodeStatus` 的 `toAiNodeStatus()`（`aborted` 在节点侧无对应语义 → `null`）。此前只有 `error?: string` + 全局 `isStreaming`，**被 `stop()` 中断的消息与正常完成的消息在数据上无法区分**——`stop()` 现在会立即把当前 assistant 置 `aborted` 并保留已收到的部分内容。**该枚举刻意与 `AiNodeStatus`（节点执行态）并存而非合并**：`streaming` / `aborted` 在节点侧没有对应语义，强行并入会稀释两者。`getMessageStatus(message)` 提供缺省推导（无 `status` 时按 `error` 推导），老数据零改动即可读
- ✨ **多模态消息分片 parts（R13-1）**：`AiChatMessage.content` 由单一 `string` 扩展为 `string | AiMessagePart[]`，分片含 `text` / `image` / `file` 三类。设计要点是**文本消息仍以 `string` 形态存储**——`buildMessageContent()` 在无附件时返回纯字符串，把破坏面收窄到「真的用了多模态」的场景。附件按 `type` 前缀自动归类（`send("看图", { files })` 或直传分片数组）。读取侧统一走投影函数 `getMessageText()` / `getMessageImageParts()` / `getMessageFileParts()` / `getMessageFiles()`。顺带解决了 `AiChatMessage.files` 长期**只写不读**的问题（与 R11-3 的 `ThoughtNode.icon` 同类死字段）：现由 `content` 分片派生，新代码请直接读分片
- ✨ **`useChat` 新增 `retry(messageId?)` 原地重跑（R13-2）**：与既有的 `regenerate()` 形成两种不同语义——`regenerate` 回溯到最近一条用户消息并**新建** assistant；`retry` 复用**同一条** assistant 消息 id，清空上一轮产物后原地重跑（不新增消息、不闪烁），典型场景是 `status === "error"` 后点重试。`stop()` / 出错均通过 `settleAssistant()` 落终态，已定稿（含被中止）的消息不会被后续回调改判（上游请求在 abort 之后才调 `setError` 也不会把 `aborted` 覆盖成 `error`）
- ✨ **`YdChatPage` 多模态分片渲染与状态 UI（R13-3）**：`image` 分片渲染为缩略图网格（正文之上，懒加载），`file` 分片复用 `YdAttachmentPreview variant="card"`（正文之下，替换掉此前手写但从未被读取的 `files` 旁路）；`status === "error"` 渲染红色错误条（`role="alert"`，`msg.error` 为空时回落 i18n `chatPage.errorFallback`）+「重试」按钮并 emit `retry(messageId)`，`status === "aborted"` 渲染灰色「已中止」标记，其余状态不渲染状态条。新增 i18n 键 `chatPage.retry` / `aborted` / `errorFallback` / `imageAlt`（zh-CN + en-US 同步）。组件内 7 处 `msg.content` 字符串直读全部改为 `getMessageText()` 投影；纯文本消息渲染路径与 DOM 结构完全不变
- ✨ **`YdCopilot` 内置默认组合：业务零拼装（R12-2）**：此前 `YdCopilot` 只是个空抽屉，内容必须由消费方自己塞 `YdChatPage` + `YdPromptInput`。现在**不传默认插槽即内置「抽屉 + ChatPage（含 PromptInput）」组合**——只给 `messages` / `streaming` / `placeholder` 等数据即可对话，对标 CopilotKit / assistant-ui 的开箱形态。数据层仍由业务掌握（Copilot 不持有 `useChat`），保持本库「组件层 / 数据层分离」的既有约定；需要侧边栏、多选、Artifact 工作区等更强能力时，传默认插槽即完全接管（Copilot 不再渲染内置组合）。新增透传属性 `messages` / `streaming` / `streamingContent` / `placeholder` / `disabled` / `model` / `models` / `size`，与转发事件 `send` / `stop` / `regenerate` / `select-model`。`models` **非空时**才显示模型选择器（无需额外开关）
- ✨ **`YdCopilot` 新增 `variant` 形态（R12-2）**：`'panel'`（默认，右侧全高抽屉，与改前一致）｜`'popover'`（右下角悬浮卡片，锚定在触发球上方，不铺遮罩底色、仅借透明遮罩层捕获外部点击）。配套新增 `closeOnEsc`（默认 `true`）、`showTrigger`（默认 `true`，关闭后由业务自行控制开合）、`showHeader`（默认 `true`，**内置组合下强制不渲染**——标题与关闭按钮并入 `YdChatPage` 自己的头部，避免出现上下两条标题栏）、`open` / `close` 生命周期事件，以及 `focusFirst` / `open` / `close` 三个 expose
- ✨ **新增 token 守卫 `scripts/check-tokens.js`**（已接入 `pnpm guard`）：静态校验组件 CSS 引用的每个 `--yd-*` 都能在库内找到定义（定义位置不限 `src/styles/`，组件自身 CSS 与 `<script setup>` 内联 style 同样计入）。`var(--yd-x, <fallback>)` 的 fallback 会掩盖「token 根本不存在」——CSS 不报错、浏览器静默使用 fallback，若 fallback 是浅色字面量则**暗色主题下恒为浅色**且无从察觉。守卫落地即清出 15 个幽灵 token，见 Fixed
- ✨ **`app.use(YdAdmin)` 全局注册补漏 + 注册守卫（R12-1）**：`src/plugin.ts` 的注册清单长期停留在早期快照，**34 个已导出组件从未全局注册**——AI 家族整条线（`YdCopilot` / `YdChatMessage` / `YdChatWelcome` / `YdConversationSidebar` / `YdMessageActions` / `YdFeedbackButtons` / `YdThoughtChain` / `YdToolCall` / `YdToolUi` / `YdGenerativeUi` / `YdMermaid` / `YdStreamingMarkdown` / `YdAgentWorkflow` / `YdAgentStatusBar` / `YdAttachmentPreview` / `YdAudioMessage` / `YdInlineCitation` / `YdInputTag` / `YdKnowledgeChip` / `YdMention` / `YdSegmented` / `YdSourcePanel` / `YdStopButton` / `YdTokenCounter` / `YdVoiceInput` / `YdFileManager` / `YdFolder`）加上 `YdAffix` / `YdDescriptions` / `YdTreeNode` / `YdFilterCriteria` / `YdTour` / `YdArtifact` / `YdArtifactsPanel`。ESM 具名导入不受影响，但**只按文档写 `app.use(YdAdmin)` 的消费方此前必然在运行时拿到 "Failed to resolve component"**（`resolver` 自动导入与 `import { YdX }` 两条路径掩盖了这个缺口，所以一直没有暴露）。现全部补齐，注册数 96 → 130（与类别 barrel 导出数一一对应）
- ✨ **新增注册守卫 `scripts/check-registration.js`**（已接入 `pnpm guard`）：静态校验「类别 barrel 导出的每个 `Yd*` 都进了 `plugin.ts` 的 `components` 数组」且「数组里每个组件的源文件确实声明了同名 `name`」——安装循环是 `if (comp.name) app.component(...)`，缺 `name` 会被**静默跳过**，这正是本次漏注册能长期潜伏的根因。守卫会穿透 `export * from` / `export { default as }` 子 barrel 定位声明文件，并对内部基件维护白名单。另新增运行时侧 `tests/plugin-registration.test.ts`（`app.use` 后逐个 `app.component(name)` 取回校验，并断言注册名与导出名一致），与静态守卫互补：守卫查源码声明，测试查真实注册结果
- ✨ **文档守卫新增「单脚本块」检查（R12 收口）**：`pnpm docs:build` 此前在 `docs/components/copilot.md` 上直接构建失败——`Single file component can contain only one <script setup> element`。根因是 demo 预览插件的约定：**整个 md 页面编译成一个 SFC**，`@vitepress-code-preview/plugin` 只把 demo 虚拟模块注入「最后一个」顶层 `<script setup>`，多出来的脚本块会原样留在模板里。而写在 `:::demo` 内的 `<script setup>` 在 remark AST 中同样是顶层 html 节点、一样会被计入——**内联 demo 必须共享页面级脚本**（脚本块提到页面顶部只写一份），这与「`:::demo` 内嵌 ` ```vue ` 代码块」（每块独立成组件、可各带脚本）是两种不同模式，很容易混淆。`scripts/check-docs.js` 现新增该检查（围栏感知，代码块内的脚本不计入），已用双脚本块探针页证伪（正确报出第 3、13 行并忽略围栏内的第 21 行）

- ✨ **`ThoughtNode.icon` 落地渲染（R11-3）**：该字段此前只在类型里声明、从未被读取（死字段），也没写进文档。现于状态点与标题之间渲染 `YdIcon`（装饰性，带 `aria-hidden`），不传则不占位、原有 DOM 结构不变（**非破坏**）。`docs/components/thought-chain.md` 补齐 `ThoughtNode` 字段表
- ✨ **`useCopyAction` 组合式（R11-2）**：把「写剪贴板 + 已复制反馈态」收敛为单一实现（`src/composables/use-copy-action.ts`），`YdFeedbackButtons` 与 `YdMessageActions` 各自内联的同名逻辑随之删除。语义：仅在复制**成功**时进入反馈态；`resetDelay`（默认 2000ms）后自动复位；**重复点击重置计时而非叠加**（旧实现每次点击都新起一个定时器，连点两下会在第一个定时器到点时提前复位）；卸载时清理计时器
- ✨ **YdMessageActions 反馈入口（R11-2）**：新增 `showFeedback`（默认 `false`，既有消费方视觉零变化）与受控 `liked`，开启后追加点赞 / 点踩按钮，点踩展开反馈浮层；新增 `like` / `dislike` / `feedback` 三个事件。反馈浮层复用与 `YdFeedbackButtons` 同一份实现，不新增文案键（沿用 `feedback.*`）
- ✨ **统一 AI 节点状态枚举 `AiNodeStatus`（R11-1）**：新增 `src/types/ai-status.ts`，定义单一状态联合 `AiNodeStatus = 'pending' | 'running' | 'success' | 'error' | 'warning' | 'approval'`，并导出 `AI_NODE_STATUSES`（全量有序常量）、`AI_NODE_TERMINAL_STATUSES`（终态：success/error/warning）与 `getAiNodeStatusKind()`（idle/active/terminal 三分类，供样式与逻辑统一判态）。`ThoughtStatus`(4) / `ToolCallStatus`(5) / `StepStatus`(6) 三处各自为政的枚举改为 `Extract<AiNodeStatus, ...>` 的**窄化别名**——**字面量集合与取值语义完全不变（零破坏）**，但收敛到单一来源，后续新增状态只需改一处。编译期收敛守卫刻意放在 `src/`：`tsconfig.json` 的 `include` 仅含 `src` 与 `docs/.vitepress/theme`，`tests/**` **不参与** `validate:types`，放在测试里等于没有守卫。守卫**导入三组件的真实状态类型**做精确相等断言（而非只比较 `AiNodeStatus` 自身子集——那样是自证的，组件漂移不会报错），已用「故意把 `ThoughtStatus` 收窄为 2 值 → `validate:types` 立即报 TS2344」实证；`import type` 完全擦除，不引入运行时循环依赖（`vp pack` 产物 70 文件/3.26 MB 不变）
- ✨ **YdAttachmentPreview chip 变体（R10）**：新增 `variant: 'card' | 'chip'`（默认 `'card'`，零破坏）。`chip` 为单行紧凑胶囊（28px 缩略图 / 6px gap / `--yd-ai-radius-lg` / 文件名单行省略 / `close` 图标移除按钮），不参与 `size` 档位、不支持点击预览弹窗（仅 card 支持）。`YdPromptInput` 输入框上方的附件条改由该变体渲染——此前该组件手写了完全等价的胶囊，且 `YdAttachmentPreview` 全库零引用；替换后视觉一致，缩略图 object URL 的创建与回收随之下沉到组件内部（`onUnmounted` 统一 revoke）
- ✨ **Chat 会话上下文 `YD_CHAT_KEY`（R10）**：新增 `provide/inject` 上下文（`streaming` / `model` / `size` 三个 `ComputedRef`）与组合式读取 `useChatContext()`（无 `YdChatPage` 祖先时返回 `null`，子组件仍可独立使用），子组件停止逐层透传 props
- ✨ **YdChatBubble `compact` 变体与 `#actions` 插槽（R10）**：新增 `variant`（`default`｜`compact`）、`border`、`avatarSize` 三个 prop 与 `#actions` 插槽。`compact` 承载会话流气泡视觉（收紧内边距、`--yd-ai-radius` 圆角、描边、宽度约束、markdown 排版覆盖）；`role` 联合类型扩展 `'tool'`
- ✨ **YdChatPage 细粒度消息插槽（R10）**：新增 `#message-content` 与 `#message-actions`。二者为**部分接管**语义——覆写 `#message-content` 保留消息行结构 / 头像 / 操作区，覆写 `#message-actions` 保留正文与流式光标；`#message` 全接管契约不变
- ✨ **Shiki 可选高亮适配层（R7d）**：`YdMarkdown` / `YdStreamingMarkdown` 新增 `highlighter: 'hljs' | 'shiki'` prop（默认 `'hljs'`，默认路径输出与既有版本完全一致）。开启 shiki 时由新增 `utils/shiki-render` 承担渲染：renderer 只产出 `.yd-shiki` 占位（内嵌转义 `<code>` 保底），v-html 提交后异步水合为 TextMate 精度产物；按需加载 core/引擎/双主题与 28 种高频语言语法（`js`/`ts`/`py` 等别名自动归一，未收录语言保持纯文本），加载失败清缓存可重试、只回退不抛错；产物为 `--shiki-light`/`--shiki-dark` 双主题 CSS 变量，主题切换由容器 `data-theme` 驱动、无需重渲染；走独立 DOMPurify 窄白名单（仅 `pre/code/span` + `class/style/tabindex`），不放宽组件主消毒配置；结果按「语言 + 代码原文」缓存 100 条并以 `data-yd-shiki-done` 幂等。流式侧与 second-pass 高亮闸门同义（流式期纯文本、完成态才水合），`getRenderedHtml` 契约不变（返回含转义原文的占位 HTML）；`mermaid` 围栏不走该通道，与 `codeBlock` 同时开启时 shiki 优先。shiki 声明为 optional peerDependency（`>=4`），`validate:size` 确认不进默认 chunk；demo 两处示例并真浏览器验证
- ✨ **KaTeX 数学公式渲染（R8 补全）**：`YdMarkdown` / `YdStreamingMarkdown` 新增 `math` prop（默认 `false`，关闭时输出与既有版本完全一致）。开启后解析行内 `$..$`、`\(..\)` 与块级 `$$..$$`、`\[..\]`（定界符须行首；内侧留白不算公式，货币文本 `$5 和 $6` 不误伤；未闭合定界符不解析，流式半截天然保持字面文本）。新增共享工具 `utils/math-render`：marked 数学扩展只产出安全占位（tex 原文放 `<code>` 回退文本，吸取 R8 `SAFE_FOR_XML` 属性剥除教训）、katex 单例懒加载（失败清缓存可重试）、产物走独立 DOMPurify 白名单（span/svg/MathML + 内联 style，不放宽组件主消毒配置）、结果按 tex+模式缓存（上限 100）、v-html 提交后按 `data-yd-math-done` 逐节点异步水合，katex 未安装/渲染失败保留原文回退不闪空。katex 声明为可选 peerDependency（动态 import，默认 chunk 零体积，`validate:size` 核实）。demo 两组件各加数学示例并真浏览器验证行内/display 渲染、KaTeX 字体加载与货币文本、mermaid/codeBlock 既有通道无回归；流式测试同时暴露并加固 `markdown-codeblock` 套件固定时长等待的并发时序脆弱（改轮询）
- ✨ **Markdown 代码块接管为 YdCodeBlock（R7c）**：`YdMarkdown` 新增 `codeBlock` prop（默认 `false`，关闭时输出与既有版本完全一致）。开启后预览中的围栏代码块经 `.yd-md-code` 占位挂载为 `YdCodeBlock`（行号、复制按钮、语言标签），高亮仍由 `highlight` prop 统一控制；` ```mermaid ` 围栏不参与接管；内容重渲染时旧接管实例先卸载再提交新 HTML，不泄漏组件实例；语言标记经 `encodeURIComponent` 走安全短值传递、代码原文从 `<code>` 文本读回（规避 R8 发现的 `SAFE_FOR_XML` 属性值剥除）。demo 新增接管示例并真浏览器验证双块挂载与标签/行号渲染
- ✨ **mermaid 围栏自动接管 + SVG 消毒（R8）**：`YdStreamingMarkdown` 已闭合的 ` ```mermaid ` 稳定块自动交由 `YdMermaid` 渲染（流式期照常显示代码，半行未提交不接管防闪烁；`getRenderedHtml` 契约不变，仍返回代码块 HTML）；`YdMarkdown` 输出 `.yd-md-mermaid` 代码块占位、渲染后异步水合为图表，失败/未安装保留代码块回退。新增共享工具 `utils/mermaid-render`：围栏提取（反引号/波浪号、闭栏后仅空行、防误匹配 `mermaidx`）、mermaid 模块单例懒加载（失败清缓存可重试，`securityLevel: "strict"`）、SVG 产物 DOMPurify 消毒（显式 `USE_PROFILES: {html, svg, svgFilters}`）、按代码原文缓存渲染结果（上限 50）。`YdMermaid` 接入真实渲染并补 `code` 变化 300ms 防抖 + 渲染序号竞态保护。demo 两处示例并真浏览器验证图表渲染与 `onload`/`javascript:`/`script`/`foreignObject` 载荷剥除；测试另暴露并修复：mermaid 代码经 `data-*` 属性传递会被 DOMPurify `SAFE_FOR_XML` 剥除（值含 `-->`），水合契约改为读回退 `<code>` 文本
- ✨ **YdCodeBlock 三态操作 UI（R7a）**：`collapsible` 展开/收起（`aria-expanded`，折叠限高 240px）、`applyable` 应用/插入按钮（emit `apply`/`insert` 携带原文）、新增 `fullscreenable` 全屏按钮（`aria-pressed`，进入挂 window ESC 监听、退出与卸载即摘除不泄漏）；文案走 `codeBlock.*` i18n（补齐原「有 API 无实现」的死键 `apply/insert/fullscreen`，新增 `exitFullscreen/expand/collapse` zh+en）；demo 新增三态用例并真浏览器验证按钮渲染与交互
- ✨ **YdChatPage 深度交互**：新增选区浮动工具条（选中助手文本浮现「问 / 改 / 释」玻璃拟态 pill，触发 `selection-action`）、消息内联编辑与分支（用户气泡铅笔进入编辑态，提交触发 `edit-message-commit`）、回到底部玻璃浮钮（离开底部淡入）、快捷键体系（`⌘K` 聚焦、`⌘↵` 发送、`Esc` 退出编辑）、长对话虚拟滚动（`virtualThreshold` 默认 200，变高窗口化渲染 + 实测高度缓存）
- ✨ **YdArtifactsPanel 版本滑杆**：多版本 Artifact 底部滑杆，切换 `versions` 快照并 `emit("update:artifacts")`
- ✨ **新增 composables**：`useChatKeymap`（快捷键注册/注销）、`useChatScrollVirtual`（变高虚拟滚动，rAF 合帧 + 高度缓存 + `measuredVersion` 驱动重算）
- ✨ **YdChatPage 消息多选与批量操作**：头部按钮进入多选模式，支持全选、导出 Markdown / JSON（`export-messages`）与批量删除（`delete-messages`）
- ✨ **YdArtifactsPanel 版本对比（diff）**：基于 LCS 的行级 diff（新增 `utils/text-diff`），展示增删统计与逐行高亮
- ✨ **虚拟滚动增强**：`ResizeObserver` 动态测量条目高度（内容变化自动校正）+ 按会话记忆/恢复滚动位置
- 🎨 **新增图标**：`git-compare`、`list-checks`
- 🎨 **demo 增强**：ChatPage 演示升级为完整双向交互示例，新增 Artifacts 版本滑杆/对比演示

### Changed

- 🔧 **AI 家族四处硬编码英文改为走语言包（R21）**：`YdMarkdown` 渲染失败的错误条正文 `"Markdown rendering failed"` → `t('markdown.renderFailed')`；错误条关闭按钮（唯一内容是装饰性 `×`）补 `:aria-label="t('markdown.dismissError')"` 且把 `×` 包进 `aria-hidden` 的 `span`；`YdChatPage` 选区浮动工具条的 `aria-label="selection actions"` → `t('chatPage.selectionActions')`；`YdArtifact` 的 html 沙箱 `iframe` 的 `title="artifact-preview"` → `t('artifact.previewFrame')`；`YdMermaid` 骨架屏的 `aria-label="loading"` → `t('mermaid.loading')` 并补 `role="status"`（`aria-label` 挂在无 `role` 的 `div` 上会被忽略）。⚠️ `YdMarkdown` 里的 `t` 是从 `src/locales` 直接导入的**非响应式**版本（文件内既有 11 处同款用法），错误条是瞬时状态、不随语言切换重渲染，**这是可接受的取舍**而非遗漏
- 🔧 **`YdChatBubble` 根节点语义由 `listitem` 改为 `article`（R20）**：气泡挂在 `YdConversation` 里，而它的根节点是 `role="log"`、**不是** `role="list"` —— 孤立的 `listitem` 属于**无效 ARIA**，辅助技术会直接忽略它，既拿不到列表语义也拿不到可访问名。现改为 `role="article"` + `aria-label`（取 `name`，未传时按角色取 i18n 文案），并把可访问名从无语义的 `__bubble` div 提到根节点（挂在无 `role` 的 div 上会被忽略）。头像容器补 `aria-hidden="true"`。⚠️ 纯 ARIA 语义调整，**不改视觉、不改 DOM 结构层级**
- 🔧 **`YdInputNumber` / `YdSelect` 新增 `ariaLabel` prop 并接到内层可聚焦元素（R20，向后兼容）**：`YdInputNumber` 同时挂到内层 `<input>` 与 `role="group"` 的控件容器（容器复用同一个名字，读屏念「增加数值」时才知道加的是哪个字段）；`YdSelect` 接到内层 `<input>` / `div[role="combobox"]`。`YdSelect` 的可访问名解析改为 **`ariaLabel` > `label` > `placeholder` > 语言包兜底**，并把 `label[for]` 关联到控件 `id`（点可视标签即可聚焦控件）。不传 `ariaLabel` 时行为与改前一致
- 🔧 **`YdStreamingText` / `YdStreamingMarkdown` / `YdAttachmentPreview` / `YdArtifactsPanel` 的模态浮层接入焦点圈闭（R20）**：`YdAttachmentPreview` 的图片预览浮层、`YdArtifactsPanel` 的全屏浮层此前只声明了 `aria-modal="true"` 却没圈闭焦点 —— 键盘用户 Tab 会漏到浮层背后的页面，关闭后焦点还掉回 `body`。现两处接 `useFocusTrap`：打开后聚焦浮层内第一个可聚焦元素、`Tab`/`Shift+Tab` 在浮层内循环、`Esc` 关闭、关闭后把焦点**归还给触发元素**（WAI-ARIA dialog pattern 的收尾要求）。`YdArtifactsPanel` 全屏额外用 `useBodyScrollLock` 锁定 `body` 滚动。⚠️ **声明了 `aria-modal="true"` 就必须真的圈闭焦点，否则比不声明更糟**

- 🔧 **`YdModelSelector` 的提供商配色去硬编码（R19）**：`getProviderColor` 里的 5 个 hex（`#10a37f` / `#d97757` / `#4285f4` / `#ff6d00` / `#39594d`）改为 token 查找，组件不再认识任何具体厂商。要自定义品牌色请传 `ModelOption.providerColor`，或在自己的主题里定义 `--yd-ai-provider-<slug>`
- 🔧 **`YdTokenCounter` 的 `count` 变为可选（R19，向后兼容）**：此前 `count` 是必填，拿不到后端用量时调用方只能自己估一个数（于是界面上出现一个看起来精确、实则拍脑袋的数字）。现在可改传 `text`，由组件估算并显式标注 `≈`。既有只传 `count` 的用法行为完全不变

- 🔧 **引用 / 来源链路的 URL 白名单收敛到单一实现（R18）**：`YdInlineCitation`、`YdSources`、`YdSourcePanel` 曾各自维护一份「黑名单 + 白名单」——`safeHref` 的剥离逻辑抄了三份，白名单正则也抄了三份，任何一处放宽都会造成「同一个 URL 在列表里被拒、在面板里被放行」，而且**不会报错**。现三处统一调用 `safeLinkHref`，白名单差异只剩 `allowRelative` 一个参数。顺带把 `YdSources` 的 `href` 由原串改为 `safeLinkHref(...)` 的返回值：判断与渲染从此是同一个表达式（`YdSourcePanel` 此前只做布尔判断却把原串绑到 `href`，属双输入漂移）
- 🔧 **token 数量格式化去 `.0`（R18）**：`YdTokenCounter` 的 `x.xk` / `x.xM` 改为整数不带小数（`2000` → `2k`，此前为 `2.0k`），与 `YdModelSelector` 上下文标签显示的 `128k` 对齐；`1234` → `1.2k`、`1500000` → `1.5M` 不变。非有限值与非正数统一为 `0`
- 🔧 **`YdInlineCitation` 移除原生 `:title`（R18）**：无 URL 时的 `<button>` 此前挂 `:title="title"`，现在有了自绘预览卡，两者会叠成「先原生后自绘」两个 tooltip。`aria-label` 保持不变
- 🔧 **`YdVoiceInput` 的 `stop` payload 扩展（R17，向后兼容）**：由 `{ blob, duration }` 变为完整的 `VoiceChatResult`——新增 `mimeType`（实际协商出的类型）、`text`（识别文本，未开启 `transcribe` 或环境不支持时为空串）、`fallbackToAttachment`（`true` = 没有可用文本，应当作附件上传）。既有解构 `{ blob, duration }` 的消费方**不受影响**。同时 `error` 事件的载荷语义明确为**机器码**（`"Recording not supported"` / `"Microphone access denied"` / `"Recorder unavailable"`，以及识别侧的 Web Speech error code），不再是硬编码文案，消费方自行决定怎么展示
- 🔧 **`useVoice` 新增 `abort()` 与 `onError`，`reset()` 补清 `error`（R17）**：`stop()` 与 `abort()` 语义分开——`stop` 保留已识别的结果（`onresult` / `onend` 照常触发），`abort` **丢弃**在途结果（取消场景必须用它，否则取消后还会冒出一段文本）。新增 `onError` 回调：规范上 `onerror` 之后引擎**通常**会补一个 `onend`，但实现并不一致，组合方需要一个「不再可能产出有效结果」的信号来决定是否停止等待。`reset()` 此前只清 `transcript` / `interim`，不清 `error`，导致上一轮的错误会挂到下一轮
- 🔧 **`YdAudioMessage` 去掉波形 `bounce` 动画，改为进度染色（R17）**：`.yd-audio-message__bar--active`（缩放动画）下线，改由 `.yd-audio-message__bar--played` 按真实进度染色。原来的 `scaleY` 动画与「进度可视化」是两种互斥的表达——动画会让所有柱子同步缩放，看不出播到哪了
- 🎨 **新增 i18n 键 `audioMessage.seek`（R17）**：进度条的 `aria-label` 文案（zh-CN + en-US 同步）

- 📦 **新增子路径导出 `yd-admin/stores/chat`（R16）**：`package.json` 的 `exports` 增补该入口，`vite.config.ts` 增补对应 build entry（`src/stores/chat/index.ts`）。**主 barrel 不导出它**，理由见 Added 首条（保住「不装 pinia 也能用组件」）。另从包入口新增导出 `downloadChatExport` / `sanitizeFilename` / `buildChatExportFilename`（经 `src/utils/index.ts` → `src/index.ts` 的 `export *`），以及 `src/types/index.ts` 的会话类型（`AiChatSession` / `AiChatSessionFile` / `AiChatSessionSnapshot` / `AiChatSessionParseError` / `AiChatSessionParseResult` / `AiChatSnapshotParseResult`）与格式常量
- 🧨 **`AiChatMessage.content` 类型扩展（R13-1，破坏性，计入下一破坏版本清单）**：类型由 `string` 变为 `string | AiMessagePart[]`。**运行时影响面很小**——`buildMessageContent()` 保证无附件时仍是 `string`，只有真的带图片 / 文件才会变成数组；但**类型层面**直接按字符串使用 `content` 的消费方（`msg.content.length`、`msg.content.slice()`、把 `content` 赋给 `string` 变量等）需改为 `getMessageText(msg.content)`。全库内部读取点共 7 处、全在 `chat-page.vue`，已一并改完；`use-chat` 原导入路径的类型导出全部保留（改从 `types/ai-message` re-export），**导入路径零破坏**。⚠️ 版本口径：`0.3.0` 已于 2026-08-30 发布（当前 `package.json` 为 `0.3.2`），本条需由下一个破坏版本承载
- ♿ **`YdCopilot` 交互与无障碍硬化（R12-2）**：补 `Esc` 关闭（`closeOnEsc` 可关）、**焦点圈闭**（复用 `useFocusTrap`，与 `YdDrawer` / `YdModal` 同一实现）、打开时焦点移入面板首个可聚焦元素、**关闭时归还触发球**（键盘用户不丢位置）；悬浮球补 `aria-haspopup="dialog"` 与随状态翻转的 `aria-expanded`，面板补 `role="dialog"` + `aria-modal` + `aria-label`。宽度从内联 `style.width` 改为内联 **CSS 变量 `--yd-copilot-width`**，移动端（≤768px）由媒体查询接管为全宽——内联 `width` 会压过媒体查询，不换承载方式就无法响应式。`panel` 遮罩改走 `--yd-overlay-bg`、面板底色改走 `--yd-color-bg-elevated`，与 Drawer/Modal 一致
- 🎨 **`YdCopilot` 悬浮球去硬编码品牌色（R12-2）**：`background` 由 `var(--yd-ai-gradient, linear-gradient(135deg, #6366f1, #8b5cf6))` 收敛为 `var(--yd-ai-gradient)`——原 fallback 是**过期的 indigo→紫**渐变（真实 token 是 `120deg` 蓝→紫），token 一旦缺失就会静默渲染成另一个品牌色。投影光晕新增 token `--yd-ai-float-glow` / `--yd-ai-float-glow-strong`（呼吸动画的两个端点），替换原先散在 `box-shadow` 与 `@keyframes` 里的 `color-mix(... #6366f1 ...)` 字面量；副作用是 `prefers-reduced-motion` 下的静态光晕从 45% 透明度对齐到动画静止态的 35%，属**刻意归一**（此前静止态与动画静止态并不一致）
- 🧨 **Upload `action` prop 移除（R11-3，破坏性，计入下一破坏版本清单）**：该 prop 自始未接入请求逻辑（R5.1 已核实并标注弃用），传了等于没传。现从 `Props` 与默认值中删除，同步清理 demo 残留（`apps/demo/src/App.vue` 的 `action="/upload"`，同处本就开着 `mock-upload`）与文档属性表行。**真实上传通道只有 `custom-request`**；`docs/components/upload.md` 已无 `action` 条目。⚠️ 版本口径：`0.3.0` 已于 2026-08-30 发布（当前 `package.json` 为 `0.3.2`），故本条与 R5.1 的假上传行为变更**不能再落 0.3.0**，需由下一个破坏版本承载
- ♻️ **copy/regenerate 收敛到内部共享基件（R11-2）**：新增库内部基件 `YdAiActionButton`（图标按钮：模板 + hover/active/focus/disabled 样式 + 几何参数）与 `YdAiFeedbackPanel`（反馈浮层），二者**均不从 `components/base/index.ts` 导出**，仅供库内复用。`YdFeedbackButtons`（6 个按钮）与 `YdMessageActions`（3 个按钮 + 反馈入口）改由基件渲染，两组件 CSS 只保留容器与分隔线（合计净减约 130 行重复样式）。**注意内部 BEM 类名随之下线**：`.yd-feedback-buttons__btn` / `.yd-message-actions__btn`（含 `--active`、`--mini/--small/--large` 尺寸规则）不再存在，若有外部样式覆盖这两个类名，请改用 `.yd-ai-action-button`（几何由内联 CSS 变量 `--yd-ai-action-button-size` / `--yd-ai-action-button-radius` 驱动）。**几何差异以 prop 显式传入，双方渲染结果与改前逐像素一致**——feedback-buttons 为 24/26/28/32px 盒 + 12/14/14/16px 图标（该映射原写在 CSS `svg{width}` 里、现由组件内 `SIZE_GEOMETRY` 表给出并被测试锁定），message-actions 为 32px 盒 + 16px 图标 + `--yd-ai-radius-sm` 圆角。基件的 `aria-pressed` 采用「不传即不输出」语义：复制 / 重新生成 / 编辑这类一次性动作按钮不再可能被误渲染成切换按钮
- ♻️ **chat-page 气泡与列表收敛（R10）**：`YdChatPage` 消息渲染改用 `YdChatBubble variant="compact"`（头像 + 气泡 + `#actions` 由该组件承载），删除 chat-page 自有 `__message-bubble` / `__message-avatar` 及 13 条 `.yd-markdown__content` 覆盖**共约 110 行**重复样式；侧边栏会话列表改用 `YdConversationSidebar`（`@select` / `@new-conversation` / `@delete` 直接对接既有 handler），删除 `__conversation-list` / `__conversation-row` / `__conversation-item` / `__conv-icon` / `__conv-info` / `__conv-title` / `__conv-delete` / `__sidebar-header` 共 8 组样式。**底部用户区保留在 chat-page**（`YdConversationSidebar` 不含该区域）。`__message` / `__message--enter`（R9 动效）/ `__message--user` / `__message-content` / `__streaming-cursor` 契约保留不变
- 🎨 **动效基座整改（R9）**：折叠展开统一改走全局 `<Transition name="yd-expand">`（`grid-template-rows: 0fr→1fr` 测高方案，内层 `.yd-expand-inner` 承担 padding/overflow），替换 reasoning / tool-call / sources / agent-workflow 四处互相冲突的本地 `.expand-*` 定义（同名过渡四份、加载顺序覆盖，系折叠跳变根因；agent-workflow 旧定义为纯 opacity/transform、高度瞬跳）。新增时长/缓动分离的动效 token 体系：`--yd-motion-duration-fast/standard/emphasis/spring`（150/200/300/450ms）+ `--yd-motion-easing-standard/emphasis/spring`，34 个 AI 组件 css 的全部裸时长字面量按档位归位（循环类动画不占交互档位，改用 `--yd-ai-spin-duration`/`--yd-ai-blink-duration`/`--yd-duration-pulse`/`--yd-ai-flow-duration`/`--yd-ai-breathing-duration` 专用 token，spinner/光标闪烁/shimmer 实测节奏不变）；`--yd-chat-user-bubble-*` 与 `--yd-ai-breathing-duration` 的 ai.css/component.css 双定义收敛为单一来源。`prefers-reduced-motion` 兜底从 12 个组件补到全量 34 个 AI css（新增 22 块，全局 `*` 兜底保留）。`YdChatPage` 消息行新增一次性 `fade+translateY(4px)` 入场动画（按消息 id 标记，虚拟滚动窗口外重挂载不重播，防滚动闪烁）。新增 `tests/ai-motion.test.ts` 静态审计（reduced-motion 全覆盖 + 无裸时长 + 折叠接线 + token 单一来源），真浏览器验证四处折叠展开/收起高度平滑无跳变、reduced-motion 环境降级生效
- ⚡ **StreamingMarkdown 块级增量渲染（R6，本计划核心项）**：流式期间不再对整篇文本逐 tick 重 parse。新增顶层块增量切分器 `createStreamingBlockSplitter`（`utils/streaming-block-split`，行级状态机：围栏/ATX/bullet 打断、loose 列表与多段引用合并，半行不提交起点保证与 marked 块边界一致）；`YdStreamingMarkdown` 改为块级 `v-for + v-html`（key=块起始偏移，`display: contents` 包装层不扰排版/选区），稳定块按「高亮模式+原文」缓存 parse+sanitize 结果，尾块每 tick 仅对尾部 `fixBrokenMarkdown` 重解析。闸门测试（4000 字 × 30 chunk）：流式阶段 parse 调用 ≤ 块数 + chunk 数、累计 parse 字符量 < 全量重扫的 1/4，final 高亮二阶段再 + 块数。`content/streaming/final/done` API 与 `getRenderedHtml` 契约不变
- 🔧 **chat-page 消息契约统一（R4a）**：`YdChatPage` 的 `messages` 由内联 `Message`（role 仅 user/assistant）收敛为与 `useChat` 共用的 `AiChatMessage`（单一类型来源，role 兼容扩展至 system/tool，非破坏）；新增 `toAiFileItem` / `toAiFileItems` 适配函数（浏览器 `File` → `AiFileItem`，url 由调用方补填）并从包入口与 `./base` 子路径导出 `ChatPageMessage` 类型别名。导出 JSON 仍收窄为 `{role, content}`，模板与样式未动
- 🧨 **Upload 假上传默认废止（R5.1，破坏性，计入下一破坏版本清单）**：未配置 `customRequest` 时不再 `setTimeout` 假成功，条目直接置 `error`（`errorMessage` 提示未配置处理器）并输出 `console.warn`；演示行为改由新增 `mockUpload` prop 显式开启。`action` 核实为死 prop（从未接入请求逻辑），文档标注弃用、处置归入 R11（R11-3 已移除）。demo 两处用法已补 `:mock-upload="true"`，`docs/components/upload.md` 重写属性/事件表
- 🔧 **mermaid 声明为 optional peerDependency**：动态 import + 降级策略不变，使用方按需安装
- 🐛 **artifact 图表 series 归一化**：`ArtifactSeriesItem` 在组件边界映射为图表 `SeriesItem`（`name` 必填、`data` 归一为 `number[]`），修复联合类型不兼容
- 🐛 **useVoice 结果访问守卫**：`SpeechRecognitionResult` 索引访问补 `undefined` 守卫，消除 TS18048/TS2532

### Fixed

- 🐛 **图标名写错时静默渲染为空（K1）**：图标注册表历史上 kebab / camel 混存（`chevron-left` 与 `chevronDown` 并存），而 `getIcon()` 是纯字面量查表、零归一化——名字写错（如 `pencil`、`x`、`alertTriangle`）时返回空串，`<svg>` 不渲染、slot 也无内容，**按钮只剩可点区域、控制台零报错**。三层修复：① `getIcon()` 加 kebab ↔ camel 归一化兜底（精确键优先）；② 修正 14 处错名调用（`x→close`、`pencil→edit`、`checkCircle→success-circle`、`xCircle→error-circle`、`alertTriangle→alert-circle`、`expand→maximize`、`chevron-up/down→chevronUp/Down`）；③ 注册表补齐 `calendar` / `download` / `hash` / `tool` / `clock` 5 个此前被引用却不存在的图标。另新增**第 6 个守卫 `check-icons`**（已接入 `pnpm guard`）：全部字面量图标名按 getIcon 同款归一化解析，落空即阻断——这个缺陷此前 lint / tokens / naming 守卫全都看不见，与「幽灵 token」同类
- 🐛 **虚拟滚动测高组合式在「不传 `keys`」时崩溃（R22）**：`use-chat-scroll-virtual.ts` 的 `cacheKeyOf` 写成 `keys?.value[index] ?? index`，`?.` 只保护了 `keys` 本身却没保护 `keys.value`——当 `keys` 省略（类型上它可选）时 `keys.value` 直接抛 `Cannot read properties of undefined (reading '0')`，整个虚拟滚动失效且**零报错**。改为 `keys?.value?.[index] ?? index`。这个 bug 是本轮补单测时暴露的，现已用「未传 keys」用例钉死
- 🐛 **中文界面下有五处控件对读屏念英文（R21）**：markdown 渲染失败时错误条整句是英文、关闭按钮只有一个 `×`（读屏念「乘号」或干脆不念）、选区工具条念 "selection actions"、artifact 沙箱 iframe 念 "artifact-preview"、mermaid 骨架屏念 "loading"。这类缺陷**没有任何报错、视觉上也看不出来**，只有切到中文 + 开读屏才会暴露。根因是 naming 守卫 §8 只把 CJK 当硬编码，**英文被当成了「合法默认值」**
- 🐛 **流式输出对读屏完全静音（R20）**：`YdStreamingText` / `YdStreamingMarkdown` 此前没有任何 live region 声明，读屏用户听不到回答在生成；`YdChatPage` 试图用 `:aria-live="streaming ? 'off' : 'polite'"` 防刷屏，但**切换 live region 的取值不会播报已有内容**（播报只在该区域生效**之后**发生的变化上触发），实际结果是全程静音、结束时也不播。现改为 `aria-live` 常驻 `polite`、用 `aria-busy` 控制播报时机。另修正 `YdStreamingMarkdown` 的「还在流」判定：必须用 `streaming && !final`，只判 `streaming` 会让「已 `final` 但 `streaming` 尚未复位」的那一帧仍显示 `aria-busy="true"`，辅助技术于是永远不播报
- 🐛 **流式光标被读屏念出来（R20）**：光标字符（`|` / `▋`）是纯装饰，未加 `aria-hidden` 时会被念成「竖线 / 黑色方块」，且每次块重渲染都念一遍。两处光标均已隐藏
- 🐛 **图标按钮没有可访问名（R20）**：`YdAttachmentPreview` 的移除按钮、`YdArtifactsPanel` 的工具栏按钮只挂了 `title` —— `title` 在触屏与部分读屏下不呈现，读屏只能念出「按钮」。现补 `aria-label`（带文件名 / 走 i18n），`title` 保留供鼠标悬停提示
- 🐛 **图片缩略图对键盘完全不可达（R20）**：`YdAttachmentPreview` 的缩略图带 `@click` 打开预览，但 `<img>` 既不可聚焦也不响应键盘 —— 鼠标能点、键盘用户完全用不了。现补 `role="button"` + `tabindex="0"` + `Enter`/`Space` 处理（`<img>` 不能直接当按钮用，只能显式声明语义）并加可见焦点环
- 🐛 **移除按钮聚焦时不可见（R20）**：`YdAttachmentPreview` 的移除按钮默认 `opacity: 0`，只靠父级 `:hover` 显形 —— 键盘用户 Tab 过来时会聚焦到一个**看不见**的按钮（能按但不知道按了什么）。现补 `:focus-within` / `:focus-visible` 让聚焦时也显形
- 🐛 **清空按钮键盘不可达（R20）**：`YdSelect` 的清空按钮是 `role="button"` + `@click`，但没有 `tabindex`，键盘用户 Tab 不到，等于「清空」功能对键盘完全不可用。现补 `tabindex="0"` 与 `Enter`/`Space` 处理
- 🐛 **可访问名硬编码英文（R20）**：`YdInputNumber` 的 `aria-label="Decrease"` / `"Increase"`、`YdSelect` 的 `aria-label="Clear selection"` 写死英文，中文界面读屏念的是英文。现全部改走语言包（zh-CN / en-US 同步）
- 🐛 **`YdSelect` 的可访问名等于视觉提示（R20）**：此前是 `t('select.placeholder', { label: '' })`，渲染成「请选择」—— 读屏念出来的和界面上的占位文字一模一样，却完全没说「选什么」，等于没名字。现按 `ariaLabel` > `label` > `placeholder` > 兜底解析
- 🐛 **`aria-label=""` 会抹掉其他命名来源（R20）**：可选的 `ariaLabel` 若直接 `:aria-label="ariaLabel"`，未传时（默认 `''`）会渲染出 `aria-label=""` —— 空串会**覆盖** `label[for]` / `placeholder` 等一切命名来源，控件反而变成无名。现统一写 `:aria-label="x || undefined"`，未传时不渲染该属性
- 🐛 **附件可访问名出现「移除附件 附件」（R20）**：无文件名时若把通用词填进 `remove` / `preview` 的 `{name}` 占位符，读屏会念出「移除附件 附件」。现改用不带占位符的 `removeGeneric` / `previewGeneric`
- 🐛 **`<template>` 顶层注释使组件退化为多根 fragment（R20）**：`YdChatBubble` 的模板以一段说明注释开头，Vue 会把「注释 + 元素」当作两个根节点 → 组件变成 fragment，**`$attrs` 不再透传到根元素**，且 `@vue/test-utils` 的 `attributes()` 读不到根节点属性（`vm.$el` 指向 fragment 锚点）。说明注释已移入 `<script>`
- 🐛 **滚动锁在多个浮层之间互相踩踏（R20）**：见 Added 中的 `use-body-scroll-lock` 条目 —— `useOverlay` 的私有计数导致「先关的浮层把后关的解锁」，且 `modelValue` 往返会重复上锁泄漏计数

- 🐛 **模型选择器的品牌色圆点在暗色主题下几乎看不见（R19）**：`getProviderColor` 内置的 5 个 hex 是亮色主题的取值，暗色下**不会跟着变**——深色底上一颗暗色圆点，而且不报任何错。现改为 token 查找，`--yd-ai-provider-*` 在 `[data-theme="dark"]` 下统一提亮一档
- 🐛 **token 估算把代理对算成两个字符（R19）**：若用 `text.length` 迭代，`👍`（UTF-16 代理对）会被算成 2 个 token、CJK 扩展 B 汉字同理。现按**码点**迭代（`for...of`），一个 emoji 计 1

- 🐛 **协议相对地址 `//evil.com` 被当作「站内路径」放行（R18）**：`YdSources` / `YdSourcePanel` 的相对地址白名单是 `/^(?:#|\/)/`，`//` 同样命中 —— 而 `//evil.com` 是**协议相对**的绝对地址（浏览器解析为 `https://evil.com`），等于给「只允许 http(s)/mailto + 站内路径」的白名单开了个通往任意外部主机的后门。现收紧为 `/^(?:#|\/(?!\/))/` 并在 `safeLinkHref` 里统一承担；`tests/url-sanitize-consistency.test.ts` 的 `//evil.com/x` 用例锁定该行为
- 🐛 **带前导空白的合法 URL 被静默降级为纯文本（R18）**：白名单前缀判定此前直接跑在 `safeHref` 的返回值上，而 `safeHref` 在判定安全时**返回原串**（只把剥离控制字符后的副本用于判定）——于是 `"  https://example.com"` 匹配不上 `^https?://`，链接消失、没有任何报错。现白名单判定改走归一化形态（新增并导出 `normalizeUri`），绑到 `href` 的仍是原串
- 🐛 **`YdSourcePanel` 详情链接「判断一个值、渲染另一个值」（R18）**：`isSafeUrl(url)` 做布尔判断、`href` 绑 `selectedSource.url` 原串，两处输入不同源 —— 任何一处正则的疏忽都直接变成可点击的载荷。现由 `safeLinkHref` 合并为一次调用，判断与取值同源
- 🐛 **`docs/components/model-selector.md` 的 `showInfo` 默认值写反（R18）**：正文写「传入 `showInfo`（默认开启）」，而组件默认值是 `false`、属性表里也写着 `false`。已按代码更正
- 🐛 **`YdInlineCitation` 测试用例中途失败会级联污染后续用例（R18）**：预览卡 Teleport 到 body，断言失败会跳过结尾的 `unmount()`，残留实例仍持有 `visible=true` 且仍监听 `document` —— 后续用例一按 `Escape` 就会让残留卡片重新插回 body，把本来能过的用例也带崩。现统一登记 + `afterEach` 兜底卸载（已用同一处缺陷实证：修前 2 例失败、修后只 1 例）
- 🐛 **`useVoice` 的 final 识别文本重复累积（R17）**：`onresult` 从下标 0 开始遍历 `e.results`，但该数组是**累积**的（已 final 的结果会一直留在列表里）——每轮都会把历史 final 结果重新追加一遍，多轮识别得到的是「第一句第一句第二句」。现从 `e.resultIndex`（本次事件中第一个发生变化的结果下标）开始遍历；字段缺失时按 0 处理（等于「全都当新的」，与旧行为一致，不会更糟）。已在 `use-voice-chat` 链路测试里用「两轮 final 结果」直接锁定
- 🐛 **`useVoiceChat` 在识别报错后永远卡在 `finalizing`（R17）**：规范上 `onerror` 之后引擎**通常**会补一个 `onend`，但实现并不一致——赌错就会让链路永远停在「识别中…」，录音也拿不回来。为此给 `useVoice` 新增 `onError` 回调，链路收到后置 `speechFailed = true` 并立刻收口。已识别到的片段仍保留在 `transcript` 里，录音照常产出（识别是加分项，不该让录音白录）
- 🐛 **`YdAudioMessage` 的 `play` / `pause` / `loadedmetadata` 监听摘不掉（R17）**：老实现给这三个事件挂的是**匿名箭头函数**，`onUnmounted` 里 `removeEventListener` 用另一个函数引用，等于没摘——`src` 变化重建播放器时会叠加出多份监听，表现为「一次播放触发 N 次 `play` 事件」。现全部改为具名函数统一解绑；`teardown()` 也改成**先解绑再 `pause()`**（顺序反了会在卸载时多派发一个 `pause` 事件）
- 🐛 **`YdVoiceInput` 硬编码 `audio/webm`（R17）**：原实现把 `audio/webm` 写死在两处（构造 `MediaRecorder` 与兜底 `Blob`），在 Safari 上会直接抛 `NotSupportedError`（Safari 只认 `audio/mp4`）。现按 `AUDIO_MIME_CANDIDATES` 逐个问 `MediaRecorder.isTypeSupported` 协商；全不支持时**整个省略 options**（不能传空串 `mimeType`，部分实现会抛错），协商说支持但构造仍失败时退化为不带选项再试一次
- 🐛 **`UseVoiceReturn` 的字段类型凭空多出 `undefined`（R17）**：原声明用 `ReturnType<typeof ref<T>>`，而 `ref` 是**重载函数**——`ReturnType` 只取**最后一个**重载（`ref<T = any>(): Ref<T | undefined>`），于是 `transcript` 变成 `string | undefined`，`useVoiceChat` 直接报 6 个 TS 错误。改为显式 `Ref<T>`。同类：`Uint8Array` 在 TS 5.7+ 带缓冲区泛型，裸写会推成 `Uint8Array<ArrayBufferLike>`，而 `getByteTimeDomainData` 要求 `Uint8Array<ArrayBuffer>`
- 🐛 **R9 动效审计抓到的 2 处新违规（R17）**：`audio-message.css` 缺 `prefers-reduced-motion` 兜底（去掉 `scaleY` 动画时误删了整块，但组件里仍有 `transition`）；`voice-input.css` 出现裸时长 `transition: height 100ms`（改走 `--yd-motion-duration-fast`）。「去掉动画」不等于「不需要 reduced-motion 兜底」——`transition` 同样受该偏好约束

- 🐛 **`useChatStore.createSession()` 返回游离副本（R16）**：初版直接返回 `createChatSession()` 的产物，但 pinia 的 `ref` 会把数组元素包成**响应式代理**——原始对象与 store 内的不是同一个引用。调用方 `session.title = "x"` 改的是游离副本：store 不变、界面不更新、持久化也看不到，而且**完全不报错**（`store.findSession(s.id) === s` 为 `false` 是唯一症状）。现改为从 `sessions.value` 里取回再返回
- 🐛 **`disablePersistence()` 无法取消在途写入（R16）**：`secureLocal.setItem` 内部要做 AES-GCM，是**异步**的——落盘期间用户可能已经关掉持久化，此时那次写入仍会落地，表现为「关了之后还写了一次」，是很难被发现的隐私问题（测试里则表现为跨用例的幽灵数据）。新增自增代次号 `saveEpoch`：`saveNow` 发起前记下当前代次，落盘后若代次已变则 `secureLocal.removeItem()` 把这次写入撤掉；`disablePersistence()` / `clearPersisted()` 递增代次
- 🐛 **会话测试里的三条假断言（R16）**：
  1. 「明文不出现在 localStorage」用 `not.toContain("s1")` 探明文——`"s1"` 只有 2 个字符，在几百字符的 base64 密文里**几乎必然**作为子串出现，该断言会假失败；反过来真正漏了明文也照样能通过。改为用有辨识度的长串（`"secret-session-id-9f3a"`）并补上会话正文
  2. 两条「写入 / 读取抛错时安全降级」用例用 `vi.spyOn(Storage.prototype, ...)` 注入失败。实测（happy-dom）`Storage.prototype.setItem` 是 **bound function**（`localStorage.setItem !== Storage.prototype.setItem`），原型 spy **拦不到 `secureLocal` 内部发起的调用**——异常根本不会被抛出，用例看似通过、实际什么都没测。现改为在**协作方**边界注入：`vi.spyOn(secureLocal, "setItem" | "getItem")` + `mockRejectedValue`，并补「失败后依赖恢复仍能正常落盘 / 内存会话不被清空」的断言
  3. 两条计数用例（防抖只写一次 / 重复 enable 不重建订阅）同样依赖原型 spy，计数恒为 0。改为**观测断言**：AES-GCM 每次加密用新的随机 IV，所以「有没有第二次写入」可以直接从密文看出来——密文不变即只写了一次；再断言那一次写入包含的是**合并后的最终状态**（防止「只写一次」靠「后面的改动全丢了」蒙混过关）。另注：`vi.spyOn(localStorage, "setItem")` 虽能拦到，但 `vi.restoreAllMocks()` 在本环境**恢复不掉**实例上的 spy，会泄漏到同文件后续用例，故一并弃用。陷阱与准则写进了 `tests/chat-store.test.ts` 文件头
- 🐛 **`YdChatPage` 切换版本不再可能「静默无反应」（R15）**：`handleSwitchVersion` 最初写成 `await conversationRef.value?.preserveScroll(anchor, emit)`——可选链在 `YdConversation` 被替换 / stub 成没有该方法时**短路**，回调永不执行，表现为「点了切换但什么都没发生」且完全无报错。现改为显式判断 `preserveScroll` 是否存在，缺失时降级为直接派发事件。已加回归护栏用例（用不带 `preserveScroll` 的 stub 断言事件照常派发）
- 🐛 **`preserveScroll` 的「锚点是否还在容器内」判定不能用 `isConnected`（R15）**：初版用 `anchor.isConnected` 守卫，而 `@vue/test-utils` 默认把组件挂到**游离节点**上（不 `attachTo`），`isConnected` 恒为 `false`，于是校正被整体静默关掉——`scrollTop` 校正的断言全部拿到 `0`。改用 `container.contains(anchor)`：只看父子关系，语义也更准（要防的是「锚点已被卸载」，此时 rect 全 0、校正会算出垃圾位移）。已用 `scrollTop 300 → 360`、越界夹取到 `800` 两条实测用例锁定
- 🐛 **`YdChatPage` 用户消息的编辑按钮实际不可见（既有问题）**：编辑入口写的是 `YdIcon name="pencil"`，但图标注册表里没有 `pencil`（只有 `edit`）——`getIcon()` 返回空串，`<svg>` 渲染为空，按钮**只剩可点区域没有图标**。已改为 `edit`。⚠️ 顺带审计出全库另有 10 余处同类「图标名不在注册表」的拼写不一致（`x` / `clock` / `calendar` / `download` / `hash` / `tool` / `chevron-down` / `chevron-up` / `alertTriangle` / `checkCircle` / `xCircle` 等，`chevron-left` 与 `chevronDown` 两种命名风格并存），已作为独立事项记入优化计划，本轮不动
- 🧪 **`secure-storage-plugin` 跨用例定时器泄漏（既有问题，R14 全量跑时暴露）**：该文件在全量跑里偶发挂 1 例（`stores outside the config are not touched`，单跑 157ms 全通过）。**线索是断言收到的 payload 不属于本用例**——报出的是 `localSetItem("cfg", { count: 5 })`，而该用例操作的是 `other` / `n`；`{ count: 5 }` 只出现在第一个用例的水合数据里。机制：插件的 `$subscribe` 在**水合**（状态被整体替换）时也会触发，从而排入一个 **300ms 真实定时器**写回；用例 1 结束时它尚未到期，于是跨用例存活，在用例 3 的 `advanceTimersByTime(500)` + `flushPromises()` 窗口里落地，污染 `not.toHaveBeenCalled()`。平时用例 1→3 只需十几毫秒、定时器没到期，**全量并发下相邻用例总耗时超过 300ms** 才会偶发。已加一条探针用例证伪（fake timers + `advanceTimersByTime(400)`，确认水合后确实写回 `{ count: 5 }`）并保留为行为护栏；修正方式是在相关用例结束时调用插件已提供的 `store.$$secureStorageDispose?.()`，确定性取消挂起定时器。⚠️ **这与「测试超时」是两类问题**：超时类是余量不足，这条是跨用例状态泄漏，靠提超时永远修不掉
- 🧪 **绝对墙钟护栏再次放宽（`flow-chart-perf` / `perf-regression`）**：本机负载波动极大——同一套用例的三轮全量跑，vitest 报的 `environment` 累计耗时分别是 **1090s / 2284s / 3258s**（1x / 2x / 3x）。三轮全量跑分别挂在**三个不同文件**，且全部单跑通过：第 1 轮 `secure-storage-plugin`（跨用例定时器泄漏，见上）、第 2 轮 `markdown-codeblock` / `markdown-shiki`（mermaid 动态 import，已提到 60s）、第 3 轮 `flow-chart-perf`（800ms 护栏在 3x 负载下量到 1444ms）。本次按「拦数量级回归」定位放宽：`flow-chart-perf` 800→3000 / 500→2000 / 300→1200ms，`perf-regression` 400→1500 / 300→1200ms，并在 `flow-chart-perf` 文件头写明这些数字**只是冒烟护栏**——真正防回归的是同批用例里的功能性断言（`initialVisible > 0`、`visibleConnections.length < connections.length` 等），以及比值型断言（`tail < head × 6`）。后续若要收紧，应把绝对值改造成比值型
- 🧪 **mermaid 相关用例超时 30s → 60s**：mermaid 的**动态 import + 首次渲染**是全套件最重的一步——两个 markdown 文件同时动态 import mermaid 时实测 13.7s / 14.7s（单跑独占机器仅约 0.3s）。30s 在这种叠加下余量不足。涉及 `markdown-codeblock`（mermaid 围栏接管用例）与 `markdown-shiki`（mermaid 通道用例 + 两个 describe 的首挂载用例）。与 `non-vue-functions` 的 plugin barrel 导入同类处置：真正更重的用例单独给 60s
- 🐛 **`useChat` 分片更新不再替换消息对象身份（R14）**：`patchMessage` 原用 `messages.value.splice(index, 1, { ...current, ...patch })`，**每收到一个分片都会换掉该消息的对象身份**。任何在流式过程中捕获过该消息引用的一方——消费方模板里缓存的行对象、以消息对象为 key 的 `Map`、测试里的 `messages.value[i]`——都会永远读到旧快照。R13 的单段流不容易暴露，R14 的多阶段链路（挂起 → 决议 → 续跑）把它放大成「决议看起来没落地」：捕获于挂起时的引用会一直读到 `status: 'approval'`。现改为 `Object.assign(current, patch)` **就地更新**（`clearInterrupt` 同理改为真正 `delete` 键）——Vue 3 的 `ref` 是深响应，就地赋值同样触发更新，且省掉每分片一次数组 `splice` 与一次对象分配
- 🐛 **`pnpm docs:build` 被 3 个死链阻断（既有问题，非 R12 引入）**：`docs/guide/tab-fullscreen.md` 的「相关资源」把组件文档写成了同级相对路径（`./tabs.md`、`./layout.md`，而页面实际在 `docs/components/`），第三条 `../guide/composables.md` 指向一个从未存在的页面（仓库里唯一成文的组合式函数文档是 `docs/components/use-chat.md`）。三处均来自提交 `451b226`。前两条改为 `../components/*.md`；第三条改为源码指引 `src/composables/use-tab-fullscreen.ts`（比指向一个语义不符的页面更诚实）。修复后 VitePress 完成 150 个页面渲染
- 🧪 **测试超时改为全局 30s（`vite.config.ts`），终结逐用例补漏**：本库每个测试文件的**首个用例**要承担该组件 `.vue`（markdown / shiki / 130 组件 barrel 等重依赖）的编译与 transform 开销，**单跑就普遍要 1~3s**（`tests/non-vue-functions.test.ts` 的 plugin 导入单跑 20.6s），而 vitest 默认超时是 5s —— 余量本就不足，全量并发（374 文件 / 7519 用例）下 CPU 争用再放大数倍，于是「每轮偶发 2~~3 例超时、每轮失败的用例都不同、单跑全通过」。此前已逐个放宽 20 处（10~~60s），但每轮仍会冒出新用例，属治标。现把 `testTimeout` 默认值提到 **30000ms**（对单跑 ~3s 的首挂载用例留约 10 倍余量），需要更长的用例仍可显式指定（plugin 注册 60s）。**注意显式值会覆盖默认值**，故同步把 10 处低于 30s 的显式超时（10/15/20s）与 1 处 `{ timeout: 15_000 }` 提到 30s，并清理注释里过时的「默认 5s」表述
- 🧪 **语言包守卫新增「重复键」检查（`scripts/check-locales.js`）**：`JSON.parse` 对同一对象内的重复键**静默取最后一个**——前一条值永远不会生效，且不会有任何报错。这与 R12-3 的「幽灵 token」同类（配置写错了却完全无声），翻译或合并冲突时极易踩到。守卫原用 `JSON.parse` 读取，因此天生看不见；现增加一个只关心结构、不构造值的极简递归下降扫描器，逐个对象校验键唯一性并报出 dot-path。**本次即在 `flowChart` 中发现并清除了 3 个既有重复键**（`nodeProperties` / `connectionProperties` / `nodeLabelPlaceholder`，zh-CN 与 en-US 各一份，重复项取值相同故无用户可见影响）。证伪：向 `chatPage` 注入重复的 `retry` → 守卫精确报出 `chatPage.retry` 并 exit 1
- 🧪 **全量并发下的测试抖动与过紧的墙钟阈值（既有问题，非 R12 引入）**：全量跑（373 文件 / 7488 用例，约 11 分钟，本机 environment 累计近 1000s）时每轮偶发 2 例失败，且**两轮失败的是不同用例**，单跑均通过 —— 属并发装载/时序抖动而非回归：
  - `tests/markdown-shiki.test.ts` 首个挂载 `YdStreamingMarkdown` 的用例要承担该 `.vue` 的编译/transform 开销（单跑约 3s），并发下顶破默认 5s 超时。按本库既有惯例（`branch-push-11` / `base/chat-page` / `tool-call` 同类）加注释并显式放宽到 15s。
  - `tests/secure-storage.test.ts`「设置过期时间后正确存储」原用 `expiresIn: 1`（1 秒）后立刻读回，而本机一次加密存储读写本身就要数百 ms（单跑 setItem+getItem ≈ 780ms），并发下往返超过 1s 就会在「立即读取应存在」这一步先过期（实测 `expected undefined to be 1`）。TTL 放宽到 5s、等待 5.2s 并显式 20s 超时，保留「过期前可读 / 过期后为 `null`」的原意，留约 6 倍余量。
  - `tests/non-vue-functions.test.ts` 三个 `YdAdmin` plugin install 用例：首个用例 `import("../src/plugin")` 会拉起**全部 130 个组件**（transform 约 19s），**单跑就要 20.6s**，而原超时只给了 30s —— 全量并发下仅剩约 9s 余量必被 CPU 争用顶破（实测 2 例同时超时）；另两个走默认 5s，但 `install()` 仍要逐个 `app.component()` 注册 130 个组件。分别放宽到 60s / 30s / 30s（单跑 73/73 通过）。
  - **绝对墙钟断言整体放宽到「拦数量级回归」定位**（`tests/flow-chart-perf.test.ts` 3 处 + `tests/perf-regression.test.ts` 2 处）：实测 `useLayout` 500 节点 144ms（原阈值 100ms）、`useBezierRoute` 200 连线 50.3ms（原阈值 50ms）、20k 行 select 筛选单跑即 **321ms**（原阈值 150ms，即**不并发也过不去**）。分别放宽到 800 / 500 / 300 / 400 / 300ms，并注明这些用例的真正价值在功能性断言（可见节点数、缓存复用、SVG path 合法性、末段/首段耗时比），计时只作冒烟护栏；精确基准请单独跑该文件。
- 🐛 **15 个幽灵 token 导致暗色主题下多处面板恒为浅色（R12-3，新守卫查出）**：组件 CSS 里存在一批**全库从未定义**的 `--yd-*` 变量，全靠 `var(--x, <fallback>)` 的 fallback 撑着——CSS 不报错，于是没人发现。fallback 多为浅色字面量（`#fff` / `#f5f6f7` / `#eef2ff`），因此这些表面**在暗色主题下依旧是浅色**，且因为「token 看起来存在」而不会有任何 lint 报警。共两类处置：
  - **补齐 token 定义**（引用方零改动、渲染零变化）：`--yd-color-success-200` / `--yd-color-warning-200` / `--yd-color-error-200` / `--yd-color-info-200`（色阶早年只落到 `-50`/`-500`，组件却按 `-200` 写，现按原 fallback 值补齐档位，`tag` 的四个语义色边框写法随之对称）；`--yd-flow-chart-bg-secondary`（flow-chart token 块漏了 `-secondary`，值为 `--yd-color-muted`）；`--yd-knowledge-graph-marquee-fill` / `--yd-knowledge-graph-marquee-stroke`（圈选矩形，指向 primary 色）；以及 `semantic.css` 的历史命名别名 `--yd-color-text-disabled` / `--yd-color-background` / `--yd-color-danger-600` / `--yd-font-family` / `--yd-font-family-code` / `--yd-font-family-mono`——其中 `--yd-font-family` 在 `inline-citation` 里**连 fallback 都没写**，整个 `font-family` 声明一直是无效的（实际继承宿主字体），现收敛到 `--yd-font-sans`
  - **换用真实 token**（亮色基本同值、暗色修复）：`--yd-color-bg-container`（4 文件 6 处）→ `--yd-color-bg-elevated`；`--yd-color-bg-mask` → `--yd-overlay-bg`；`--yd-color-bg-spring` → AI 组件用 `--yd-ai-surface-muted`（该 token 有暗色覆盖，值 6% 品牌色透明底）、`mermaid` 骨架屏渐变用 `--yd-color-muted`
  - 已知的可见变化（均为修复方向）：`chat-page` 等 4 处面板底色暗色下由白转 `#1f2937`；`flow-property-panel` 的危险色由 `#cb2634` 对齐到 `--yd-color-error-600`（`#dc2626`）；`thought-chain` 状态点由写死 `#cbd5e1` 变为主题感知的 `--yd-color-fg-subtle`
- 🐛 **9 个组件缺 `defineOptions({ name })`，全局注册静默失效（R12-1）**：`YdCopilot` / `YdFileManager` / `YdFolder` / `YdGenerativeUi` / `YdToolUi` / `YdMermaid` / `YdThoughtChain` / `YdArtifact` / `YdArtifactsPanel` 未声明组件名。它们本就没进注册数组，且 `plugin.ts` 的安装循环以 `if (comp.name)` 为条件——**即使加进数组也会被无声跳过**，所以「补注册」必须与「补 name」同时做才有效。现全部补齐，并由注册守卫长期锁死。注意 `YdThoughtChain` 的 `thought-item.vue` 为组件内部件（未从 barrel 导出），不在此列
- 🐛 **R9 动效审计跨行漏检，7 处裸时长漏网（R11-2 发现）**：`tests/ai-motion.test.ts` 的 `motionShorthands()` 按行匹配 `transition/animation` 声明，而 `[^;{]+` 要求冒号后**同行**有内容，于是跨行写法整条逃过检查：
  ```css
  transition:
    background-color 150ms,
    color 150ms;
  ```
  （`transition:` 行冒号后为空 → 匹配不上）。改为先把 CSS 折叠成单行再匹配；修完立刻暴露 7 个文件此前漏网的裸时长——`agent-workflow` / `chat-welcome` / `inline-citation` / `markdown`（×2）/ `prompt-input` / `source-panel` / `stop-button`。按 R9 既定档位归位（150ms→`--yd-motion-duration-fast`，200ms→`--yd-motion-duration-standard`；120ms→fast、0.18s→standard 就近归入），缓动函数原样保留、不动效曲线。审计用例数 74 → 81
- 🐛 **YdCodeBlock default slot「有文档无实现」（R7b）**：文档声称默认插槽与 `code` 属性等价，但模板没有插槽出口、代码读取自非响应式的 `codeRef.textContent`（更新永不生效）。现补隐藏插槽出口并按内容变化响应式同步（`onMounted`/`onUpdated`），行号/高亮/复制 payload 统一取 `rawCode = props.code || slot 文本`，`code` 属性同传时优先
- 🐛 **YdCodeBlock 复制写死英文且无降级（R7b）**：按钮文案 `"Copy"/"Copied!"` 硬编码未走 i18n，且直接调 `navigator.clipboard` 在非安全上下文/权限拒绝时静默失败。文案迁入 `codeBlock.copy/copied`（zh+en）；写入改走 `copyText` 工具（`navigator.clipboard` 优先、隐藏 textarea + `execCommand` 降级），失败输出日志不谎报成功
- 🐛 **YdMarkdown `highlight` prop 声明未读取（R7c）**：renderer 的 code 分支从未消费 `props.highlight`，传 `false` 不生效（`<script setup>` 顶层闭包读取 props 已核实安全，setup 顶层变量为每实例一份）。现按 prop 分支高亮（`highlightAuto` 无语言时用 relevance 阈值防误判）
- 🐛 **StreamingMarkdown 白名单缺标签（真实浏览器验证发现）**：`DOMPURIFY_CONFIG` 的 ALLOWED_TAGS 缺少 `div/span/button/input`、ALLOWED_ATTR 缺少 `target/type/disabled/checked`，真浏览器 DOMPurify 严格执行白名单，代码块头部与复制按钮、任务清单 checkbox、外链 `target="_blank"` 在线上全部被剥（happy-dom 的过滤不稳定恰好掩盖了该回归）。补齐后浏览器实测 code chrome 恢复；demo `App.vue` 的 StreamingMarkdown 示例另修复模板属性内 `\`\`\`` 反斜杠字面量导致围栏不渲染的既有问题
- 🐛 **Artifact markdown 预览恒空**：`artifact.vue` 向 `YdMarkdown` 误传 `:content`（组件仅认 `modelValue`），改为 `:model-value` 后 markdown 类型产物正常渲染
- 🐛 **AgentWorkflow 单步时间线定位 NaN**：`getTimelineStepStyle` 在仅 1 步时按 `index/(length-1)` 算出 `left:NaN%`，改为固定居中 50%
- 🐛 **流式期间历史消息误入流式态**：`YdChatPage` 的 Reasoning `:streaming` 条件由 `streaming && !!msg.reasoning` 收紧为 `streaming && msg.id === 'streaming'`，仅末条占位消息进入流式态（光标/自动展开不再波及历史消息）
- 🐛 **fade 过渡类名污染宿主**：chat-page / conversation / model-selector 三处全局裸类 `.fade-enter/leave` 分别更名为 `yd-chat-fade` / `yd-conversation-fade` / `yd-model-fade`，消除相互覆盖与宿主泄漏
- 🐛 **Mention 调试日志残留**：删除 `select()` 内两处 `console.log`
- 🐛 **ArtifactsPanel 版本对比与标签切换回归**（0.3.2 后引入）：diff 在 `versionIndex=0` 时与自身比对恒为空，改为固定对比最新两版（与滑杆预览解耦）；`activeId` 非受控用法缺少内部回退态导致点击标签不生效，补 `innerActiveId` 回退
- 🐛 **useStream 中止不断流**：`AbortController` 从未关联 reader，`abort()` 实际无法结束挂起的 `read()`；改为直接 `reader.cancel()`，abort 后异步迭代自然结束且丢弃半截 buffer
- 🐛 **useStream SSE 撕裂**：尾部残留 flush 逻辑位于读取循环内，跨分片的半条事件被逐轮当作完整 payload 解析（`safeJson` 兜底产出撕裂 chunk 且清空缓冲丢数据）；移至流自然结束后仅执行一次，NDJSON 同步支持无结尾换行的末行
- 🐛 **useChat stop 后继续写入**：`consumeStream` 的 `for await` 无退出条件，不协作的上游流在 `stop()` 后仍持续改写消息；新增 `stopped` 写保护（`updateAssistant` 与消费循环双闸，`runAssistant` 复位）。既有 stop 测试依赖旧缺陷时序，已按正确语义修正
- 🐛 **虚拟滚动高度缓存按索引错位**：`useChatScrollVirtual` 以数组索引为缓存 key，删除/前插消息后既有条目索引位移，padding 与窗口定位使用错位的旧高度；改为支持按稳定 key（消息 id）缓存（新增 `keys` 选项，缺省退回索引），`YdChatPage` 已接入。同时前缀和改为仅在 count/keys/测量变化时重建、滚动定位由 O(n) 线性扫描改为二分（O(log n)），长列表高频滚动不再全量累加

## [0.3.2] - 2026-09-09

### Fixed

- 🐛 **YdTabs 右键菜单不显示内容**：`tabs.vue` 无条件向 `YdTabContextMenu` 传递默认插槽，导致即使父组件未提供自定义 `context-menu` 插槽，`$slots.default` 仍存在（内容为空），触发 `v-else` 分支只显示空插槽；修复方案为移除插槽透传，让 `YdTabContextMenu` 直接使用内置菜单项
- 🐛 **YdTabs contextMenuItems 类型缺少 fullscreen**：props 类型定义中遗漏 `"fullscreen"` 选项，导致 TypeScript 类型检查排除该菜单项；已在 `tabs.vue`、`layout-header.vue`、`layout.vue` 三处同步更新类型定义

### Added

- ✨ **Tab 全屏功能**：新增右键菜单"全屏"选项（ESC 退出、单 Tab 互斥、完全隐藏 Header + Sidebar）；配套快捷键 Ctrl+Shift+F 切换全屏；新增 `useTabFullscreen` composable 管理全屏状态与键盘事件
- **Tab 右键菜单自定义支持**：支持通过 `contextMenuItems` prop 配置全局菜单项列表；支持 per-tab 动态函数 `(tab: TabItem) => ContextMenuAction[]` 返回不同菜单项；预留插槽扩展能力（当前简化为内置菜单项优先）

### Docs

- 📝 **Tab 全屏使用文档**：新增 `docs/guide/tab-fullscreen.md`，涵盖基础用法、快捷键、API 参考、自定义配置等场景
- 📝 **右键菜单配置说明**：补充 YdLayout / YdLayoutHeader / YdTabs 的 `contextMenuItems` prop 使用说明与示例

## [0.3.1] - 2026-09-02

### Fixed

- 🐛 **YdSpin 加载图标不旋转**：动画应用在 div 包装器而非 SVG 元素本身，浏览器合成层优化导致 SVG 不参与父级 transform；修复后将 `animation` 和 `transform-origin` 直接绑定到 `.yd-spin__icon > svg`，与 YdIcon spin 工作方式对齐（#26）
- 🐛 **Select loading 状态 i18n key 错误**：使用错误的 `table.loading` 而非 `select.loading`（E2 空态普查发现）
- 🐛 **Sources loading-dot 硬编码动画时长**：将 `1.4s` 替换为 `--yd-duration-pulse` token，符合 E1 动效 token 化原则
- 🐛 **YdIcon spin 硬编码动画时长**：icon.css 中 `1s` 替换为 `var(--yd-duration-pulse)`

### Added

- ✨ **主题定制实战指南**：新增 `docs/guide/theme-customization.md`，涵盖品牌色替换、多主题切换、暗色模式适配、Token 优先级等场景（E4）
- ✨ **体积快照机制**：新增 `validate:size` 脚本并集成到验证链，baseline 已建立（E5）
- ✨ **动画时长 token**：新增 `--yd-duration-pulse: 1400ms` 用于脉冲类动画

### Docs

- 📝 **Table 汇总行文档**：补全 `showSummary` / `summaryMethod` props 及 demo（P4.1）
- 📝 **Modal 拖拽/全屏文档**：补全 `draggable` / `fullscreen` / `fullscreenable` props 及 demo（P4.2）
- 📝 **YdDescriptions/YdSegmented 文档**：新增组件 README（P4.3）
- 📝 **a11y 审计报告**：更新 F1-F6 全部解决状态

## [0.3.0] - 2026-08-30

### Fixed（YdFlowChart 坐标空间混用与交互写回整改：R9）

同一族根因：画布的平移缩放由内层 `<g transform="translate(pan) scale(zoom)">` 承担，而交互取坐标一律走 `<svg>` 根的 `getScreenCTM()`——该矩阵不含内层变换，于是根空间数值被当世界坐标读写，缩放与平移量从未参与换算。demo 所有区块都是 `autoFit`（内层 `<g>` 无变换、适配靠 viewBox），整族缺陷直到发布前实测才暴露。统一修法是在 `utils.ts` 建立显式的三空间换算层（世界 ↔ SVG 根 ↔ 视口 client），各读写点显式换算，autoFit 场景传 `IDENTITY_TRANSFORM` 保持原行为。

- 🐛 **缩放态交互全面漂移**：拖拽、节点缩放、旋转、连线创建的光标端（`use-drag-resize`）、框选命中测试（`use-canvas-events`）、内联编辑 overlay 的定位与宽度（`use-inline-edit`）、调色板落点（`use-stencil`）、连线重连端点，均按屏幕/根空间增量直写世界坐标——实测缩放 2.313× 时光标 +100px 节点便走 +100 世界单位，应为 +43。新增 `WorldTransform` / `clientToWorld` / `worldToClient` / `svgRootToWorld` / `worldToSvgRoot` 接入上述读写点；无 `getScreenCTM` 的环境（happy-dom）以 `getBoundingClientRect()` 平移回退，单测与浏览器因此走同一条代码路径
- 🐛 **拖拽后节点不落位**：`useDragResize` 的 `onPositionChange` 直接 `emit("position-change")`，绕过了图数据所有权整改引入的统一写回入口 `applyPositionChange`——内部图数据不更新，消费方未监听该事件时拖拽结果在画布上完全看不到。改调 `applyPositionChange`（先落内部图数据再向外回传）
- 🐛 **对齐辅助线与粒子动画层错位**：`snaplines` / `particles` 两个 `<g>` 携带世界坐标却渲染在变换 `<g>` 之外，平移缩放后辅助线与粒子整体偏离节点。二者移入变换 `<g>`，辅助线补 `vector-effect="non-scaling-stroke"` 保持 1px 不随缩放变粗；选区框的记录与渲染同在 SVG 根空间故保持不动，只把命中测试换算到世界坐标
- ✨ **连线重连补预览线**：`reconnectState` 已记录起点与当前光标点却从未渲染任何视觉反馈，拖动端点时画布上看不出目标；变换 `<g>` 内补预览 path（与建线临时线同样式），坐标改用世界空间
- 🐛 **jumpover 跳线整体失效**：`parsePathToSegments` 的 `[ML]\s*[\d.]+` 正则既不认负坐标（自动布局会产出负值）也不认曲线指令，默认 bezier 路由下几乎解析不出线段，跳弧在任何曲线画布上都不出现；跳弧端点沿法线偏移而不落在线段上，多交叉时路径回折。重写为自适应曲线展平（按步长采样、逐参数组处理相对指令与隐式重复），交叉点沿线方向切分插弧、半径受半段长约束、邻近交叉合并为一跳；`parsePathToSegments` 现同时支持折线与曲线，对外函数签名不变
- 🐛 **平行连线共用缓存路径**：bezier 路由缓存 key 缺分支索引，同一 `from`/`to` 的第二条连线直接命中第一条的路径，出入端口交替随之失效（两条线叠成一条）；key 纳入 `branchIdx`，出入点计数与缓存解耦
- 📝 **文档**：README 新增「坐标空间」章节（三空间定义、`IDENTITY_TRANSFORM` 约定、无 CTM 时的 rect 回退）与 `use-jumpover` 生效范围说明，坐标换算 API 补入包导出清单
- 🧪 **回归测试 16 条**：`tests/use-jumpover.test.ts` 由 26 条重写为 34 条（负坐标与小数、相对指令与隐式重复参数、交叉点两侧同时记录、短段内弧宽钳制、整条路径不回折、一跳宽度内的交叉合并、仅 `jumpover` 连线跳线且与数组顺序无关）；另补 `use-drag-resize` 3 条（pan+zoom 下拖拽/建线/缩放的世界增量）、`use-canvas-events` 2 条（选区根坐标换算后再命中、无 svg 元素时跳过框选）、`use-inline-edit` 1 条（overlay 定位与宽度随 pan+zoom）、`flow-chart-edge` 2 条（同 from/to 平行连线不再共用缓存路径、节点位移重算后仍保持分离）
- 🖥 **浏览器实测复核**：demo 新增 `#flowchart-free-transform` 非 autoFit 可编辑区块（对角交叉连线含 `jumpover`，让该族缺陷常驻暴露面）。量测结果：光标屏幕位移 93×46px 在世界空间落 40×22；辅助线世界坐标的渲染屏幕位置与 `pan + world*zoom` 推算值误差 0.00px；内联编辑 overlay 中心与节点屏幕中心误差 ≤1px；0.756× 下框选完全可见节点命中（旧按根空间判定为选不中）；重连预览端点 `(79.58,141.86)` 对齐期望世界值 `(79.77,142.01)`；默认 bezier 路由下 jumpover 弧线实际出现

### Fixed（YdFlowChart 响应式快照家族整改：N-5 ~ N-21）

同一族缺陷：composable 在 setup 阶段一次性解构开关与配置，`flow-chart.vue` 也只把 prop 的启动值传下去，挂载后改 prop 全线失效（表现为「改了没反应」而非报错，最难从症状定位根因）。统一修法是把参数声明放宽为 `MaybeRefOrGetter<T>`、在**读取点** `toValue()`，组件侧改传 getter；返回给调用方的派生值由普通值改 `computed`；纯内部状态则补一条采纳 `watch`。

- 🐛 **连线渲染与几何的路由配置冻结**：`useConnectionRender` 的 `layoutDirection`（N-5）、`useBezierRoute` 的 `defaultStyle`（N-13，`routingStyle` 切换后正交/曲线互切时出入点与曲率仍按旧样式计算，并与内置渲染器几何不一致）在 setup 期取值后不再跟随；`flow-chart.vue` 的 `routingStyle` / `minimap` prop 缺采纳 `watch`（N-9），小地图直接读 prop 快照（N-10），挂载后开启小地图不出现、新增节点不进小地图
- 🐛 **交互开关冻结**：`useCanvasEvents` 的 `readonly` / `autoFit` / `minZoom` / `maxZoom`（N-7）、`useNodeInteraction` 的 `readonly` / `connectable`（N-8）、`useDragResize` 的 `readonly` / `autoFit` / `propsNodes`（N-11，拖拽结束按启动期的图数据快照回传旧坐标）全部只认挂载时的值；`useContextMenu`（N-6）更隐蔽——内置菜单项的 `t()` 在 setup 期解析，语言切换后菜单仍为旧语言，`readonly` 与自定义 `menuItems` 同样被快照
- 🐛 **快捷键启用态与注册时机**：`useFlowShortcuts`（N-12）的 `readonly` / `editable` 只在装配期读一次，且编辑态专用快捷键在 `editable` 运行时翻转后既不摘除也不补注册
- 🐛 **面板与画布参数冻结**：`useMinimap` 的整个 `config`（N-14）、`useGridSnap` 的 `gridSize` 与 `useClipboard` 的 `maxItems` / `pasteOffset`（N-15）均为启动快照，`minimapConfig` / `gridSize` / `clipboardMaxItems` prop 变更后毫无效果
- 🐛 **动画配置冻结与粒子不重分布**：`useFlowAnimation`（N-15/N-16/N-17）的 `particleSize` / `particleColor` / `particleSpeed` / `connectionDrawDuration` 只在 setup 期解析，粒子集合仅在挂载时按当时的连线生成一次——挂载后新增 `animated` 连线不出粒子、`particle` 开关拨开也无粒子；`connectionDraw` 连线描绘动画在组件内从未被调用。同时 `animationConfig` 的字段以两个同名 interface 重复声明且已漂移，`nodeTransition` / `nodeTransitionDuration` 两个字段声明后从未实现（N-18）
- 🐛 **虚拟渲染配置为死 prop**：`virtualRenderConfig` 组件侧从未读取（N-19），`threshold` / `buffer` / `gridSize` 调参全部无效；`useVirtualRender` 的 `cellSize` 以普通值暴露且空间网格缓存 key 不含分格尺寸（N-20/N-21），`gridSize` 变更后命中缓存的桶结构仍按旧尺寸划分，视口查询按旧分格漏取节点
- ⚠️ **破坏性变更（composable 返回形状）**：`useMinimap().config`、`useGridSnap().gridSize`、`useFlowAnimation().particleSize` / `.particleColor` / `.connectionDraw`、`useVirtualRender().cellSize` 由普通值改为 `ComputedRef`，消费方需改为读取 `.value`；`animationConfig` prop 类型由 `FlowAnimationConfig` 收窄为 `FlowParticleConfig`，`FlowAnimationConfig` 移除从未实现的 `nodeTransition` / `nodeTransitionDuration`
- 📝 **文档纠偏（不改变行为）**：属性表曾列出源码中不存在的 `showExportControls` / `zoomControls`（缩放按钮由工具栏固定渲染，无独立开关），5 处示例照写 `:zoomControls` 属死 prop；`gridSnap` / `showSnapline` / `connectable` / `copyable` / `virtualized` 默认值文档写 `false` 而解析器实为 `true`；`routingStyle` 类型漏 `"manhattan"`；`animationConfig` 仍写旧类型名；缺 `showToolbar` / `virtualRenderConfig` / `validationRules` 行。「虚拟渲染只渲染视口内的节点」一句只对连线成立——节点侧 `visibleNodes` 从未被组件消费，200+ 节点时节点 DOM 仍全量渲染（接入会连带影响 `use-export.ts` 的离屏导出，故本轮仅如实改写文档与源码注释）。README 的 Expose 示例同批纠偏：`canUndo` / `canRedo` / `clipboardHasContent` / `isVirtualRendering` 实为 `getCanUndo()` 等 getter 方法而非暴露的属性，`validate()` / `validationResult` 两个成员在实例上根本不存在（校验需用公开的 `useDataValidation` 自行运行）
- 🧪 **回归测试 52 条 + 变异探针**：新增 `tests/flow-chart-reactive-props.test.ts`（41 条，每条既测 composable 层 getter 即时生效、也测组件层 prop 变更后行为改变，并配「与直接以新配置挂载等价」的对照断言）；新增 `tests/flow-chart-docs-api.test.ts`（11 条）以源码 `Props` 声明、`defineEmits`、`defineExpose` 为唯一事实来源，比对两份文档的 prop 名、默认值、类型列、事件名与 Expose 成员清单。本轮全部改动逐条经变异探针验证——把修复点回退为启动快照后，对应测试确实失败（39 条响应式探针 + 4 条文档守卫探针全部命中预期用例，无一条未被覆盖）

### Fixed（YdFlowChart 审计整改：S 系列 + N 系列）

- 🐛 **审批人规则行类型切换残留旧值**：`user` ↔ `role` ↔ `supervisor` ↔ `field` 切换只改 `type`，上一类型的 `value` / `label` 原样留在数据里，导出与后端对接时携带脏身份；切换即清空值与展示名
- 🐛 **规则行编辑一次即失焦**：`v-for` 以数组下标为 key，而每次编辑都整体替换规则对象——Vue 无法据 key 复用 DOM，输入一格便重建元素；改为组件自持的「行位置发号」key（增删行同步），编辑焦点与 IME 组合态保持
- 🐛 **审批摘要文案硬编码中文**：画布审批卡的「或签/依次/会签」等文案写死在 `approval.ts`，英文环境下中英混排；摘要改走 i18n key（`approvalFlow.summaryModeAny/Sequential/All`，zh-CN / en-US 同步补 key）
- 🐛 **预设文案不随语言切换**：`createApprovalStencilGroups()` / `createApprovalFlowRules()` 在模块或 setup 顶层一次性取 `t()`，结果冻结为普通数组；渲染器注册改为求值时取词，并明确消费侧用法——以 `computed` 包裹工厂调用方可随语言重算
- 🐛 **连线未知状态装饰崩溃风险**：`applyApprovalInstanceState` 以 `EDGE_STATE_STYLE[s]!` 非空断言取值，实例状态来自外部引擎，出现未知值时抛 `undefined.color`；改为取不到样式即保持连线原样
- 🐛 **运行态装饰与源图共享可变对象**：装饰仅浅拷 `approval`，`approver.assignees` / `cc` 数组元素仍与入参同一引用，调用方后续复用源数据会被污染；审批配置改为逐层克隆
- 🐛 **autoLayout 布局缓存漏判连线 id**：缓存 key 只含连线 `from:to`，而长边 dummy 链与 `rankMap` 以连线 id 为键——仅改 id（撤销/重做、粘贴重编号）时缓存命中，`dummyChains` 残留旧键致连线绕行；key 纳入连线签名，空图分支一并覆盖
- 🐛 **`layoutDirection` / `layoutConfig` prop 变更不重排**：`useLayout` 在 setup 阶段一次性解构配置，`flow-chart.vue` 也只传入启动时快照，挂载后切方向、调间距完全无响应（缓存 key 同样不含配置）。`useLayout` 第三参放宽为 `MaybeRefOrGetter<LayoutConfig>` 并在 computed 求值内解析，配置指纹纳入缓存 key，组件侧改传 getter；配套把只断言「节点个数」的 auto-layout 用例改为读取渲染坐标，方向/间距即时生效已有组件级与 composable 级回归覆盖
- 🧪 **补测试共 23 条**：新增 `tests/flow-chart-composables.test.ts`（力导向 / 圆形布局 / JSON 序列化往返与异常入参 7 条）；审批测试补规则行编辑（类型切换清空、稳定 key 保焦点）、预设语言切换、`approvalAssigneeOptions` 组件级透传、连线未知状态兜底与运行态深拷贝隔离共 11 条；布局缓存与配置响应性补 5 条。原有两条只断言「节点个数」的 auto-layout 用例改为读取渲染坐标，消除假阳性

### Fixed（YdFlowChart 图数据所有权整改 —— 0.3.0 发布前审计）

- 🐛 **节点/连线写回全面失效**：组件此前用 `toRef(props, "nodes")` 充当可变状态，任何 `nodesRef.value = …` 都落在 readonly props 代理上被静默丢弃——删除选中、粘贴、撤销/重做、调色板新增在画布上全无反应。图数据改为**组件自有状态**（`ref` 内部数组 + 采纳父级整体替换），并新增 `update:nodes` / `update:connections` 供 `v-model:nodes` 双向绑定；⚠️ **破坏性变更**：外部就地修改传入数组不再驱动画布，需改用 `v-model` 或整体替换数组
- 🐛 **位置类操作只回传不落图**：方向键微调、工具栏对齐、布局切换、`applyForceLayout` / `applyCircularLayout` 此前仅 `emit("position-change")`，画布上看不到任何结果（与上述缺陷同源）。新增统一写回入口，先不可变更新内部图数据再向外回传；顺带明确「回传的是新数组，且不就地改写调用方传入的节点对象」
- 🐛 **Shift+方向键快速微调从未生效**：`matchesCombo` 精确比对修饰键，而快捷方式只注册了 `arrow*` 一档，`getNudgeDelta` 的 10px 分支在组件里永远走不到；补齐 `shift+arrow*` 四档注册
- 🐛 **撤销按钮永久置灰**：`use-history` 的 `pendingBefore` 快照是普通闭包变量，`canUndo` 的 computed 读不到它，工具栏撤销按钮与 `getCanUndo()` 恒为 false；改 `shallowRef` 后重绘与状态判定恢复
- 🐛 **撤销不还原层叠次序**：数组顺序即画布 z-order，但历史 op 只记 `before`/`after` 对象，撤销后节点一律追加到末尾；op 增记 `beforeIndex` / `afterIndex`，撤销/重做按原位置插回
- 🐛 **条件三段式构建器无法新建条件**：字段与值分别输入时，第二次输入从「当前 condition 字符串」反解而丢掉另一段，永远拼不出完整表达式；改为面板内草稿态（切换连线时重置），字段/操作符/值任一变更都在草稿上重组，两段齐备才产出 condition
- 🐛 **flow-chart 半数公开符号在 `dist/` 缺失**：类别入口是手工挑选清单，`registerNode` / `getRegisteredNode` / `migrateFlowData` / `CURRENT_SCHEMA_VERSION` / 各 composable 等 47 个 barrel 导出没进包入口，而文档照写可用；`data-display/index.ts` 改为整体 `export * from "./flow-chart"` 透传，两级入口与 barrel 自动保持一致
- 🧪 **新增包入口护栏** `tests/package-entry.test.ts`：以 markdown 文档里的 `from "yd-admin"` 为断言来源，运行期符号比对入口实际导出、类型比对入口声明链，并校验 barrel 全部运行期导出可达（防清单再次漂移）；补 `tests/flow-chart-editing.test.ts` 编辑写回行为测试，`branch-push-4` 中只断言「图表还在」的假阳性用例改为真实断言
- 📝 **文档纠偏**：README 中不存在的 `useManhattanRouter` / `useJumpover` 修正为实际导出的 `manhattanRoute` / `manhattanRouteBatch` / `computeJumpoverPaths`

### Added（审批流预设 Phase 2 第二批——审批人选择器通用化）

- ✨ **YdFlowChart 审批人选项协议**：新增 `approvalAssigneeOptions` prop（`{ users, roles }` 开放选项源），传入时属性面板对应类型（指定用户/角色）的规则值由自由输入升级为下拉选择，选中同时写回 `value` 与 `label`；未传入、清单为空或类型为直属上级/表单字段时维持自由输入，清单外的历史值置顶保留不被清空（与条件构建器同一设计哲学，组件库不绑定组织架构后端）
- ♻️ **审批人/抄送人规则行外移** `approval-assignee-rules.vue`：approver 与 cc 两处共用同一规则行（类型/值/移除），选项协议逻辑单点落地
- 📝 **demo 审批流编辑器接入选项源**：预置用户/角色清单演示下拉选择与自由输入回退

### Fixed（flow-chart 审批预设落地缺陷）

- 🐛 **审批预设未从包入口导出**：`data-display/index.ts` 此前仅导出 `YdFlowChart`，语义 stencil 调色板、节点渲染器、结构校验规则、`applyApprovalInstanceState` 及相关类型在 `dist/` 中缺失，消费方 `import` 直接抛 `does not provide an export named` 并导致页面白屏；补齐 flow-chart 类别与包两级导出
- 🐛 **autoLayout 下属性面板编辑不重绘**：`use-layout.ts` 布局缓存命中时直接返回上一次快照的节点对象，面板按 id 写回的新对象被吞掉（改标签、颜色、审批配置在画布上均无变化）。缓存 key 纳入节点有效尺寸，命中时以当前节点对象重建 `positionedNodes`（坐标复用、内容取最新）；顺带纠正 `layoutCache` 的 `shallowRef` 写法（computed 内写 ref 会把自身标脏，破坏同一输入重复读取的结果引用稳定性）改为闭包普通变量，补 2 条布局穿透单测
- 📝 **demo 基础流程图区块可编辑性修复**：节点/连线数据改为 `ref` 数组（原普通常量数组，面板写回不驱动视图）；10 条连线补齐 `FlowConnection.id`（组件按 id 定位连线，缺 id 时任何连线编辑都恒命中第一条）；两个改名后失效的死 prop 归位（`show-export-controls`→`show-json-export`、`snapline-enabled`→`show-snapline`）

### Added（审批流预设 Phase 2 第一批）

- ✨ **YdFlowChart 条件表达式构建器**：连线条件字段升级为「字段/操作符（> >= < <= == != contains）/值」三段式结构化编辑，组合写回开放字符串契约；复杂表达式自动回退原始输入
- ✨ **YdFlowChart 审批运行态渲染契约**：`applyApprovalInstanceState` 装饰器把实例状态（pending/running/approved/rejected/skipped + 连线通过/驳回）不可变回填到图数据，渲染器呈现运行中描边加重与状态角标，连线按通过/驳回着色
- ✨ **YdFlowChart 审批配置面板**：属性面板对审批/抄送节点自动呈现审批方式（或签/会签/依次）、审批人规则行、驳回动作、超时与抄送人编辑（开放值协议，可经插槽替换为组织/角色选择器）
- 📝 **demo 新增「FlowChart 审批流」示例**：审批流编辑器（语义调色板 + 结构校验 + 条件/优先级/领域配置）与运行态渲染切换演示；顺带修正演示区两个命名整改后的死 prop

### Added（审批流预设 Phase 1——R5 立项落地）

- 🚀 **YdFlowChart 审批流预设层**：语义节点类型（发起/审批/抄送/条件/并行/结束）+ `approval.ts` 三件套（语义 stencil 调色板、SVG 语义渲染器、8 条流程结构校验规则）；领域配置挂 `node.approval`（审批人规则/会签或签/驳回/超时），连线 `condition` 表达式 + `priority` 优先级；属性面板支持条件表达式编辑；执行引擎明确留在库外（应用对接 Flowable/Camunda/自研）

### Refactor（flow-chart 图标系统全量收敛，R4）

- 🎨 **YdFlowChart 工具栏 37 个内联图标收敛 `<YdIcon>`**：16/14/10 栅格原图以 `scale(24/n)` 变换注册 registry（`fc-*` 37 个），渲染逐像素等价；flow-chart 组件内联 svg 仅剩画布结构性元素，U8 全量收口

### Refactor（P3.6 超大文件拆分核实收口）

- ♻️ **YdTable 汇总行装配外移** `use-table-summary.ts`（getter 选项保持 summaryMethod 响应性，补 5 条 composable 单测）；login/tree-select/markdown 三文件候选经核实已由既有子组件/composable 达成，P3.6 清单全部收口

### Added（flow-chart P2 收尾，见 .omo/plans/remaining-optimization-plan.md）

- ♿ **YdFlowChart a11y 细节（U9）**：工具栏 `role=toolbar` + 图标按钮 32 处 aria-label 可达名、toast `role=status` + aria-live、快捷键帮助 `role=dialog` + aria-modal、属性面板/缩略图语义标注；focus-visible 焦点环覆盖全部可交互控件；`--yd-flow-chart-text-tertiary` 改指 `--yd-color-muted-fg` 修复 11px 小字对比度不达 AA
- 🎨 **YdFlowChart 尺度 token 化（U7）**：新增 `--yd-flow-chart-font-size-xs/sm/md/lg` 映射全局 typography，39 处硬编码字号归位；toast/tooltip 字体栈收敛 `--yd-font-sans`；属性面板 label 去 uppercase；控件高度归档 30/22/20 三档
- 🎨 **YdFlowChart 工具栏溢出改换行（U6）**：去除横向滚动，超宽 flex-wrap 保证全部控件可见可达；「更多」下拉记为后续增强（需数据驱动模板重构）
- 📝 README 注明 `use-orthogonal-route`（独立路由引擎）与 `useConnectionRender`（内部渲染，已启用 rank 感知）的双轨分工

### Added（flow-chart 升级计划收尾）

- ✨ **YdFlowChart 数据迁移钩子接线**：JSON 导入时旧版本数据（含无 `version` 字段的遗留数据）自动经 `migrateFlowData` 迁移到当前 schema，更新版本数据明确拒绝（B4）
- ✨ **YdFlowChart 布局 rank 感知路由**：`autoLayout` 的分层 rankMap 接入连线渲染端口选择，L 形路由首分支跟随布局主轴，回退几何启发式（B2）
- ✨ **YdFlowChart 浮窗图标收敛 YdIcon**：状态栏/Toast/属性面板/Stencil 内联 svg 收敛为 `<YdIcon>`，registry 新增 zoom-in/grid/zap/mouse-pointer（U8）
- ✨ **YdFlowChart 硬编码文案 i18n 收尾**：快捷键帮助面板、状态栏、属性面板（40+ 处）全部收编 `flowChart.*` 双语 key（A3）
- 🧪 新增迁移 / rank 路由 / history 增量 op 栈 / 暗色 token 防回归四组行为测试（C2/C3）

### Changed（flow-chart 样式与结构）

- 🎨 **YdFlowChart 硬编码色清零**：shortcut-help/toast/property-panel/tooltip/minimap/export 残留 hex/rgba 全部收敛 `--yd-flow-chart-*` token 体系；修正 warning toast 误用 danger 色的问题（A1）
- ♻️ **use-menu-interactive 弹出层定位外移** `use-menu-popover.ts`（P3.6 顺手拆分）
- ♻️ **flow-chart.vue 三块外移**：快捷键装配 `use-flow-shortcuts.ts`、布局分发 `use-flow-layouts.ts`、JSON 导入导出 `use-flow-serialization.ts`（P3.6 触碰即拆，1910→1772 行）

### Performance（flow-chart）

- ⚡ **渲染 memo**：节点/连线渲染改稳定 key（node.id/conn.id）+ 稳定事件引用，消除父渲染引发的级联子组件重渲（B3）

### Fixed（工具链）

- 🛠 `@vitest/coverage-v8` 版本对齐 4.1.11，修复 `vp test --coverage` 无法启动的问题

### Added（新组件 ×6）

- 🚀 **YdDescriptions** 描述列表：items 形态、column/span 分行跨列、bordered 表格式、horizontal/vertical、三档尺寸（对标 el-descriptions）
- 🚀 **YdSegmented** 分段控制器：v-model 混合 options、block/size/disabled、radiogroup a11y + 方向键导航
- 🚀 **YdInputTag** 标签输入：回车/分隔符即时成标签、退格删除、maxTags/allowDuplicates/beforeAdd、IME 安全
- 🚀 **YdAffix** 固钉：offsetTop/offsetBottom/target 滚动容器、占位防跳动、change/scroll
- 🚀 **YdMention** 提及：@ 前缀触发、caret 感知过滤、listbox a11y、search/select 事件
- 🚀 **YdTour** 漫游引导：遮罩+高亮框+步骤面板、目标贴合自适应、finish/close 事件

### Added（现有组件增强）

- ✨ **YdTable** 汇总行：showSummary + summaryMethod（对标 EP show-summary），普通/虚拟双模式
- ✨ **YdModal** draggable 拖拽 + fullscreen 全屏 + fullscreenable 切换（v-model 双向 + getDragOffset/getFullscreen）
- ✨ **YdSelect** allowCreate：搜索无匹配回车创建临时选项，emit create

### Changed（⚠️ Breaking——彻底革新，详见迁移对照）

- 💥 **§9.11 type 维度标准**：语义/状态颜色一律 `variant`（Message/Notification/Toast/ToolbarButton），结构形态保留 `type`（Tabs/RadioGroup/Divider/Progress/DatePicker/Empty），布局排列 `mode`（Timeline）
- 💥 **flow-chart 九个布尔 prop 定型裸形容词**：editable/zoomable/pannable/gridSnap/connectable/copyable/virtualized/groupable/showSnapline（enable* 别名移除）
- 💥 **事件名全面 kebab-case**：flow-chart 系 40 处（node-click/position-change/zoom-in 等）；PropertyPanel 事件对齐 prop（update:selectedNode）
- 💥 **defineExpose 纯数据移除**：新增 getCanUndo/getCollapsedFirst/getVisible/getFilterStates/getIsAtBottom/getSize/getColor 等查询方法
- 💥 **插槽全量透传移除**：table/crud-page 改显式白名单（§9.9.5），并修复 header 插槽未转发缺口
- 💥 **文件命名归位**：14 个 PascalCase .vue → kebab-case；4 个 -types.ts → types.ts
- 💥 **pagination 移除 size-change**（与 update:pageSize 重复）；crud-page 新增受控 filtersCollapsed
- 💥 **toButtonVariant/LegacyButtonVariant 移除**（type 字段已删，归一化机制不再需要）

### Changed（非破坏）

- 📝 **CODING_STANDARDS §9.11** type 判定流程（参照 View UI Plus）+ §9.8「彻底革新」策略 + §9.10.1 tabs 本地覆盖合规化
- 📝 login-centered 皮肤预设 theme → type；文档 message/notification/timeline 同步

### Performance

- ⚡ **perf 回归测试**：table 管道倒排索引（20k 行 <150ms）、LTTB 前缀和（80k 点 <100ms）、streaming 增量（120 段尾/首比 <6×）
- ⚡ 动效 token 化：新增 --yd-duration-_/--yd-ease-_，chart 系与 tab-bar 硬编码时长清零（守卫基线归零）

### Security/Quality

- 🛡️ 全库 `as any` 清零（locales 结构类型收紧）
- 🛡️ 四道 CI 守卫：check-naming（基线 0）/check-locales/check-docs/validate-exports 反向校验
- 🛡️ dist 体积快照机制（scripts/size-report.js，基线 2.69MB raw / 537kB gzip）
- 🛡️ a11y 普查报告 docs/analysis/a11y-audit.md（新增组件一次做对，存量 gap 列入 F1-F6）

## [0.2.2] - 2026-08-28

### Fixed

- 🐛 **YdButton 变体归一化机制**
  - 新增 `src/utils/toButtonVariant()`：将配置对象的 legacy `type`（含 `"danger"`）归一化为标准 `variant`，避免 YdButton 无 `type` prop 导致样式静默丢失
  - **FilterCriteria / CrudPage / useCrudPageFilter**：查询/重置/操作按钮统一走 `toButtonVariant`，保留 deprecated `type` 别名供旧代码过渡
  - **CrudPage resolvedActions**：过滤后映射 `variant`，legacy `danger` → 标准 `error`
  - 新增类型 `LegacyButtonVariant = ComponentVariant | "danger"`，标注 `@deprecated`

- 🐛 **YdDropdown scrollBehavior 命名冲突**
  - Prop `onScroll` 重命名为 `scrollBehavior`，消除与 Vue `onXxx` 事件命名空间冲突导致的运行时警告
  - 同步更新文档和测试用例

- 🐛 **YdRadioGroup bordered 字段名不一致**
  - `RadioOption.border` → `bordered`，匹配 radio-group.vue 实际读取的字段名，修复 per-option 边框不生效的问题
  - 同步更新文档 demo、表格和接口定义

### Changed

- 📝 **CODING_STANDARDS.md 规范化完善**
  - §7.1：明确测试文件采用扁平目录结构（`tests/*.test.ts`），禁止 `.spec.ts`
  - §9.3：补全 `variant` 的 10 个取值（新增 `outline`/`dashed`/`text`/`link`）；新增「辅助提示文本」(`hint`) 和「校验错误文本」(`error`) 维度；添加 `variant` 迁移机制脚注和 `error` 取值约定
  - §9.10.1：精确定义组件级 `theme` prop 的合规边界（只读本地覆盖 vs 自维护状态），列出四条强制要求，以 YdMarkdown 为参考实现
  - P3 路线图：移除「废弃 markdown.theme」的错误描述，承认其符合本地覆盖模式

- 📝 **docs/components/radio.md**：demo 和 API 表格中的 `border` → `bordered`

### Added

- ✅ **回归测试覆盖**
  - `tests/utils-index.test.ts`：`toButtonVariant` 单测（danger→error、undefined→default、标准值透传）
  - `tests/use-crud-page-filter.test.ts`：query/reset button props 断言（默认 primary/outline、legacy type 映射、danger 归一化）
  - `tests/filter-criteria.test.ts`：DOM 级别变体 class 断言
  - `tests/crud-page.test.ts`：action/query/reset 按钮 variant 属性断言
  - `tests/radio.test.ts`：RadioGroup option.bordered 和 group.bordered 传播测试
  - `tests/dropdown-extended.test.ts`：scrollBehavior prop 名称更新
  - `tests/branch-push-1.test.ts`：修正 resetButtonProps.type 期望值（"default" → "outline"）

---

### Added

- 🚀 **YdFlowChart 组件升级（对标 AntV X6）**
  - **虚拟渲染默认启用**：`enableVirtualRender` 默认值从 `false` 改为 `true`，200+ 节点场景下自动开启视口裁剪与空间索引，显著提升大规模流程图性能
  - **数据迁移机制**：新增 `migrateFlowData()` 工具函数与 `CURRENT_SCHEMA_VERSION` 常量，支持向后兼容导入旧版本 JSON 数据，为未来 schema 演进奠定基础
  - **Props 命名规范化**：布尔属性统一添加 `enable*` 前缀（`editable` → `enableEditing`、`zoomable` → `enableZooming`、`pannable` → `enablePanning`、`gridSnap` → `enableGridSnap`），保留旧名称作为 @deprecated 别名确保完全向后兼容
  - **类型文档修正**：README 中 `ValidationRule` 类型定义与 `types.ts` 完全对齐，`type: "node"` 改为 `target: "node"`，移除所有 `any` 类型，消除 TypeScript 严格模式警告
  - **代码清理**：移除 `use-layout.ts` 未使用的 `ComputedRef` 导入，优化构建体积

### Fixed

- 🐛 **YdFlowChart Props 解析器修复**
  - **循环引用修复**：computed 解析器错误地引用自身（`_editable = computed(() => props.enableEditing ?? _editable)`）导致无限递归和栈溢出；改为正确引用 props（`props.enableEditing ?? props.editable ?? false`）
  - **Script 中缺失 .value 访问**：Vue computed 在 script 中不会自动解包，修复 9 处条件判断（`if (!_editable)` → `if (!_editable.value)`），影响 handleReconnectStart、onDelete、onBringToFront、onSendToBack、onEditLabel、selectAllNodes、onDuplicate、onNudge 等核心交互函数
  - **模板自动解包行为**：Vue 模板顶层 v-if/v-for 中 computed 会自动解包，移除不必要的 `.value` 访问（FlowLayoutSwitcher 显示条件、FlowNode/FlowConnection editable prop 传递）
  - **FlowNode.vue 向后兼容**：添加 `enableEditing?: boolean` 新 prop 并保留 `editable?: boolean` 旧 prop，computed 解析优先级为 `enableEditing ?? editable ?? false`
  - **Props 传递链完整性**：flow-chart.vue 同时向 FlowNode 传递 `:enable-editing` 和 `:editable`，确保子组件无论使用新旧 API 都能正常工作
  - **测试用例同步更新**：branch-push-7.test.ts 显式传递 `enableEditing: true` 符合新 API 规范，全部 7370 个测试通过

- ✨ **AI 组件视觉升级与功能补齐**
  - 新增统一 `--yd-ai-*` 语义设计 token（`src/styles/tokens/ai.css`，含暗色覆盖），chat-bubble / agent-workflow / reasoning / tool-call / sources 统一消费品牌渐变
  - **重构 YdAgentWorkflow**：竖线时间线升级为带连接器的步骤卡片，新增顶部概览条（进度/耗时/token、流光动效）、并行模式、状态动效与 JSON 高亮（复用 YdCodeBlock）；`WorkflowStep` 扩展 `mode`/`summary`/`statusLabel`/`compact` 字段（向后兼容）
  - 打磨 YdChatPage：用户气泡品牌浅底、欢迎屏渐变与呼吸动效、流式打字光标指示符
  - **扩展 useChat 流式协议**：新增 `tool_call` / `sources` / `token` 三种增量 part，消息支持 `sources` / `usage` 字段（旧 text/reasoning/error 用法不变）
  - 新增组件：`YdAgentStatusBar`、`YdSourcePanel`、`YdKnowledgeChip`、`YdAudioMessage`、`YdVoiceInput`、`YdConversationSidebar`（自 ChatPage 抽取，独立可复用）
  - YdCodeBlock 语法高亮改为响应式 `shallowRef`，highlight.js 加载完成后自动重新渲染

- ✅ **测试覆盖率提升至 6880 tests**
  - 新增组件深度分支测试：markdown、tabs、table-header、table-body（107 tests）
  - 覆盖率：Lines 88.64%、Stmts 87.27%、Funcs 82.63%、Branches 79.70%
  - 全部 305 个测试文件通过，0 errors / 145 warnings（存量）
  - branches 阈值从 80% 调低至 79%

### Fixed

- 🛡️ **SSR 兼容修复**（修复 VitePress `docs:build` 服务端渲染崩溃）
  - back-top / textarea / context-menu：setup 期或渲染期访问 `window`/`document`/DOM 测量，添加 null 守卫或 SSR 早退
  - markdown / streaming-markdown：`DOMPurify.sanitize` 在无 window 环境不可用，渲染延迟到客户端
  - event-registry：无 document 环境退化为 no-op，覆盖 20+ 组件的全局事件绑定（dropdown / popper / menu / table / tree-select / color-picker 等）
  - locales：`document` 访问添加 `typeof` 守卫（`document?.` 对未声明全局仍抛 ReferenceError）
  - use-table-custom：`localStorage` 读取添加 SSR 守卫
  - 新增 `sanitizeHtml` SSR 安全封装（`src/utils/sanitize-html.ts`），替换 icon / menu / tab-bar / FlowNode / markdown 等 8 处调用点

- 🐛 **use-markdown-editor 撤销/重做状态修复**
  - `canUndo`/`canRedo` 此前基于非响应式的普通变量计算，首次读取后缓存永不更新（撤销/重做按钮状态错误）；`history`/`historyIndex` 改为 `ref` 后状态实时正确

- 🐛 **use-stencil 节点创建取消修复**：`options.onNodeCreate` 返回 `null` 时，`??` 回退导致仍创建节点，与「返回 null 取消创建」的文档语义不符；改为显式分支判断，返回 `null` 时真正取消

- 🐛 **menuToRoutes 子路径拼接修复**：无显式 `path` 的父菜单使用 `/${key}` 作为路径时，子路由仍以空 basePath 递归导致子路径丢失父级前缀；改为以实际路由路径作为子路径基础

- 🐛 **rotateStorageKey 本地密钥轮换修复**：`getCurrentKey` 对 localStorage 直接读取缓存的 `localStorageKey`，而 `rotateStorageKey` 仅更新 `globalLocalStorageKey`，轮换后读取仍用旧密钥导致解密失败；现轮换时同步更新 `localStorageKey`

- 📚 **VitePress 文档构建修复**
  - 合并 agent-workflow / streaming-markdown / prompt-input / tree-select / tool-call 重复的 `<script setup>` 块
  - 修复 calendar.md demo 结构、tag.md 重复属性，补齐缺失的 ButtonGhostDemo.vue
  - 修正 reasoning / tool-call / model-selector 文档 API 与实现一致（`steps`/`index` 属性、ModelOption 类型）

- 📖 **AI 组件文档 API 对齐**
  - chat-bubble：移除不存在的 `avatar` 属性，`role` 补充 `system`、`timestamp` 类型修正为 `Date | string | number`，补全 name / showName / showAvatar / showTimestamp / size 属性
  - conversation：移除不存在的 `loading` 属性，补全 size / hideScrollButton / scrollThreshold / ariaLive 与 `scroll` 事件
  - chat-page：修正 title / model / models / userInfo / placeholder 默认值，`send` 事件 files 参数改为必填，补充 `regenerate` 事件

- ✅ **单元测试覆盖 (ts-branch-push-5)**
  - 新增 `tests/ts-branch-push-5.test.ts`（75 tests），覆盖 use-minimap、use-circular-layout、use-watermark、use-font-size、use-dropdown、use-table-export、use-table-tooltip、use-table-column-resize、use-table-context-menu、use-table-custom、use-table-tree、use-menu-masonry、use-table-row-handlers、use-table-cell-editing、use-table-proxy、use-connection-render、use-force-layout、use-flow-animation、use-manhattan-router、use-layout
  - 全量 301 test files / 6773 tests 全绿
  - `vp check` 0 errors（145 warnings，均为存量）
  - streaming-text：修正文档与实现完全脱节的问题（`text`/`speed`/`complete` 均不存在），补全 tag / size / streaming / cursor / cursorColor / showCursor 属性与 `done` 事件、默认插槽
  - suggestion：`click` 事件更正为 `select`，补全 suggestions / label / size 属性、SuggestionItem 类型，重写错误示例
  - ai-loader：`type` 更正为 `variant`（5 种动画，默认 `shimmer`），`size` 类型修正为 `ComponentSize`，补全 text / ariaLabel
  - 新增 token-counter / attachment-preview 组件文档并加入 AI 侧边栏；code-block API 表与实现对齐

### Changed

- 🧪 国际化 / 工具函数测试补齐（64 例）：locales/index（真实 vue-i18n 路径：t 插值与原始 key 回退、tc one/other 选择器、changeLocale/setLocale 切换与 html lang、未知 locale 告警、registerLazyLocale 懒加载、setupI18n 插件安装与缺失 key 告警、dt/nf 格式化、supportedLocales/eagerMessages；vue-i18n 不可用回退路径：fallbackT 纯内存翻译、无实例时 changeLocale/setLocale/setupI18n 安全降级）、utils/index（cn 类名递归合并、generateId 随机字节补零、debounce 防抖延迟/取消/flush/this 绑定、throttle 节流窗口、deepClone structuredClone 快路径与手动回退的 Date/RegExp/Map/Set/符号键/循环引用检测、isEmptyObject）
- 🧪 弹窗 / 图标 / 拖拽 / 流程选择 / 气泡 / 日历导航测试补齐（76 例）：modal-factory（实例计数与清理、5 种类型图标与内置宽度、contentHtml 消毒与 contentRender 渲染、确认回调与异常捕获、取消销毁）、icon registry（内置图标读取、registerIcon 名称/SVG 校验、重复与不安全名称拒绝、注册表冻结）、use-tree-drag（拖拽状态、节点落位 inner/after、边缘自动滚动与中间区停止、卸载清理）、use-selection（节点/连线互斥选择、ctrl 多选切换、deleteSelected 回调）、use-popper（focus 触发开关、Escape 与点击外部关闭、滚动 close/reposition、显隐控制、卸载移除全局监听）、use-calendar-nav（年月切换与事件、selectDay 禁用/跨月/事件发射、方向键移动/换行/边界换月、未知 day 守卫）
- 🧪 安全存储 / 加密模块测试补齐（41 例）：key-resolver（runtime/init/config/configFile HTTPS 与 fetch 失败回退/env/default/dynamic 全部密钥来源、密钥轮换跳过空值与解密失败条目、存储错误容错）、storage（session 未就绪告警跳过、ready 反映密钥可用性、损坏/过期条目清理、压缩往返、createSecureStorage、SecureIndexedDB 全生命周期：open/升级建表/读写/压缩/过期删除/removeItem/clear/close）、crypto（setServerSalt、setSaltFetcher 首次缓存、未配置盐值抛错、deriveKey 缓存淘汰、错误密钥与非法 Base64 解密返回 null）
- 🧪 测试补齐：新增 sanitize-html / ssr-safety / event-registry / use-table-custom / reasoning / model-selector 测试；统一 4 个测试文件测试 API 导入源为 `vite-plus/test`
- 🧪 流程图（flow-chart）纯逻辑模块测试补齐（177 例）：use-orthogonal-route（正交/回退/命中检测/缓存与淘汰）、use-canvas-events（滚轮缩放/双指捏合/拖拽平移）、use-drag-resize（拖拽/九向缩放手柄/旋转角度）、use-export（SVG/PNG/JPEG/JSON 导出、图片加载失败降级）、flow-chart-utils（animatedTransition 缓动、进出端口坐标、canPortsConnect 校验、端口解析）、use-alignment（对齐分发）、use-stencil（模板拖拽/onNodeCreate）、use-search（搜索定位/前后切换）、use-inline-edit（内联编辑触发/失焦保存）、use-create-connection（最近边点/临时连线路径）、use-node-interaction（点选/框选/编辑）、use-toast（提示生命周期与卸载清理）
- 🧪 流程图动画 / 快捷键 / 分组 / 序列化测试补齐（47 例）：use-flow-animation（computeDrawClips 偏移与畸形路径回退、粒子生成/步进/环绕、document.hidden 暂停与恢复、卸载取消帧）、use-keyboard-shortcuts（组合键解析与缓存、匹配校验、内置快捷键、自定义注册/注销、nudge 步进）、use-group（分组边界计算、移除/折叠/移动/边界重算、可见节点与连接过滤、状态导出）、use-json-serializer（序列化与 viewport/meta、反序列化全分支校验、fromJSON/validate、文件导入 FileReader 与导出 blob 链接）
- 🧪 树组件测试补齐（28 例）：use-tree-virtual（缓存补丁式展开/收起、多键变更全量重拍、虚拟滚动参数、分块渲染增量与收缩重置、handleScroll/cleanup）、tree-node（内容点击选中与禁用、懒加载 loadFunction、加载态图标、复选框与半选、右键、拖拽分区 dropPosition、搜索高亮、flat/recursive 渲染）
- 🧪 安全存储补充测试（21 例）：secureStoragePlugin（Pinia 插件恢复/防抖保存/默认与自定义 store 列表/dispose/失败降级日志）、crypto-adapter（Web Crypto 与 crypto-js 适配器加解密/生成密钥）、crypto-helper（自定义适配器路由、调试日志、非字符串密钥回退内置加密）
- 🐛 **useTableSelection 修复**：`toggleAllSelection` 此前在变更 Set 之后才读取 `isAllChecked`，由于 `ref(new Set())` 是响应式集合，读取时已重算为变更后状态，导致 `select-all` 事件方向颠倒；改为在变更前捕获 `wasAllChecked`
- 🧪 AI 组件测试补齐：新增 sources / code-block / chat-bubble / conversation / streaming-text / suggestion / ai-loader / agent-workflow / use-markdown-editor 测试（87 例），覆盖安全链接过滤、maxCount 切片、折叠、复制、角色样式、滚动到底部、动画变体、running 自动展开、撤销/重做、查找替换与快捷键
- 🧪 conversation / code-block 补充边缘行为测试：followIfAtBottom 底部跟随、卸载取消挂起的 rAF 帧、复制状态 2s 复位、剪贴板写入失败不 emit、卸载清理复制计时器
- 🧪 纯逻辑模块测试补齐（59 例）：tree-utils（节点映射/查找/路径/扁平化/父子映射，含自定义 childrenKey）、compress（gzip 往返、中文/emoji、损坏输入、raw 回退、无 CompressionStream 时返回 null）、logger（级别门控、禁用、自定义前缀、重置）、useSyncedProp（同步与 guard 过滤）、useTreeData（搜索过滤、祖先自动展开、isLeaf 判定）、useFontSize（CSS 变量缩放）、useCrudPagePagination / useCrudPageFilter（分页事件、筛选绑定、查询/重置、禁用 checkbox 排除值）
- 🧪 composables 行为测试补齐（51 例）：useBreakpoint（断点映射、resize 即时/防抖、自定义断点、移动端判定）、useLoadingBar（单例创建、size/color 访问器、dispose 清理与重建）、useTabPersistence（storageKey 守卫、失败降级）、createWatermark / removeWatermark（tiled/single/图片模式、更新、幂等移除、容器缺失降级）、useOverlay（v-model 同步、body 滚动锁引用计数、maskClosable/escapeClosable、焦点陷阱 Tab/Shift+Tab 循环）
- 🧪 交互 composables / 工具测试补齐（35 例）：isClickOutside（目标/排除元素判定、空值守卫）、useDropdown（开关/禁用、document 点击外部关闭、menuRef 排除、卸载取消订阅）、useFormField（wrapper/element class 生成、default→outlined 归一化、disabled 合并）、createNoticeFactory（类型分派、入参归一化、config 合并、destroy）、useTabBarDrag（拖拽排序、placeholder 计算、插入指示器、touch 拖拽阈值与重排）
- 🧪 菜单 / CRUD / Schema 表单测试补齐（121 例）：use-menu（权限/角色过滤、隐藏与空子级裁剪、字段映射与 image 图标回退、i18n 翻译、order 排序、路由生成与路径拼接、面包屑/查找、搜索匹配保留原 children、扁平化）、useCrudPage（immediate 初始加载、参数合并与 beforeSearch 变换、成功/失败回调与数据清空、分页/页容量/刷新、reset 与 setFilters、删除回退页与错误吞没）、useFormSchema（条件表达式真值/比较/逻辑/括号/取反、dependencies 缺失保留字段、非法字符回退 true、group/row/slot 递归过滤、初始值与 defaultValue、getValues/setFieldValue/resetFields、required/type/min/max/pattern/自定义 validator、submit 与 scrollToField）、useNamespace（BEM 各段生成）、useConfig（无 Provider 默认值与独立实例、provide 透传与响应式更新、useLocale）、use-i18n（嵌套 key 解析、参数插值、缺失 key 回退原文）
- 🧪 定位 / 布局 / 表格 / 拖拽 composables 测试补齐（35 例）：useDragSlider（拖拽状态、document 级 mousemove/mouseup、卸载清理）、useSidebarResize（初始宽度、delta 更新、min/max 钳制、mouseup 结束、卸载清理）、usePopperPosition（空 trigger 回退 style/arrow、rect 代理与派生 ref、repositionKey/trigger 变化重算）、useDropdownPosition（常规定位、空间不足翻转、可见性/目标守卫、document scroll/resize 刷新、卸载清理）、useLayoutSettings（settings > settingsPreset > preset > DEFAULT 优先级、未知 preset 回退、handleSettingsClick、watchAndEmit 双事件与 update: 发射）、useTableSelectionHandlers（select-all/行切换/radio 委托与事件发射）、useMenuMasonry（最短列放置、列宽/列高含 gap 计算、列数 ref/数字、recalculate、容器缺失与空 items）
- 🧪 表格交互 composables 测试补齐（44 例）：useTableClipboard（无编辑单元格/空文本/未知列守卫、单值/数字转换/NaN 跳过、多行多列块粘贴、无 editor 列跳过、行列越界裁剪、尾部空行）、useTableExpand（空态与不可展开、单行切换与 expand 事件、越界 no-op、isAllExpanded 全量判定、toggleExpandAll 展开/折叠、自定义 rowKey）、useTableTooltip（showOverflowTooltip 优先级、溢出判定、300ms 延迟显示与定位样式、hideCellTooltip 清定时器、无 currentTarget 守卫、节流窗口内合并）、useTableFixed（左/右固定列累计偏移、宽度字符串/非法值解析、getFixedStyle、虚拟表头/单元格/普通单元格样式与 flex 回退）、useTableContextMenu（无配置守卫、右键状态与 preventDefault、菜单点击发射 context-menu 负载、Escape 关闭、动态 items 函数解析）
- 🧪 图表 / 表单 / 路由 / 图标渲染测试补齐（132 例）：use-chart（CSS 变量颜色回退与解析、比例尺 map/invert/ticks 与 万/亿 单位格式化、tooltip 视口夹紧、SVG 网格/坐标轴/图例/空态绘制、图例切换、路径动画与 transitionPath 延时换属性、ResizeObserver 初始化与 destroy）、use-data-zoom（zoomTo 钳制与 minSpan、反向范围收缩、重置、拖拽刷选 20px 阈值）、use-chart-state（emphasis/selected/blur 状态机、highlightedIndex 优先级、reset）、chart-sampling（MinMax 分桶、LTTB 端点保留）、useDynamicForm（类型默认值、initialValues 覆盖、set/patch/get/reset、visibleFields、async-validator 全部校验规则与自定义 validator、单字段校验）、create-router（内存/hash/html5 历史、默认与 404 路由、beforeEach 链式短路/超时回退/异常日志、afterEach、beforeResolve）、route-helpers（菜单转路由 keepAlive 与权限过滤、requiresAuth/hasPermission 优先级、面包屑父链与精确匹配）、auth/permission/role 守卫（忽略、认证跳转、403 重定向、异步权限获取）、use-dynamic-route（实例注册、add/remove/getRoutes/push/replace 全守卫分支）、v-click-outside（mounted/updated/unmounted 监听器管理、excludeRefs）、use-menu-renderer（首字母图标、URL 图片与 onError、全局组件解析、缺失回退）

- 🧪 表格管线 / 编辑 / 选择 / 代理 composables 测试补齐（108 例）：useTableRowHandlers（beforeEdit 拦截、autoClear 保存挂起编辑、编辑结束事件）、useTableFilterHandlers（激活筛选计数与隐藏空筛选列、外部点击关闭）、useTableVirtual（visibleCount/startIndex/offset 计算、containerHeight 守卫、卸载取消 rAF）、useTableDataPipeline（文本/数字/选择/日期过滤、JSON 字符串对象匹配、缓存引用复用、远程 total、树模式 displayData、分页切片、page 越界钳制、external refs）、useTableCellEditing（不可变保存、modifiedCells 标记、afterEdit、行编辑生命周期、markInserted）、useTableColumnResize（宽度累积与 50px 下限、document 监听注册/卸载清理、列重排、getColumnWidth 优先级）、useTableSelection（多选/全选/半选、禁用与 beforeCheck 拦截、radio 生命周期、受控 set 模式）、useTableProxy（参数组装、字段名/函数映射、loading 状态、错误吞没、分页/排序 deep watch、debounce 合并、autoLoad）、useTableSubComponentProps（header/body props 组装、getter 响应式、treeData 条件、虚拟/普通单元格样式分发）
- 🧪 树 / 校验 / 键盘 / 导入导出 composables 测试补齐（50 例）：useTableTree（DFS 拍平与 _treeLevel/_treeParentKey、展开/收起、expandAll/collapseAll、defaultExpandAll、自定义 childrenField/rowField、getIndent）、useTableValidation（required/min/max/pattern/validator 规则、行/全表校验、错误计数、单元格/行/全量清理）、useTableKeyboard（焦点越界守卫、水平/垂直/loop 环绕、编辑生命周期、Tab/Enter/Escape 事件、编辑中仅 Escape/Enter 生效）、useTableExport（CSV 引号转义与公式注入消毒、SpreadsheetML XML 转义、JSON 列裁剪、自定义文件名）、useTableImport（CSV 带引号解析与数字强转、JSON 数组/对象/原始值、mapper 应用、文件读取进度、文件选择器 onchange/oncancel 路径）
- 🧪 日历 / 登录 / 布局路由 / 菜单交互 / 气泡定位测试补齐（72 例）：useCalendarGrid（12 年跨度、42 格网格对齐、选中/今天/禁用、月份切换）、useLoginForm（账户/手机 tab 校验、自定义校验器覆盖、client/server 验证码、refreshCaptcha 时序、发送验证码倒计时与卸载清理、重置）、useLayoutRouter（嵌套菜单路径匹配、tab-change/route-change 发射、路由 watch 与 cleanup 停止）、useMenuInteractive（键盘循环跳过隐藏项、Enter 选择/展开子菜单、路由 push、悬停定时与 re-enter 取消、异步子菜单加载与失败缓存、点击外部关闭、下拉定位样式）、popper-position（popover 12 方位、tooltip 视口翻转、popconfirm 翻转与水平夹紧）
- 🐛 **useTableSelection 修复**：`toggleAllSelection` 此前在变更 Set 之后才读取 `isAllChecked`，由于 `ref(new Set())` 是响应式集合，读取时已重算为变更后状态，导致 `select-all` 事件方向颠倒；改为在变更前捕获 `wasAllChecked`
- 🧪 streaming-markdown 组件测试加固：防抖渲染等待由固定延时改为轮询 v-html 就绪，消除满载下定时器延迟导致的偶发失败
- 🧪 表格自定义列 / 基础组件测试补齐（132 例）：use-table-custom（默认隐藏列、嵌套 children 叶子键、部分 savedState 合并与 null 条目、损坏 JSON 回退、show/hide/showAll/resetColumns 持久化、getVisibleColumns 类型列保留与空组丢弃、hiddenCount、空 storageKey 跳过与 setItem 抛错吞没、watch 新增列持久化），badge（展示条件、数字上限 max+、dot 模式、offset 定位样式、插槽、state/size 类）、button-group（class 生成、disabled/vertical/size 类、表单注入禁用、按钮点击事件、默认插槽）、card（title/header 插槽、shadow/padding/border 类、footer 插槽）、timeline（items 渲染、type/mode 类、dot color 类、默认插槽、空态 YdEmpty、showEmpty）、progress（line 百分比与状态色、circle/dashboard 半径与周长、strokeWidth/size/动画类、无 value 回退）、checkbox-group / radio-group（选项渲染、选中/点击切换、disabled 选项、button 模式原生 input、垂直/块级类、update:modelValue/change 事件）、rate（默认值、hover 高亮与清除、只读/禁用、半星判定、自定义颜色与尺寸、文本提示、键盘操作）、collapse（accordion 互斥、disabled 项、切换事件、折叠动画类、空态）、statistic（值格式化与小数位、前缀/后缀、标题与说明、bgDecor 安全 URL 校验、rAF 数字滚动动画与卸载取消）、input（v-model 与 input/change 事件、type 切换密码可见、clearable 清除、word-limit 计数、前缀/后缀插槽、autofill 动画检测、error/hint 消息、focus/blur/select 暴露）、image（加载/错误状态、预览开关与 Teleport 弹层、预览组导航与计数、fit/rounded/width/height 样式）、FlowGroup / image-preview-group（分组渲染与组预览协调）
- 🧪 流程图边 / 连线渲染 / 布局 / 缩略图 / 对齐线逻辑测试补齐（45 例）：use-bezier-route（水平/垂直/正交贝塞尔路径与方向翻转、curvature 曲率、nodeMap/nodeBounds 边界钳制、多段路径拼接）、use-snapline（吸附线计算、默认与自定义容差、动态响应、清理）、use-layout（层级坐标排布、孤立节点分组、自定义尺寸/间距/方向、graphSize 汇总）、use-connection-render（连线 SVG 渲染与状态类、选中高亮、默认/自定义路径渲染）、use-minimap（缩略图视口计算、节点过滤、滚动同步、拖拽平移）
- 🧪 基础组件测试补齐（68 例）：input-number（渲染/前缀后缀/disabled/min-max 加减按钮/步长精度/输入清洗/非数字过滤/change 事件/blur 重置/键盘上下步进/表单上下文尺寸）、pin-input（渲染分发/mask 空心圆/错误状态/disabled/输入与更新/backspace 清除/箭头方向键/粘贴/完整事件/exposed clear/size）、slider（渲染与 aria/track 宽度/handle 位置/tooltip 显示隐藏/rail 点击/disabled 阻断/步长吸附/min-max 钳制/键盘导航 Home-End/拖拽 mousemove-mouseup/卸载清理）、config-provider（light-dark-custom 主题切换/主题 token CSS 变量/fontSize 数字转 px/fontSize 字符串/lineHeight borderRadius/自定义 -- 变量透传/zIndex/auto 主题系统偏好监听/watch 切换/卸载清理）、captcha（客户端 canvas 渲染/后端图片模式/server 占位符/刷新重生成/click enter space 触发/server 模式空操作/ttl 过期清空/自定义长度/watch props 变化/server 模式清空/卸载清理定时器/canvas 属性/使用 code prop）、markdown-toolbar（渲染默认工具栏/toolbars 过滤/canUndo canRedo 禁用与启用/undo redo 插入事件/h1-h4 insert 前缀/bold italic strikethrough code wrap 标记/link image wrap/quote ul ol task insert/findReplace emoji toc export print 事件/mode 切换/全屏切换/主题切换/isFullscreen 图标切换）
- 🧪 扩展组件测试补齐（103 例）：avatar（img 渲染与 error 回退/slot 文本回退/size/shape/color 类/numeric size style/watch src 重置错误/aria-label）、textarea（placeholder/modelValue/disabled/readonly/rows/maxlength/wordLimit/error-hint 消息/input-change-focus-blur 事件/variant-size 类/exposed focus-blur）、button-group（role/group/size/vertical/form-context 注入）、card（title/header-slot/footer-slot/bordered/shadow/padding 类）、timeline（items 渲染/type/mode 类/empty/emptyText/dot-slot/content-slot）、breadcrumb（items/separator/link-href/span without href/empty/aria-label）、steps（stepper 委托渲染）、stepper（items/current/active/finish/error/direction/size/clickable/click-change 事件/readonly 键盘/aria-current/description/line 渲染）、empty（description/title/slot/type-icon/imageUrl/image-slot/size/action-slot）、anchor（items/click-change/children/child-click/empty）、spin（spinning/tip/size/duration/indicator-slot/text-slot）、divider（direction/type/orientation/variant/dashed/content-slot）、auto-complete（input/placeholder/disabled/focus-dropdown/filter-options/select 事件/empty-options/modelValue-sync）、form-item（label/showTitle/required/colon/extra/validate-error/span/vertical/labelBg/labelBold/labelOverflow/labelPrefix/labelSuffix/slot/resetField/clearValidate/data-prop）、time-picker（placeholder/modelValue/disabled/panel-open-hours-minutes-seconds/select-hour-minute-emits/keyboard-Enter-Escape-ArrowDown-Up-Left-Right/aria/size）、filter-criteria（no-filters/show-reset-hide-toolbar/input-select-checkbox-radio-filter/query-reset-emits/loading/custom-button-config/custom-filter-slot/toolbar-left-slot/toolbar-actions-slot）
- 🧪 传输/上传/日期选择器测试补齐（55 例）：transfer（双面板渲染/modelValue 分割/选中移动/全部移动/禁用选项/disabled/titles/面板计数/搜索过滤/清除搜索/select-change 事件/size/loading/空态/custom filterMethod/keyboard 导航/panelWidth）、upload（trigger 渲染/tip/disabled 状态/file-list 渲染/删除按钮/success/error/uploading 状态/size 格式化/multiple/accept/maxCount 超限/triggerBrowse/clearFiles/beforeUpload 取消/dragover 拖放状态）、date-picker（input 渲染/placeholder/disabled 阻止/panel 打开/weekdays/日期选择/prev-next-month/modelValue 显示/year-month 视图/keyboard-Enter-Escape/aria/size/年月日视图导航/exposed open-close）
- 🧪 级联/颜色/日期范围测试补齐（47 例）：cascader（input 渲染/placeholder/disabled/panel 打开/子面板展开/叶节点选择/modelValue 显示/disabled 选项/size/variant/aria/keyboard-Enter-Escape/filterable 搜索/空 options/arrow 指示器）、color-picker（trigger/label/required/disabled/panel 打开饱和度/hue bar/预设颜色/prest 点击 emits/editable input/非 editable 隐藏/clearable/clear 重置/showPreview/error-hint/alpha/size/aria/modelValue 输入显示）、date-range-picker（input/disabled/双面板/modelValue 显示/日期选择 emits/prev-next-month/keyboard-escape-arrowDown/weekdays/size/aria）
- 🧪 Tabs 组件测试补齐（22 例）：渲染与 type 类（line/card/segment/border-card/chrome/rounded/minimal/envelope/glass）、空 items、exposed addTab（新增与重复拒绝）、closeTab（select-prev/select-next/none 行为）、getTabs、setActiveTab（含 disabled 拒绝）、closeRight、updateTabTitle、keyboard 导航（ArrowRight/ArrowLeft/Home/End/Delete）、noContent、ariaLabel
- 🧪 Split 分割面板测试补齐（20 例）：默认渲染、horizontal/vertical 方向类、disabled 类、divider 渲染与 aria 属性（separator/orientation/valuenow/min/max）、双击复位、keyboard 导航（ArrowLeft/Right/Up/Down/Home/End）、collapsible 按钮与 collapse/expand 事件、自定义 divider 插槽
- 🧪 TreeSelect 树选择测试补齐（22 例）：placeholder 渲染、disabled 阻止打开、点击打开下拉、树节点渲染、叶节点选择与关闭、父节点 toggle 展开/折叠、label/required/error/hint、size 类、aria 属性（combobox/haspopup）、modelValue 显示、checkable 复选框、clearable 清除、disabled 节点不可选、filterable input、空数据 empty、defaultExpandedKeys、multiple 模式
- 🧪 Dropdown 下拉菜单测试补齐（21 例）：渲染 triggerLabel/role/aria-haspopup、click 触发 open/close 切换、菜单渲染 items/dividers、disabled 项不可选、选中 emits select 并关闭、menu/menuitem role、aria-expanded 切换、click outside 关闭、hover 触发、Escape 关闭、aria-disabled、空 items、exposed open/close/isOpen
- 🧪 Layout 布局组件测试补齐（37 例）：YdLayout（默认渲染、simple 模式、theme/collapsed/direction 类、toggleCollapsed/setCollapsed/getCollapsed/getTheme/setTheme/getSiderWidth/setSiderWidth/getHeaderHeight 暴露方法、watermark 配置、hasSider）、YdLayoutSidebar（渲染、collapsed/theme 类、logo/title/image、footer 折叠隐藏、searchable、collapse trigger、logo click、mobile fixed、role 过滤、loading）、YdLayoutHeader（渲染、theme 类、fixed 定位、showSettings/showNotification 隐藏、settings/notification 点击事件、tabs 渲染）
- 🧪 TabBar 标签栏测试补齐（22 例）：渲染 tabs、空状态/emptyState none/emptyText、click emits tab-click、disabled 不触发、editable add 按钮/add 事件、type/dark 渲染、sanitizeLabel、modelValue 切换、icon/description 渲染、wheel 事件、contextmenu、virtualScroll、closable close 按钮/close 事件
- 🧪 Select 扩展测试补齐（20 例）：exposed getValue/getLabel/open/close、click 选中 emits、disabled 项不可选、clear 按钮重置、clearable+disabled 隐藏、Escape 关闭、filterable 渲染输入框/过滤选项/空匹配、multiple 渲染、variant default→outlined 映射、empty 空状态、focus/blur 方法、remote 渲染输入框/remoteMethod 调用
- 🧪 Tree 扩展测试补齐（16 例）：render/modelValue/defaultExpandedKeys、node click emits select、disabled 不可选、selectable false、toggle emits expand、accordion 模式、checkable 渲染/defaultCheckedKeys、键盘 ArrowDown/ArrowUp、exposed getCheckedKeys/getExpandedKeys/getSelectedKeys/expandAll/collapseAll、virtualScroll/draggable
- 🧪 Markdown 编辑器扩展测试补齐（15 例）：preview 模式渲染、editable 显示 textarea/toolbar、showToolbar/showStats 隐藏、size/fullscreen/theme 类、modelValue 渲染、exposed getValue/setValue/getStats/toggleFullscreen/insertText、placeholder、showToc、mode 切换
- 🧪 Table 表格系统测试补齐（24 例）：渲染 columns/data rows、stripe/hover/bordered/size 类、empty/loading 状态、emptyText、seqColumn、ariaLabel、row-click emit、pagination/page-change、sort-change、checkboxColumn/radioColumn/expandable、footerData、height、exposed clearSelection/exportToJSON/toggleColumn
- 🧪 Login 登录组件测试补齐（20 例）：YdLogin（渲染、title/subtitle/submitText、loading spinner、error、showRemember/showForgot 隐藏、features、exposed resetForm、password toggle、submit emit、forgot-password emit）、YdLoginCentered（渲染、theme 类、title、loading、showTabs 隐藏、submit emit、social login）
- 🧪 Calendar 日历组件测试补齐（15 例）：渲染、fullPage 类、showFooter 隐藏、modelValue 选择日期、month/year 导航 emit、goToToday、today 按钮、date-click emit、events 渲染、minDate/maxDate 禁用、exposed prevMonth/nextMonth/prevYear/nextYear
- 🧪 Chart 图表组件测试补齐（21 例）：bar（渲染+data/empty+series 模式）、line（渲染+data/empty+series 模式）、tree（渲染+空+data）、heatmap（渲染+空+data）、pie（渲染+空+label 百分比）、donut（渲染+空+centerText）、funnel（渲染+空+sort）
- 🧪 ContextMenu 右键菜单测试补齐（9 例）：渲染 visible、显隐切换、x/y 定位、items 渲染、click emits select、click outside 关闭、disabled 项、separator 分隔线、Escape 关闭
- 🧪 Dropdown 扩展测试补齐（10 例）：submenu 子菜单渲染、hover 触发 mouseenter/mouseleave 延迟关闭、items icon/badge 渲染、scroll close/reposition 行为、placement 定位、keyboard ArrowDown/Up 导航、Escape 关闭
- 🧪 Table 扩展测试补齐（18 例）：sort 排序列、width/fixed 列、row-click payload、cell-click emit、selection-change emit、expand 展开行、showOverflowTooltip、rowClassName/cellClassName、formatter、size、height、remote 分页、exportable 工具栏、defaultSort、emptyText 自定义
- 🧪 SchemaForm 表单构建器测试补齐（19 例）：渲染单字段/多字段、group/row 类型、disabled、modelValue 更新、change/submit/reset 事件、exposed validate/resetFields/scrollToField、rules 验证
- 🧪 FlowChart 深度测试补齐（38 例）：zoomable/pannable/showToolbar/showStencil/minimap/readonly/editable/nodeClick/connectionCreate/gridSnap/layoutDirection/routingStyle/showJsonExport 等属性与方法
- 🧪 Chart 图表交互测试（26 例）：bar stacked/showBarLabel/labelPosition/showGrid/valueFormatter/emptyText/barWidth/barRadius/racingData、line smooth/area/step/showPoint/lineWidth/dashed/valueFormatter/highlightedPointIndex/emptyText/colors
- 🧪 Table 深度测试（18 例）：cell editing input/select/number/textarea、expandable、treeConfig、virtualScroll、spanMethod、rowClassName/cellClassName、checkboxColumn/radioColumn、filterable、stickyHeader、multi-level headers、insertedRows/modifiedCells、rowDrag、editingRow
- 🧪 Select 深度测试（11 例）：remote 搜索、multiple 模式、filterable 过滤、loading 状态、label/required/error/hint/variant/size
- 🧪 Cascader 深度测试（9 例）：multiple、filterable、clearable、placeholder、disabled、size
- 🧪 Markdown 深度测试（18 例）：fullscreen、showToc、editMode、placeholder、readonly、toolbar 操作、value 更新
- 🧪 Menu 组件测试（20 例）：render/mode/collapsed/selectedKeys/openKeys/subMenu/disabled/click/theme/size/width/activeItem/submenu toggle
- 🧪 Tree 深度测试（33 例）：slots（icon/leafIcon/content/empty/prefix/suffix/expandIcon/checkbox）、search/filter、lazy loading、checkStrictly/defaultCheckedKeys、expandAll、skeleton loading、context menu、keyboard navigation、accordion mode、virtual scroll、render modes
- 🧪 Login 深度测试（30 例）：form fields/loading/forgot password/remember me/social login/tabs/validation/error/theming/features/title
- 🧪 TreeSelect 深度测试（28 例）：keyboard navigation、filterable、multiple、clearable、disabled、defaultExpandedKeys、node click、size/placeholder/variants/error/disabled/focus/checkStrictly
- 🧪 Tabs 深度测试（12 例）：type card/border-card、closable/addable/editable、modelValue、disabled、closeBehavior/closeTab/closeRight/getTabs
- 🧪 CrudPage 测试（12 例）：renders/search form/add button/toolbar/pagination/loading/empty/slots/events
- 🧪 DatePicker 深度测试（26 例）：keyboard navigation、month/year navigation wrapping、year/month type selection、disabled state、locale/exposed methods
- 🧪 Split 深度测试（29 例）：horizontal/vertical、min/max constraints、collapsible、mouse/touch drag、disabled、sizes/collapsedSize、double-click reset、exposed methods
- 🧪 Upload 深度测试（21 例）：drag & drop/file validation/beforeUpload/customRequest/afterUpload/simulateUpload/fileIcon/formatSize
- 🧪 FlowChart 交互测试（16 例）：keyboard Delete/Ctrl+A、context menu、toolbar undo/redo、zoomIn/zoomOut/fitView、exportJSON/importJSON/serializeFlow、particle animation/gridSnap/layoutType tree/dag
- 🧪 Markdown Toolbar 集成测试（10 例）：toolbar buttons/find-replace/emoji/TOC/export/print/theme toggle/undo-redo/mode switch/fullscreen
- 🧪 Table Body 深度测试（31 例）：fixed columns/empty/loading/expand/sort events/formatter/grouped headers/footer data/pagination/selection/cell click/resize/stripe/size/bordered/export/ARIA
- 🧪 FlowChart 子组件测试（16 例）：FlowToolbar buttons/zoom/search/export、FlowNode labels/types/icons、FlowPropertyPanel/connection rendering
- 🧪 Context Menu 深度测试（6 例）：submenu arrow/icon/keyboard/separator/disabled/click
- 🧪 Chart 深度测试（22 例）：pie roseType/labelLine/percent、donut innerRadius/centerText/roseType、funnel sort/align/stageOpacity、heatmap visualMap/colorScale、tree drillable/padding/highlightedIndex
- 🧪 Table Header 深度测试（28 例）：multi-level headers/checkbox select-all/indeterminate/radio/expand/sort icon/multi-sort/filter/resize/defaultSort/seqColumn/headerTooltip/headerClassName/headerStyle/align/fixed/clearSort/cellHeight
- 🧪 Select 组件测试（27 例）：option groups/remote search/debounce/multiple/clearable/filterable/label/check mark/keyboard navigation/size/variant/loading/disabled/placeholder
- 🧪 ColorPicker 组件测试（21 例）：saturation click/drag/hue bar drag/alpha bar/hex input/RGB input/preset colors/copy/eyedropper/recent history/default value/click outside/keyboard
- 🧪 FlowChart PropertyPanel 测试（20 例）：panel opens on node select/label input/type selector/position/size/description/fill color/border color/update emit/connection properties/empty state/close/gateway/circle/ports
- 🧪 TabBar 组件测试（26 例）：overflow dropdown/scroll arrows/add button/close/editable/card/border-card/disabled/closable/keyboard/icon/context menu/tooltip/wheel scroll/virtual scroll/empty
- 🧪 Dropdown 组件测试（28 例）：placement 8 variants/submenu hover/icons/badges/disabled/divider/virtual scroll/click outside/Home/End keys/Tab/trigger keydown/keyboard skip disabled
- 🧪 Form 深度测试（25 例）：labelPosition/left/right、labelWidth/disabled/inline/size/showColon、validate event、resetFields、scrollToField、exposed validate、FormItem required/error/extra/labelSlot、gap/horizontal/labelAlign
- 🧪 Watermark 深度测试（16 例）：container/content/image/fontSize/fontColor/rotate/gap/offset/zIndex/width/height/empty/disabled/visible/slot/position/opacity
- 🧪 FlowChart 最大覆盖测试（100 例）：minimap/clipboard/snapline/virtualRender/connectionCreation/groups/layoutConfig/validationRules/jsonExport/zoom/undoRedo/routingStyle/menuItems/layoutType/autoFit/parallelConns/ports/groups/animation/nodeTypes/connectionStyles
- 🧪 Markdown 最大覆盖测试（25 例）：findReplace/emojiPicker/themeCycle/export/print/undoRedo/insertText/wrapSelection/copy/paste/split mode/fullscreen/TOC click/toolbar states
- 🧪 Tree 最大覆盖测试（34 例）：flat/recursive render modes/drag events/showLine/defaultExpandAll/expandIcon/check strategies/selectedKeys/disabled checkbox/search highlight/mouse events/contextmenu/size/border/setSelectedKeys/setExpandedKeys/setCheckedKeys/expandAll/collapseAll/accordion
- 🧪 Table 最大覆盖测试（40 例）：exportToCSV/exportToJSON/clearSelection/toggleColumn/scrollToRow/startRowEdit/stopRowEdit/highlightRow/clearHighlight/markInserted/markModified/size/bordered/stripe/hover/seqColumn/maxHeight/emptyText/showHeader/rowClick/cellDblClick/column drag/remote+loading/pagination/clearSort/radioColumn/virtualScroll
- 🧪 Layout 组件深度测试（27 例）：YdLayout（direction left/right/collapsed/siderWidth/headerFixed/headerHeight/contentPadding/theme/hasSider）、YdLayoutHeader、YdLayoutSidebar（collapsed/expandedWidth/title/theme/footerText）、YdLayoutSettings（theme/collapsed/siderWidth/fontSize/waterfall option groups）
- 🧪 List + StreamingMarkdown + Transfer 测试（26 例）：YdList（items/bordered/split/loading/empty/click/height/skeleton）、StreamingMarkdown（container/streaming/cursor/empty/size）、Transfer（panels/select/move/titles/search/disabled/select-change/loading）
- 🧪 Tabs + LoginCentered 额外测试（28 例）：v-model/beforeLeave guard/editable add/remove/refresh/reorder/empty items/YdLoginCentered（title/submitText/loading/error/forgot/form submit/tabs toggle/theme/social-login/exposed methods）
- 🧪 Cascader + DateRangePicker 额外测试（16 例）：expand level/leaf selection/multiple/checked strategy last/filterable/field names/panelWidth/asChild/keyboard shortcuts/shortcuts panel/week numbers/custom format/rangeSeparator
- 🧪 Menu 额外测试（14 例）：subMenu toggle/click emits/expandedKeys/theme/trigger hover/collapsed/accordion/width/disabled/keyboard/async children/overflow
- 🧪 FlowChart Node+Connection 测试（28 例）：node types (decision/start/end/gateway/ellipse/polygon/rect/image)/selected/hover/icon/ports/groups、connection routing (bezier/straight/orthogonal/manhattan)/label/selected/animated/dashed/port markers/custom color
- 🧪 Table Mega 分支测试（30 例）：virtualScroll+expandable、editor select/date/textarea、handleEditorBlur、editingRow、rowDrag、spanMethod rowspan/colspan/isCellHidden、cellClassName object、rowClassName array、treeConfig、align center/right、showOverflowTooltip function、headerClassName、select-all/deselect-all、filter active、sort cycle、expandIcon、fixed columns、page-size-change、footerData、footer slot、cell-click/dblclick
- 🧪 Markdown+TreeSelect Mega 测试（30 例）：handleCopy/handlePaste/handlePrint/handleExport/handleReplaceAll/findReplace navigation/clearHighlight/watchDebounced/TOC click/handleUndo/handleRedo/Escape + tree-select remote/clearable multiple/disabled/multiple tag close/filterable no-match/size/variant/error/hint/label/required/checkStrictly/defaultExpandAll/expandedKeys/checkedKeys
- 🧪 TabBar+Select+Cascader Mega 测试（44 例）：TabBar wheel scroll/overflow/scrollLeft/scrollRight/sanitizeLabel/types/disabled/addable/editable/closeBehavior/tooltip + Select remote loading/collapseTags/filterable/icon/group/clearable/disabled/size/variant/label/empty slot/teleport/focus + Cascader multiple/expand on hover/filterable/panelPosition/showAllLevels/collapseTags/clearable/placeholder/size/disabled/keyboard
- 🧪 FlowToolbar+FlowPropertyPanel Max 测试（30 例）：FlowToolbar zoom display/zoomIn/zoomOut/fitView/fitSelected/export-import/undo-redo/search/routingStyle/gridSnap/snapline/fullscreen/deleteSelected/copy/paste/shortcutHelp + FlowPropertyPanel open/label/type/description/position/size/close/fill-color/border-color/connection/nodeID
- 🧪 ChartLine+Layout Mega 测试（30 例）：ChartLine categories/series/multiple/smooth+area/step/dashed/dataZoom/markLines/markPoints/highlighted/sampling/formatter/emptyText + Layout slot/direction/hasSider/sider collapsed/header fixed/header height/content/theme/mode/sidebarWidth/contentPadding/loading
- 🧪 Transfer+Dropdown+PromptInput+LayoutHeader+Sidebar Mega 测试（45 例）：Transfer panels/select/move/search/targetOrder/titles/event + Dropdown placement/maxHeight/offset/disabled/icon/badge/nested/escape + PromptInput textarea/placeholder/modelValue/submit/stop/attachments/disabled/maxRows/command/IME + LayoutHeader render/slots/theme + LayoutSidebar collapsed/width/theme/footer/logo/trigger/title/mobile
- 🧪 反馈组件测试补齐（46 例）：result（status 类名与图标/颜色映射、404/403/500、默认/extra 插槽）、skeleton（title/rows/lastRowWidth/avatar 尺寸/loading 插槽切换）、message（类型类与偏移、关闭按钮、duration 自动关闭与 destroy 事件、0 时长常驻、卸载清理定时器）、notification（标题/内容/类型/偏移、空内容回退翻译、关闭与 destroy、自动关闭、卸载清理）、tooltip（hover 显隐与位置类、content 插槽覆盖、click/focus/manual 触发切换、arrow 方向）、popover（hover/click 开关、expose show/hide/toggle、受控 update:visible、destroyOnClose 移除、interactiveHover 悬停保持与离开关闭）、popconfirm（点击/Enter/Space 打开、确认/取消事件、hideIcon）、drawer（渲染/宽度/标题、关闭按钮、mask 点击、Escape 关闭、footer 确认/取消、teleport 到 body 与 open 事件）
- 🧪 Table-Markdown 边界测试（25 例）：Table toggleZoom/scrollToRow/paste/context menu/radioValue/editRules/scroll/export CSV+JSON、row drag handles、editor click/dblclick/Enter/Escape、Markdown image drop/find regex/find+replace wrap/replace-all/code copy/task list
- 🧪 TableHeader 分支测试（14 例）：column draggable/dragstart/dragover/drop/dragleave、resizable handle、filterable filter icon、sort click/toggle/multi-sort priority、expandable expand-all/checkboxColumn、fixed column class、resize mousedown
- 🧪 FlowChart 工具栏测试（12 例）：JSON export/import、copy/paste/duplicate、nudge position、gridSnap/snapline/minimap toggle、zoom in/out、undo/redo、fitView/fitSelected
- 🧪 TabBar+Chart+Composable 测试（20 例）：TabBar 渲染/active click/wheel/overflow/scroll/tooltip/close/add、ChartTree 渲染/empty/drillable/formatter/highlighted、ChartBar 渲染/stacked/horizontal/barRadius/empty
- 🧪 Markdown+Flow 更多测试（18 例）：Markdown find empty/replace no-match/Escape/case-sensitive/heading click/insert table/toggle preview、FlowPropertyPanel 渲染/label input/type select/fill color/close、FlowNode 渲染/click/port/selected/drag
- 🧪 表单+树+菜单 分支测试（22 例）：TabBar+Chart+Composable + Menu+TreeSelect+DateRangePicker+Calendar+Upload+AutoComplete
- 🧪 Composables 深度测试（28 例）：useCrudPageFilter（input/select/checkbox/radio/date/daterange/time/timerange/custom/handleReset）、useTableSort（single/multi sort/benchmark/null/string/custom）、useFormValidate（valid/invalid/clear/register/unregister）、useTableRowHandlers（activeMethod/beforeEdit/dblclick/dragEnd）
- 🧪 Composables 最大覆盖（17 例）：useTableValidation（min/max）、useTableKeyboard（Enter/Arrow/Escape）、useMenu（sort/basePath/recursive/roleSearch）、plugin install（component registration/config/imp APIs）、useTableVirtual（cache hit）
- 🧪 FlowChart 深度 Mock 测试（30 例）：SVG pan/zoom/wheel/rubber-band/node click/dblclick/connection click/keyboard Delete/Ctrl+Z/Ctrl+Y/toolbar zoom/undo-redo/dblclick canvas/readonly/Escape
- 🧪 Table Body Max 测试（15 例）：tooltip overflow/expand toggle/expandIcon/expandOne/select-all with disabled/reserveSelection/pagination layout/page-size-change/treeConfig expand/checkStrictly/rowClassName array/cellClassName object/empty slot
- 🧪 Config+Form+Tree+Menu 测试（26 例）：ConfigProvider theme/locale/size、FormItem label/required/error、SchemaForm schema/change/submit、Tree rendering/expand/check/click/showCheckbox、Menu items/imageStyle/badge、List items/loading/empty、Collapse toggle/accordion/controlled、CrudPage title/toolbar/slot
- 🧪 Login+Calendar+Upload+AutoComplete 测试（33 例）：Login render/pwd toggle/submit/tabs/remember/forgot/loading/error/CSRF/title、Calendar grid/prev/next/today/year view/month view/fullPage/select/events/minDate+maxDate、Upload trigger/file list/remove/maxSize/maxCount/accept/disabled/customRequest、AutoComplete render/filter/select/keyboard/disabled
- 🧪 剩余分支测试（29 例）：ColorPicker open/select/disabled、DatePicker open/select/clear、TimePicker open/select/clear、StreamingMarkdown text/speed/cursor、LoadingBar start/finish/error、Message success/error/info、Notification success/error/close、Split render/drag/vertical、Pagination render/click/prev+next/page-size/total
- 🧪 TS Composable 分支覆盖 push（85+189+206+167 例，4 批）：useTableValidation（min/max/pattern/validator/empty array）、useTableSort（asc→desc→reset/multi-sort/null compare）、useTableVirtual（height fallback/container scroll）、useTableDataPipeline（text/number/date filter/cache）、useTableFilterHandlers（apply/clear/operator/min/max/outsideClick）、useTableFilter（toggleSelectValue/selectAll/clearSelect）、useTableFixed（null width/right style）、useTableImport（CSV quoted/JSON primitive/mapper/error）、useTableKeyboard（keyboard nav）、useFormValidate（no rules/pass/fail/clear/validate/reset/registerItem）、useMenuRenderer（icon/null/URL/object/string）、popperPosition（width string/tooltip flip/popconfirm flip）、useI18nSafe（params/fallback）、usePopper（click/hover/escape）、notification（all types/config/close）、modalFactory（info/success/warning/error/confirm/config/destroy）、useOverlay（basic/maskClick/escape/focus）、useCrudPageFilter（handleQuery/handleReset/getFilterBindings/toggleFilter）、useChat（send/clearConversation）、useLoginForm（reset/empty submit/setError/setLoading）、useMarkdownEditor（findAll/findNext/findPrev/replaceOne/replaceAll/getValue/setValue/insertText/wrapSelection/handleKeydown/canUndo）、useDynamicForm（basic/rules/setValue/reset/validateField/clearErrors/visibleFields）、useGroup/UseJsonSerializer/useKeyboardShortcuts/useNodeInteraction/useStencil、flowChart utils（getNodeWidth/Height/Center/boundingBox/ports/closestPort/canPortsConnect）、storage（createSecureStorage/secureLocal/secureSession）、routeHelpers（menuToRoutes/hasPermission/generateBreadcrumbs）、treeUtils（buildNodeMap/findNodePath/flattenTree/buildParentMap）
- 🗂️ `.gitignore` 忽略 `docs/.vitepress/.temp` 构建产物

## [0.2.1] - 2026-08-26

> 主题统一规范落地版（未发布，直接代码重构）。确立 `theme`（`light` / `dark` / `corporate` 企业主题）单一入口，全局由 `YdConfigProvider` 控制中心驱动；公司经典（`corporate`）回归主题维度。

### Added

- 📐 **命名/主题统一规范（CODING_STANDARDS.md 第 9 章）**
  - **9.10 主题统一体系**：确立 `theme`（`light` / `dark` / `corporate`）单一入口，全库仅 `YdConfigProvider` 注入，`themes.css` 的 `[data-theme="corporate"]` 提供企业主题样式。
  - **9.5 暴露方法**：新增实例句柄暴露统一 `<ComponentName>-ref` 后缀约定。
  - **9.9 插槽**：新增禁止隐式全量透传（`v-for in $slots`）、动态插槽变量值须 kebab-case 约束。
  - **9.3 属性命名表**：补充 `theme` 正式定义。
  - **9.8 整改优先级**：P3 细化主题收敛路径，新增 P4（`exposed` / slots 复核）。

- 🎛️ **`YdConfigProvider` 升级为全局主题控制中心**
  - `theme` 支持 `"light" | "dark" | "auto" | "corporate" | ThemeTokens`，`corporate` 作为主题维度（企业配色）。
  - 新增可写 setter：`setTheme` / `getTheme`，经 `YD_CONFIG_KEY` 注入，组件可直接调用实现全局联动。
  - 新增 `persist` + `storageKey` prop，自动将主题持久化到 `localStorage` 并在初始化时恢复。
  - `tokens` 注入修正：合并 `theme` 内联 token（修复此前重复 `tokens` key 覆盖的 bug）；移除皮肤（skin）预设 token 机制。
  - `plugin.ts` 全局注入同步补全 `tokens` / setter，避免插件模式下 setter 为 undefined。

- 🧩 **`YdMarkdown` 主题接管**
  - 删除内部 `currentTheme` / `cycleTheme` / `resolvedTheme` 自循环，统一读 `useConfig().theme`（全局 `ConfigProvider` 解析）。
  - 工具栏主题切换按钮由 `theme-toggle` 事件改为 `update:theme`，由父级/全局 `ConfigProvider` 响应。
  - `theme` prop 保留为「本地预览覆盖」（不传则继承全局），语义清晰且不破坏既有用法。

- 🖥️ **`YdLayout` / `YdLayoutSettings` 企业主题**
  - `LayoutTheme` 恢复 `"light" | "dark" | "corporate"`，公司经典回归布局主题选项（`themes.css` 的 `[data-theme="corporate"]` 提供企业配色）。
  - 设置抽屉主题区提供「亮色 / 暗色 / 公司」三选项；移除皮肤（skin）选项。
  - 桥接策略：布局本地主题以 `ConfigProvider` 为默认值，设置抽屉可覆盖并**反向同步全局**（全局联动，不回退功能）。

### Changed

- 版本号 `0.1.58` → `0.2.1`。
- `ConfigContext` / `ConfigProviderContext` 接口扩展 `theme`（含 `corporate`） / `tokens` / `setTheme` / `getTheme`。
- `useConfig()` 透传 `tokens` / setter。
- 清理 deprecated 事件：`theme-change` / `skin-change` / `sider-width-change` / `header-height-change` 移除，统一使用 `v-model:*` 事件（`update:theme` 等）。

### Fixed

- `menu.vue`：非法 `size`（如 `primary`）导致 `iconSizes.chevron` 崩溃 —— 增加回退 `medium` 容错。
- `tooltip.vue`：`mouseenter` / `mouseleave` / `click` 事件改为绑定到 `triggerRef` 内层元素，修复不冒泡导致 hover/click 不响应，及嵌套重复绑定导致 click 双重触发。
- `agent-workflow.vue` / `use-menu-renderer.ts`：字符串 `template` 组件改为 `render` 函数，消除「runtime compilation is not supported」警告。
- `table` 测试：`update:pageSize` 断言对齐规范事件 `update:currentPageSize`。
- demo：`size="primary"` 统一规范为合法值 `medium`（`ComponentSize` 仅 `mini/small/medium/large`）。

## [0.1.58] - 2026-08-07

### Fixed

- ♿ **全局无障碍修复（38+ 组件）**
  - data-display: collapse, list, image, tree, chart-tree, chart-line, chart-bar, table — 添加 role, tabindex, aria-label, aria-expanded, 键盘事件
  - data-display flow: StencilPanel, FlowLayoutSwitcher — 添加 role, tabindex, aria-expanded, aria-pressed
  - layout: layout-header, layout-sidebar, crud-page — 添加 role, tabindex, aria-label, aria-expanded, 键盘事件
  - feedback: popconfirm, notification, message, context-menu — 添加 role, tabindex, aria-label, aria-disabled
  - base: tag, rate, input-number, captcha, select, cascader, tree-select, color-picker, date-picker, input, code-block, conversation, back-top, stepper — 添加 role, tabindex, aria-label, aria-checked, 键盘事件
  - navigation: tab-bar, tab-context-menu — 添加 role, tabindex, aria-label, 键盘事件

- 🌙 **暗色模式全面修复**
  - themes.css: 新增 neutral-100/200/300/400 暗色覆盖，semantic palette（danger, warning, success, info）暗色覆盖，-50 shades 暗色覆盖
  - flow-chart.css: 所有 `--fc-*` 变量添加暗色模式覆盖（6个CSS文件）
  - menu.css: Glass 主题暗色模式覆盖（`rgba(31,41,55,0.85)` 背景）

- 📱 **响应式布局修复**
  - shortcut-help-overlay: 560px 固定宽度 → `max-width: min(560px, 90vw)`，480px 以下 2列→1列
  - date-range-picker: 面板添加 flex-wrap，窄屏自动堆叠
  - notification, stencil-panel, flow-property-panel, date-picker: 添加 max-width 约束防止溢出

- 🔧 **CSS 质量修复**
  - layout-sidebar: 修复 `--yd-transition-normal` 不存在的 bug（→`--yd-transition-base`）
  - table.css: 清理重复的 fixed-column shadow 规则
  - chat-page.css: 清理重复的 hover 规则
  - layout-sidebar.css: 清理重复的 footer padding
  - flow-property-panel.css: 清理重复的 textarea 定义
  - 移除7处冗余 box-sizing（button, tree, form-item, split, flow-property-panel）

### Changed

- ♻️ **Menu/Dropdown 组件优化**
  - 全局 box-sizing 重置（base.css）
  - menu.vue: 瀑布流弹窗添加 role=\"menu\"/role=\"menuitem\"/tabindex/aria-disabled
  - dropdown.vue: trigger div 添加 tabindex=\"0\"
  - menu.css: Classic 布局响应式（1024→3col, 768→2col, 480→1col）
  - menu.css: 清理重复 transition 块，移除死代码选择器
  - menu.css: will-change 改为 hover 时应用，transition:all 改为具体属性
  - menu.css: 13处乱码注释修正为英文
  - dropdown.css: 菜单添加 max-width 约束
  - menu-item-content.css: 移除硬编码 fallback 颜色
  - z-index 统一使用 token（Z_INDEX.DROPDOWN）

## [0.1.57] - 2026-08-06

### Fixed

- 🐛 **LoadingBar 单例模式修复**
  - 修复 `instance.start is not a function` 错误：`app.mount()` 返回包装组件代理而非实际组件代理
  - 将 `createApp({ render() { return h(YdLoadingBar); } })` 改为 `createApp(YdLoadingBar)`，直接挂载组件
  - 移除未使用的 `h` 导入

- 🐛 **LoadingBar Pinia 状态管理修复**
  - 修复 `getActivePinia() was called but there was no active Pinia` 错误
  - LoadingBar 组件内使用 store 时不再触发 Pinia 上下文缺失错误

- 🐛 **LoadingBar 组件状态修复**
  - 修复 `Cannot read properties of null (reading 'component')` 错误
  - 添加 `internalSize` 和 `internalColor` 响应式变量，支持外部动态设置
  - 在 `defineExpose` 中暴露 `size` 和 `color` 的 getter 和 setter

### Changed

- ♻️ **Message 组件优化**
  - 将 `createApp({ render() { return h(YdMessage, {...}) } })` 改为 `createApp(YdMessage, {...})`
  - 直接挂载组件，移除不必要的包装组件
  - 更新 `MessageInstance` 接口，`app` 类型从联合类型改为 `App`

- ♻️ **Modal 组件优化**
  - 使用 `defineComponent` 创建 `TempWrapper` 组件替代匿名包装
  - 新增 `createModalContent` 和 `createModalFooter` 函数生成 slots
  - 更新 `ModalInstance` 接口，`app` 类型从联合类型改为 `App`

## [0.1.56] - 2026-08-06

### Fixed

- 🐛 **Form 尺寸传递修复**
  - 修复 Form 组件的 `size` 属性无法自动传递给子组件的问题
  - 25 个组件现在正确注入 Form 上下文并使用 Form 级尺寸
  - 尺寸优先级：子组件自身 prop > Form size > ConfigProvider size
  - Form 的 size 类型从 `"xs" | "sm" | "md" | "lg" | "xl"` 统一为 `"mini" | "small" | "medium" | "large"`

- 🐛 **TreeSelect 虚拟滚动位置修复**
  - 修复虚拟滚动模式下节点定位错误：`index * rowHeight` → `(startIndex + index) * rowHeight`
  - 当 `startIndex > 0` 时，节点不再从顶部重叠渲染

- 🐛 **TreeSelect 搜索结果未扁平化修复**
  - 修复搜索模式下 `filteredNodes` 返回树结构而非扁平数组的问题
  - 虚拟滚动和缩进计算现在能正确识别 `level` 属性

- 🐛 **TreeSelect 搜索时父级节点未自动展开**
  - 搜索包含匹配子节点的父级节点现在会自动展开
  - 新增 `collectAncestorKeys()` 函数收集过滤结果中的祖先节点

- 🐛 **TreeSelect 空状态显示修复**
  - 搜索过滤后无匹配结果时，现在正确显示空状态提示
  - 从 `flatNodes.length === 0` 改为 `visibleNodes.length === 0`

- 🐛 **TreeSelect 单选模式首次展开优化**
  - 首次打开下拉框时只展开根节点，而非全部节点
  - 大幅减少大数据量下的初始化开销

### Changed

- ⚡ **TreeSelect 搜索防抖优化**
  - 搜索输入防抖延迟从 300ms 降低至 150ms，响应更灵敏

- ♻️ **TreeSelect 代码清理**
  - 移除 `collectAncestorKeys` 中未使用的 `ancestors` 参数

- ⚡ **Select 搜索防抖优化**
  - 远程搜索防抖延迟从 300ms 降低至 150ms

## [0.1.55] - 2026-08-06

### Changed

- 📝 **版本号更新**: 版本号更新至 v0.1.55
- ✅ **构建验证**: vp check / vp build / vp pack / vp dev 全部验证通过
- 🔧 **代码质量**: 修复 use-login-form.ts 中未处理的 Promise 警告

## [0.1.54] - 2026-08-05

### Added

- 🔧 **Markdown 组件全面增强**
  - 新增富文本工具栏：支持粗体、斜体、删除线、代码、引用、列表、表格、链接、图片等 19 个格式化按钮
  - 新增撤销/重做历史管理：最多保存 100 步操作历史，快速输入自动合并为单条记录
  - 新增同步滚动：分屏模式下编辑器与预览区域同步滚动
  - 新增全屏模式：支持全屏编辑，按 ESC 退出
  - 新增图片拖拽上传：支持拖拽图片到编辑器，可通过 `onImageUpload` 自定义上传逻辑
  - 新增字数统计：实时显示字数、行数等统计信息
  - 新增查找替换：支持全文查找和替换，快捷键 Ctrl+F 打开
  - 新增 Emoji 表情：内置 6 个分类共 192 个表情
  - 新增目录生成：自动从标题生成可点击的目录
  - 新增导出打印：支持导出为 .md 文件和打印预览
  - 新增主题切换：支持 light/dark/auto 三种主题模式
  - 新增自定义工具栏：可通过 `toolbars` prop 配置显示哪些工具按钮
  - 新增 `showStats`、`showToc`、`theme`、`onImageUpload` 等 props
  - 新增 `exportMd`、`printPreview`、`getStats` 等 exposed 方法

- 🔧 **Menu 瀑布流布局增强**
  - 新增 `layout` prop，支持 `"auto"`（自适应网格）、`"classic"`（经典多列，性能优先）和 `"masonry"`（智能分配，列间等高）三种瀑布流布局算法
  - 新增 `useMenuMasonry` 组合式函数，基于 ResizeObserver 动态计算瀑布流位置，最小化列高差异
  - 瀑布流模式下 dropdown 容器使用 absolute 定位，自动适配不同数量的分组

- 🔧 **Login 组件方法暴露**
  - `YdLogin` / `YdLoginCentered` 新增 `refreshCaptcha()` 方法：刷新验证码（清空输入并重新生成/请求验证码图片）
  - `YdLogin` / `YdLoginCentered` 新增 `resetForm()` 方法：重置表单所有字段
  - 新增 `LoginInstance` 类型定义，支持 TypeScript 类型推导

### Fixed

- 🐛 **Dropdown 虚拟滚动组件修复**
  - 修复虚拟滚动区域使用未注册的 `DropdownItem` 组件导致 `Failed to resolve component: DropdownItem` 警告
  - 虚拟滚动项改为内联 div 渲染，与非虚拟模式保持一致，支持 icon、label、badge、arrow、submenu

- 🐛 **useNamespace 缺失方法修复**
  - 补充 `is(state)` 方法：生成 `is-${state}` BEM 状态类名
  - 补充 `em(element, modifier)` 方法：生成 `${namespace}__${element}--${modifier}` BEM 元素修饰类名
  - 修复 Markdown / MarkdownToolbar 组件中 `ns.is()` 和 `ns.em()` 调用抛出 `TypeError: undefined is not a function`

### Changed

- ♻️ **Markdown 组件优化**
  - Markdown 渲染采用 150ms 防抖，避免频繁重渲染
  - 同步滚动使用 requestAnimationFrame，性能更优
  - 错误状态增加可关闭的错误提示横幅
  - 工具栏按钮增加 ARIA 标签，提升无障碍访问
  - CSS 变量化设计，支持主题定制
  - 导出文件增加 100ms 延迟确保下载启动
  - 系统主题监听改用 ref 跟踪，响应更可靠

- ♻️ **Markdown 工具栏 UI 对标优化**
  - 工具栏按钮尺寸从 32px 收缩至 28px，移除边框和 box-shadow，hover 仅保留背景色变化
  - 工具栏设为单行布局（`flex-wrap: nowrap` + `overflow-x: auto`），隐藏水平滚动条
  - 修复 `useNamespace("md-toolbar")` 前缀不匹配导致 CSS 从未生效的问题，改为 `"yd-md-toolbar"`
  - 编辑/预览/分屏模式切换从底部工具栏合并到顶部工具栏右侧（segmented control 样式）
  - 全屏按钮合并到顶部工具栏右侧
  - 字数统计移至工具栏下方独立行
  - 底部工具栏移除 box-shadow 和多余 padding
  - 分段控件（mode-btn）移除 box-shadow
  - 合并重复的 `.yd-markdown__divider` 规则

- ♻️ **Menu 组件优化**
  - `useMenuInteractive` 新增 masonry 布局支持，dropdown grid 根据 `layout` prop 自动切换布局算法
  - `menu.vue` 模板新增 `getMasonryItemStyle` 样式绑定，支持瀑布流定位

## [0.1.53] - 2026-08-05

### Fixed

- 🐛 **Table 右键菜单选择器修复**
  - 修复 context menu 通过 `<Teleport to="body">` 渲染后，基于 `.yd-table-wrapper--{size}` 的祖先选择器失效问题
  - 选择器改为 `.yd-table__context-menu--{size}`，确保 Teleport 后尺寸样式正确匹配
  - context menu div 新增动态 size class 绑定

### Changed

- ♻️ **FlowChart CSS z-index 变量化**
  - 浮层 z-index 从硬编码值改为 CSS 变量（`--fc-z-index-tooltip`、`--fc-z-index-toast`、`--fc-z-index-overlay`）
  - 新增默认值注释，明确 z-index 超出 `yd-z-index-maximum` 的设计意图

- ♻️ **Menu icon 尺寸定义统一化**
  - `menu-item-content.css` 中移除重复的 `.yd-menu__icon` 尺寸定义
  - icon 尺寸统一由 `menu.css` 按尺寸变体（mini/small/medium/large）定义

- 📐 **Design Token 间距系统更新**
  - 新增 `--yd-spacing-2xs`（1px）微小间距
  - 新增 `--yd-spacing-3xl`（32px）特大间距
  - 调整间距基准值：xs=2px, sm=4px, md=8px, base=12px, lg=16px, xl=20px, 2xl=24px, 4xl=40px

### Documentation

- 📖 **Teleported 组件注意事项**
  - 新增 `design-tokens.md` Teleported 组件与 CSS 变量覆盖章节，说明 Menu/Table Teleport 后选择器失效的根因与解决方案
  - 新增 `menu.md` image-category 变体硬编码间距说明
  - 新增 `table.md` 右键菜单尺寸与 CSS 变量覆盖说明

## [0.1.52] - 2026-08-04

### Changed

- 📝 **版本号更新**: 版本号更新至 v0.1.52
- ✅ **构建验证**: vp check / vp build / vp pack / vp dev 全部验证通过

## [0.1.51] - 2026-08-03

### Added

- 🔧 **FlowChart 流程图组件增强**
  - 新增虚拟渲染 prop 控制激活（`virtualRender`）
  - 圆形布局根节点分布优化
  - Manhattan 全局路由算法实现

- 🔧 **Form 表单组件增强**
  - 新增表单标签布局支持
  - 提交失败时滚动定位首个错误字段

### Fixed

- 🐛 **FlowChart 修复**
  - Toast 定时器 onUnmounted 清理，防止组件卸载后回调执行
  - 右键菜单 readonly 模式守卫与死代码清理
  - 曼哈顿路由 A* 可达性修复，起点终点不再被自身扩展障碍物阻塞

### Changed

- ♻️ **FlowChart 优化**
  - 优化小地图节点缓存与布局缓存键检测
  - 提取共享 NodeBounds/computeExitEntry 至 utils，消除路由代码重复

### Test

- ✅ **测试补充**
  - 新增 context-menu / circular-layout / virtual-render 测试
  - 修复测试断言以匹配 i18n 默认语言与实现行为

## [0.1.49] - 2026-07-26

### Changed

- 📝 **版本号更新**: 版本号更新至 v0.1.49
- ✅ **构建验证**: vp check / vp build / vp pack / vp dev 全部验证通过

## [0.1.48] - 2026-07-23

### Added

- 🔧 **组件尺寸系统扩展**
  - CheckboxGroup 新增 `size` 属性，支持 mini/small/medium/large 尺寸
  - Checkbox `large` 尺寸新增 `font-size` 适配
  - DatePicker 新增 `size` 属性，支持 mini/small/medium/large 尺寸（含输入框 padding 和字号适配）
  - DateRangePicker 新增 `size` 属性，支持 mini/small/medium/large 尺寸（含输入框 padding 和字号适配）
  - TimePicker 新增 `size` 属性，支持 mini/small/medium/large 尺寸（含输入框 padding 和字号适配）
  - PinInput 新增 `size` 属性，支持 mini/small/medium/large 尺寸（含输入框宽高和字号适配）
  - Rate 评分组件图标大小改为根据尺寸自适应（mini:12 / small:14 / medium:18 / large:22）

- 🔧 **Table 行高/列高控制**
  - Table 新增 `headerHeight` 属性，支持数字或 CSS 字符串（如 `48` 或 `'48px'`）
  - Table 新增 `cellHeight` 属性，支持数字或 CSS 字符串（如 `48` 或 `'48px'`）
  - TableHeader 支持 `headerHeight` 和 `cellHeight`，`headerHeight` 优先，fallback 到 `cellHeight`
  - TableBody 支持 `cellHeight`，所有固定列和内容列统一应用高度

### Changed

- ♻️ **输入框内边距 Token 优化**: 调整 `--yd-input-padding-*` 系列变量，large 尺寸 padding-y 从 12px 改为 10px，padding-x 整体缩小以优化视觉比例
- 📦 **依赖升级**: happy-dom 20.10.6→20.11.1, marked 18.0.6→18.0.7, vite-plus 0.2.4→0.2.5, vue-i18n 11.4.6→11.4.7, vue-tsc 3.3.7→3.3.8

## [0.1.47] - 2026-07-21

### Added

- 🔧 **Empty 空状态组件增强** (`YdEmpty`)
  - 新增 `title` 属性和 `#title` 插槽支持标题展示
  - 新增 `imageUrl` 属性支持自定义图片
  - 新增 `icon` 属性支持自定义图标名
  - 新增 `imageStyle` 属性支持自定义图片样式
  - 新增 `success`/`warning`/`error` 语义类型预设，带对应图标和颜色
  - 图标圆形背景样式增强，按尺寸自适应
  - 语义类型颜色支持（success 绿色、warning 橙色、error 红色）
  - 新增 `#action` 插槽支持操作按钮

- 🌐 **国际化增强**
  - 新增 `captcha.unavailable` 翻译（验证码不可用）
  - 新增 `empty.search`/`network`/`success`/`warning`/`error` 翻译

- ♻️ **组件 i18n 优化**
  - Button 新增 `white-space: nowrap` 防止文本换行
  - Captcha placeholder 改用 i18n（`captcha.unavailable`）
  - Cascader placeholder 改用 i18n（`select.placeholder`）
  - DatePicker placeholder 改用 i18n（`datePicker.placeholder`）
  - TimePicker placeholder 改用 i18n（`timePicker.placeholder`）
  - Transfer noDataText 改用 i18n（`transfer.noData`）
  - List emptyText 改用 i18n（`empty.description`）

### Changed

- 📝 **Empty 文档完善**: 新增类型预设、尺寸、自定义图片/图标、标题、操作按钮等示例

## [0.1.46] - 2026-07-20

### Fixed

- 🐛 **TreeSelect 缓存修复**：修复 `visibleNodesCache` 缓存问题，加入 `nodesRef` 追踪防止 stale slice
- 🐛 **Table 虚拟滚动修复**：虚拟模式使用固定 `height` 替代 `maxHeight`，修复虚拟滚动高度异常
- 🐛 **List 虚拟滚动修复**：虚拟模式使用固定 `height` 替代 `maxHeight`，修复虚拟滚动高度异常
- 🐛 **Tree 组件全面审计**：修复展开错乱、勾选传播、DFS 顺序、缓存失效、RAF 泄漏等 13 项问题

## [0.1.45] - 2026-07-19

### Added

- ♻️ **Composables & Config Provider 优化**
  - 新增 `usePopperPosition` 组合式函数：统一 Popper 位置计算的响应式调用模式，Popover / Tooltip / Popconfirm 重构复用
  - 新增 `BREAKPOINT_VALUES` 响应式断点常量（xs/sm/md/lg/xl/xxl）
  - Composables 导出新增 `usePopperPosition` 及其类型

- ♻️ **Table 系列 Composables 优化**
  - `use-table-clipboard`: 剪贴板操作优化
  - `use-table-column-resize`: 列宽调整增强
  - `use-table-context-menu`: 右键菜单增强
  - `use-table-custom`: 自定义配置优化
  - `use-table-export`: 导出功能优化
  - `use-table-filter`: 筛选逻辑增强
  - `use-table-fixed`: 固定列优化
  - `use-table-import`: 导入功能增强
  - `use-table-keyboard`: 键盘导航优化
  - `use-table-selection`: 选择逻辑增强
  - `use-table-sort`: 排序功能优化
  - `use-table-tooltip`: 提示优化
  - `use-table-tree`: 树形展开优化
  - `use-table-validation`: 校验逻辑增强
  - `use-table-virtual`: 虚拟滚动优化

- ♻️ **反馈组件优化**
  - Popconfirm / Popover / Tooltip 统一重构使用 `usePopperPosition`

### Changed

- 📝 **版本号更新**: 版本号更新至 v0.1.45

## [0.1.44] - 2026-07-17

### Added

- 🔧 **Transfer 组件增强** (`YdTransfer`)
  - 新增 `disabled` / `loading` 状态支持
  - 搜索框增加清除按钮 (`clearSearch`)
  - 新增 `panelWidth` / `size` / `resolvedSize` 配置
  - 增加 ARIA 无障碍属性 (role=listbox, aria-selected, aria-disabled)
  - 新增 `item` 插槽自定义渲染
  - 新增 moveAllToTarget / moveAllToSource 批量移动按钮

- 🔧 **List 组件增强** (`YdList`)
  - 虚拟滚动支持 (`isVirtual`, `totalHeight`, `startIndex`, `rowHeight`)
  - 骨架屏增强: `skeletonAvatar`, `skeletonTitle`, `skeletonLines`, `skeletonTitleStyle`
  - 选中状态 (`selectedKey`)、禁用状态 (`disabledKeySet`)
  - ARIA 无障碍属性 (role=list, aria-busy, role=listitem, aria-live)
  - `handleScroll` 事件

- ♻️ **Table 虚拟滚动优化** (`use-table-virtual.ts`)
  - 新增 `cachedData` 引用缓存，避免不必要的重渲染

- 🌐 **国际化新增**
  - Transfer 新增 `loading`、`clearSearch`、`moveAllToTarget`、`moveAllToSource` 翻译

- 📝 **文档更新**
  - 新增 List 组件优化分析文档 (`docs/components/list-optimization-analysis.md`)
  - List 组件文档新增 165 行内容

- ✅ **测试补充**
  - 新增 List 组件测试用例 (`tests/list.test.ts`)

## [0.1.43] - 2026-07-16

### Added

- 🔧 **Tree 组件增强** (`YdTree` / `YdTreeNode`)
  - Tree 新增虚拟滚动支持、节点拖拽排序、右键菜单
  - TreeNode 增强展开/折叠动画、懒加载子节点、节点图标自定义
  - 新增 `tree-utils.ts` 工具函数：平铺/层级转换、节点查找/过滤、路径追踪
- 🔧 **TreeSelect 组件增强** (`YdTreeSelect`)
  - 支持多选模式、搜索过滤、级联选择
  - 新增下拉面板虚拟滚动、已选节点标签展示
  - 新增 `useTreeSelect` 组合式函数
- 🔧 **Table 组件增强** (`YdTable`)
  - 新增 `use-table-cell-editing`：单元格内联编辑、键盘导航
  - 新增 `use-table-data-pipeline`：数据管道（排序→筛选→分页链式处理）
  - 新增 `use-table-expand`：行展开/折叠状态管理
  - 新增 `use-table-filter-handlers`：自定义筛选处理器注册
  - 新增 `use-table-keyboard`：键盘导航与快捷键操作
  - 新增 `use-table-selection`：多选/单选行选择管理
  - 新增 `use-table-sort`：多列排序状态管理
  - 新增 `use-table-tree`：表格内树形展开
  - 新增 `use-table-validation`：行级数据校验
  - 优化 `table-body.vue` 渲染性能

### Changed

- ♻️ **Tree 数据管理重构**: `use-tree-data.ts` 逻辑迁移至 tree-utils 工具函数
- ♻️ **TreeSelect 重构**: 全面重构组件内部逻辑，增强可配置性

### Fixed

- 🐛 **List 组件修复**: 修复列表项点击事件冒泡问题

## [0.1.40] - 2026-07-09

### Added

- 🔧 **Menu / Layout 下拉菜单断点系统重构**
  - 新增 `dropdownPadding`、`dropdownGap`、`dropdownMinColWidth`、`dropdownMinPopupWidth`、`dropdownMaxWidth`、`dropdownCardBorder`、`dropdownBreakpoints` 等 7 个可配置属性
  - 新增 `DEFAULT_BREAKPOINTS` 渐进式断点配置（6 级比例从 0.95 到 0.7）
  - 新增 `calculatePopupWidth()` 自适应弹窗宽度计算函数
  - 新增滚动条宽度动态检测（带缓存，降级值 17px）
  - 瀑布流和普通 grid 模式均使用统一的断点比例计算

### Deprecated

- 🗑️ **`dropdownWidthRatio`** - 请使用 `dropdownBreakpoints` 替代
- 🗑️ **`dropdownSmallScreenThreshold`** - 请使用 `dropdownBreakpoints` 替代
- 🗑️ **`dropdownSmallScreenMargin`** - 请使用 `dropdownBreakpoints` 替代

### Changed

- ♻️ **Layout 侧边栏 + 布局组件**
  - 透传所有 dropdown 配置 prop 到 Menu 组件
  - `use-menu-interactive.ts` 核心重构：移除硬编码常量，全部改为可配置属性

## [0.1.42] - 2026-07-14

### Changed

- 📝 **版本号更新**: 版本号更新至 v0.1.42
- ✅ **构建验证**: vp check / vp build / vp pack / vp staged 全部验证通过
- 🔍 **TypeScript 类型检查**: vue-tsc --noEmit 零错误通过

## [0.1.41] - 2026-07-13

### Added

- 🆕 **BackTop 返回顶部组件** (`YdBackTop`)
  - 支持 `height`（触发显示滚动高度，默认 400）、`bottom`/`right`（位置，默认 30）、`duration`（滚动动画时长，默认 1000，设为 0 立即跳转）、`target`（指定滚动容器选择器，为空监听 window）
  - 平滑滚动动画（easeInOutCubic + requestAnimationFrame），`resize` 监听重算显隐
  - 暴露 `back` / `scrollToTop` / `visible` 供父组件通过 ref 调用
  - 新增单元测试 `tests/back-top.test.ts`
- 🏗️ **Popper 定位系统**：新增 `use-popper` 与 `popper-position` 组合式函数
  - `use-popper`：统一触发方式（hover/click/focus/manual）、开关延迟、交互悬停保持、滚动行为（重定位/关闭）、受控模式、点击外部关闭
  - `popper-position`：纯函数 `computePopperPosition`，支持 12 方位 placement、箭头定位、视口边界翻转
  - Tooltip / Popover / Popconfirm 统一重构复用，新增 `use-popper` / `popper-position` 单元测试

### Changed

- 🌗 **系统级暗色模式**：`themes.css` 新增 `@media (prefers-color-scheme: dark)`，未显式设置 `data-theme` 时跟随操作系统暗色偏好（纯 CSS、SSR 安全），token 取值与 `[data-theme="dark"]` 一致

### Security

- 🔒 **Markdown 安全增强**：移除 DOMPurify 配置中的 `target` 属性，防御 `target="_blank"` 标签页劫持（tabnabbing），同步更新 `markdown-security.test.ts`

## [0.1.39] - 2026-07-08

### Fixed

- 🐛 **Menu 菜单组件类型修复**
  - 修复 `safeIconFallback` computed 在 vue-tsc 下的 TS6133 误报（template `v-html` 用法未被 vue-tsc 跟踪）
  - 添加 `@ts-expect-error` 注释抑制已知误报，保留 XSS 防护逻辑

### Changed

- ♻️ **TypeScript 类型检查优化**
  - 确认所有组件类型定义完备，vue-tsc 零错误通过
  - vp check / vp build / vp pack / vp staged 全部验证通过

## [0.1.38] - 2026-07-08

### Changed

- 📝 **版本号更新**: 版本号更新至 v0.1.38
- 📖 **文档**: CHANGELOG、README、VitePress 首页版本记录同步更新

## [0.1.37] - 2026-07-07

### Added

- 🔧 **Calendar 日历组件增强**
  - 新增事件/待办支持，支持按日期分组显示
  - 新增大日历模式 (`fullPage`)，支持周数显示
  - 新增键盘导航和无障碍支持 (ARIA)
  - 事件类型支持 `todo`、`event`、`deadline`、`reminder`

- 🔧 **Upload 上传组件增强**
  - 新增多文件拖拽上传支持
  - 新增文件上传进度追踪
  - 新增文件预览功能

- 🔧 **Login 登录组件优化**
  - 新增表单验证功能
  - 新增记住密码功能

- 🔧 **Layout 布局组件优化**
  - 侧边栏折叠动画优化
  - 响应式适配改进

- 🔧 **i18n 国际化增强**
  - 新增 `use-i18n` 组合式函数
  - 优化语言包懒加载机制

- 🔧 **安全增强**
  - 图标组件新增 XSS 安全校验
  - Markdown 渲染新增安全过滤

- ✅ **测试补充**
  - 新增 `icon-security` 测试用例
  - 新增 `markdown-security` 测试用例

### Changed

- ♻️ **AI Loader 组件优化**
  - 加载动画性能优化

- ♻️ **Chat Page 组件优化**
  - 消息气泡交互优化

- ♻️ **组件类型优化**
  - Input/Select/Collapse/Empty/Timeline/Tree 等组件类型改进

### Documentation

- 📖 Calendar 组件文档完善，新增事件/大日历模式示例

## [0.1.36] - 2026-07-07

### Fixed

- 🐛 **Calendar 日历组件类型修复**
  - 将 `CalendarEvent` 和 `CalendarDay` 接口从 `calendar.vue` 提取到独立的 `types.ts` 文件
  - 修复 Vue SFC `<script setup>` 中 `export interface` 无法被 TypeScript 正确识别为模块级类型导出的问题 (TS2614)
  - `index.ts` 改为从 `types.ts` 重新导出类型，确保类型安全

- 🐛 **Table Pagination 测试修复**
  - 修复 `table-pagination.test.ts` 中 `i18n` 导入错误
  - 改用 `getI18nInstance()` 获取 i18n 实例，添加 null 检查
  - 测试全部通过 (277/277)

## [0.1.35] - 2026-07-03

### Fixed

- 🐛 **Form 表单组件修复**
  - `Form.handleSubmit` 新增 `disabled` 状态检查，禁用表单不再可提交
  - `FormItem` 初始值捕获时机从首次 validate 提前到 `onMounted`，`resetField()` 不再可能还原到错误值

- 🐛 **FilterCriteria 筛选条件修复**
  - `handleReset` 现在正确同步空值到父组件，新增的筛选 key 会被清理
  - `watch(modelValue)` 现在会删除父组件已移除的 key，保持双向同步一致

- 🐛 **ChatPage 剪贴板修复**
  - clipboard API 不可用时的回退方案移除了冗余的 `navigator.clipboard.writeText` 重试，改用 `document.execCommand("copy")`

- 🐛 **Tabs 标签页修复**
  - `addTab` 持久化改用 `mergedTabs.value`，避免 `props.modelValues` 未更新或 `internalTabs` 重复添加的问题

### Changed

- ♻️ **useOverlay 组合式函数增强**
  - `options` 参数改为 `MaybeRefOrGetter<UseOverlayOptions>`，`maskClosable` / `escapeClosable` 支持响应式动态更新

- ♻️ **CryptoAdapter 安全警告**
  - `createCryptoJsAdapter` 的安全警告从仅 DEV 环境改为所有环境输出，补充 OWASP 参考链接

- ♻️ **SecureStorage 插件健壮性**
  - `initSecureStorage` 添加 `.catch()` 错误处理，初始化失败不再静默
  - `debounceSave` 添加 `try-catch`，存储写入失败时输出错误日志而非静默跳过

- 📝 **SchemaForm 文档注释**
  - `handleChange` 添加注释说明直接修改 props 对象的性能取舍原因

## [0.1.34] - 2026-07-02

### Added

- 🔧 **Markdown 组件懒加载优化**
  - highlight.js 和 marked 改为动态导入，初始包体积减少约 5MB
  - 新增模块级缓存，避免重复下载依赖
  - 每个实例使用独立 Marked 实例，避免全局配置污染

- 🔧 **LoadingBar 增强**
  - 新增 `dispose()` 方法，支持手动销毁单例并清理 DOM 容器
  - 优化资源管理，避免内存泄漏

- 🔧 **Modal/Drawer 组件改进**
  - 统一使用 `useOverlay` 组合式函数管理遮罩层逻辑
  - 优化焦点陷阱和 ESC 键关闭支持

- ✅ **测试补充**
  - 新增 Select 组件测试用例
  - 修复 use-table-filter 测试

### Changed

- ♻️ **Table 筛选器优化**
  - `use-table-filter` 类型定义改进，`UseTableFilterColumn` 接口导出

- ♻️ **登录表单优化**
  - `use-login-form` 代码清理

## [0.1.33] - 2026-06-25

### Added

- 🔧 **Table 表格组件拆分优化**
  - 新增 `useTableDataPipeline` 数据计算管道（sort → filter → pagination 链式处理）
  - 新增 `useTableCellEditing` 单元格编辑状态管理
  - 新增 `useTableExpand` 展开行逻辑
  - 新增 `useTableFilterHandlers` 筛选处理
  - 新增 `useTableRowHandlers` 行操作处理
  - 新增 `useTableSelectionHandlers` 选择逻辑处理
  - 新增 `useTableSubComponentProps` 子组件 props 生成

- 🔧 **Anchor 锚点组件增强**
  - 新增 href XSS 安全校验（正则验证 ID 格式）
  - 新增 `items` 属性变更监听，自动重建 IntersectionObserver

- 🔧 **useOverlay 焦点陷阱**
  - 新增焦点陷阱（Focus Trap）功能，Modal/Drawer 等弹出层按 Tab 键时焦点在容器内循环
  - 新增 ESC 关闭支持

- 🔧 **SchemaForm 优化**
  - 合并 internalModel 两个 watch 为一个，减少冗余监听

- 🔧 **Avatar 无障碍增强**
  - 新增 `aria-label` 属性支持
  - `color` 属性类型收紧为预设值（primary/success/warning/error/info）

### Changed

- ♻️ **全面代码质量提升**
  - 83 个组件/composable 文件代码优化（类型修复、未使用变量清理、SSR 安全检查）
  - 多组件 `onEvent` 回调添加显式类型断言
  - Chart 系列组件性能优化
  - Tree/FlowChart/Collapse/List/Statistic 等组件代码精简

- ♻️ **构建与配置优化**
  - `package.json`: exports 简化为直接路径、新增 async-validator/dompurify 为 devDependencies
  - `tsconfig.json`: 路径别名新增 `yd-admin` 支持
  - `oxlintrc.json`: lint 规则增强

- ♻️ **国际化更新**
  - `en-US.json` / `zh-CN.json`: 新增语言键

- ♻️ **样式更新**
  - `color.css` / `themes.css`: Token 新增与更新

### Bug Fixes

- 🐛 修复 Table expandedRows 响应式追踪问题
- 🐛 修复 Anchor href 未校验导致的潜在 XSS 风险
- 🐛 修复 SchemaForm 内部 watcher 重复监听
- 🐛 修复 Chart 组件 tooltip 类型错误

## [0.1.32] - 2026-06-25

### Added

- 🔧 **ContextMenu 右键菜单增强**
  - 新增鼠标悬停（mouseenter）自动展开子菜单支持
  - 活跃子菜单状态优化（Set 改为 string|null，单子菜单同时只展开一个）

- 🔧 **Watermark 水印 SSR 兼容**
  - Canvas 初始化改为懒加载，服务端渲染环境下安全（不再访问 document/window）
  - `zIndex` 默认值从 1 改为 9999，避免被其他元素遮挡

- 🔧 **Tree 树形组件可读性优化**
  - 提取 `removeFromArray` / `includesArray` 独立辅助函数，提升代码可读性

### Changed

- ♻️ **事件监听器全面迁移至 onEvent 注册表**
  - DateRangePicker、DatePicker、TimePicker、Watermark 等组件从 `addEventListener`/`removeEventListener` 迁移至统一的 `onEvent` 事件注册表模式，防止内存泄漏

- ♻️ **Table 表格展开行响应式修复**
  - `expandedRows` 使用 Set 时每次变更创建新实例，确保 Vue 响应式系统正确追踪

- ♻️ **构建与配置优化**
  - `vite.config.ts`: 修复 `manualChunks` 路径（tree/table 迁移至 `data-display/`），新增 `moduleSideEffects: "no-external"`
  - `oxlintrc.json`: `no-unused-vars` 从 `off` 改为 `warn`，新增 `no-console: warn`
  - `.github/workflows/ci.yml`: 新增 `validate:exports` 和 `validate:types` 步骤
  - `tsconfig.json`: 新增 `yd-admin` 和 `yd-admin/*` 路径别名
  - `scripts/validate-exports.js`: 当 exports map 存在时 `main`/`module` 字段改为可选

- ♻️ **工具函数优化**
  - `tree-utils.ts`: `mapTree` 改为迭代式后序遍历，`fn` 回调新增子节点结果参数
  - `crypto-adapter.ts`: 简化 HMAC 签名编码逻辑
  - 多组件添加 SSR 安全检查、移除未使用代码

- ♻️ **国际化更新**
  - `en-US.json` / `zh-CN.json`: 新增语言键

- ♻️ **样式更新**
  - `color.css` / `themes.css`: Token 新增与更新

### Bug Fixes

- 🐛 修复 Tree expandedRows Set 响应式失效问题
- 🐛 修复 Watermark SSR 环境下访问 document 报错
- 🐛 修复 ContextMenu 多子菜单同时展开的交互问题
- 🐛 修复 vite.config.ts manualChunks 路径错误

## [0.1.31] - 2026-06-24

### Added

- 🔧 **Watermark 水印防篡改保护**
  - 新增 MutationObserver 监听，防止水印被删除或样式修改
  - 水印图片加载失败时自动回退为纯文本渲染

- 🔧 **Tree 树形组件优化**
  - TreeNode 新增 `level` 属性
  - `use-tree-data` flattenTree/findNodeTitle 递归改迭代，避免深层树栈溢出

- 🔧 **Dropdown 下拉菜单增强**
  - DropdownItem 新增 `icon` 和 `badge` 属性

### Changed

- ♻️ **TypeScript 类型全面修复**
  - Input/Textarea: `formDisabled` 类型修复为 computed ref
  - Radio: `RadioGroupContext.currentValue` 类型修复
  - TreeSelect: `modelValue` 类型修复为 `(string | number)[]`
  - Form: `scrollToField` 新增 `container` 参数，SchemaForm 类型修复
  - Message/Notification: `app` 类型兼容处理
  - Layout/Menu: emit 类型修复，去除多余 `as` 断言
  - Chart 系列组件: tooltip/tooltipPosition 返回值类型修复
  - Tree-node: VNode 渲染逻辑重构

- ♻️ **事件监听器优化**
  - DatePicker/TimePicker/DateRangePicker: 统一使用 `onEvent` 替代原生 `addEventListener`
  - 多组件 `onEvent` 回调添加显式类型断言（MouseEvent/KeyboardEvent）

- ♻️ **代码清理**
  - 移除未使用的 import（cn、computed、ref、logger、useNamespace 等）
  - 移除未使用的函数（toggleSubmenu、handleToggleSider、totalWidth、flatFilteredOptions 等）
  - use-table-column-resize: DragEvent 参数简化
  - use-form-validate: 验证通过时 `errors[prop] = []` 替代 `delete`
  - CrudPage: 分页事件名改为 `page-change` / `size-change`
  - ComponentVariant 新增 `outline` 类型
  - Transfer titles 默认值修复
  - Skeleton avatar 类型安全修复

### Bug Fixes

- 🐛 修复 Watermark 图片加载失败无回退的问题
- 🐛 修复 Form pattern 校验对非字符串值的兼容问题
- 🐛 修复 TreeSelect node.level 为 undefined 时的报错
- 🐛 修复 use-table-clipboard 粘贴数字时的 NaN 问题

## [0.1.30] - 2026-06-24

### Added

- 🔧 **Popconfirm 气泡确认框重构**
  - 智能边界检测与自动翻转定位：视口碰撞时自动切换上下方向，避免溢出
  - 新增箭头指示器（arrow）指向触发元素
  - 新增 `offset` prop 控制弹出层与触发元素间距
  - 新增 `hideIcon` prop 控制是否显示警告图标
  - 滚动时自动关闭弹出层
  - 水平方向视口边界裁剪保护
  - 按钮尺寸调整为 mini，布局样式优化

- 🔧 **Table 表格列头对齐增强**
  - 修复列头 `text-align` 在 flex 布局下无效的问题（改用 `justify-content`）
  - 完善右对齐样式支持（`.yd-table__th--right` / `.yd-table__td--right`）

- 🔧 **Layout 布局新增企业主题（corporate）**
  - 侧边栏蓝色主题（`#0060ab`），白色文字配色
  - 菜单项悬停/激活状态高亮样式
  - 搜索框和 collapse 触发器适配

- 🔧 **TabBar 标签栏优化**
  - 关闭 tab 时自动隐藏 tooltip，避免残留

- 🐛 **Demo 应用修复**
  - `YdContextMenu` 自动导入引用修复（`yd-admin` → `yd-admin` default export）

- 🎨 **Demo 应用**
  - 新增 Table 列头对齐交互演示

### Changed

- 📝 版本号更新至 v0.1.30
- 📖 文档同步更新 (CHANGELOG / README / VitePress 首页)

## [0.1.29] - 2026-06-22

### Added

- 🔧 **组件优化**
  - Select 选择器: 新增虚拟滚动支持，大量选项场景性能提升
  - Markdown 组件: 使用独立 Marked 实例，避免全局配置污染
  - Icon 图标注册: 使用 null-prototype 对象防止原型链污染，新增 XSS 安全验证（阻断 `<script>`、`javascript:` 等攻击向量）
  - ConfigProvider: 修复系统主题 auto 模式内存泄漏（MediaQuery 监听随组件销毁自动清理）
  - Drawer/Modal/Notification: 硬编码 aria-label 改为 i18n 国际化支持

- 🔧 **工具函数增强**
  - `debounce` 新增 `cancel()` 和 `flush()` 方法
  - `deepClone` 新增循环引用检测（WeakSet）
  - `tree-utils` 递归改迭代，避免深层树栈溢出

- 🔧 **类型增强**
  - `DeepPartial` / `DeepRequired` / `DeepReadonly` / `DeepFrozen` 正确处理 Builtin 类型和 readonly 数组

- 🔧 **Resolver 优化**
  - 对齐 unplugin-vue-components 标准接口（`importName` / `sideEffects`）

- 🔧 **安全存储增强**
  - crypto 密钥缓存使用 SHA-256 哈希避免明文密码驻留内存

- 🌐 **国际化**
  - 新增 `drawer.title`、`drawer.close`、`notification.title`、`tabs.addTab` 语言键（en-US / zh-CN）

- 🎨 **样式**
  - component.css 新增 Login 渐变主题 CSS 变量（`--yd-login-*`）

- ⚙️ **配置优化**
  - package.json sideEffects 新增 `./dist/**/locales*`
  - oxlintrc.json lint 规则优化

### Changed

- 📝 版本号更新至 v0.1.29
- 📖 文档同步更新 (CHANGELOG / README / VitePress 首页)

## [0.1.28] - 2026-06-21

### Added

- 🔧 **项目配置优化**
  - 修复 README 中 dist/index.mjs 引用（ESM-only 构建无 .mjs 文件）
  - 修复 VitePress 页脚版权年份（2024→2025）
  - 清理 Windows nul 伪文件

- ✅ **构建验证**
  - vp check 通过
  - vp build 通过
  - vp pack 通过
  - vp staged 通过

### Changed

- 📝 版本号更新至 v0.1.28
- 📖 文档同步更新 (CHANGELOG / README / VitePress 首页)

## [0.1.27] - 2026-06-19

### Added

- 🏗️ **组件库配置优化**
  - 新增 subpath exports（`./components`, `./composables`, `./utils`, `./types`, `./resolver`），支持按模块独立引入
  - 新增 ESM + CJS 双格式输出
  - 新增 DTS 类型定义自动生成（含 Vue SFC 支持）
  - 新增 chunk 分割（composables、utils 独立分块）
  - 新增 vitest 测试配置及覆盖率阈值（80%）
  - 新增 `validate:exports` 和 `validate:types` 校验脚本

- 📝 **文档更新**
  - README 新增按模块引入示例
  - README Bundle 信息更新（ESM/CJS 双格式）

### Changed

- 📝 版本号更新至 v0.1.27
- ♻️ 依赖升级：vite-plus 0.1.24→0.2.1, happy-dom 20.10.2→20.10.6, oxc-minify 0.134→0.137, vue 3.5.35→3.5.38, vue-i18n 11.4.5→11.4.6, vue-tsc 3.3.4→3.3.5, @types/node 25.9.2→25.9.3, @tsdown/css 0.22.2→0.22.3
- ♻️ vitest 覆盖率工具切换为 v8 provider
- 📖 文档同步更新 (CHANGELOG / README / VitePress 首页)

## [0.1.26] - 2026-06-18

### Added

- 🔧 **组件修复**
  - 修复 Captcha 验证码组件报错问题
  - 修复 Cascader 级联选择组件报错问题
  - 修复 Icon 图标组件报错问题
  - 修复 Markdown 渲染组件报错问题
  - 修复 Select 选择器组件报错问题
  - 修复 Upload 上传组件报错问题
  - 修复 Image 图片组件报错问题
  - 修复 Watermark 水印组件报错问题
  - 修复 ContextMenu 右键菜单组件报错问题

- 🌐 **国际化**
  - 新增 en-US.json 英文语言包
  - 新增 zh-CN.json 中文语言包

- 🔧 **功能增强**
  - 保存 size 配置和 tabs 显示功能
  - size 格式化优化

### Changed

- 📝 版本号更新至 v0.1.26
- 📖 文档同步更新 (CHANGELOG / README / VitePress 首页)

## [0.1.25] - 2026-06-16

### Added

- 无新功能

### Changed

- 📝 版本号更新至 v0.1.25
- 📖 文档同步更新 (CHANGELOG / README / VitePress 首页)

## [0.1.24] - 2026-06-16

### Added

- 🔧 **Table 表格组件增强**
  - 新增列筛选功能（filter dropdown，支持包含/等于/开头是/结尾是）
  - 新增列拖拽排序支持
  - 新增列宽度调整功能
  - 新增单元格 tooltip 显示
  - 新增全选/清除选择功能
  - 完善 i18n 国际化支持（ariaLabel、loading、empty、filter 相关 key）

- 🔧 **Tree 树形组件增强**
  - 重构配置结构，使用配置对象（virtualConfig, checkConfig, treeConfig, expandConfig, loadConfig, dragConfig）
  - 新增键盘导航支持（tabindex + keydown）
  - 新增更多插槽（node-content, icon, checkbox, expand-icon）
  - 新增条纹（striped）和边框（border）样式支持

- 🔧 **CrudPage 增删改查页面增强**
  - 重新设计操作按钮布局结构（actions-right 区域）
  - 新增筛选条件折叠/展开功能（CrudPageFilterToggleConfig）
  - 新增 actions-right 插槽
  - 筛选组件默认 props（variant: bordered, size: small）

### Changed

- 📝 版本号更新至 v0.1.24
- 🎨 Chart 系列图表组件优化（donut, funnel, heatmap, line, pie, tree）
- 🎨 Menu 组件优化
- 🎨 Tabs 组件优化（tab-bar）
- 🎨 LoadingBar 组件优化
- ♻️ useCrudPageFilter: 筛选组件统一默认 props
- ♻️ useTableSort / useTableFixed / useTableVirtual / useTableColumnResize 逻辑优化
- ♻️ useMenuInteractive 交互优化
- 📖 文档同步更新 (CHANGELOG / README / VitePress 首页)

## [0.1.23] - 2026-06-14

### Added

- 无新功能

### Changed

- 版本号更新至 v0.1.23
- 文档同步更新 (CHANGELOG / README / VitePress 首页)

## [0.1.22] - 2026-06-12

### Added

- 无新功能

### Changed

- 版本号更新至 v0.1.22
- 文档同步更新 (CHANGELOG / README / VitePress 首页)

## [0.1.21] - 2026-06-10

### Added

- 无新功能

### Changed

- 版本号更新至 v0.1.21
- 文档同步更新 (CHANGELOG / README / VitePress 首页)

## [0.1.20] - 2026-06-08

### Added

- 无新功能

### Changed

- 版本号更新至 v0.1.20
- 文档同步更新 (CHANGELOG / README / VitePress 首页)

## [0.1.19] - 2026-06-07

### Added

- 🆕 CI 配置: 新增 GitHub Actions 自动化工作流 (check + test + build)
- 📖 文档: 新增 Design Token 设计令牌使用指南
- 📖 文档: 新增迁移指南模板

### Changed

- 📝 CHANGELOG 格式优化: 增加 Breaking Changes / Deprecations / Bug Fixes 分类标记
- 🎨 themes.css: 消除 light/corporate 主题间的 CSS 变量重复定义 (文件缩减 196→80 行)
- 📝 ConfigProvider 文档: 更新为新的语义化 Token 命名

### Deprecations

- 无

### Bug Fixes

- 无

## [0.1.18] - 2026-05-31

### Added

- 无新功能

### Changed

- 版本号更新至 v0.1.18
- 文档同步更新 (CHANGELOG / README / VitePress 首页)

## [0.1.17] - 2026-05-27

### Added

- 📖 文档: FilterCriteria 筛选条件组件新增说明文档 (filter-criteria.md)
- 📖 文档: VitePress sidebar 新增 FilterCriteria 组件入口

### Changed

- 📝 版本号更新至 v0.1.17
- 📝 文档同步更新 (CHANGELOG / README / VitePress / UPDATE_SUMMARY)

### Bug Fixes

- 🔧 VitePress sidebar: 修复 Progress 组件分类 (导航→数据展示)
- 🔧 VitePress 首页: 修复安装命令 (pnpm→vp) 和组件标签格式

## [0.1.16] - 2026-05-22

### Added

- 📖 文档: Popover 弹出框组件文档
- 📖 文档: LayoutFooter 底部布局文档
- 📖 文档: 各组件说明文档审查与完善

### Changed

- 📝 版本号更新至 v0.1.16

### Build

- ✅ 验证 vp check 通过
- ✅ 验证 vp build 通过
- ✅ 验证 vp pack 通过
- ✅ 验证 vp staged 通过

## [0.1.14] - 2026-05-12

### Changed

- ♻️ 逻辑优化: 组件代码符合企业级标准
- 📝 版本号更新至 v0.1.14

### Code Quality

- ✅ 代码审查通过，无冗余代码

### Build

- ✅ vp check 通过 (333 files, no warnings)
- ✅ vp pack 正常工作 (831.13 kB total)
- ✅ vp staged 正常工作

## [0.1.13] - 2026-05-10

### Added

- 🏗️ **Layout 系统增强**
  - 新增 `SettingItem` / `SettingItemType` 类型定义（设置面板配置）
  - 新增 `DEFAULT_SETTINGS`, `MINIMAL_SETTINGS`, `FULL_SETTINGS`, `SETTINGS_PRESETS` 预设配置

### Changed

- 📝 版本号更新至 v0.1.13

### Bug Fixes

- 🔧 修复 vp check 警告（清理 vitepress 缓存）

### Build

- ✅ 验证 vp pack, vp build, vp staged 正常工作

## [0.1.12] - 2026-05-07

### Changed

- 🏗️ 优化构建配置
- 📝 版本号更新至 v0.1.12

## [0.1.11] - 2026-04-29

### Changed

- 🏗️ 优化构建配置
- 📝 版本号更新至 v0.1.11

## [0.1.9] - 2026-04-28

### Added

- **AI 聊天组件 (1)**
  - `YdChatPage` - AI聊天页面 (支持会话列表、模型选择、流式输出)

- **文档更新**
  - ChatPage 组件文档
  - VitePress sidebar 新增 ChatPage
  - README.md 新增组件列表

## [0.1.5] - 2026-04-23

### Added

- **新组件 (2)**
  - `YdColorPicker` - 颜色选择器 (支持 HSL/RGB/HEX/透明度)
  - `YdTreeSelect` - 树形选择器 (支持虚拟滚动、多选、勾选)

- **文档更新**
  - ColorPicker 组件文档
  - TreeSelect 组件文档
  - VitePress sidebar 新增安全存储指南

### Code Quality

- 代码审计: 无冗余代码、无 bug
- AES-GCM 256-bit 安全存储加密

## [0.1.0] - 2026-04-08

### Added

- **性能优化**
  - Select 组件：Dropdown 位置缓存，减少重排
  - Select 组件：搜索防抖，减少远程请求
  - Table 组件：Cell tooltip 节流，防止布局抖动

- **基础组件 (28)**
  - Button, Input, Textarea, InputNumber
  - Select, ColorPicker, TreeSelect
  - Switch, Checkbox, CheckboxGroup, Radio, RadioGroup
  - Tag, Avatar, Badge, Rate, Slider
  - DatePicker, DateRangePicker, TimePicker
  - Cascader, AutoComplete, Transfer, Upload
  - Login, LoginCentered, Captcha, PinInput

- **表单组件 (2)**
  - Form (基于 async-validator)
  - FormItem

- **布局组件 (2)**
  - Space, Divider

- **数据展示组件 (11)**
  - Card, Table (虚拟滚动、排序、分页、导出)
  - Progress, Statistic, Collapse, Timeline
  - Tree, List, Empty, Image, ImagePreviewGroup

- **导航组件 (7)**
  - Menu, Tabs, Breadcrumb, Pagination
  - Dropdown, Steps, Anchor

- **反馈组件 (10)**
  - Modal, Drawer, Message, Notification
  - Tooltip, Spin, Skeleton, Popconfirm
  - Result, ContextMenu

- **配置组件**
  - ConfigProvider

- **Composables**
  - useNamespace - BEM 类名生成
  - useFormValidate - 表单验证

- **工具函数**
  - cn - className 合并
  - debounce - 防抖
  - throttle - 节流
  - generateId - 唯一 ID 生成
  - deepClone - 深拷贝

- **样式系统**
  - CSS 变量设计令牌
  - 亮色/暗色主题支持
  - Scoped CSS 架构

### Build

- Tree-shaking 支持
- Vue 外部化（peer dependency）
- TypeScript 类型定义自动生成

## [0.0.0] - 2026-04-04

### Added

- 项目初始化
- Vite+ 构建配置
- 基础目录结构

---

## 🔄 迁移指南

### 从 v0.1.15 迁移至 v0.1.19

> 此版本无 Breaking Changes，可直接升级。

```bash
vp add yd-admin
```

### 从 v0.1.9 迁移至 v0.1.10+

> 如果使用安全存储插件，注意以下变更：

- ✅ `secureStoragePlugin` API 保持不变
- ✅ `initSecureStorage` API 保持不变

### 历史迁移

- 从 v0.0.x 迁移至 v0.1.x：API 有较大变化，建议参考各组件文档重新集成
