/**
 * Injection keys for provide/inject
 * 使用 Symbol 避免命名冲突
 */
import type { InjectionKey, ComputedRef, Ref } from "vue";
import { inject } from "vue";

import type { ComponentSize } from "../types";
import type { ThemeTokens, TableConfig } from "../components/config-provider/types";

/** ConfigProvider 上下文注入键 */
export interface ConfigProviderContext {
  theme: ComputedRef<string | ThemeTokens>;
  tokens?: ComputedRef<Partial<ThemeTokens> | undefined>;
  locale: ComputedRef<string>;
  size: ComputedRef<ComponentSize>;
  zIndex: ComputedRef<number>;
  /** 表格全局默认配置（仅在 `YdTable` 对应 prop 未显式传入时生效） */
  table?: ComputedRef<TableConfig | undefined>;
  /** Mutate global theme (single source of truth in ConfigProvider) */
  setTheme?: (theme: "light" | "dark" | "auto" | "corporate" | ThemeTokens) => void;
  getTheme?: () => string | ThemeTokens;
}

export const YD_CONFIG_KEY: InjectionKey<ConfigProviderContext> = Symbol("ydConfig");

/** Form 上下文注入键 (类型在 inject 侧断言，因表单上下文在运行时通过 mixin 扩展) */
export const YD_FORM_KEY: InjectionKey<unknown> = Symbol("ydForm");

/** ImagePreviewGroup 注入键 */
export const IMAGE_PREVIEW_GROUP_KEY: InjectionKey<string[]> = Symbol("imagePreviewGroup");
export const IMAGE_PREVIEW_INDEX_KEY: InjectionKey<Ref<number>> = Symbol("imagePreviewIndex");

/**
 * Chat 上下文：由 YdChatPage 提供，供其内部消息子组件（气泡 / 操作 / 推理等）
 * 读取会话级状态，避免 streaming / size / model 等逐层透传 props（R10）。
 */
export interface ChatContext {
  /** 是否处于流式输出（流式期末条消息走 StreamingMarkdown 分支） */
  streaming: ComputedRef<boolean>;
  /** 当前模型标识 */
  model: ComputedRef<string>;
  /** 尺寸档位 */
  size: ComputedRef<string>;
}

export const YD_CHAT_KEY: InjectionKey<ChatContext> = Symbol("ydChat");

/** 组合式读取：无 YdChatPage 祖先时返回 null（组件可独立使用） */
export function useChatContext(): ChatContext | null {
  return inject(YD_CHAT_KEY, null);
}
