/**
 * yd-admin Vue Plugin
 * 提供 app.use(YdAdmin) 全局注册所有组件 + 命令式 API
 *
 * @example
 * ```typescript
 * import { createApp } from 'vue'
 * import YdAdmin from 'yd-admin'
 * import 'yd-admin/style.css'
 *
 * const app = createApp(App)
 * app.use(YdAdmin, { size: 'medium', locale: 'zh-CN' })
 * app.mount('#app')
 * ```
 */

import type { App, Plugin } from "vue";
import { computed, ref } from "vue";
import type { ComponentSize } from "./types";

// ── Components (default imports from .vue SFCs) ──────────────────────
// Base
import YdButton from "./components/base/button/button.vue";
import YdButtonGroup from "./components/base/button-group/button-group.vue";
import YdIcon from "./components/base/icon/icon.vue";
import YdInput from "./components/base/input/input.vue";
import YdTextarea from "./components/base/textarea/textarea.vue";
import YdInputNumber from "./components/base/input-number/input-number.vue";
import YdSelect from "./components/base/select/select.vue";
import YdSwitch from "./components/base/switch/switch.vue";
import YdCheckbox from "./components/base/checkbox/checkbox.vue";
import YdCheckboxGroup from "./components/base/checkbox/checkbox-group.vue";
import YdRadio from "./components/base/radio/radio.vue";
import YdRadioGroup from "./components/base/radio/radio-group.vue";
import YdTag from "./components/base/tag/tag.vue";
import YdAvatar from "./components/base/avatar/avatar.vue";
import YdBadge from "./components/base/badge/badge.vue";
import YdRate from "./components/base/rate/rate.vue";
import YdSlider from "./components/base/slider/slider.vue";
import YdDatePicker from "./components/base/date-picker/date-picker.vue";
import YdDateRangePicker from "./components/base/date-picker/date-range-picker.vue";
import YdTimePicker from "./components/base/time-picker/time-picker.vue";
import YdCascader from "./components/base/cascader/cascader.vue";
import YdAutoComplete from "./components/base/auto-complete/auto-complete.vue";
import YdTransfer from "./components/base/transfer/transfer.vue";
import YdUpload from "./components/base/upload/upload.vue";
import YdLogin from "./components/base/login/login.vue";
import YdLoginCentered from "./components/base/login/login-centered.vue";
import YdCaptcha from "./components/base/captcha/captcha.vue";
import YdPinInput from "./components/base/pin-input/pin-input.vue";
import YdTreeSelect from "./components/base/tree-select/tree-select.vue";
import YdColorPicker from "./components/base/color-picker/color-picker.vue";
import YdCalendar from "./components/base/calendar/calendar.vue";
import YdChatPage from "./components/base/chat-page/chat-page.vue";
import YdChatBubble from "./components/base/chat-bubble/chat-bubble.vue";
import YdConversation from "./components/base/conversation/conversation.vue";
import YdPromptInput from "./components/base/prompt-input/prompt-input.vue";
import YdReasoning from "./components/base/reasoning/reasoning.vue";
import YdCodeBlock from "./components/base/code-block/code-block.vue";
import YdMarkdown from "./components/base/markdown/markdown.vue";
import YdStreamingText from "./components/base/streaming-text/streaming-text.vue";
import YdAiLoader from "./components/base/ai-loader/ai-loader.vue";
import YdSuggestion from "./components/base/suggestion/suggestion.vue";
import YdSources from "./components/base/sources/sources.vue";
import YdModelSelector from "./components/base/model-selector/model-selector.vue";

