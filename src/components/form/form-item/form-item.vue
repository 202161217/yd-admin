<template>
  <div
    :class="formItemClasses"
    :style="rootStyle"
    :data-prop="prop || undefined"
    :data-input-id="inputId"
  >
    <label
      v-if="showTitle"
      :id="labelId"
      :for="inputId"
      :class="cn(e('label'), titleClassName)"
      :style="labelStyle"
    >
      <!-- 必填星号：左侧位置（默认，与 Ant Design 一致） -->
      <span v-if="showAsterisk && effectiveRequiredMarkPosition === 'left'" :class="e('required')"
        >*</span
      >
      <span v-if="labelPrefix" :class="e('label-prefix')">
        <i v-if="labelPrefix.icon" :class="labelPrefix.icon" />
        <span v-if="labelPrefix.content">{{ labelPrefix.content }}</span>
      </span>
      {{ label }}
      <span v-if="showLabelColon" :class="e('label-colon')">:</span>
      <!-- 必填星号：右侧位置（与 Element Plus 默认一致） -->
      <span v-if="showAsterisk && effectiveRequiredMarkPosition === 'right'" :class="e('required')"
        >*</span
      >
      <!-- 选填项"（可选）"提示 -->
      <span v-if="showOptionalMark" :class="e('optional')">{{ t("form.optional") }}</span>
      <span v-if="labelSuffix" :class="e('label-suffix')">
        <i v-if="labelSuffix.icon" :class="labelSuffix.icon" />
        <span v-if="labelSuffix.content">{{ labelSuffix.content }}</span>
      </span>
    </label>

    <div :class="cn(e('content'), contentClassName)" :style="contentStyle">
      <slot />
    </div>

    <div v-if="errorMessage" :id="errorId" role="alert" :class="e('error')">
      {{ errorMessage }}
    </div>
    <div v-else-if="extra" :class="e('extra')">
      {{ extra }}
    </div>
  </div>
</template>

<script setup lang="ts">
import "./form-item.css";
import { computed, inject, nextTick, onMounted, onUnmounted, provide, ref, useId } from "vue";
import { cn } from "../../../utils/core";
import type { FormItemInstance, FormContext, FormRule } from "../types";
import { YD_FORM_KEY, YD_FORM_ITEM_KEY } from "../../../constants/injection-keys";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales/index.js";
const { e } = useNamespace("yd-form-item");

defineOptions({
  name: "YdFormItem",
});

import AsyncValidator from "async-validator";

interface Props {
  prop?: string;
  label?: string;
  required?: boolean;
  extra?: string;
  /** 字段级校验规则（与 Form 级 rules 合并，字段级优先） */
  rules?: FormRule | FormRule[];
  /** 标签宽度（覆盖 Form 级 labelWidth） */
  labelWidth?: string;
  /** 标签对齐方式（覆盖 Form 级 labelAlign） */
  labelAlign?: "left" | "center" | "right";
  /** 是否显示标签冒号（覆盖 Form 级 labelColon） */
  labelColon?: boolean;
  /** 必填星号位置（覆盖 Form 级 requiredMarkPosition） */
  requiredMarkPosition?: "left" | "right";
  /** 必填/选填标记策略（覆盖 Form 级 requiredMark） */
  requiredMark?: "asterisk" | "optional" | false;
  /** 是否显示必填星号（⚠️ 兼容旧用法：false 等价 requiredMark=false） */
  showRequiredMark?: boolean;
  /** 标签背景 */
  labelBackground?: boolean;
  /** 标签加粗 */
  labelBold?: boolean;
  /** 标签溢出处理 */
  labelOverflow?: "ellipsis" | "clip" | "wrap";
  /** 快捷开关：允许标签换行（等价于 labelOverflow="wrap"，优先级低于显式 labelOverflow） */
  labelWrap?: boolean;
  /** 标签前缀 */
  labelPrefix?: { icon?: string; content?: string };
  /** 标签后缀 */
  labelSuffix?: { icon?: string; content?: string };
  /** 内容对齐方式 */
  contentAlign?: "left" | "center" | "right";
  /** 内容区域自定义类名 */
  contentClassName?: string;
  /** 内容区域自定义样式 */
  contentStyle?: Record<string, string>;
  /** 标签区域自定义类名 */
  titleClassName?: string;
  /** 标签区域自定义样式 */
  titleStyle?: Record<string, string>;
  /** 栅格占位数（24列栅格） */
  span?: number;
  /** 是否显示标签 */
  showTitle?: boolean;
  /** 是否使用垂直布局（覆盖 Form 级 layout） */
  vertical?: boolean;
  /** 是否有内边距 */
  padding?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  prop: "",
  label: "",
  required: false,
  extra: "",
  rules: undefined,
  labelWidth: undefined,
  labelAlign: undefined,
  labelColon: undefined,
  requiredMarkPosition: undefined,
  requiredMark: undefined,
  showRequiredMark: undefined,
  labelBackground: undefined,
  labelBold: undefined,
  labelOverflow: undefined,
  labelWrap: undefined,
  labelPrefix: undefined,
  labelSuffix: undefined,
  contentAlign: undefined,
  contentClassName: undefined,
  contentStyle: undefined,
  titleClassName: undefined,
  titleStyle: undefined,
  span: undefined,
  showTitle: true,
  vertical: undefined,
  padding: undefined,
});

