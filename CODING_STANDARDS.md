# yd-admin 编码规范

本文档定义了 yd-admin Vue 3 组件库的代码规范、样式规范、目录结构和组件开发规范。所有贡献者必须遵循这些规范以保持代码库的一致性和可维护性。

---

## 1. 代码规范

### 1.1 TypeScript 规范

项目已配置 `tsconfig.json`，启用以下严格选项：

```json
{
  "compilerOptions": {
    "strict": true,
    "verbatimModuleSyntax": true,
    "noUnusedLocals": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "esModuleInterop": true,
    "isolatedModules": true,
    "skipLibCheck": true
  }
}
```

**强制要求：**

- 所有代码必须通过 `vp check` 检查
- **禁止使用 `any` 类型**（oxlint 错误），必须使用具体类型或 `unknown`
- 禁止声明未使用的局部变量 (`noUnusedLocals: true`)
- **类型导入必须使用 `import type`**（因 `verbatimModuleSyntax: true`）
- 接口名称使用 PascalCase，推荐语义化命名（无需 `I` 前缀）
- 类型别名使用有意义的名称，避免 `T`、`U` 等单字母（除非是泛型参数）

**类型定义位置：**

- 全局类型定义: `src/types/index.ts`
- 跨模块共享类型: `src/components/{category}/types.ts`（如 `form/types.ts`）
- 组件专属类型: `src/components/{category}/{component}/types.ts`

### 1.2 Vue 组件规范

**组件定义：**

```typescript
// ✅ 正确 - 必须使用 Yd 前缀
defineOptions({
  name: "YdButton",
});

// ❌ 错误
defineOptions({
  name: "Button", // 缺少 Yd 前缀
});
```

**组件文件命名：**

| 类型            | 命名方式   | 示例                                         |
| --------------- | ---------- | -------------------------------------------- |
| 组件目录        | kebab-case | `src/components/base/button/`                |
| 组件文件        | kebab-case | `button.vue`, `chat-message.vue`             |
| 类型定义文件    | `types.ts` | `src/components/data-display/table/types.ts` |
| Composable 文件 | kebab-case | `use-namespace.ts`, `use-chat.ts`            |

**例外情况：**

- 当组件需要导出多个子组件时，可使用 PascalCase 文件名（如 `SchemaForm.vue`），但应在下一个版本中迁移为 kebab-case

**Script Setup 规范：**

```typescript
<script setup lang="ts">
import { computed } from "vue";
// 类型导入放最前面（verbatimModuleSyntax 要求）
import type { ComponentSize } from "../../../types";
import type { FormContext } from "../../form/types";

// Props 定义
interface Props {
  size?: ComponentSize;
  variant?: "primary" | "default";
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  size: undefined,
  variant: "default",
  disabled: false,
});

// Emits 定义（推荐泛型语法）
const emit = defineEmits<{
  (e: "click", event: MouseEvent): void;
  (e: "change", value: string): void;
}>();
</script>
```

**Props / Events / Exposed Methods 命名规范：**