// Base — AI 家族
import YdAgentStatusBar from "./components/base/agent-status-bar/agent-status-bar.vue";
import YdAgentWorkflow from "./components/base/agent-workflow/agent-workflow.vue";
import YdAiUsagePanel from "./components/base/ai-usage-panel/ai-usage-panel.vue";
import YdAttachmentPreview from "./components/base/attachment-preview/attachment-preview.vue";
import YdAudioMessage from "./components/base/audio-message/audio-message.vue";
import YdChatMessage from "./components/base/chat-message/chat-message.vue";
import YdChatWelcome from "./components/base/chat-welcome/chat-welcome.vue";
import YdPrompts from "./components/base/prompts/prompts.vue";
import YdConversationSidebar from "./components/base/conversation-sidebar/conversation-sidebar.vue";
import YdCopilot from "./components/base/copilot/copilot.vue";
import YdFeedbackButtons from "./components/base/feedback-buttons/feedback-buttons.vue";
import YdFileManager from "./components/base/file-manager/file-manager.vue";
import YdFolder from "./components/base/file-manager/folder.vue";
import YdGenerativeUi from "./components/base/generative-ui/generative-ui.vue";
import YdToolUi from "./components/base/generative-ui/tool-ui.vue";
import YdInlineCitation from "./components/base/inline-citation/inline-citation.vue";
import YdInputTag from "./components/base/input-tag/input-tag.vue";
import YdKnowledgeChip from "./components/base/knowledge-chip/knowledge-chip.vue";
import YdMcpPanel from "./components/base/mcp-panel/mcp-panel.vue";
import YdPromptLibrary from "./components/base/prompt-library/prompt-library.vue";
import YdTaskQueue from "./components/base/task-queue/task-queue.vue";
import YdMention from "./components/base/mention/mention.vue";
import YdMermaid from "./components/base/mermaid/mermaid.vue";
import YdMessageActions from "./components/base/message-actions/message-actions.vue";
import YdSegmented from "./components/base/segmented/segmented.vue";
import YdSourcePanel from "./components/base/source-panel/source-panel.vue";
import YdStopButton from "./components/base/stop-button/stop-button.vue";
import YdStreamingMarkdown from "./components/base/streaming-markdown/streaming-markdown.vue";
import YdThoughtChain from "./components/base/thought-chain/thought-chain.vue";
import YdTokenCounter from "./components/base/token-counter/token-counter.vue";
import YdToolCall from "./components/base/tool-call/tool-call.vue";
import YdVoiceInput from "./components/base/voice-input/voice-input.vue";

// Form
import YdForm from "./components/form/form/form.vue";
import YdFormItem from "./components/form/form-item/form-item.vue";
import YdSchemaForm from "./components/form/schema-form/schema-form.vue";
import YdFilterCriteria from "./components/form/filter-criteria/filter-criteria.vue";

// Layout
import YdSpace from "./components/layout/space/space.vue";
import YdDivider from "./components/layout/divider/divider.vue";
import YdSplit from "./components/layout/split/split.vue";
import YdCrudPage from "./components/layout/crud-page/crud-page.vue";
import YdLayout from "./components/layout/layout/layout.vue";
import YdLayoutSidebar from "./components/layout/layout/layout-sidebar.vue";
import YdLayoutHeader from "./components/layout/layout/layout-header.vue";
import YdLayoutContent from "./components/layout/layout/layout-content.vue";
import YdLayoutFooter from "./components/layout/layout/layout-footer.vue";

// Data Display
import YdCard from "./components/data-display/card/card.vue";
import YdTable from "./components/data-display/table/table.vue";
import YdTableColumn from "./components/data-display/table/table-column.vue";
import YdProgress from "./components/data-display/progress/progress.vue";
import YdStatistic from "./components/data-display/statistic/statistic.vue";
import YdCollapse from "./components/data-display/collapse/collapse.vue";
import YdTimeline from "./components/data-display/timeline/timeline.vue";
import YdTree from "./components/data-display/tree/tree.vue";
import YdList from "./components/data-display/list/list.vue";
import YdEmpty from "./components/data-display/empty/empty.vue";
import YdImage from "./components/data-display/image/image.vue";
import YdImagePreviewGroup from "./components/data-display/image/image-preview-group.vue";
import YdFlowChart from "./components/data-display/flow-chart/flow-chart.vue";
import YdKnowledgeGraph from "./components/data-display/knowledge-graph/knowledge-graph.vue";
import YdWatermark from "./components/data-display/watermark/watermark.vue";
import YdDescriptions from "./components/data-display/descriptions/descriptions.vue";
import { YdTreeNode } from "./components/data-display/tree/tree-node";
import YdArtifact from "./components/data-display/artifact/artifact.vue";
import YdArtifactsPanel from "./components/data-display/artifact/artifacts-panel.vue";

// Chart components (re-exported from barrel)
import {
  YdChartLine,
  YdChartBar,
  YdChartPie,
  YdChartDonut,
  YdChartHeatmap,
  YdChartFunnel,
  YdChartTree,
} from "./components/data-display/chart";

// Navigation
import YdMenu from "./components/navigation/menu/menu.vue";
import YdTabs from "./components/navigation/tabs/tabs.vue";
import YdBreadcrumb from "./components/navigation/breadcrumb/breadcrumb.vue";
import YdPagination from "./components/navigation/pagination/pagination.vue";
import YdDropdown from "./components/navigation/dropdown/dropdown.vue";
import YdSteps from "./components/navigation/steps/steps.vue";
import YdStepper from "./components/navigation/stepper/stepper.vue";
import YdAnchor from "./components/navigation/anchor/anchor.vue";
import YdBackTop from "./components/navigation/back-top/back-top.vue";
import YdAffix from "./components/navigation/affix/affix.vue";

