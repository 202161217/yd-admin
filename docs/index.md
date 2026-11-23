---
layout: home

hero:
  name: "YD Admin"
  text: "AI-first Vue 3 组件库"
  tagline: "40+ AI 对话组件 · Agent 运行时编排 · 80 后台管理组件"
  actions:
    - theme: brand
      text: "AI 组件开始使用"
      link: "/ai/"
    - theme: alt
      text: "查看全部组件"
      link: "/components/button"

features:
  - title: "AI 对话全家桶"
    details: "会话、流式渲染、工具调用、推理链路、引用来源 —— 40+ 组件覆盖 AI 对话完整链路，开箱即用"
    link: "/ai/"
  - title: "Agent 运行时编排"
    details: "工作流可视化、工具注册、生成式 UI、任务队列 —— Vue 生态稀缺的开箱即用 Agent UI 层"
    link: "/ai/agent-loop"
  - title: "主题可定制"
    details: "三层 Design Token 架构，支持自定义主题变量与暗色模式，灵活适应不同设计需求"
    link: "/guide/theme-customization"
---

# YD Admin

YD Admin 是一个 **AI-first** 的 Vue 3 组件库：以 **40+ AI 对话组件**（Chat / Copilot / 流式渲染 / 工具调用 / Agent 编排 / MCP / 知识图谱 / 语音输入等）为核心差异化，同时附带 80 个通用后台管理组件覆盖管理系统常见场景。

## 为什么选择 YD Admin

- **对话全链路覆盖**：从唤醒（Welcome/Suggestion）→ 输入（PromptInput/Mention/VoiceInput）→ 表达（StreamingMarkdown/Mermaid/CodeBlock）→ 确认（ThoughtChain/Reasoning）→ 反馈（FeedbackButtons/MessageActions），每个交互阶段都有对应组件
- **Agent 运行时编排**：`YdAgentWorkflow` 工作流可视化、`registerToolRenderer` 工具注册、`YdGenerativeUi` 生成式 UI、`YdTaskQueue` 任务队列 —— 这一层在 Vue 生态里接近空白
- **重依赖零负担**：mermaid / shiki / katex 全部按需动态加载，不触发对应功能就不进 bundle
- **工程级质量**：22 项静态守卫、7600+ 测试用例、完整类型定义、a11y 与 RTL 支持

## 更新日志

近期重点：

- 定位升级：AI-first 组件库，AI 对话组件与 Agent 运行时编排是核心差异化
- 代码高亮引擎统一切换为 shiki，移除 highlight.js 依赖（v0.5.0）
- 表格综合审计结案；事件审计补齐「文档承诺但未发射」的死事件
- `pnpm guard` 门禁扩展至 22 项检查（含类型导出闭包、测试质量冻结）
- 组件属性表全量覆盖，docs 侧新增独立 `vue-tsc` 类型门禁

> 完整版本历史（含每次发版的详细修复与测试记录）见仓库根目录 `CHANGELOG.md`。

## 安装

```bash
pnpm add yd-admin
# 或
npm install yd-admin
# 或
yarn add yd-admin
```

详细接入步骤见[快速入门](/guide/getting-started)，AI 组件接入见 [AI 组件文档](/ai/)。