组件属性、事件与暴露方法的完整命名规范（含通用语义维度标准映射表、与主流库对照、自查清单）见 [第 9 章 组件命名规范](#9-组件命名规范)。本章仅保留强制底线：

- Props 在 `<script>` 中用 **camelCase** 定义，模板中通过 **kebab-case** 传递（如 `:model-value`）
- 事件名使用 **kebab-case** 或 `update:` 前缀，禁止使用 `on` 前缀（Vue 会自动添加）
- 组件名必须 `Yd` 前缀 + PascalCase（见 1.2 节）

**Slots 命名规范：**

- 默认插槽: 不使用 name
- 命名插槽: `prefix`, `suffix`, `header`, `footer`, `empty`
- 具名插槽统一 kebab-case（如 `v-slot:page-header`）
- 作用域插槽数据对象用 camelCase（如 `{ row, index }`）

---

## 2. 样式规范

### 2.1 Design Tokens 分层架构

项目使用 Design Tokens 模式，所有样式变量定义在 `src/styles/tokens.css`，采用三层架构：

```
Layer 1: Primitive Tokens（原始层）
  ├─ color.css        → --yd-color-primary-500, --yd-spacing-xs
  ├─ spacing.css      → --yd-spacing-md, --yd-spacing-lg
  ├─ typography.css   → --yd-font-size-sm, --yd-line-height-base
  ├─ shadow.css       → --yd-shadow-sm, --yd-shadow-md
  └─ animation.css    → --yd-transition-fast, --yd-ease-in-out

Layer 2: Semantic Tokens（语义层）
  └─ semantic.css     → --yd-text-muted, --yd-color-fg, --yd-color-bg

Layer 3: Component Tokens（组件层）
  └─ component.css    → --yd-button-padding-x, --yd-chart-color-1
```

**导入顺序（tokens.css）：**

```css
@import "./tokens/color.css";
@import "./tokens/spacing.css";
@import "./tokens/typography.css";
@import "./tokens/shadow.css";
@import "./tokens/animation.css";

@import "./tokens/semantic.css";
@import "./tokens/component.css";

@import "./tokens/themes.css"; /* 主题覆盖 */
@import "./tokens/ai.css"; /* AI 语义令牌 */
@import "./tokens/base.css"; /* 全局基础样式 */
```

**变量命名空间：**

```css
/* 组件级联: --yd-[component]-[property] */
--yd-button-primary-bg: var(--yd-color-primary-500);
--yd-button-primary-color: #ffffff;

/* 语义化: --yd-[semantic]-[property] */
--yd-color-fg: #111827;
--yd-color-bg: #ffffff;
```

**必须使用的 CSS 变量：**

```css
/* 颜色 */
--yd-color-primary-500  /* 主色 */
--yd-color-fg           /* 文字 */
--yd-color-bg           /* 背景 */
--yd-color-muted        /* 次级背景 */
--yd-color-border       /* 边框 */

/* 间距 */
--yd-spacing-xs: 4px;
--yd-spacing-sm: 8px;
--yd-spacing-md: 12px;
--yd-spacing-base: 16px;
--yd-spacing-lg: 20px;
--yd-spacing-xl: 24px;

/* 圆角 */
--yd-radius-sm: 4px;
--yd-radius-base: 6px;
--yd-radius-md: 8px;
--yd-radius-lg: 12px;

/* 过渡 */
--yd-transition-fast: 150ms ease;
--yd-transition-base: 200ms ease;
--yd-transition-slow: 300ms ease;

/* 阴影 */
--yd-shadow-sm;
--yd-shadow-base;
--yd-shadow-md;
--yd-shadow-lg;

/* 字号 */
--yd-font-size-xs: 12px;
--yd-font-size-sm: 14px;
--yd-font-size-base: 16px;
```

### 2.2 BEM 类名规范

**推荐使用 `useNamespace` 生成 BEM 风格类名：**

```vue
<script setup lang="ts">
import { useNamespace } from "../../../composables/use-namespace";

const ns = useNamespace("yd-button");
</script>

<template>
  <button :class="[ns.b(), ns.m(props.variant), { 'is-disabled': props.disabled }]">
    <span :class="ns.e('content')">
      <slot />
    </span>
  </button>
</template>

<!-- 生成的类名：
.yd-button                    → Block
.yd-button__content            → Element
.yd-button--primary            → Modifier
.yd-button.is-disabled         → State
.yd-button__content--large     → Element + Modifier
-->
```

**传统 scoped style 规范（备选）：**

```vue
<style scoped>
.yd-button {
  /* 使用 CSS 变量，不使用硬编码值 */
  padding: var(--yd-spacing-sm) var(--yd-spacing-base);
  font-size: var(--yd-font-size-sm);
  border-radius: var(--yd-radius-base);
  transition: all var(--yd-transition-base);
}

/* BEM 变体 */
.yd-button--primary {
}
.yd-button--disabled {
}
.yd-button__icon {
}
.yd-button__loading {
}
</style>
```

**样式类命名规则：**

- 根类: `yd-[component]` (如 `.yd-button`)
- 变体/状态: `yd-[component]--[variant]` (如 `.yd-button--primary`)
- 子元素: `yd-[component]__[element]` (如 `.yd-button__icon`)

**例外 — 复杂组件非 scoped 样式：**

极少数复杂组件（如 `table.vue`）使用非 scoped 的 `<style>` 标签，原因：

1. 组件通过 `<Teleport to="body">` 渲染浮层（右键菜单等），Teleport 内的元素不受父组件 scoped 限制
2. 子组件（table-header、table-body、table-pagination）共享同一 BEM 命名空间，需要父组件定义基础样式
3. 组件使用 BEM 命名（`.yd-table__*`）降低全局冲突风险

此类例外需在代码注释中说明原因，且仅限于确实需要全局样式的复杂组件。

### 2.3 暗色主题支持

所有组件必须支持暗色主题，通过 `[data-theme="dark"]` 选择器实现：

```css
/* 亮色模式（默认） */
.yd-button {
  background: var(--yd-color-bg);
  color: var(--yd-color-fg);
}

/* 暗色模式覆盖 */
[data-theme="dark"] .yd-button {
  background: var(--yd-color-bg-dark);
  color: var(--yd-color-fg-dark);
}
```

**企业主题支持：**

```css
[data-theme="corporate"] .yd-sidebar {
  background: var(--yd-color-corporate-sidebar);
}
```

---

## 3. 目录结构规范

### 3.1 源码目录

```
src/
├── components/          # 组件目录
│   ├── base/            # 基础组件 (button, input, select...)
│   ├── form/            # 表单组件 (form, form-item)
│   ├── layout/          # 布局组件 (layout, space, divider)
│   ├── data-display/    # 数据展示 (table, card, tree...)
│   ├── navigation/      # 导航组件 (menu, tabs, pagination...)
│   ├── feedback/        # 反馈组件 (modal, drawer, message...)
│   ├── config-provider/ # 全局配置
│   └── index.ts         # 组件统一导出
├── composables/         # 组合式函数（必须以 use 开头）
│   ├── index.ts
│   ├── use-namespace.ts
│   ├── use-config.ts
│   └── use-chat.ts
├── constants/           # 常量
├── locales/             # 国际化
│   ├── index.ts
│   └── langs/
│       ├── zh-CN.json
│       ├── zh-Hant.json
│       └── en-US.json
├── resolver/            # unplugin-vue-components resolver
├── router/              # 路由相关
├── stores/              # Pinia stores
├── styles/              # 样式
│   ├── tokens.css       # CSS 变量入口
│   ├── tokens/          # Design Tokens 分层文件
│   │   ├── color.css
│   │   ├── spacing.css
│   │   ├── semantic.css
│   │   ├── component.css
│   │   └── themes.css
│   └── index.ts
├── types/               # 类型定义
├── utils/               # 工具函数
│   ├── index.ts         # 统一导出
│   ├── cn.ts            # class 合并
│   └── secure-storage.ts
└── index.ts             # 库主入口
```

### 3.2 组件目录结构

**标准结构：**

```
src/components/{category}/{component-name}/
├── {component-name}.vue    # 主组件文件
├── types.ts                # 类型定义（如需导出类型）
└── index.ts                # 导出入口（必须）
```

**示例：**

```
src/components/base/button/
├── button.vue      # defineOptions({ name: "YdButton" })
└── index.ts        # export { default as YdButton } from "./button.vue";

src/components/data-display/table/
├── table.vue
├── table-header.vue
├── table-body.vue
├── types.ts        # 导出 Column, TableSize 等共享类型
└── index.ts
```

**分类索引文件：**

每个分类必须有 `index.ts` 聚合导出：

```typescript
// src/components/base/index.ts
export { default as YdButton } from "./button/button.vue";
export { default as YdIcon } from "./icon/icon.vue";
export { default as YdChatMessage } from "./chat-message/chat-message.vue";

// 导出类型
export type { ChatMessageProps } from "./chat-message/types";
```

---

## 4. 组件开发规范

### 4.1 组件创建流程

1. 创建目录: `src/components/[category]/[component-name]/`
2. 创建组件: `[component-name].vue`
3. 创建类型: `types.ts`
4. 创建导出: `index.ts`
5. 更新分类导出: `src/components/[category]/index.ts`

### 4.2 组件模板

```vue
<template>
  <div :class="classes">
    <slot />
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { cn } from "../../../utils";
import { useConfig } from "../../../composables/use-config";
import type { ComponentSize, ComponentVariant } from "../../../types";

defineOptions({
  name: "YdComponentName",
});

interface Props {
  /** 尺寸 */
  size?: ComponentSize;
  /** 变体 */
  variant?: ComponentVariant;
  /** 禁用 */
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  size: undefined,
  variant: "default",
  disabled: false,
});

const emit = defineEmits<{
  (e: "click", event: MouseEvent): void;
}>();

const { size: configSize } = useConfig();

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() =>
  cn(
    "yd-component-name",
    `yd-component-name--${props.variant}`,
    `yd-component-name--${resolvedSize.value}`,
    props.disabled && "yd-component-name--disabled",
  ),
);
</script>

<style scoped>
.yd-component-name {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: var(--yd-spacing-sm) var(--yd-spacing-base);
  font-size: var(--yd-font-size-sm);
  border-radius: var(--yd-radius-base);
  transition: all var(--yd-transition-base);
}

.yd-component-name--primary {
  color: var(--yd-color-primary-500);
}

.yd-component-name--disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
</style>
```

### 4.3 组件分类

| 分类         | 组件示例                         | 说明         |
| ------------ | -------------------------------- | ------------ |
| base         | Button, Input, Select, Switch... | 基础表单组件 |
| form         | Form, FormItem                   | 表单容器     |
| layout       | Layout, Space, Divider           | 布局组件     |
| data-display | Table, Card, Tree, List...       | 数据展示     |
| navigation   | Menu, Tabs, Pagination...        | 导航组件     |
| feedback     | Modal, Drawer, Message...        | 用户反馈     |

---

## 5. Git 提交规范

### 5.1 提交信息格式

```
<type>(<scope>): <subject>

<body>

<footer>
```

**Type 类型：**

| Type     | 说明      | 示例                             |
| -------- | --------- | -------------------------------- |
| feat     | 新功能    | feat(button): add plain variant  |
| fix      | Bug 修复  | fix(input): resolve v-model sync |
| style    | 样式修改  | style(button): update padding    |
| refactor | 重构      | refactor(select): extract logic  |
| perf     | 性能优化  | perf(table): add virtual scroll  |
| test     | 测试相关  | test(form): add validation       |
| docs     | 文档更新  | docs(readme): update usage       |
| chore    | 构建/工具 | chore(eslint): add rule          |

**Scope 范围：**

- 组件名（小写 kebab-case）: `button`, `input`, `select`, `data-table`
- 组件分类（新建组件归属）: `components`（通用）/ 具体分类名 `base` `form` `layout` `data-display` `navigation` `feedback` `config-provider`
- 模块: `types`, `styles`, `utils`, `locales`, `stores`
- 跨模块基础设施: `build`, `ci`, `deps`

**提交示例：**

```bash
# 新功能
git commit -m "feat(button): add plain variant support"

# Bug 修复
git commit -m "fix(input): resolve v-model sync issue"

# 样式更新
git commit -m "style(tokens): add dark theme variables"
```

### 5.2 分支命名

```
feature/button-plain-variant
fix/input-model-sync
refactor/select-logic
```

### 5.3 提交身份与时间

本仓库的提交统一使用 `jyd <1585337481@qq.com>`，提交时间落在**早上 07:00 之前**或**晚上 20:00 之后**。

```bash
pnpm commit -m "feat(button): add plain variant support"
```

`pnpm commit`（`scripts/commit.mjs`）会：

1. 以 `jyd <1585337481@qq.com>` 覆盖作者与提交者身份 —— 不依赖本机 `user.name` / `user.email`，且**不写入**仓库配置项，其他仓库不受影响；
2. 若当前时间落在 07:00–20:00，把 `GIT_AUTHOR_DATE` / `GIT_COMMITTER_DATE` 改写为当日 07:00 前的随机时刻；窗口内提交则保留真实时间。

仓库本地已经设置好 `user.name=jyd` / `user.email=1585337481@qq.com`，因此直接 `git commit` 的身份也是对的，**只是时间不会被改写**。需要满足时间窗口时一律走 `pnpm commit`。

> 若要用 `git commit` 的其他参数（`--amend`、`--no-verify` 等），直接跟在后面即可：`pnpm commit --amend --no-edit`。

### 5.4 本地钩子（pre-commit / commit-msg）

`package.json` 的 `simple-git-hooks` 配置了两个钩子，`pnpm install`（`prepare`）时自动安装；重装可用 `pnpm git-hooks:install`：

- **`pre-commit`**：`pnpm check && pnpm guard && pnpm validate:types && pnpm test` —— 本地提交前的完整门禁，失败即中止提交。
- **`commit-msg`**：`vp check`（lint + format 检查）。

**提交被 hook 拦下时的正确做法**：修复问题后**重新提交（新 commit）**，不要用 `--amend` 掩盖，也不要 `--no-verify` 跳过 —— 跳过 hook 的提交正是 2026-11-21 审计发现「红测试落库」的直接原因（原工作区 hook 未生效，3 个提交把 21 例红测试推上远端）。

**验证 hook 是否生效**（换新克隆或怀疑 hook 未装时执行）：

```bash
# 1. 确认钩子文件存在且内容非空
ls -la .git/hooks/pre-commit .git/hooks/commit-msg

# 2. 负向验证：制造一个必然失败的提交，确认被拦截
echo "// hook check" >> package.json
git add package.json
pnpm commit -m "test: hook verification"   # 应被 pre-commit 拦下（exit != 0）
git restore --staged package.json && git checkout -- package.json

# 3. 若被跳过，检查环境变量（该值为 1 时 simple-git-hooks 直接放行）
echo "SKIP_SIMPLE_GIT_HOOKS=$SKIP_SIMPLE_GIT_HOOKS"
```

> `commit-msg` 只跑 `vp check`，不拦截提交信息格式 —— 格式靠约定与 `pnpm commit` 入口保证；若要机器强制，可在 `commit-msg` 里加 commitlint（当前未引入）。

> ⚠️ **私有机制，公开前移除**（2026-11-21 决策）：时间改写模式在公开仓库里可识别、可争议。`scripts/commit.mjs`、`tests/scripts-commit.test.ts`、`package.json` 的 `"commit"` 脚本以及本节时间窗口的描述，在仓库公开开源前必须全部移除或改写为无时间改写的版本。公开后只保留「Conventional Commits + 固定身份」两件事。

---

## 6. 构建与发布

### 6.1 常用命令

```bash
# 安装依赖
vp install

# 文档站 + 组件 playground（无独立 demo 应用）
pnpm docs:dev

# 代码检查 (lint + format check，不含类型检查)
vp check

# 运行测试 (vp test：Vitest 内核 + happy-dom)
vp test

# 构建库到 dist/（必须走 npm build 脚本）
pnpm build

# 库监听模式 (npm dev 脚本)
pnpm dev
```

> 说明：仓库**没有独立 demo 应用**，交互式示例在 `docs/.vitepress/theme/playground/`，用 `pnpm docs:dev` 启动。`pnpm build` = `vp pack && node scripts/build-styles.mjs`；**单独 `vp pack` 不会产出 `dist/tokens.css` 与 `dist/styles/*.css`，也不会注入 CSS 的 `exports` 子路径**，发布会得到残缺包。验证顺序见 AGENTS.md（CI 复用同一链作为可复查记录，见 6.3）：`pnpm check` → `pnpm test` → `pnpm build` → `pnpm validate:exports` → `pnpm validate:types`。

### 6.2 发布流程

1. 更新版本号: 修改 `package.json` 中的 `version`，并在 `CHANGELOG.md` 记录归因
2. 构建: `pnpm build`（**不要单独跑 `vp pack`**，原因见 6.1）
3. 校验导出、闭包、体积与类型: `pnpm validate:exports`、`pnpm validate:entry-closure`、`pnpm validate:size`、`pnpm validate:types`、`pnpm validate:types:docs`
4. 发布: `npm publish`；GitHub 上打 tag 触发 `publish.yml` 自动发布（含 tag↔版本一致性校验与 exports/entry-closure/types 校验）

### 6.3 持续集成（CI）：GitHub Actions 已接入（2026-11-21 更新）

**现状**：GitHub 远端（`github.com/202161217/yd-admin`）已启用 3 个工作流：`.github/workflows/ci.yml`（门禁）、`docs-deploy.yml`（VitePress 文档站部署到 GitHub Pages）、`publish.yml`（发版）。Gitee `origin`（`gitee.com/yuandingjyd/yd-admin`）保留作镜像；GitHub Actions 只在 GitHub 上触发。历史沿革：2026-10-13 曾因「唯一远端是 Gitee、Actions 从未触发」删除旧 `ci.yml`，2026-11-11 随 GitHub 迁移重新接入，原决策前提已失效。

**门禁链**：CI 复用与本地完全一致的一条链，作为 PR 的可复查记录：

```bash
pnpm check && pnpm test && pnpm build \
  && pnpm validate:exports && pnpm validate:types \
  && pnpm validate:types:docs && pnpm validate:size
```

> ⚠️ `pnpm validate:types:demo` 已随 `apps/demo` 删除而不存在，不要写进任何命令链（含 CI）。CI 的 `node-version` 必须与 `package.json` `engines.node`（`^22.18.0 || ^24.11.0 || >=26.0.0`）一致；`prepare: vp config && simple-git-hooks` 在 CI 中会尝试写 hooks，需确认其在该环境无害。

**因此必须遵守**：

- **不要假设「CI 会拦住」**。任何门禁都必须在本地真跑过才算数（`pnpm check` 只做 format + lint，**不做类型检查**）。CI 是可复查记录，不是本地执行的替代品。
- 覆盖率阈值（行/函数/语句 80、分支 79）**不是门禁**，仅在 `pnpm test:coverage` 时生效 —— 详见 7.2。
- ✅ **Node 版本声明已对齐工具链（2026-10-13）**：`package.json` 的 `engines.node`、`.nvmrc`、
  `docs/guide/getting-started.md` 三处曾**都写 Node 18**，而 `vite-plus@1.1.0` 的 engines 是
  `^22.18.0 || ^24.11.0 || >=26.0.0`（`vite` 同族）—— 18 / 20 根本跑不起来。
  现已统一为该值（`engines.node` 直接照抄工具链的声明，避免再次漂移）。
  **将来接入 CI 时，`node-version` 矩阵必须与 `engines.node` 一致。**

---

## 7. 测试规范

### 7.1 测试文件位置与命名

`tests/` 以**扁平目录为主**：绝大多数测试文件直接位于 `tests/` 根；现存少量子目录
（`base/`、`composables/`、`data-display/`、`helpers/`）为既成事实。**新测试默认放扁平根**，
文件命名 `tests/<target>.test.ts`（**不是** `.spec.ts`）；确需子目录时仅限与既有四类
同性质的内容。
一个组件/组合式函数/工具可对应多个测试文件，用后缀区分职责（`-extended` / `-extra` / `-branches`）。

```
tests/
├── button.test.ts             # 组件基础行为
├── dropdown.test.ts
├── dropdown-extended.test.ts  # 同一组件的扩展场景
├── use-crud-page-filter.test.ts   # composable
├── utils.test.ts
└── utils-index.test.ts            # 同一目标按模块拆分
```

### 7.2 测试规范

- 使用 Vitest 内核 + Happy DOM（统一通过 `vp test` 运行）
- 测试 API **必须从 `vite-plus/test` 导入**，不得从 `vitest` 直接导入（项目封装了 happy-dom 等运行环境）：
  `import { describe, test, expect, vi } from "vite-plus/test"`
- 使用 `@vue/test-utils` 的 `mount` 进行组件测试
- 覆盖率目标: 行/函数/语句 ≥ 80%、分支 ≥ 79%（阈值见 `vite.config.ts`）。**这是「本地按需」指标，不是门禁**：配置无 `enabled: true`，仅 `pnpm test:coverage` 时生效，`pnpm test` 不采集，仓库内也没有任何环节强制它（CI 亦不运行，见 `AGENTS.md`）。实测基线数字**以 AGENTS.md 为唯一维护处，勿在此复制**。
- 新增行为必须补测试（`tests/**/*.test.ts`，从 `vite-plus/test` 导入）—— 虽无自动门禁，但这是评审要求，不得因为「没有门禁」而省略。

```typescript
import { describe, test, expect } from "vite-plus/test";
import YdButton from "./button.vue";
import { mount } from "@vue/test-utils";

describe("YdButton", () => {
  test("renders correctly", () => {
    const wrapper = mount(YdButton, {
      slots: { default: "text" },
    });
    expect(wrapper.text()).toBe("text");
  });
});
```

---

## 8. 国际化

### 8.1 国际化文件位置

```
src/locales/
├── index.ts        # 聚合导出 (vue-i18n messages / 语言包注册)
└── langs/
    ├── zh-CN.json    # 简体中文文案（**基准包**，key 集合以它为准）
    ├── zh-Hant.json  # 繁體中文文案（由 zh-CN 按字符级转换生成，见下）
    └── en-US.json    # 英文文案
```

> 用户可见字符串（如 `confirmText`、`cancelText`、空状态文案）**必须同时**维护在 `langs/` 下
> **所有**语言包中，保持 key 完全一致（`zh-CN` 为基准）。

**新增语言包 = 一个文件 + 一条登记**（2026-10-13 起）：

1. 把 `src/locales/langs/<locale>.json` 放进目录 —— `import.meta.glob("./langs/*.json")`
   会**自动加载**它，`scripts/check-locales.js` 也会**自动**把它纳入 key 一致性校验；
2. 在 `src/locales/index.ts` 的 `supportedLocales` 里补一条 `{ label, value }`。

> ⚠️ **守卫的语言包列表是「发现」出来的，不是写死的**。历史上它硬编码 `zh-CN` / `en-US`
> 两个文件，代价是**新增第三种语言时守卫自动漏掉它** —— 新包 key 少一半也照样绿。
> 同理 `mergePacksFor` 不再写死「当前语言 + 兜底语言」，而是合并**全部**已加载的包：
> 写死列表会让「宿主语言是第三种语言」时那个包根本进不了宿主实例。

> ⚠️ `zh-Hant` 是**机器转换**（OpenCC `s2t`，字符级）产出的，不含地区特定用词 ——
> 因此用**文字**子标签而非地区子标签（`zh-TW` / `zh-HK`）。若要针对某地区做人工校订，
> 请**另开一个地区包**（如 `zh-HK.json`），不要就地改 `zh-Hant.json`（它同时服务所有繁体使用者）。

### 8.2 使用方式

```vue
<script setup lang="ts">
import { useI18n } from "vue-i18n";

const { t } = useI18n();

// 使用
const okText = t("common.confirm");
</script>
```

---

## 附录

### A. CSS 变量速查表

| 变量                     | 默认值        | 说明     |
| ------------------------ | ------------- | -------- |
| `--yd-color-primary-500` | `#3b82f6`     | 主色     |
| `--yd-color-success`     | `#22c55e`     | 成功     |
| `--yd-color-warning`     | `#f59e0b`     | 警告     |
| `--yd-color-error`       | `#ef4444`     | 错误     |
| `--yd-font-sans`         | `DM Sans...`  | 正文字体 |
| `--yd-font-display`      | `Fraunces...` | 标题字体 |

### B. 组件尺寸映射

| size prop | padding   | font-size |
| --------- | --------- | --------- |
| mini      | 4px 8px   | 12px      |
| small     | 6px 12px  | 13px      |
| medium    | 8px 16px  | 14px      |
| large     | 10px 20px | 16px      |

> 默认尺寸通过 `ConfigProvider` 的 `size` 属性配置，默认为 `medium`。

### C. 常用工具函数

```typescript
import { cn, debounce, throttle, generateId, deepClone } from "yd-admin";
```

| 函数       | 说明       | 用法                                |
| ---------- | ---------- | ----------------------------------- |
| cn         | 合并 class | `cn("base", condition && "active")` |
| debounce   | 防抖       | `debounce(fn, 300)`                 |
| throttle   | 节流       | `throttle(fn, 100)`                 |
| generateId | 生成 ID    | `generateId("btn")`                 |
| deepClone  | 深拷贝     | `deepClone(obj)`                    |

---

## 9. 组件命名规范

本章定义组件 **Props（属性）、Events（事件）、Exposed Methods（暴露方法）** 的命名标准，目标是消除同义维度多命名并存的问题，使 yd-admin 的命名与 Element Plus / Ant Design Vue / Naive UI / Arco Design 等主流库保持一致，降低使用者心智负担。

### 9.1 基本原则

1. **单一标准名**：每个语义维度在全库只允许一种属性名，禁止同义多词（如 `variant` / `type` / `status` / `mode` 不得混用表达同一概念）。
2. **camelCase 定义，kebab-case 传递**：Props 与 Emits 在 `<script>` 中一律 camelCase；在模板绑定或文档示例中用 kebab-case（`:model-value`、`@row-click`）。
3. **布尔属性优先使用裸形容词**（如 `disabled`、`readonly`、`editable`），特定场景使用前缀（见 9.3）。
4. **事件用动词或动宾短语**，方法用命令式动词。
5. **不与原生 DOM 属性冲突**：传递原生属性时用 `native` 前缀（如 `nativeType`、`nativeTitle`）。

### 9.2 组件名规范

- 格式：`Yd` 前缀 + PascalCase，如 `YdButton`、`YdDataTable`、`YdTreeSelect`。
- 文件名：`kebab-case.vue`，如 `button.vue`、`tree-select.vue`。
- 子组件 / 夹点：文件名为 `kebab-case.vue`（如 `button-group.vue`），组件名为 `Yd` 前缀 + PascalCase（如 `YdButtonGroup`）。

### 9.3 Props 通用语义维度标准映射表（核心）

> 下表为全库**唯一标准**。新增组件时，对应语义必须直接使用左列标准名，不得自创。其中取值为推荐的全局取值约定。

| 语义维度            | 标准属性名        | 类型 / 取值约定                                                                                                                                                                                                                                                                                                                           | 禁止使用的别名（现状需整改）                                                   |
| ------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 组件尺寸            | `size`            | `"mini" \| "small" \| "medium" \| "large"`（默认由 ConfigProvider 注入）                                                                                                                                                                                                                                                                  | —                                                                              |
| 视觉变体            | `variant`         | `"default" \| "primary" \| "success" \| "warning" \| "error" \| "info" \| "outline" \| "dashed" \| "text" \| "link"`（= `ComponentVariant`）                                                                                                                                                                                              | `type`（业务类型除外，见下）、`kind`                                           |
| 业务类型 / 结构形态 | `type`            | 组件特定业务语义、结构形态或场景预设，**值集为组件自定义**（如 tabs 的 `line/card/chrome`、radio-group 的 `default/button`、divider 的 `dashed/dotted`、empty 的场景预设、table 列的 `seq/checkbox/radio`）。判定规则：值集 ⊆ `ComponentVariant` → 必须用 `variant`；值集为布局方向 → 必须用 `mode`（如 timeline 的 `default/alternate`） | 不得用 `type` 表达语义/状态颜色变体（如 `success/warning/error/info`）         |
| 流程/结果状态       | `status`          | `"wait" \| "process" \| "finish" \| "error" \| "success" \| "warning" \| "info"`                                                                                                                                                                                                                                                          | `state`                                                                        |
| 布局模式            | `mode`            | `"vertical" \| "horizontal" \| "flat" \| "recursive" \| "single" \| "multiple"` 等                                                                                                                                                                                                                                                        | `layout`（除布局组件自身）                                                     |
| 浮层方位            | `placement`       | `"top" \| "bottom" \| "left" \| "right" \| "top-start" ...`                                                                                                                                                                                                                                                                               | `position`（浮层场景）                                                         |
| 文本对齐            | `align`           | `"left" \| "center" \| "right"`                                                                                                                                                                                                                                                                                                           | —                                                                              |
| 方向                | `direction`       | `"horizontal" \| "vertical"`                                                                                                                                                                                                                                                                                                              | `orientation`、`dir`                                                           |
| 书写方向（RTL）     | `textDirection`   | `"ltr" \| "rtl"`（= `TextDirection`，**仅 `YdConfigProvider`**）                                                                                                                                                                                                                                                                          | `dir`（HTML 属性留给 DOM 渲染，不作 prop 名）、`direction`（已被布局方向占用） |
| 形状                | `shape`           | `"round" \| "circle" \| "square"`                                                                                                                                                                                                                                                                                                         | 裸 `round`、`circle`                                                           |
| 边框                | `bordered`        | `boolean`                                                                                                                                                                                                                                                                                                                                 | `border`                                                                       |
| 朴素样式            | `plain`           | `boolean`                                                                                                                                                                                                                                                                                                                                 | —                                                                              |
| 禁用                | `disabled`        | `boolean`                                                                                                                                                                                                                                                                                                                                 | `disable`、`enable`                                                            |
| 只读                | `readonly`        | `boolean`（仅输入类）                                                                                                                                                                                                                                                                                                                     | `readOnly`                                                                     |
| 加载中              | `loading`         | `boolean`                                                                                                                                                                                                                                                                                                                                 | `spinning`、`pending`                                                          |
| 占位提示            | `placeholder`     | `string`（输入框**内部**占位）                                                                                                                                                                                                                                                                                                            | `tip`（仅作 slot 名保留）                                                      |
| 辅助提示文本        | `hint`            | `string`（字段**下方**常驻说明，`error` 存在时被覆盖）                                                                                                                                                                                                                                                                                    | `helperText`、`help`、`description`                                            |
| 校验错误文本        | `error`           | `string`（非空即视为校验失败并展示）                                                                                                                                                                                                                                                                                                      | `errorMsg`、`errorMessage`；`boolean` 取值（见下）                             |
| 清空能力            | `clearable`       | `boolean`（输入/选择类）                                                                                                                                                                                                                                                                                                                  | `allowClear`                                                                   |
| 前缀/后缀           | `prefix`/`suffix` | `string \| () => VNode`                                                                                                                                                                                                                                                                                                                   | `prepend`/`append`（插槽名可保留）                                             |
| 可见性              | `visible`         | `boolean`（仅弹层类如 Modal/Drawer/Dialog）                                                                                                                                                                                                                                                                                               | `show`（弹层开关统一用 `visible`）                                             |
| 主题模式            | `theme`           | `"light" \| "dark" \| "auto" \| "corporate"`，仅由 `ConfigProvider` 注入（见 [9.10](#910-主题统一体系)）                                                                                                                                                                                                                                  | 组件自维护的主题状态（本地只读覆盖除外，见 [9.10.1](#9101-主题定义)）          |
| 具体颜色            | `color`           | `string`                                                                                                                                                                                                                                                                                                                                  | —                                                                              |

> **`variant` 迁移机制**：配置对象（`CrudPageButtonConfig` / `FilterCriteriaButtonConfig` / `CrudPageAction` 等）历史上用 `type` 表达变体，
> 且 `YdButton` **没有** `type` prop——直接透传会被静默丢弃（渲染成默认样式）。此类配置保留 `type?: LegacyButtonVariant` 作为 `@deprecated`
> 别名，取值允许 `"danger"`（等价于标准的 `"error"`），并**必须**经 `src/utils` 的 `toButtonVariant()` 归一化后再绑定到 `:variant`。
> 新代码一律只写 `variant`，`"danger"` 不再作为合法取值。

> **`error` 取值约定**：`error` 只能是 `string`（要展示的校验文案），全库唯一例外 `YdPinInput` 的 `error?: boolean` 属违规——
> 仅需表达失败态、不附带文案时，标准名是 `invalid?: boolean`（`error` 保留给文案）。
> 这样 `error` 在整个库内只对应一种类型，避免 `v-if="error"` 与 `{{ error }}` 两种互斥用法混在同一属性名上。

**布尔属性前缀约定：**

| 前缀      | 含义         | 示例                                     |
| --------- | ------------ | ---------------------------------------- |
| `show`    | 控制元素显隐 | `showTooltip`、`showHeader`、`showClear` |
| `can`     | 能力许可     | `canEdit`、`canSelect`                   |
| `is`      | 状态判定     | `isActive`、`isCollapsed`                |
| `reserve` | 是否保留     | `reserveIconSpace`                       |

> **布尔属性命名原则**：
>
> - **裸形容词优先**：表示状态或能力的布尔属性直接使用形容词，如 `disabled`、`readonly`、`clearable`、`editable`、`draggable`、`resizable`、`filterable`、`bordered`（符合 Element Plus / Ant Design / Vuetify 等行业标准）
> - **使用前缀的场景**：
>   - `show*`：控制某个 UI 元素的显隐，如 `showHeader`、`showFooter`、`showTooltip`
>   - `can*`：表示权限或能力许可，如 `canEdit`、`canSelect`、`canDelete`
>   - `is*`：表示动态状态判定，如 `isActive`、`isCollapsed`、`isLoading`
>   - `reserve*`：表示是否保留某行为，如 `reserveKeyword`、`reserveIconSpace`
> - **避免使用 `enable*` 前缀**：除非语义上确实强调"启用/禁用某个可选功能"，否则优先使用裸形容词（如用 `editable` 而非 `enableEditing`，用 `draggable` 而非 `enableDragging`）

### 9.4 Events 事件规范

**格式：**

- 交互类事件用 **kebab-case 动词 / 动宾短语**：`click`、`change`、`focus`、`blur`、`row-click`、`cell-dblclick`、`page-change`、`tab-close`、`context-menu`。
- 双向绑定（v-model）事件一律 `update:` + **与 prop 名严格一致**（大小写一致）：
  - 单一绑定：`update:modelValue`
  - 多绑定：`update:visible`、`update:currentPage`、`update:pageSize`、`update:modelTabs`

**禁止项：**

1. 禁止同一语义同时提供 kebab 事件与 `update:` 事件（如分页不得既有 `page-change` 又有 `update:currentPage`，只保留 `update:currentPage`）。
2. 禁止 camelCase / PascalCase 事件名（HTML 不区分大小写，会丢失大小写信息）。
3. 禁止 `on` 前缀（Vue 模板 `@click` 已隐含）。

**事件语义约定（高频）：**

| 事件                       | 触发时机                    |
| -------------------------- | --------------------------- |
| `update:modelValue`        | v-model 值变更              |
| `change`                   | 值提交式变更（失焦/确认后） |
| `input`                    | 输入过程实时变更            |
| `select` / `select-change` | 选中项变更                  |
| `focus` / `blur`           | 聚焦/失焦                   |
| `open` / `close`           | 弹层展开/收起               |
| `confirm` / `cancel`       | 确认/取消操作               |
| `clear`                    | 清空                        |

### 9.5 Exposed Methods 暴露方法规范

通过 `defineExpose` 暴露给父组件 `ref` 调用的方法，需遵循：

1. **命令式动词开头 + camelCase**：`open()`、`close()`、`focus()`、`blur()`、`clear()`、`reset()`、`expandAll()`、`collapseAll()`、`scrollToField()`。
2. **查询类用 `get` 前缀**：`getValue()`、`getStats()`、`getRenderedHtml()`、`getLabel()`。
3. **纯数据属性不得进 expose**：`value`、`size`、`color` 等应为 prop 或 computed，禁止作为方法暴露（现状需整改）。
4. **异步动作**可加 `Async` 后缀或用动词短语：`exportAndDownload()`、`printPreview()`、`exportPng()`。
5. 方法名避免与事件名混淆（方法用动词原形，事件用过去式/名词化短语）。
6. **实例句柄暴露命名**：当 `defineExpose` 暴露的是组件实例句柄（供父组件 `ref.value.xxx` 直接调用其方法/属性）时，推荐使用 `<ComponentName>Ref` 或 `<componentName>Ref` 格式（如 `tableRef`、`markdownRef`），保持语义清晰即可。动作方法仍须遵守 1–5 条的动词短语约定。实例句柄必须在组件文档的 **Exposes** 节显式列出。

### 9.6 与主流组件库命名对照

新组件命名以 **Element Plus 体系为主参照**（同时兼容 Ant Design Vue / Naive UI / Arco），差异取舍如下：

| 维度     | yd-admin（本标准）     | Element Plus           | Ant Design Vue     | Naive UI    | 取舍说明                   |
| -------- | ---------------------- | ---------------------- | ------------------ | ----------- | -------------------------- |
| 组件前缀 | `Yd`                   | `El`                   | `A`                | `N`         | 已在 9.2 固定              |
| 尺寸     | `size`                 | `size`                 | `size`             | `size`      | 一致                       |
| 变体     | `variant`              | `type`*                | `variant`          | —           | 取 Ant/Arco 的 `variant`   |
| 清空     | `clearable`            | `clearable`            | `allowClear`       | `clearable` | 取 EP/Naive 的 `clearable` |
| 边框     | `bordered`             | —                      | `bordered`         | `bordered`  | 取 Ant/Arco                |
| 浮层方位 | `placement`            | `placement`            | `placement`        | `placement` | 一致                       |
| v-model  | `update:modelValue`    | 同左                   | 同左               | 同左        | 一致                       |
| 事件风格 | kebab-case + `update:` | kebab-case + `update:` | camelCase(`onXxx`) | kebab-case  | 取 EP/Naive kebab 风格     |

> *Element Plus 用 `type` 表达变体（如 `el-button type="primary"`），本标准统一改为 `variant`，避免与业务 `type` 冲突。

### 9.7 自查清单（PR 前必检）

新增 / 修改组件时，逐项确认：

- [ ] 组件名 `Yd` 前缀 + PascalCase，文件名 kebab-case
- [ ] Props 用 camelCase 定义；模板用 kebab-case 传递
- [ ] 通用语义维度使用了 [9.3](#93-props-通用语义维度标准映射表核心) 标准名，无 `type`/`variant`/`status`/`mode` 混用
- [ ] 布尔属性符合规范：裸形容词（`disabled`/`readonly`/`editable`）或合理使用前缀（`show*`/`can*`/`is*`/`reserve*`）
- [ ] 事件为 kebab-case 或 `update:propName`（propName 与 props 严格一致）
- [ ] 无 kebab 与 `update:` 表达同一语义的重复事件
- [ ] `defineExpose` 仅暴露命令式方法，无纯数据名词（`value`/`size`/`color`）
- [ ] 弹层开关统一 `visible`，无组件级 `theme` prop
- [ ] 已补充 `src/locales/langs/` 下**所有**语言包中的用户可见文案（如 `confirmText`/`cancelText`），各文件 key 与基准包 `zh-CN.json` 一致

### 9.8 存量整改优先级

针对历史组件中与本标准不符的命名，**执行「彻底革新」策略（2026-08-29 决议）：所有更名一次性落到位，不保留 `@deprecated` 别名、不做双轨过渡**。全部破坏性变更收敛在 0.3.0 一个版本发布，CHANGELOG 附迁移对照表，用户随版本升级一次改完。此前"先别名过渡、下个大版本移除"的策略即刻废除；代码中现存 `@deprecated` 别名（含 enable* 旧名、message/notification 的 type、expose 纯数据成员等）全部直接移除。

- **P0**：`status` 语义拆分（流程 vs 结果 vs 涨跌）；`variant` 移除 tooltip/popover 等写死的 `"tooltip"` 无意义值
- **P1**：`orientation` → `direction`；`border` → `bordered`；裸 `round`/`circle` → `shape`；弹层 `show` → `visible`
- **P2**：分页等 `page-change`/`page-size-change` 别名事件统一为 `update:currentPage` / `update:pageSize`；`spinning` → `loading`
- **P3**：移除**自维护**的组件级主题状态，统一由 `YdConfigProvider` 注入（见 [9.10](#910-主题统一体系)）。`theme` 支持 `light` / `dark` / `auto` / `corporate`，`corporate` 企业主题由 `themes.css` 的 `[data-theme="corporate"]` 提供；符合 [9.10.1](#9101-主题定义) 的只读本地覆盖（如 `markdown.theme`）保留，不视为违规。

**P4｜`exposed` / slots（见 9.5 / 9.9）**

- 暴露方法命名复核：动作方法用动词短语，实例句柄统一 `<ComponentName>-ref` 后缀（见 9.5 第 6 条）。
- 插槽 kebab-case 复核 + 禁止隐式全量透传（见 9.9 第 5 条）。

**`type` 属性使用规范（§9.11，2026-08-29 决议，参照 View UI Plus）**

View UI Plus（iView）是 `type` 用法最全的参照：它把 `type` 同时用于语义变体（Button/Alert/Message 的 `info/success/...`）、结构形态（Tabs 的 `line/card`、Tag 的 `border/dot`、Upload 的 `select/drag`）、选择模式（DatePicker 的 `date/month`）与功能类型（Table 列的 `index/selection/expand`、Icon 的图标名）。本库在其基础上按「一维一名」收敛：**语义变体剥离给 `variant`，布局排列剥离给 `mode`，`type` 专职"组件特定的结构形态 / 功能模式 / 场景预设"**。

新组件的 `type` 判定流程（按序自问，命中即停）：

1. 值集是语义/状态颜色（`info/success/warning/error/primary/...`，⊆ `ComponentVariant`）？→ 用 **`variant`**
2. 值集是布局方向或排列方式（`horizontal/vertical/left/alternate`）？→ 用 **`mode`**
3. 值集是流程/结果状态（`wait/process/finish/error`）？→ 用 **`status`**
4. 值集是形状（`circle/square/round`）？→ 用 **`shape`**
5. 值集是具体颜色？→ 用 **`color`**
6. 其余——组件特定的结构形态、功能模式、场景预设、原生语义（如原生 input type）→ 用 **`type`**

与 View UI Plus 的用法对照：

| 组件             | View UI Plus 用法                              | 本库标准                                                                         |
| ---------------- | ---------------------------------------------- | -------------------------------------------------------------------------------- |
| Button           | `type: primary/info/success/...`（语义变体）   | **`variant`**（§9.3 已定；配置对象 legacy `type` 经 `toButtonVariant()` 归一化） |
| Tag              | `type: border/dot`（形态）+ `color`            | 形态用 `type` ✓；颜色走 `color`/`variant`                                        |
| Tabs             | `type: line/card`                              | `type` ✓（本库扩展 `segment/border-card/chrome/rounded`）                        |
| Upload           | `type: select/drag`                            | `type` ✓（未来实现上传形态时）                                                   |
| DatePicker       | `type: date/month/daterange`                   | `type` ✓（`date/month/year`）                                                    |
| Table 列         | `type: index/selection/expand`                 | `type` ✓（`seq/checkbox/radio`）                                                 |
| Menu / Split     | `mode: horizontal/vertical`                    | `mode` ✓                                                                         |
| Progress         | 形态 + `status: normal/active/wrong/success`   | 形态 `type: line/circle/dashboard` ✓；流程状态 `status` ✓                        |
| Steps            | Step `status: wait/process/finish/error`       | `status` ✓                                                                       |
| Divider          | `type: horizontal/vertical` + `dashed` boolean | 方向归 `direction`（§9.3）；线型 `type: default/dashed/dotted` ✓                 |
| Message / Notice | `type: info/success/warning/error`             | **`variant`**（语义变体；`type` @deprecated 双轨过渡）                           |
| Icon             | `type`（图标名）                               | `name`（避免与上述语义混淆）                                                     |

存量整改结论：`Message`/`Notification`/`Toast`/`Modal` 工厂的语义 `type` → `variant`；`Timeline` 的 `type: default/alternate`（布局排列）并入 `mode`；`Tabs`/`RadioGroup`/`Progress`/`Divider`/`DatePicker`/`Empty`/`Table` 列/`Dropdown` 菜单项的 `type` **合法保留，不得整改**。

**发布策略（0.x 期间的 breaking 收敛决议，2026-08-29 修订为彻底革新）**

1. 0.x 期间所有破坏性更名（上表各批次）**以一次 minor 版本收敛发布**（0.3.0），不散落在多个版本。
2. **不保留 `@deprecated` 别名、不做双轨过渡**：更名直接生效，旧名即刻移除；迁移路径由 CHANGELOG 的迁移对照表与文档 API 表承载。
3. 每批更名须同步更新 `docs/components/*.md` 的 Props/Events 表与 demo 示例，并由 `scripts/check-naming.js` 守卫确认无回归（存量违规记录于 `scripts/naming-baseline.json`，整改后用 `--update-baseline` 收缩）。
4. `enable*` 前缀布尔属性一律废止（§9.3「裸形容词优先」）：只允许裸形容词标准名，别名已全部移除。
5. 守卫对带 `@deprecated` 注释的旧名豁免机制**保留**，用于未来确需过渡的场景；但按本策略，新整改不再产生 `@deprecated` 别名。

### 9.9 插槽（Slot）命名规范

插槽名遵循与 Props 一致的语义，统一约束如下：

1. **具名插槽用 kebab-case**：`<slot name="header" />`、`<slot name="prefix" />`。
2. **保留插槽名约定**（与主流库对齐，禁止自创）：

| 插槽名    | 含义                       |
| --------- | -------------------------- |
| `default` | 默认内容                   |
| `header`  | 头部                       |
| `footer`  | 底部                       |
| `prefix`  | 前置内容（输入/按钮前）    |
| `suffix`  | 后置内容（输入/按钮后）    |
| `prepend` | 前置附加（如 select 前项） |
| `append`  | 后置附加（如 select 后项） |
| `trigger` | 触发元素（弹层/下拉）      |
| `empty`   | 空状态                     |
| `loading` | 加载态                     |
| `icon`    | 图标位                     |
| `title`   | 标题位                     |
| `extra`   | 扩展操作区                 |

3. **作用域插槽（scoped slot）** 透传的数据对象命名用 camelCase：`{ row, index }`、`{ item, level }`。
4. **禁止使用 PascalCase / camelCase 作为模板中使用名**（模板中插槽名一律 kebab-case，如 `v-slot:page-header`）。
5. **禁止隐式全量透传（0.2.x 起强制执行）**：组件透传插槽时**必须**显式声明允许的插槽名（用 `defineSlots` 或白名单），禁止 `v-for="(_, name) in $slots" #[name]="..."` 这类无条件全量透传（导致插槽不可发现、且外部 camelCase 名会破坏 kebab 约定）。动态插槽变量（`v-slot:[slotName]`）的值**必须**为 kebab-case。
6. **禁止把「注册型插槽」挂到会被逐项渲染的插槽上（2026-10-13 D10 实证）**：一个插槽若作为
   **子组件注册点**（子组件 `onMounted` 里向祖先 `provide` 注册自己、并 mutate 一个祖先读取的
   响应式集合），它必须挂在**只渲染一次**的位置。若宿主**把这个插槽转发进每个单元格/每一行**
   （`YdTable` 的默认插槽即如此：它是单元格内容，会随数据行数×列数实例化），子组件就会
   **按实例重复注册** → 祖先集合无限增长 → `Maximum recursive updates exceeded`。
   判据：**「这个插槽实例化几次？」**答不出确切次数（或答案是「每行一次」）就不能当注册点。
   同类地雷还有两条：注册值若直接存**内联函数 prop**（父组件每次渲染新引用）会同样死循环，
   必须存**读 props 的稳定包装闭包**；`touch()` 类「通知祖先重算」必须由**签名指纹**把关
   （`JSON.stringify(标量/对象/数组) + Function.prototype.toString()`），签名没变不通知。

### 9.10 主题统一体系（0.2.x 起生效）

全库**仅 `YdConfigProvider` 一个主题入口**，组件不得自维护主题状态。主题统一管理，支持 `light` / `dark` / `auto` / `corporate` 四种模式。

#### 9.10.1 主题定义

| Prop    | 取值                                                          | 职责                                                     |
| ------- | ------------------------------------------------------------- | -------------------------------------------------------- |
| `theme` | `"light" \| "dark" \| "auto" \| "corporate"` 或 `ThemeTokens` | 全局主题模式，经 `ConfigProvider` 注入 `data-theme` 驱动 |

- `light` / `dark`：明暗模式，由 `themes.css` 的 `[data-theme="light"/"dark"]` 提供。
- `corporate`：企业主题（侧边栏深蓝 + 浅色头部 + 内容区浅色），由 `themes.css` 的 `[data-theme="corporate"]` 提供。
- `auto`：跟随系统偏好，运行时解析为 `light` / `dark`。
- `ThemeTokens`：内联 token 自定义（高级能力）。
- **主题注入原则**：优先通过 `YdConfigProvider` 经 `provide(YD_CONFIG_KEY, { theme, tokens })` 全局注入；组件通过 `inject(YD_CONFIG_KEY)` 读取。

**组件级 `theme` prop 的边界（判定规则）：**

组件声明 `theme` prop 只有在它是**只读本地覆盖（local override）**时才合规；一旦它是**自维护状态（self-managed state）**即违规。

| 模式                                                                        | 判定                                   | 是否合规 |
| --------------------------------------------------------------------------- | -------------------------------------- | -------- |
| 本地覆盖：`props.theme ?? 全局 theme`，组件不自行切换、不自行持久化         | 单一真源仍在全局，组件只是"临时改一眼" | ✅ 合规  |
| 自维护状态：组件内部 `ref` 持有主题、自带切换按钮/事件、自己写 localStorage | 出现第二个真源，与全局失同步           | ❌ 违规  |

合规的本地覆盖必须同时满足：

1. **默认值固定为 `"auto"`**——不传时行为与"完全删除该 prop"逐字节一致；
2. **解析顺序显式**：`props.theme && props.theme !== "auto" ? props.theme : config.theme`，全局值不可被本地 `auto` 覆盖掉；
3. **不得自行持久化或提供内置切换 UI**；组件内的切换控件必须把动作转发给 `config.setTheme()`，而不是改自己的 prop；
4. **只渲染解析结果**：绑定到 DOM（如 `:data-theme`）的必须是 `effectiveTheme` 之类的解析值，禁止把原始 `props.theme` 直接透传成属性；prop 的 JSDoc 首行写明"本地覆盖，不传则继承 ConfigProvider"。

参考实现：`YdMarkdown`（`markdown.vue` 的 `effectiveTheme`）——预览器需要"就这一块内容换个主题看看"，属场景 1；其工具栏的明暗按钮转发到 `config.setTheme`，符合第 3 条。
反例：布局侧栏自带的 `update:theme` 私有事件（已按 [9.10.3](#9103-受影响组件的收敛路径02x-落地) 收敛到 `v-model:theme` + 全局 setter）。

#### 9.10.2 企业主题（corporate）

`corporate` 是**主题维度**（非皮肤），与 `light` / `dark` 平级，由 `themes.css` 的 `[data-theme="corporate"]` 提供完整企业配色（侧边栏深蓝、头部浅色、内容区浅色）。布局在主题选择区提供「亮色 / 暗色 / 公司」三选项。

#### 9.10.3 受影响组件的收敛路径（0.2.x 落地）

| 组件                          | 现状                                                                                            | 0.2.x 目标                                                                                                                       |
| ----------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `YdConfigProvider`            | `theme` 支持 light/dark/auto                                                                    | 新增 `corporate` 主题值 + 全局 setter / 持久化                                                                                   |
| `YdMarkdown`                  | 本地 `theme` prop 作只读覆盖，`effectiveTheme` 回落到全局注入；工具栏切换转发 `config.setTheme` | ✅ 已符合 [9.10.1](#9101-主题定义) 的本地覆盖模式，保留 `theme` prop（无 `@theme-toggle` 之类私有事件）                          |
| `YdLayout` / `LayoutSettings` | `LayoutTheme = "light"\|"dark"\|"corporate"`，私有 `update:theme`                               | 主题区提供亮/暗/公司三选项，`corporate` 走 `themes.css` 全局规则，deprecated 事件（`theme-change` 等）移除，统一 `v-model:theme` |

> 说明：0.2.1 已落地上述主题统一架构（公司经典回归主题维度、皮肤概念移除、deprecated 事件清理）。
