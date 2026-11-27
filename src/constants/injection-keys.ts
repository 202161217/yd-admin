/**
 * Injection keys for provide/inject
 * 使用 Symbol 避免命名冲突
 */
import type { InjectionKey, ComputedRef, Ref } from "vue";
import { inject } from "vue";

import type { ComponentSize, TextDirection } from "../types";
import type { ThemeTokens, TableConfig } from "../components/config-provider/types";
import type { Column } from "../components/data-display/table/types";

/** ConfigProvider 上下文注入键 */
export interface ConfigProviderContext {
  theme: ComputedRef<string | ThemeTokens>;
  tokens?: ComputedRef<Partial<ThemeTokens> | undefined>;
  locale: ComputedRef<string>;
  size: ComputedRef<ComponentSize>;
  zIndex: ComputedRef<number>;
  /** 书写方向（RTL 支持）。默认 `"ltr"`，与 `dir` 属性的默认值一致 */
  textDirection?: ComputedRef<TextDirection>;
  /** 表格全局默认配置（仅在 `YdTable` 对应 prop 未显式传入时生效） */
  table?: ComputedRef<TableConfig | undefined>;
  /** Mutate global theme (single source of truth in ConfigProvider) */
  setTheme?: (theme: "light" | "dark" | "auto" | "corporate" | ThemeTokens) => void;
  getTheme?: () => string | ThemeTokens;
}

export const YD_CONFIG_KEY: InjectionKey<ConfigProviderContext> = Symbol("ydConfig");

/** Form 上下文注入键 (类型在 inject 侧断言，因表单上下文在运行时通过 mixin 扩展) */
export const YD_FORM_KEY: InjectionKey<unknown> = Symbol("ydForm");

/** FormItem 级注入键 — 向子组件（slot 中的 input 等）暴露 label 的 for 关联 id */
export interface FormItemContext {
  /** label 绑定的 input id，子组件可 inject 后给自己的 <input> 绑定 */
  inputId: string;
  /**
   * 标签元素的 DOM id。
   *
   * 只有「可标记元素」（input / textarea / select / button / meter / output /
   * progress）能被 `<label for>` 关联。`role="group"` / `role="radiogroup"` /
   * `role="slider"` 这类**容器**不是可标记元素，给它加 id 既不产生可访问名、
   * 也不触发点击聚焦 —— 它们必须改用 `aria-labelledby` 指向本 id。
   */
  labelId?: string;
  /** 该 FormItem 的 prop（若有） */
  prop?: string;
  /** 校验错误态的 aria 属性（aria-invalid / aria-describedby），控件透传到自身 */
  errorAriaAttrs?: ComputedRef<Record<string, string>>;
}
export const YD_FORM_ITEM_KEY: InjectionKey<FormItemContext> = Symbol("ydFormItem");

/**
 * 分组容器注入键：组内的复选框 / 单选框不应抢占 FormItem 的 `inputId`。
 * 一个组会渲染多个实例，共享同一个 id 会让 `label[for]` 只命中第一个。
 * ⚠️ 必须是 Symbol —— 字符串键（如 `"YdCheckboxGroup"`）会被
 * `style-map-core` 的模板扫描读成组件依赖，产出 `checkbox → checkbox-group`
 * 的伪依赖边与循环。
 */
export const CHECKBOX_GROUP_KEY: InjectionKey<{ readonly inGroup: boolean }> =
  Symbol("ydCheckboxGroup");

/** ImagePreviewGroup 注入键 */
export const IMAGE_PREVIEW_GROUP_KEY: InjectionKey<Ref<string[]>> = Symbol("imagePreviewGroup");
export const IMAGE_PREVIEW_INDEX_KEY: InjectionKey<Ref<number>> = Symbol("imagePreviewIndex");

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
