# yd-admin

🤖 AI-first Vue 3 组件库 —— 40+ AI 对话组件 + 80 后台管理组件

[![npm version](https://img.shields.io/npm/v/yd-admin.svg)](https://www.npmjs.com/package/yd-admin)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Vue 3](https://img.shields.io/badge/Vue-3.5+-green.svg)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0+-blue.svg)](https://www.typescriptlang.org/)
[![CI](https://github.com/202161217/yd-admin/actions/workflows/ci.yml/badge.svg)](https://github.com/202161217/yd-admin/actions/workflows/ci.yml)
[![Docs](https://github.com/202161217/yd-admin/actions/workflows/docs-deploy.yml/badge.svg)](https://202161217.github.io/yd-admin/)
[![npm downloads](https://img.shields.io/npm/dm/yd-admin.svg)](https://www.npmjs.com/package/yd-admin)

## 📖 文档

完整文档站点：[https://202161217.github.io/yd-admin/](https://202161217.github.io/yd-admin/)

包括：

- AI 组件接入文档（Chat、Copilot、Agent、MCP、知识图谱）
- 组件使用指南与在线 Demo
- Composable 组合式函数 API 参考
- Design Token 与主题定制

## ✨ 特性

- 🤖 **AI 对话全家桶** - 40+ 组件覆盖完整链路：会话 / 流式渲染 / 工具调用 / 推理链路 / 引用来源 / Agent 编排 / MCP 面板
- 🧠 **Agent 运行时编排** - 工作流可视化、工具注册（`registerToolRenderer`）、生成式 UI、任务队列 —— Vue 生态稀缺的开箱即用 Agent UI 层
- 📦 **轻量高效** - Tree-shaking 支持，按需引入（分类子路径 + 按组件 CSS 拆分）；AI 族重依赖（mermaid / shiki / katex）全部按需加载
- 🎯 **类型安全** - 完整的 TypeScript 类型定义
- 🎨 **主题定制** - CSS 变量设计，支持暗色模式
- ⚡ **性能优化** - 虚拟滚动、防抖节流、位置缓存
- 🌐 **国际化** - 内置 zh-CN / zh-Hant / en-US，支持复用宿主 vue-i18n 实例
- 🔌 **即插即用** - 零配置，简单 API

## 📦 安装

```bash
pnpm add yd-admin
# 或
npm install yd-admin
# 或
yarn add yd-admin
```

## 🚀 快速开始

> 完整接入文档请参考[快速入门指南](https://202161217.github.io/yd-admin/guide/getting-started)。

### 完整引入

```typescript
import { createApp } from "vue";
import YdAdmin from "yd-admin";
import "yd-admin/style.css"; // 引入样式
import App from "./App.vue";

const app = createApp(App);
app.use(YdAdmin);
app.mount("#app");
```

### 按需引入

```typescript
import { YdButton, YdInput, YdSelect } from "yd-admin";
import "yd-admin/style.css";
```

### 按模块引入

```typescript
// AI 对话套件精简入口（不连带通用 base 组件与后台组件）
import { YdChatPage, YdPromptInput, YdAgentWorkflow } from "yd-admin/base/chat";

// 按分类子路径引入组件（tree-shaking 友好，产物按分类分 chunk）
import { YdButton, YdInput } from "yd-admin/base";
import { YdTable } from "yd-admin/data-display/table";
import { YdModal } from "yd-admin/feedback";
import { YdLayout } from "yd-admin/layout";

// 组合式函数 / 工具函数 / 类型统一从根入口引入
import { useConfig, useDropdown, cn, debounce, isClickOutside } from "yd-admin";
import type { TableInstance } from "yd-admin";
```

可用的分类子路径：`yd-admin/base` · `form` · `layout` · `data-display`（含
`data-display/chart` / `flow-chart` / `knowledge-graph` / `table`）· `navigation` ·
`feedback` · `config-provider` · `stores/chat` · `resolver` · `engines/kg-force`。

### Vite 配置（自动导入）

```typescript
// vite.config.ts
import Components from "unplugin-vue-components/vite";
import { YdAdminResolver } from "yd-admin/resolver";

export default {
  plugins: [
    Components({
      resolvers: [YdAdminResolver()],
    }),
  ],
};
```

## 📚 组件列表

### AI 组件 (AI Components)

对话全链路（唤醒 → 输入 → 表达 → 确认 → 反馈）+ Agent 层：

| 组件                    | 说明                                                                              |
| ----------------------- | --------------------------------------------------------------------------------- |
| `YdChatPage`            | AI 聊天页面                                                                       |
| `YdChatMessage`         | 富消息（渲染一条 `AiChatMessage`：推理+多模态+正文+来源+工具审批+用量+状态+反馈） |
| `YdChatWelcome`         | 欢迎屏                                                                            |
| `YdChatBubble`          | 聊天消息气泡                                                                      |
| `YdConversation`        | 会话容器                                                                          |
| `YdConversationSidebar` | 会话列表侧边栏                                                                    |
| `YdPromptInput`         | AI 提示词输入框（@ 命令 / @ 上下文引用）                                          |
| `YdReasoning`           | AI 推理过程展示                                                                   |
| `YdCodeBlock`           | 代码块（带高亮）                                                                  |
| `YdStreamingText`       | 流式文本展示                                                                      |
| `YdStreamingMarkdown`   | 流式 Markdown                                                                     |
| `YdAiLoader`            | AI 加载动画                                                                       |
| `YdSuggestion`          | AI 建议按钮                                                                       |
| `YdSources`             | 引用来源展示                                                                      |
| `YdSourcePanel`         | 来源面板                                                                          |
| `YdInlineCitation`      | 内联引用                                                                          |
| `YdStopButton`          | 停止生成按钮                                                                      |
| `YdToolCall`            | 工具调用                                                                          |
| `YdAgentWorkflow`       | Agent 工作流                                                                      |
| `YdAgentStatusBar`      | Agent 运行状态条                                                                  |
| `YdModelSelector`       | AI 模型选择器                                                                     |
| `YdVoiceInput`          | 语音输入                                                                          |
| `YdAudioMessage`        | 语音消息                                                                          |
| `YdKnowledgeChip`       | 知识库指示器                                                                      |
| `YdFeedbackButtons`     | 反馈按钮（点赞/点踩/复制/收藏等）                                                 |
| `YdMessageActions`      | 消息操作（复制/重新生成/编辑）                                                    |
| `YdAttachmentPreview`   | 附件预览                                                                          |
| `YdTokenCounter`        | Token 计数                                                                        |
| `YdCopilot`             | 浮动助手                                                                          |
| `YdMention`             | 提及                                                                              |
| `YdMermaid`             | Mermaid 图表渲染                                                                  |
| `YdThoughtChain`        | 思维链                                                                            |
| `YdFileManager`         | 文件管理                                                                          |
| `YdFolder`              | 文件夹面板（`YdFileManager` 子组件）                                              |
| `YdGenerativeUi`        | 生成式 UI                                                                         |
| `YdToolUi`              | 工具 UI 容器（`YdGenerativeUi` 子组件）                                           |
| `YdArtifact`            | 产物卡片（代码/文本/图片等，`YdArtifactsPanel` 子组件）                           |
| `YdArtifactsPanel`      | 产物面板                                                                          |
| `YdMcpPanel`            | MCP 服务面板                                                                      |
| `YdPromptLibrary`       | 提示词库                                                                          |
| `YdTaskQueue`           | 任务队列                                                                          |
| `YdAiUsagePanel`        | AI 用量面板                                                                       |
| `YdKnowledgeGraph`      | 知识图谱（力导向图，引擎可插拔）                                                  |

### 基础组件 (Base)

| 组件                | 说明          |
| ------------------- | ------------- |
| `YdButton`          | 按钮          |
| `YdInput`           | 输入框        |
| `YdTextarea`        | 多行文本      |
| `YdInputNumber`     | 数字输入      |
| `YdSelect`          | 选择器        |
| `YdColorPicker`     | 颜色选择      |
| `YdTreeSelect`      | 树选择        |
| `YdSwitch`          | 开关          |
| `YdCheckbox`        | 复选框        |
| `YdCheckboxGroup`   | 复选框组      |
| `YdRadio`           | 单选框        |
| `YdRadioGroup`      | 单选框组      |
| `YdTag`             | 标签          |
| `YdAvatar`          | 头像          |
| `YdBadge`           | 徽章          |
| `YdRate`            | 评分          |
| `YdSlider`          | 滑块          |
| `YdDatePicker`      | 日期选择      |
| `YdDateRangePicker` | 日期范围选择  |
| `YdTimePicker`      | 时间选择      |
| `YdCascader`        | 级联选择      |
| `YdAutoComplete`    | 自动完成      |
| `YdTransfer`        | 穿梭框        |
| `YdUpload`          | 上传          |
| `YdLogin`           | 登录框        |
| `YdLoginCentered`   | 居中登录框    |
| `YdCaptcha`         | 验证码        |
| `YdPinInput`        | PIN 输入      |
| `YdCalendar`        | 日历          |
| `YdMarkdown`        | Markdown 渲染 |
| `YdPopover`         | 弹出框        |
| `YdIcon`            | 图标          |
| `YdButtonGroup`     | 按钮组        |
| `YdInputTag`        | 标签输入框    |
| `YdSegmented`       | 分段控制器    |

### 表单组件 (Form)

| 组件               | 说明         |
| ------------------ | ------------ |
| `YdForm`           | 表单容器     |
| `YdFormItem`       | 表单项       |
| `YdFilterCriteria` | 筛选条件组件 |
| `YdSchemaForm`     | 动态表单     |

### 布局组件 (Layout)

| 组件              | 说明         |
| ----------------- | ------------ |
| `YdLayout`        | 后台管理布局 |
| `YdLayoutSidebar` | 侧边栏       |
| `YdLayoutHeader`  | 顶部 header  |
| `YdLayoutContent` | 内容区域     |
| `YdLayoutFooter`  | 底部布局     |
| `YdCrudPage`      | 增删改查页面 |
| `YdSpace`         | 间距         |
| `YdDivider`       | 分割线       |
| `YdStepper`       | 步骤条       |
| `YdSplit`         | 分割面板     |

### 数据存储 (Stores)

| 导出                  | 说明                         |
| --------------------- | ---------------------------- |
| `secureStoragePlugin` | Pinia 加密存储插件 (AES-GCM) |
| `initSecureStorage`   | 初始化安全存储密钥           |

**使用示例**:

```typescript
import { createPinia } from "pinia";
import { secureStoragePlugin, initSecureStorage } from "yd-admin";

const pinia = createPinia();
pinia.use(secureStoragePlugin);

// 应用启动时初始化
await initSecureStorage();
```

### 数据展示 (Data Display)

| 组件                  | 说明                           |
| --------------------- | ------------------------------ |
| `YdCard`              | 卡片                           |
| `YdTable`             | 表格（含虚拟滚动）             |
| `YdProgress`          | 进度条                         |
| `YdStatistic`         | 统计数值                       |
| `YdCollapse`          | 折叠面板                       |
| `YdTimeline`          | 时间线                         |
| `YdTree`              | 树形控件                       |
| `YdList`              | 列表                           |
| `YdEmpty`             | 空状态                         |
| `YdImage`             | 图片                           |
| `YdImagePreviewGroup` | 图片预览组                     |
| `YdFlowChart`         | 流程图                         |
| `YdWatermark`         | 水印                           |
| `YdDescriptions`      | 描述列表                       |
| `YdTableColumn`       | 表格列定义（`YdTable` 子组件） |
| `YdTreeNode`          | 树节点（`YdTree` 子组件）      |
| `YdChartLine`         | 折线图                         |
| `YdChartBar`          | 柱状图                         |
| `YdChartPie`          | 饼图                           |
| `YdChartDonut`        | 环形图                         |
| `YdChartHeatmap`      | 热力图                         |
| `YdChartFunnel`       | 漏斗图                         |
| `YdChartTree`         | 树图                           |

### 导航组件 (Navigation)

| 组件           | 说明     |
| -------------- | -------- |
| `YdMenu`       | 菜单     |
| `YdTabs`       | 标签页   |
| `YdBreadcrumb` | 面包屑   |
| `YdPagination` | 分页     |
| `YdDropdown`   | 下拉菜单 |
| `YdSteps`      | 步骤条   |
| `YdStepper`    | 步骤器   |
| `YdAnchor`     | 锚点     |
| `YdBackTop`    | 返回顶部 |
| `YdAffix`      | 固钉     |

### 反馈组件 (Feedback)

| 组件                      | 说明                   |
| ------------------------- | ---------------------- |
| `YdModal`                 | 对话框                 |
| `YdDrawer`                | 抽屉                   |
| `Message`                 | 消息提示（命令式服务） |
| `Notification` / `Notice` | 通知提醒（命令式服务） |
| `YdTooltip`               | 文字提示               |
| `YdSpin`                  | 加载中                 |
| `YdSkeleton`              | 骨架屏                 |
| `YdPopconfirm`            | 气泡确认框             |
| `YdPopover`               | 弹出框                 |
| `YdResult`                | 结果页                 |
| `YdContextMenu`           | 右键菜单               |
| `YdLoadingBar`            | 加载进度条             |
| `YdTour`                  | 引导漫游               |

### 配置组件 (Config)

| 组件               | 说明     |
| ------------------ | -------- |
| `YdConfigProvider` | 全局配置 |

### 路由 (Router)

路由 API 经 `YdRouter` 命名空间导出，避免与宿主路由命名冲突：

```typescript
import { YdRouter } from "yd-admin";

const router = YdRouter.createAppRouter({/* ... */});
router.beforeEach(YdRouter.createAuthGuard(/* ... */));
```

| 导出                             | 说明             |
| -------------------------------- | ---------------- |
| `YdRouter`                       | 路由命名空间导出 |
| `YdRouter.createAppRouter`       | 创建路由实例     |
| `YdRouter.createAuthGuard`       | 创建认证守卫     |
| `YdRouter.createPermissionGuard` | 创建权限守卫     |

## 🎨 主题定制

组件库使用 CSS 变量构建，支持全局主题覆盖：

```css
:root {
  --yd-color-primary: #1890ff;
  --yd-border-radius: 4px;
  /* 更多变量见 tokens.css */
}
```

或使用 `YdConfigProvider`：

```vue
<template>
  <YdConfigProvider :theme="darkTheme">
    <App />
  </YdConfigProvider>
</template>
```

## 🛠️ 工具函数

```typescript
import { cn, debounce, throttle, generateId, deepClone } from "yd-admin";

// 合并 class
const classes = cn("base-class", condition && "conditional-class");

// 防抖
const debouncedFn = debounce(() => console.log("debounced"), 300);

// 节流
const throttledFn = throttle(() => console.log("throttled"), 100);

// 生成唯一 ID
const id = generateId("prefix");

// 深拷贝
const cloned = deepClone(obj);
```

## 📐 组件尺寸

所有组件支持统一尺寸配置：

| 尺寸     | 说明       |
| -------- | ---------- |
| `mini`   | 超小       |
| `small`  | 小         |
| `medium` | 中（默认） |
| `large`  | 大         |

## 🌐 开发

### 环境要求

- Node.js `^22.18.0 || ^24.11.0 || >=26.0.0`
- pnpm `11.16.0`（由 `packageManager` 指定，建议用 Corepack）
- Vite+ CLI `vp`：本仓库的构建与门禁命令基于 [Vite+](https://viteplus.dev/guide)

### 安装依赖

```bash
vp install
# 也可用 pnpm install；两者都会触发 prepare: vp config && simple-git-hooks
```

### 本地开发

```bash
pnpm docs:dev   # 文档站 + 组件 playground（docs/.vitepress/theme/playground）
pnpm dev        # 库 watch 构建（= vp pack --watch）
```

> 组件示例在文档站的 `:::demo` 块与 playground 中；仓库内没有独立的 demo 应用。

### 代码检查

```bash
pnpm check                  # lint + 格式检查 + 静态守卫（守卫清单见 AGENTS.md）
pnpm validate:types         # 库源码类型检查（vue-tsc）
pnpm validate:types:docs    # 文档示例 / playground 类型检查
vp fmt                      # 格式化修复（新增 md 也要跑）
```

### 构建

```bash
pnpm build
```

> ⚠️ 必须走 `pnpm build`（= `vp pack && node scripts/build-styles.mjs`）。**单独 `vp pack` 不会产出 `tokens.css` 与 `dist/styles/*`，也不会注入 CSS 的 `exports` 子路径**，发布会得到残缺包。

### 运行测试

```bash
pnpm test                        # 全量（基线耗时见 AGENTS.md）
pnpm test:related src/xxx.vue    # 只跑受影响测试，日常改动更快
```

## ✅ 代码质量状态

本地门禁链（GitHub Actions 已接入同一条链作可复查记录；提交前仍以本地执行为准）：

- ✅ `pnpm check`：Oxlint（源码 `src/**`）+ 格式检查 + 静态守卫（守卫数量与清单见 [AGENTS.md](./AGENTS.md)，单源维护）
- ✅ `pnpm validate:types` / `pnpm validate:types:docs`：库源码与文档示例两套 `vue-tsc`
- ✅ Vitest 单元 + 组件测试
- ⚠️ 覆盖率是**本地按需工具**（`pnpm test:coverage`），无 `enabled: true`、不进门禁

> 命令清单、守卫列表与所有实测基线只在 [AGENTS.md](./AGENTS.md) 维护（单源规则）。

## 📊 Bundle 信息

按分类子路径拆分打包，主入口只含装配代码。最新实测基线统一维护在 [AGENTS.md](./AGENTS.md)「Bundle size baseline」；可用 `pnpm size-report` 随时复测。

## 📋 更新日志

完整版本历史（含每次发版的详细修复与测试记录）见 [CHANGELOG.md](./CHANGELOG.md)。近期重点：

- 定位升级：AI-first 组件库 —— 40+ AI 对话组件与 Agent 运行时编排是核心差异化
- 代码高亮引擎统一切换为 shiki，移除 highlight.js 依赖（v0.5.0）
- 表格综合审计结案（P0×2 / P1×9 / P2×13 全清）；事件审计补齐「文档承诺但未发射」的死事件
- `pnpm guard` 守卫门禁持续扩展（属性漂移、死事件、z-index 分层、测试清单等）——当前清单见 [AGENTS.md](./AGENTS.md)
- 文档侧新增 `vue-tsc` 类型门禁（覆盖文档示例与 playground）与组件属性表全量覆盖

## 🔗 相关链接

- [GitHub 仓库](https://github.com/202161217/yd-admin)
- [安全策略](./SECURITY.md)（漏洞报告渠道与支持版本）
- [行为准则](./CODE_OF_CONDUCT.md)（社区交流规范）
- [Vue 3 文档](https://vuejs.org/)
- [Vite+ 文档](https://viteplus.dev/guide/)
- [AsyncValidator](https://github.com/yiminghe/async-validator)

## 📄 License

yd-admin 以 [MIT License](./LICENSE) 发布，Copyright © 2026 JYD。

- **允许**：商用、修改、复制、分发、再许可与销售，只需保留版权声明与许可声明。
- **不提供担保**：软件按“现状”提供，不附带任何明示或默示担保；作者与版权持有人不对使用产生的损失承担责任。
- **名称与品牌**：MIT 仅授权代码，不授权项目名称、Logo、作者署名或任何形式的官方背书；再分发时不得暗示由原作者担保或背书。
- **第三方组件**：`dist/` 中打包的 DOMPurify、async-validator 等第三方代码，其版权与许可证见 [THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md) 及 `LICENSES/` 目录。

> 如果你计划闭源商用或白标分发，MIT 允许这样做，但请完整保留上述版权、许可与第三方声明。更完整的说明见[开源许可文档](https://202161217.github.io/yd-admin/guide/license)。

<p align="center">
  <a href="https://github.com/202161217/yd-admin">GitHub</a> ·
  <a href="https://www.npmjs.com/package/yd-admin">npm</a>
</p>
