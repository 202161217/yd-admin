/**
 * 库内部共享基件，**不对外导出**。
 *
 * 外部消费方请使用 `YdFeedbackButtons` / `YdMessageActions`；
 * 本入口仅供库内组件相对导入使用。
 */
export { default as YdAiFeedbackPanel } from "./ai-feedback-panel.vue";
export type { AiFeedbackPanelProps, AiFeedbackPanelEmits } from "./types";
