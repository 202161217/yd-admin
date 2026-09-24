/**
 * 库内部共享基件，**不对外导出**。
 *
 * 外部消费方请使用 `YdFeedbackButtons` / `YdMessageActions`；
 * 本入口仅供库内组件相对导入使用。
 */
export { default as YdAiActionButton } from "./ai-action-button.vue";
export type { AiActionButtonProps, AiActionButtonEmits } from "./types";