const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
/** 检测是否嵌套在另一个 FormItem 内（内层 FormItem 自动 labelWidth=0 + 隐藏 label） */
const parentFormItem = inject<import("../../../constants/injection-keys").FormItemContext | null>(
  YD_FORM_ITEM_KEY,
  null,
);
const isNested = computed(() => parentFormItem !== null);

const errorId = `yd-form-error-${useId()}`;
// 唯一 id 而非 `yd-form-input-${prop}`：同页两个表单含同名字段时会产出
// 重复 DOM id，label for 关联错乱（审计 #22）
const inputId = `yd-form-input-${useId()}`;
// 容器型控件（radiogroup / group / slider）不能用 <label for> 关联，
// 只能让它们用 aria-labelledby 指向标签本身
const labelId = `yd-form-label-${useId()}`;
// aria-invalid / aria-describedby 必须落在**控件本身**（读屏才播报错误态），
// 由 provide 下发、控件的 mergedAttrs 透传（审计 #23）
// aria-required 同理：required prop 是语义承诺，与 requiredMark（仅视觉）无关 ——
// requiredMark=false 时星号消失但字段仍必填，读屏必须照常播报（审计 #279）
const ariaAttrs = computed<Record<string, string>>(() => {
  const attrs: Record<string, string> = {};
  if (props.required) attrs["aria-required"] = "true";
  if (errorMessage.value) {
    attrs["aria-invalid"] = "true";
    attrs["aria-describedby"] = errorId;
  }
  return attrs;
});
provide(YD_FORM_ITEM_KEY, {
  inputId,
  // getter：`showTitle` 在本文件更下方才声明，立即求值会命中 TDZ
  get labelId() {
    return showTitle.value ? labelId : undefined;
  },
  prop: props.prop || undefined,
  errorAriaAttrs: ariaAttrs,
});
const errorMessage = ref("");
const modelValue = ref<unknown>("");
const initialValue = ref<unknown>("");

const formItemClasses = computed(() =>
  cn(
    "yd-form-item",
    errorMessage.value && "yd-form-item--error",
    props.labelBackground && "yd-form-item--label-bg",
    props.labelBold && "yd-form-item--label-bold",
    effectiveLabelOverflow.value && `yd-form-item--label-${effectiveLabelOverflow.value}`,
    `yd-form-item--required-${effectiveRequiredMarkPosition.value}`,
    isNested.value && "yd-form-item--nested",
    props.vertical !== undefined &&
      (props.vertical ? "yd-form-item--vertical" : "yd-form-item--horizontal"),
    props.padding !== undefined &&
      (props.padding ? "yd-form-item--padding" : "yd-form-item--no-padding"),
  ),
);