// Feedback
import YdModal from "./components/feedback/modal/modal.vue";
import YdDrawer from "./components/feedback/drawer/drawer.vue";
import YdTooltip from "./components/feedback/tooltip/tooltip.vue";
import YdSpin from "./components/feedback/spin/spin.vue";
import YdSkeleton from "./components/feedback/skeleton/skeleton.vue";
import YdPopconfirm from "./components/feedback/popconfirm/popconfirm.vue";
import YdPopover from "./components/feedback/popover/popover.vue";
import YdResult from "./components/feedback/result/result.vue";
import YdContextMenu from "./components/feedback/context-menu/context-menu.vue";
import YdLoadingBar from "./components/feedback/loading-bar/loading-bar.vue";
import YdTour from "./components/feedback/tour/tour.vue";

// Config Provider
import YdConfigProvider from "./components/config-provider/config-provider.vue";

// ── Imperative APIs ──────────────────────────────────────────────────
import { Message } from "./components/feedback/message/index.js";
import { Notice, Notification } from "./components/feedback/notification/index.js";
import { Modal } from "./components/feedback/modal/modal-factory.js";
import { loadingBar } from "./composables/use-loading-bar.js";

// ── i18n ─────────────────────────────────────────────────────────────
import { setupI18n, changeLocale, getCurrentLocale } from "./locales/index.js";
import type { HostI18n } from "./locales/index.js";

// ── Constants ────────────────────────────────────────────────────────
import { YD_CONFIG_KEY } from "./constants/injection-keys.js";

// ── Component List ───────────────────────────────────────────────────
const components = [
  // Base
  YdButton,
  YdButtonGroup,
  YdIcon,
  YdInput,
  YdTextarea,
  YdInputNumber,
  YdSelect,
  YdSwitch,
  YdCheckbox,
  YdCheckboxGroup,
  YdRadio,
  YdRadioGroup,
  YdTag,
  YdAvatar,
  YdBadge,
  YdRate,
  YdSlider,
  YdDatePicker,
  YdDateRangePicker,
  YdTimePicker,
  YdCascader,
  YdAutoComplete,
  YdTransfer,
  YdUpload,
  YdLogin,
  YdLoginCentered,
  YdCaptcha,
  YdPinInput,
  YdTreeSelect,
  YdColorPicker,
  YdCalendar,
  YdChatPage,
  YdChatBubble,
  YdConversation,
  YdPromptInput,
  YdReasoning,
  YdCodeBlock,
  YdMarkdown,
  YdStreamingText,
  YdAiLoader,
  YdSuggestion,
  YdSources,
  YdModelSelector,
  // Base — AI 家族
  YdAgentStatusBar,
  YdAgentWorkflow,
  YdAiUsagePanel,
  YdAttachmentPreview,
  YdAudioMessage,
  YdChatMessage,
  YdChatWelcome,
  YdPrompts,
  YdConversationSidebar,
  YdCopilot,
  YdFeedbackButtons,
  YdFileManager,
  YdFolder,
  YdGenerativeUi,
  YdToolUi,
  YdInlineCitation,
  YdInputTag,
  YdKnowledgeChip,
  YdMcpPanel,
  YdPromptLibrary,
  YdTaskQueue,
  YdMention,
  YdMermaid,
  YdMessageActions,
  YdSegmented,
  YdSourcePanel,
  YdStopButton,
  YdStreamingMarkdown,
  YdThoughtChain,
  YdTokenCounter,
  YdToolCall,
  YdVoiceInput,
  // Form
  YdForm,
  YdFormItem,
  YdSchemaForm,
  YdFilterCriteria,
  // Layout
  YdSpace,
  YdDivider,
  YdSplit,
  YdCrudPage,
  YdLayout,
  YdLayoutSidebar,
  YdLayoutHeader,
  YdLayoutContent,
  YdLayoutFooter,
  // Data Display
  YdCard,
  YdTable,
  YdTableColumn,
  YdProgress,
  YdStatistic,
  YdCollapse,
  YdTimeline,
  YdTree,
  YdList,
  YdEmpty,
  YdImage,
  YdImagePreviewGroup,
  YdFlowChart,
  YdKnowledgeGraph,
  YdWatermark,
  YdDescriptions,
  YdTreeNode,
  YdArtifact,
  YdArtifactsPanel,
  YdChartLine,
  YdChartBar,
  YdChartPie,
  YdChartDonut,
  YdChartHeatmap,
  YdChartFunnel,
  YdChartTree,
  // Navigation
  YdMenu,
  YdTabs,
  YdBreadcrumb,
  YdPagination,
  YdDropdown,
  YdSteps,
  YdStepper,
  YdAnchor,
  YdBackTop,
  YdAffix,
  // Feedback
  YdModal,
  YdDrawer,
  YdTooltip,
  YdSpin,
  YdSkeleton,
  YdPopconfirm,
  YdPopover,
  YdResult,
  YdContextMenu,
  YdLoadingBar,
  YdTour,
  // Config
  YdConfigProvider,
];

