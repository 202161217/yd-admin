import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitepress";
import type { Plugin } from "vite";
import { demoPreviewPlugin, viteDemoPreviewPlugin } from "@vitepress-code-preview/plugin";
import pkg from "../../package.json";
import { demoContainerHydrationFix } from "./plugins/demo-container-hydration-fix";

/**
 * 插件的两半：markdown 侧负责渲染 `:::demo` 容器，vite 侧负责把 demo 改写成
 * 虚拟模块（`virtual:xxx.md.<hash>.vue`）并注入 import。少了 vite 侧，容器里那个
 * `<VirtualXxx />` 永远没有实现，预览区就是空白。
 *
 * ⚠️ 但 vite 侧的 transform 会对**每个** `.md` 跑一遍 remark 重新序列化。内联写法
 * （`:::demo` 后直接写裸 HTML）在重新序列化时会被转义成 `\<YdButton ...>`，
 * Vue 模板编译随即报 `Invalid end tag`。虚拟模块只被围栏 / `src=` 两种写法需要，
 * 所以这里把 transform 收窄到真正需要它的页面，其余页面原样交给 VitePress。
 */
function docsDemoPlugin(): Plugin {
  const inner = viteDemoPreviewPlugin() as unknown as Plugin & {
    transform: (code: string, id: string) => unknown;
  };
  const transform = inner.transform.bind(inner);
  return {
    ...inner,
    transform(code: string, id: string) {
      if (!/^:::demo\s*\r?\n\s*```/m.test(code) && !/^:::demo\s+src=/m.test(code)) return;
      return transform(code, id);
    },
  } as unknown as Plugin;
}

export default defineConfig({
  title: "YD Admin",
  description: "基于 Vue 3 的后台管理框架通用组件库",
  lang: "zh-CN",
  lastUpdated: true,

  // GitHub Pages 部署路径 — 仓库名 /yd-admin/
  base: "/yd-admin/",

  // 站点地图
  sitemap: {
    hostname: "https://202161217.github.io/yd-admin/",
  },

  head: [
    ["link", { rel: "icon", href: "/yd-admin/logo.svg", type: "image/svg+xml" }],
    // 无 JS 回退：如果有搜索索引预加载脚本会加在这里
  ],

  markdown: {
    config(md) {
      const docRoot = fileURLToPath(new URL("../", import.meta.url));
      md.use(demoPreviewPlugin, { docRoot });
      // 修 K2：内联写法的 :::demo 会多吐一个 <undefined />，导致 SSR/CSR 不一致
      md.use(demoContainerHydrationFix);
    },
  },

  vite: {
    // 插件的另一半：把 md 里的 :::demo 改写成虚拟模块 import，并 serve
    // `virtual:xxx.md.<hash>.vue`。少了这一半，容器渲染出的 <Virtual-xxx />
    // 永远拿不到实现（demo 预览区空白）。
    plugins: [docsDemoPlugin()],
    resolve: {
      alias: {
        "@": "/src",
        // playground 以包名 `yd-admin` 导入库源码。根 vite.config.ts 的同名 alias
        // 只对 vp pack/test 生效，VitePress 构建不继承，缺了它 docs:build 直接失败。
        "yd-admin": fileURLToPath(new URL("../../src/index.ts", import.meta.url)),
        // demo 文件的虚拟模块 id 是 `virtual:xxx.md.<hash>.vue`，没有真实路径，
        // 里面的 `../../../src/...` 会被按项目根解析而找不到文件。映射成绝对路径后
        // 与「按 demo 文件真实位置解析」得到的结果完全一致。
        "../../../src": fileURLToPath(new URL("../../src", import.meta.url)),
      },
    },
    envDir: fileURLToPath(new URL("../../../", import.meta.url)),
  },

  themeConfig: {
    logo: "/yd-admin/logo.svg",

    search: {
      provider: "local",
      options: {
        translations: {
          button: { buttonText: "搜索文档", buttonAriaLabel: "搜索文档" },
          modal: { noResultsText: "未找到结果" },
        },
      },
    },

    nav: [
      { text: "首页", link: "/" },
      { text: "指南", link: "/guide/introduction" },
      { text: "AI 指南", link: "/ai/" },
      { text: "组件", link: "/components/button" },
    ],

    sidebar: {
      "/ai/": [
        {
          text: "AI 指南",
          items: [
            { text: "总览", link: "/ai/" },
            { text: "流式渲染架构", link: "/ai/streaming-architecture" },
            { text: "Agent 闭环接入", link: "/ai/agent-loop" },
            { text: "Copilot 快速接入", link: "/ai/copilot" },
            { text: "安全模型", link: "/ai/security" },
            { text: "Showcase", link: "/ai/showcase" },
            { text: "交互实验场", link: "/ai/playground" },
          ],
        },
      ],
      "/guide/": [
        {
          text: "指南",
          items: [
            { text: "项目介绍", link: "/guide/introduction" },
            { text: "快速入门", link: "/guide/getting-started" },
            { text: "Design Token 设计令牌", link: "/guide/design-tokens" },
            { text: "主题定制实战指南", link: "/guide/theme-customization" },
            { text: "按需导入与 tree-shaking", link: "/guide/tree-shaking" },
            { text: "RTL 从右到左支持", link: "/guide/rtl" },
            { text: "开源许可", link: "/guide/license" },
          ],
        },
      ],
      "/components/": [
        {
          text: "AI 组件 · 通用",
          items: [
            { text: "ChatPage AI聊天页面", link: "/components/chat-page" },
            { text: "ChatBubble 聊天气泡", link: "/components/chat-bubble" },
            { text: "ChatMessage 富消息", link: "/components/chat-message" },
            { text: "Conversation 会话容器", link: "/components/conversation" },
            { text: "ConversationSidebar 会话列表", link: "/components/conversation-sidebar" },
            { text: "AiLoader AI加载动画", link: "/components/ai-loader" },
            { text: "useChat 对话状态管理", link: "/components/use-chat" },
            { text: "useChatStore 会话持久化", link: "/components/chat-store" },
          ],
        },
        {
          text: "AI 组件 · 唤醒",
          items: [
            { text: "ChatWelcome 欢迎屏", link: "/components/chat-welcome" },
            { text: "Prompts 提示集", link: "/components/prompts" },
            { text: "Suggestion 建议", link: "/components/suggestion" },
          ],
        },
        {
          text: "AI 组件 · 表达",
          items: [
            { text: "PromptInput 提示输入框", link: "/components/prompt-input" },
            { text: "AttachmentPreview 附件预览", link: "/components/attachment-preview" },
            { text: "VoiceInput 语音输入", link: "/components/voice-input" },
            { text: "Mention 提及", link: "/components/mention" },
            { text: "useVoiceChat 语音链路", link: "/components/voice-chat" },
          ],
        },
        {
          text: "AI 组件 · 确认",
          items: [
            { text: "Reasoning 推理过程", link: "/components/reasoning" },
            { text: "ThoughtChain 思维链", link: "/components/thought-chain" },
          ],
        },
        {
          text: "AI 组件 · 反馈",
          items: [
            { text: "MessageActions 消息操作", link: "/components/message-actions" },
            { text: "FeedbackButtons 反馈按钮", link: "/components/feedback-buttons" },
            { text: "StopButton 停止生成按钮", link: "/components/stop-button" },
            { text: "Sources 来源显示", link: "/components/sources" },
            { text: "SourcePanel 来源面板", link: "/components/source-panel" },
            { text: "InlineCitation 内联引用", link: "/components/inline-citation" },
            { text: "CodeBlock 代码块", link: "/components/code-block" },
            { text: "StreamingText 流式文本", link: "/components/streaming-text" },
            { text: "StreamingMarkdown 流式Markdown", link: "/components/streaming-markdown" },
            { text: "Mermaid 图表", link: "/components/mermaid" },
            { text: "FileManager 文件管理", link: "/components/file-manager" },
            { text: "TokenCounter Token计数", link: "/components/token-counter" },
            { text: "KnowledgeChip 知识库指示器", link: "/components/knowledge-chip" },
            { text: "AudioMessage 语音消息", link: "/components/audio-message" },
          ],
        },
        {
          text: "AI 组件 · Agent 层（本库增强）",
          items: [
            { text: "AgentWorkflow Agent工作流", link: "/components/agent-workflow" },
            { text: "AgentStatusBar 运行状态条", link: "/components/agent-status-bar" },
            { text: "ToolCall 工具调用", link: "/components/tool-call" },
            { text: "GenerativeUI 生成式 UI", link: "/components/generative-ui" },
            { text: "McpPanel MCP 工具面板", link: "/components/mcp-panel" },
            { text: "PromptLibrary 提示词模板库", link: "/components/prompt-library" },
            { text: "TaskQueue 任务队列", link: "/components/task-queue" },
            { text: "AiUsagePanel Token 用量面板", link: "/components/ai-usage-panel" },
            { text: "Copilot 浮动助手", link: "/components/copilot" },
            { text: "ModelSelector 模型选择器", link: "/components/model-selector" },
          ],
        },
        {
          text: "基础组件",
          items: [
            { text: "Button 按钮", link: "/components/button" },
            { text: "ButtonGroup 按钮组", link: "/components/button-group" },
            { text: "Input 输入框", link: "/components/input" },
            { text: "Select 选择器", link: "/components/select" },
            { text: "Icon 图标", link: "/components/icon" },
            { text: "Tag 标签", link: "/components/tag" },
            { text: "Avatar 头像", link: "/components/avatar" },
            { text: "Badge 徽标", link: "/components/badge" },
            { text: "Radio 单选框", link: "/components/radio" },
            { text: "Checkbox 复选框", link: "/components/checkbox" },
            { text: "Switch 开关", link: "/components/switch" },
            { text: "Slider 滑块", link: "/components/slider" },
            { text: "InputNumber 数字输入框", link: "/components/input-number" },
            { text: "InputTag 标签输入框", link: "/components/input-tag" },
            { text: "Segmented 分段控制器", link: "/components/segmented" },
            { text: "Textarea 文本域", link: "/components/textarea" },
            { text: "Rate 评分", link: "/components/rate" },
            { text: "Cascader 级联选择", link: "/components/cascader" },
            { text: "AutoComplete 自动补全", link: "/components/auto-complete" },
            { text: "TreeSelect 树选择", link: "/components/tree-select" },
            { text: "Transfer 穿梭框", link: "/components/transfer" },
            { text: "DatePicker 日期选择器", link: "/components/date-picker" },
            { text: "DateRangePicker 日期范围选择器", link: "/components/date-range-picker" },
            { text: "TimePicker 时间选择器", link: "/components/time-picker" },
            { text: "ColorPicker 颜色选择器", link: "/components/color-picker" },
            { text: "PinInput PIN输入框", link: "/components/pin-input" },
            { text: "Captcha 验证码", link: "/components/captcha" },
            { text: "Calendar 日历", link: "/components/calendar" },
            { text: "Login 登录框", link: "/components/login" },
            { text: "LoginCentered 居中登录框", link: "/components/login-centered" },
            { text: "Upload 上传", link: "/components/upload" },
            { text: "Markdown Markdown渲染", link: "/components/markdown" },
          ],
        },
        {
          text: "数据展示",
          items: [
            { text: "Card 卡片", link: "/components/card" },
            { text: "Table 表格", link: "/components/table" },
            { text: "List 列表", link: "/components/list" },
            { text: "Image 图片", link: "/components/image" },
            { text: "ImagePreviewGroup 图片组", link: "/components/image-preview-group" },
            { text: "Statistic 统计数字", link: "/components/statistic" },
            { text: "Timeline 时间线", link: "/components/timeline" },
            { text: "Tree 树", link: "/components/tree" },
            { text: "TreeNode 树节点", link: "/components/tree-node" },
            { text: "Collapse 折叠面板", link: "/components/collapse" },
            { text: "Empty 空状态", link: "/components/empty" },
            { text: "Progress 进度条", link: "/components/progress" },
            { text: "FlowChart 流程图", link: "/components/flow-chart" },
            { text: "KnowledgeGraph 知识图谱", link: "/components/knowledge-graph" },
            { text: "ChartLine 折线图", link: "/components/chart-line" },
            { text: "ChartBar 柱状图", link: "/components/chart-bar" },
            { text: "ChartPie 饼图", link: "/components/chart-pie" },
            { text: "ChartDonut 环形图", link: "/components/chart-donut" },
            { text: "ChartHeatmap 热力图", link: "/components/chart-heatmap" },
            { text: "ChartFunnel 漏斗图", link: "/components/chart-funnel" },
            { text: "ChartTree 树图", link: "/components/chart-tree" },
            { text: "Descriptions 描述列表", link: "/components/descriptions" },
            { text: "Artifact 产物面板", link: "/components/artifact" },
            { text: "Watermark 水印", link: "/components/watermark" },
          ],
        },
        {
          text: "反馈组件",
          items: [
            { text: "Modal 对话框", link: "/components/modal" },
            { text: "Drawer 抽屉", link: "/components/drawer" },
            { text: "Message 消息", link: "/components/message" },
            { text: "Notification 通知", link: "/components/notification" },
            { text: "Tooltip 文字提示", link: "/components/tooltip" },
            { text: "PopConfirm 气泡确认框", link: "/components/popconfirm" },
            { text: "Spin 加载", link: "/components/spin" },
            { text: "Skeleton 骨架屏", link: "/components/skeleton" },
            { text: "LoadingBar 加载条", link: "/components/loading-bar" },
            { text: "Result 结果", link: "/components/result" },
            { text: "Popover 弹出框", link: "/components/popover" },
            { text: "ContextMenu 右键菜单", link: "/components/context-menu" },
            { text: "Tour 引导漫游", link: "/components/tour" },
          ],
        },
        {
          text: "布局组件",
          items: [
            { text: "CrudPage 增删改查", link: "/components/crud-page" },
            { text: "Layout 布局", link: "/components/layout" },
            { text: "LayoutHeader 顶部布局", link: "/components/layout-header" },
            { text: "LayoutSidebar 侧边栏", link: "/components/layout-sidebar" },
            { text: "LayoutContent 内容区", link: "/components/layout-content" },
            { text: "Space 间距", link: "/components/space" },
            { text: "Divider 分割线", link: "/components/divider" },
            { text: "Split 分割面板", link: "/components/split" },
            { text: "LayoutFooter 底部布局", link: "/components/layout-footer" },
          ],
        },
        {
          text: "导航组件",
          items: [
            { text: "Menu 菜单", link: "/components/menu" },
            { text: "Tabs 标签页", link: "/components/tabs" },
            { text: "Steps 步骤条", link: "/components/steps" },
            { text: "Stepper 步进器", link: "/components/stepper" },
            { text: "Breadcrumb 面包屑", link: "/components/breadcrumb" },
            { text: "Pagination 分页", link: "/components/pagination" },
            { text: "Dropdown 下拉菜单", link: "/components/dropdown" },
            { text: "Anchor 锚点", link: "/components/anchor" },
            { text: "BackTop 返回顶部", link: "/components/back-top" },
            { text: "Affix 固钉", link: "/components/affix" },
          ],
        },
        {
          text: "表单组件",
          items: [
            { text: "Form 表单", link: "/components/form" },
            { text: "FormItem 表单项", link: "/components/form-item" },
            { text: "SchemaForm 动态表单", link: "/components/schema-form" },
            { text: "FilterCriteria 筛选条件", link: "/components/filter-criteria" },
          ],
        },
        {
          text: "配置组件",
          items: [{ text: "ConfigProvider 全局配置", link: "/components/config-provider" }],
        },
        {
          text: "组合式函数",
          items: [
            { text: "useConfig 全局配置", link: "/components/use-config" },
            { text: "useCrudPage 增删改查", link: "/components/use-crud-page" },
            { text: "useOverlay 浮层控制", link: "/components/use-overlay" },
            { text: "useDropdown 下拉控制", link: "/components/use-dropdown" },
            { text: "useFormValidate 表单验证", link: "/components/use-form-validate" },
          ],
        },
        {
          text: "类型参考",
          items: [{ text: "Types 类型系统", link: "/components/types-reference" }],
        },
        {
          text: "路由与存储",
          items: [
            { text: "YdRouter 路由管理", link: "/components/yd-router" },
            { text: "secureStoragePlugin 加密存储", link: "/components/secure-storage" },
          ],
        },
      ],
    },

    socialLinks: [{ icon: "github", link: "https://github.com/202161217/yd-admin" }],

    footer: {
      message: "AI-first Vue 3 组件库 — 40+ AI 对话组件 · Agent 运行时编排",
      copyright: `MIT © 2026 JYD · v${pkg.version}`,
    },

    outline: {
      level: [2, 3],
      label: "目录",
    },
  },
});