const labelStyle = computed(() => {
  if (!formContext) return {};
  const style: Record<string, string> = {};

  // 嵌套 FormItem 自动 labelWidth=0（不占 label 列宽度）
  if (isNested.value) {
    style.width = "0";
    style.minWidth = "0";
    return style;
  }

  // auto labelWidth：用 Form 根上注入的 CSS 变量
  if (formContext.isAutoLabelWidth?.value) {
    style.width = "var(--yd-form-label-auto-width, auto)";
    style.minWidth = "var(--yd-form-label-auto-width, auto)";
    // 注意：item 级显式 labelWidth 仍优先
    if (props.labelWidth) {
      style.width = props.labelWidth;
      style.minWidth = props.labelWidth;
    }
  } else {
    // 常规 labelWidth（item 级覆盖 form 级）
    const width = props.labelWidth || formContext.labelWidth?.value;
    if (width) {
      style.width = width;
      style.minWidth = width;
    }
  }

  // Label align (item level overrides form level)
  const align = props.labelAlign || formContext.labelAlign?.value;
  if (align) {
    style.textAlign = align;
  }

  // Merge with custom titleStyle
  if (props.titleStyle) {
    Object.assign(style, props.titleStyle);
  }

  return style;
});

// Computed label colon
const showLabelColon = computed(() => {
  if (props.labelColon !== undefined) return props.labelColon;
  return formContext?.labelColon?.value ?? false;
});

// Computed required mark position（item 级覆盖 form 级，默认 left）
const effectiveRequiredMarkPosition = computed<"left" | "right">(() => {
  if (props.requiredMarkPosition !== undefined) return props.requiredMarkPosition;
  return formContext?.requiredMarkPosition?.value ?? "left";
});

// Computed required mark 策略 — 合并 item / form 的 requiredMark + 兼容旧 showRequiredMark
// 优先级：item.requiredMark 显式值 > item.showRequiredMark 显式值 > form.requiredMark > 默认 "asterisk"
const effectiveRequiredMark = computed<"asterisk" | "optional" | false>(() => {
  if (props.requiredMark !== undefined) return props.requiredMark;
  if (props.showRequiredMark !== undefined) return props.showRequiredMark ? "asterisk" : false;
  if (formContext?.requiredMark?.value !== undefined) return formContext.requiredMark.value;
  return "asterisk";
});

// 是否显示必填星号（effectiveRequiredMark !== false 且 item 是 required）
const showAsterisk = computed<boolean>(() => {
  if (!props.required) return false;
  return effectiveRequiredMark.value !== false;
});

// 是否显示选填项的"（可选）"提示
const showOptionalMark = computed<boolean>(() => {
  if (props.required) return false;
  return effectiveRequiredMark.value === "optional";
});

// Computed effective label overflow — 合并 item / form 的溢出配置
// 优先级：item.labelOverflow > item.labelWrap > form.labelOverflow > form.labelWrap
const effectiveLabelOverflow = computed<"ellipsis" | "clip" | "wrap" | undefined>(() => {
  // 1. item 级显式 labelOverflow 最高优先
  if (props.labelOverflow !== undefined) return props.labelOverflow;
  // 2. item 级 labelWrap 快捷开关
  if (props.labelWrap === true) return "wrap";
  // 3. Form 级显式 labelOverflow
  if (formContext?.labelOverflow?.value !== undefined) return formContext.labelOverflow.value;
  // 4. Form 级 labelWrap 快捷开关
  if (formContext?.labelWrap?.value === true) return "wrap";
  return undefined;
});

// Computed show title
const showTitle = computed(() => {
  // 嵌套 FormItem 自动隐藏 label（零宽度 + 零渲染），除非显式 showTitle 覆盖
  if (isNested.value && props.showTitle === undefined) return false;
  return props.showTitle && props.label;
});

// Content style
const contentStyle = computed(() => {
  if (!props.contentAlign && !props.contentStyle) return {};
  const style: Record<string, string> = {};
  if (props.contentAlign) {
    style.textAlign = props.contentAlign;
  }
  if (props.contentStyle) {
    Object.assign(style, props.contentStyle);
  }
  return style;
});