// ── Plugin Options ───────────────────────────────────────────────────
export interface YdAdminPluginOptions {
  /** 全局组件尺寸 */
  size?: ComponentSize;
  /**
   * 默认语言。
   *
   * - **不传 `i18n`**（本库自建 vue-i18n 实例）：缺省 `zh-CN`；
   * - **传了 `i18n`**（复用宿主实例）：只有**显式**传本项才会覆盖宿主的当前语言，
   *   否则沿用宿主已有的语言（避免把「宿主用 fr-FR」悄悄改回 `zh-CN`）。
   */
  locale?: string;
  /**
   * 宿主 i18n 实例（可选）—— 复用宿主的 vue-i18n，而不是自建一个。
   *
   * 传入后本库会把自带语言包 **merge** 进该实例（`mergeLocaleMessage`，不会覆盖宿主
   * 同语言的既有文案），并让 `t()` / `setLocale()` / `changeLocale()` 全部走宿主实例；
   * 同时**不会** `app.use` 本库实例（宿主已安装自己的）。
   *
   * @example
   * ```ts
   * const i18n = createI18n({ legacy: false, locale: "zh-CN" });
   * app.use(i18n);
   * app.use(YdAdmin, { i18n });
   * ```
   */
  i18n?: HostI18n;
}

// ── Plugin Definition ────────────────────────────────────────────────
const YdAdmin: Plugin<YdAdminPluginOptions> = {
  install(app: App, options: YdAdminPluginOptions = {}) {
    const { size = "medium", locale, i18n } = options;

    // 1. Register all components globally
    for (const component of components) {
      const comp = component as { name?: string };
      if (comp.name) {
        app.component(comp.name, component);
      }
    }

    // 2. Setup i18n
    //    传了 `i18n` ⇒ 复用宿主实例（本库语言包 merge 进去，不 `app.use`、不改宿主语言
    //    除非显式传了 `locale`）；没传 ⇒ 自建实例（历史行为）。
    //    ⚠️ `setupI18n` 是 async 但其函数体**没有 await** ⇒ 同步执行完，
    //    故 `void` 调用后语言包已就绪，首屏组件不会拿到 key 原文。
    void setupI18n(app, { defaultLocale: locale, host: i18n });

    // 3. Provide global config via injection
    const pluginTheme = ref<string>("light");
    app.provide(YD_CONFIG_KEY, {
      theme: computed(() => pluginTheme.value),
      tokens: computed(() => undefined),
      setTheme: (t: unknown) => {
        pluginTheme.value = t as string;
      },
      getTheme: () => pluginTheme.value,
      // ⚠️ 不能写成 `computed(() => locale)`：`locale` 未显式传时是 `undefined`，
      //    而本项的类型是 `Ref<string>`。回落到 `getCurrentLocale()` 才是**真实**的
      //    当前语言 —— 复用宿主实例时它可能就是宿主自己的语言（如 fr-FR），
      //    写死 "zh-CN" 会让按语言格式化的地方（`dt` / `nf`）与 i18n 实际状态不一致。
      locale: computed(() => locale ?? getCurrentLocale()),
      size: computed(() => size),
      zIndex: computed(() => 1000),
    });

    // 4. Mount imperative APIs to globalProperties
    app.config.globalProperties.$message = Message;
    app.config.globalProperties.$notice = Notice;
    app.config.globalProperties.$notification = Notification;
    app.config.globalProperties.$modal = Modal;
    app.config.globalProperties.$loadingBar = loadingBar;

    // 5. Provide locale switching capability
    app.config.globalProperties.$ydLocale = (newLocale: string) => {
      void changeLocale(newLocale);
    };
  },
};

export default YdAdmin;
