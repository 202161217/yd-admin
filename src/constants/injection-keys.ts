/**
 * Injection keys for provide/inject
 * 使用 Symbol 避免命名冲突
 */
import type { InjectionKey, ComputedRef, Ref } from "vue";
import { inject } from "vue";

import type { ComponentSize } from "../types";
import type { ThemeTokens, TableConfig } from "../components/config-provider/types";
import type { Column } from "../components/data-display/table/types";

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

/**
 * 声明式列（`<YdTableColumn>`）向父级登记的通道。
 *
 * **同一个键被两类宿主 provide**，`inject` 取**最近**的那个 —— 这正是嵌套
 * （多级表头）的实现方式：
 *   - `YdTable` provide 一份 ⇒ 顶层列登记进表格的列源；
 *   - `YdTableColumn` 也 provide 一份 ⇒ 它的子列登记进**外层列**的 `children`。
 *
 * ⚠️ 登记顺序 = 挂载顺序 = **文档顺序**（`onBeforeMount` 按 vnode 顺序触发）。
 * 但「先注销再登记」（`v-if` 切换）会把它挪到末尾 —— 与 vxe 一致。
 */
export interface ColumnRegistry {
  /** 登记一列；返回**注销**函数（组件卸载 / key 消失时调用） */
  add(column: Column): () => void;
  /**
   * 已登记列的**内容**发生变化（props 改动 / 子列增删）时调用。
   *
   * 登记表是 `shallowRef` 快照，列对象是**原地改写**的 —— 不通知一次，
   * 表格那侧的 `computed` 不会重算（这正是本项目最忌讳的「有读取点但值恒为旧值」）。
   */
  touch(): void;
}

export const TABLE_COLUMN_REGISTRY_KEY: InjectionKey<ColumnRegistry> =
  Symbol("ydTableColumnRegistry");

/**
 * 组合式读取：不在 `YdTable` / `YdTableColumn` 内部时返回 `null`
 * （`<YdTableColumn>` 据此在 DEV 下告警一次，而不是静默不生效）。
 */
export function useTableColumnRegistry(): ColumnRegistry | null {
  return inject(TABLE_COLUMN_REGISTRY_KEY, null);
}