/** 根元素样式：span 栅格宽度（替代 24 条硬编码 CSS 类） */
const rootStyle = computed<Record<string, string> | undefined>(() => {
  if (!props.span) return undefined;
  return {
    flexBasis: `calc(${props.span} * 100% / 24)`,
    maxWidth: "100%",
  };
});

// Merge per-field rules with form-level rules (per-field takes priority)
const mergedRules = computed(() => {
  if (!props.rules) return undefined;
  return Array.isArray(props.rules) ? props.rules : [props.rules];
});

// Cache AsyncValidator instance — only recreated when rules or prop change
const asyncValidator = computed(() => {
  if (!mergedRules.value || !props.prop) return null;
  const rules = mergedRules.value as unknown as import("async-validator").RuleItem[];
  return new AsyncValidator({ [props.prop]: rules });
});

let initialValueCaptured = false;
const instance: FormItemInstance = {
  prop: props.prop,
  modelValue,
  validate: async (value: unknown) => {
    modelValue.value = value;
    if (!initialValueCaptured && props.prop) {
      // 优先从 formContext.model 获取初始值（更可靠），
      // 否则使用当前传入的 value 作为后备
      const formInitial = formContext?.model?.value?.[props.prop];
      initialValue.value = formInitial !== undefined ? formInitial : value;
      initialValueCaptured = true;
    }
    if (!props.prop) return null;

    // If per-field rules exist, validate locally using async-validator
    if (asyncValidator.value && formContext) {
      try {
        // suppressValidatorError：validator 同步 throw 时 async-validator 会 setTimeout
        // 重抛（库代码里的 uncaught exception）；抑制后仍产生结构化拒绝
        await asyncValidator.value.validate(
          { [props.prop]: value },
          { suppressValidatorError: true },
        );
        errorMessage.value = "";
        return null;
      } catch (err: unknown) {
        const validationErrors = err as { errors: { message: string }[] };
        const msg = validationErrors.errors?.[0]?.message || "";
        errorMessage.value = msg;
        return { message: msg, field: props.prop };
      }
    }

    // Fall back to form-level validation
    if (!formContext || !formContext.validateField) return null;
    const result = await formContext.validateField(props.prop);
    errorMessage.value = result?.message || "";
    return result ?? null;
  },
  resetField: () => {
    modelValue.value = initialValue.value;
    errorMessage.value = "";
  },
  /** 清空字段值（与 resetField 区别：reset 恢复初始值，clear 置空） */
  clearField: () => {
    // 根据 initialValue 类型选择合适的空值
    if (Array.isArray(initialValue.value)) {
      modelValue.value = [];
    } else if (typeof initialValue.value === "number") {
      modelValue.value = undefined;
    } else {
      modelValue.value = "";
    }
    errorMessage.value = "";
  },
  clearValidate: () => {
    errorMessage.value = "";
  },
};

/** auto labelWidth cleanup 函数 */
let autoLabelCleanup: (() => void) | null = null;

onMounted(() => {
  formContext?.registerItem?.(instance);
  // 在挂载时捕获初始值，避免依赖首次 validate 调用
  if (!initialValueCaptured && props.prop && formContext?.model?.value) {
    initialValue.value = formContext.model.value[props.prop];
    initialValueCaptured = true;
  }
  // auto labelWidth：mounted 后上报 label 宽度
  if (formContext?.isAutoLabelWidth?.value && formContext.reportLabelWidth && showTitle.value) {
    nextTick(() => {
      const labelEl = document.querySelector(
        `[data-input-id="${inputId}"] .yd-form-item__label`,
      ) as HTMLElement | null;
      if (labelEl) {
        autoLabelCleanup = formContext.reportLabelWidth!(labelEl.scrollWidth);
      }
    });
  }
});

onUnmounted(() => {
  formContext?.unregisterItem?.(instance);
  autoLabelCleanup?.();
});
</script>
