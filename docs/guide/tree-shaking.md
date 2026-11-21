# 按需导入与 tree-shaking

本库的入口全部是**纯 re-export barrel**：`dist/index.js` 的顶层可执行语句为 0 条，
`package.json` 的 `sideEffects` 只标了 `./dist/style.css`。因此**生产构建**（Vite / Rollup /
webpack 5 production）对 `import { YdCard } from "yd-admin"` 本来就能正确剪枝。

但「能剪枝」不等于「没有成本」。这一页说明成本在哪、怎么规避，以及本库为此设了什么门禁。

## 成本在哪：静态闭包 ≠ 最终产物

打包器必须先**读入并分析**整个静态 import 图，才能判断哪些可以丢。这个图的规模就是
「静态闭包」，它和最终产物大小是两件事：

| 入口                               | 静态闭包 | 模块数 |
| ---------------------------------- | -------- | ------ |
| `yd-admin`（根）                   | 2397 KB  | 42     |
| `yd-admin/layout`                  | 2211 KB  | 37     |
| `yd-admin/data-display`            | 1282 KB  | 27     |
| `yd-admin/form`                    | 944 KB   | 25     |
| `yd-admin/base`                    | 897 KB   | 24     |
| `yd-admin/base/chat`               | 628 KB   | 21     |
| `yd-admin/data-display/flow-chart` | 530 KB   | 16     |
| `yd-admin/data-display/table`      | 424 KB   | 15     |
| `yd-admin/navigation`              | 292 KB   | 20     |
| `yd-admin/data-display/chart`      | 231 KB   | 12     |
| `yd-admin/feedback`                | 202 KB   | 21     |
| `yd-admin/config-provider`         | 19 KB    | 8      |
| `yd-admin/stores/chat`             | 46 KB    | 5      |

这些数字由 `pnpm validate:entry-closure` 从**构建产物**实测，基线在
`scripts/entry-closure-baseline.json`，只允许收缩。

**受影响的是三个场景**：

1. **Vite dev server** —— 不做 tree-shaking。`import { YdCard } from "yd-admin"` 在 dev 下会
   真的加载整个 2397 KB 模块图，首屏与热更新都变慢。
2. **构建耗时** —— 每次构建都要分析全部 42 个模块。
3. **配置不当的生产构建** —— webpack 4、未开 `mode: "production"`、CJS 互操作、
   SSR 框架的 `noExternal` 等场景下，剪枝可能失效，直接吃下整个闭包。

## 怎么选入口

按「用多少拿多少」原则，从**最贴近使用范围**的子路径导入：

```ts
// ✅ 只用少量通用组件 —— 从类别子路径导入
import { YdButton, YdInput } from "yd-admin/base";
import { YdTable } from "yd-admin/data-display/table";
import { YdLayout } from "yd-admin/layout";

// ✅ AI 套件 —— 走精简门，不连带 login / captcha 等通用组件
import { YdChatPage, useChat } from "yd-admin/base/chat";

// ✅ 图表 / 流程图 —— 各有独立子路径，别从 data-display 主入口进
import { YdChartLine } from "yd-admin/data-display/chart";
import { YdFlowChart } from "yd-admin/data-display/flow-chart";

// ⚠️ 能跑，但 dev 下最慢 —— 根入口闭包 2397 KB
import { YdCard } from "yd-admin";
```

### 三条硬规则

**① 不要 `import * as Yd from "yd-admin"`。** 命名空间导入会引用整个模块对象，
tree-shaking 无法证明「哪些成员没被用到」，等于全量加载。

**② 不要从 `yd-admin/data-display` 导入图表或流程图组件。** 它们有独立子路径；
从主入口进会让 `data-display` 的闭包从 1282 KB 变成必须解析 flow-chart 的 405 KB chunk。

**③ 样式有两种引法，按需导入请用组件级 CSS。**

- `yd-admin/style.css` —— **全量**样式表（544 kB raw），适合「几乎用到大半组件」的后台系统；
- `yd-admin/tokens.css` + `yd-admin/styles/<component>.css` —— **按需**样式，只含该组件及其
  依赖组件的样式。`YdAdminResolver` 自动使用这一路线，无需手工导入。

按需样式的实测体积（2026-11-02，均含共享令牌 61 kB）：

| 组件           | 按需 CSS                  | 对比全量 style.css |
| -------------- | ------------------------- | ------------------ |
| `YdButton`     | 81.9 kB（gzip ~10.6 kB）  | −85%               |
| `YdTable`      | 120.3 kB（gzip ~15.6 kB） | −78%               |
| `YdSchemaForm` | 130.2 kB（gzip ~16.9 kB） | −76%               |
| `YdLayout`     | 157.4 kB（gzip ~20.5 kB） | −71%               |
| `YdChatPage`   | 233.3 kB（gzip ~30.3 kB） | −57%               |

组件间共享的依赖样式（如 `button.css`、`icon.css`）以**独立模块**列出，由 bundler
按说明符去重 —— 同时用多个组件时不会重复打包。

## 全局注册 vs 按需导入

`app.use(YdAdmin)` 会**一次性注册全部组件**，闭包等同于根入口。它适合「后台管理系统，
几乎用到大半组件」的场景；如果是「只用到少数组件」的产品，用按需导入 + 局部注册：

```ts
import { YdButton } from "yd-admin/base";
// 全量样式（简单，但体积大）
import "yd-admin/style.css";

// 或按需样式（体积小，按组件列出；resolver 会自动做这件事）
import "yd-admin/tokens.css";
import "yd-admin/styles/icon.css";
import "yd-admin/styles/button.css";
```

也可以配合 [`unplugin-vue-components`](https://github.com/unplugin/unplugin-vue-components)
与本库自带的 `YdAdminResolver` 做自动导入（`import { YdAdminResolver } from "yd-admin/resolver"`）。

## 本库为此设的门禁

`pnpm validate:entry-closure`（需先 `pnpm build`）会：

- 从 `vite.config.ts` 的 `pack.entry` 读出全部入口（不硬编码清单）；
- 沿 `dist/` 的静态 import 图计算每个入口的闭包大小与模块数；
- 任一入口**超过基线**即失败，并打印该入口最大的 5 个模块（直接定位元凶）；
- 入口新增 / 消失也失败，强制同步基线。

它的价值在于：**新增一个大依赖（图表库 / 编辑器 / 解析器）会立刻暴露**，
而不是等到某个用户报告「dev 启动要 20 秒」。
