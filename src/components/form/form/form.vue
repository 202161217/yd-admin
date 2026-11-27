<template>
  <form
    ref="formRef"
    :class="formClasses"
    :style="formStyle"
    :aria-disabled="disabled || undefined"
    @submit.prevent="handleSubmit"
  >
    <slot />
  </form>
</template>

<script setup lang="ts">
import "./form.css";
import { computed, nextTick, provide, reactive, ref, toRef, watch } from "vue";
import { cn } from "../../../utils/core";
import { scrollBehavior } from "../../../utils/prefers-reduced-motion";
import type { FormRules, FormInstance } from "../types";
import type { ComponentSize } from "../../../types";
import { useFormValidate } from "../../../composables/use-form-validate";
import { YD_FORM_KEY } from "../../../constants/injection-keys";

defineOptions({
  name: "YdForm",
});

interface Props {
  modelValue?: Record<string, unknown>;
  rules?: FormRules;
  layout?: "horizontal" | "vertical" | "inline";
  labelWidth?: string;
  labelPosition?: "left" | "right" | "top";
  labelAlign?: "left" | "center" | "right";
  labelColon?: boolean;
  disabled?: boolean;
  size?: ComponentSize;
  scrollToFirstError?: boolean | "smooth" | "auto";
  /** 必填星号位置：left=label 文本左侧，right=label 文本右侧 */
  requiredMarkPosition?: "left" | "right";
  /** 必填/选填标记策略：asterisk=仅必填显示红星号；optional=必填星号+选填显示(可选)；false=全部隐藏 */
  requiredMark?: "asterisk" | "optional" | false;
  /** resetFields 行为：initial=恢复创建时初始值；empty=清空字段值 */
  resetType?: "initial" | "empty";
  /** 是否显示必填字段的红色星号（⚠️ 推荐用 requiredMark，此 prop 兼容旧用法：false 等价 requiredMark=false） */
  showRequiredMark?: boolean;
  /** 标签溢出处理（Form 级全局控制，默认 undefined 不干涉） */
  labelOverflow?: "ellipsis" | "clip" | "wrap";
  /** 长标签是否允许换行（Form 级快捷开关，等价于 labelOverflow="wrap"） */
  labelWrap?: boolean;
  /** 表单项之间的间距（覆盖默认 gap） */
  gap?: string | number;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: () => ({}),
  rules: () => ({}),
  layout: "vertical",
  labelWidth: "100px",
  labelPosition: "top",
  labelAlign: "right",
  labelColon: false,
  disabled: false,
  size: "medium",
  scrollToFirstError: false,
  requiredMarkPosition: "left",
  requiredMark: "asterisk",
  showRequiredMark: undefined,
  gap: undefined,
});

interface Emits {
  (e: "submit", values: Record<string, unknown>): void;
  (e: "validate", result: { valid: boolean; errors: unknown[] }): void;
}

const emit = defineEmits<Emits>();

// 合并 requiredMark 与旧 showRequiredMark 的优先级
// requiredMark 显式值 > showRequiredMark=false → requiredMark=false > 默认 "asterisk"
const effectiveRequiredMark = computed<"asterisk" | "optional" | false>(() => {
  if (props.requiredMark !== undefined) return props.requiredMark;
  if (props.showRequiredMark === false) return false;
  return "asterisk";
});

const formRef = ref<HTMLFormElement>();

const formClasses = computed(() =>
  cn(
    "yd-form",
    `yd-form--${props.layout}`,
    `yd-form--label-${props.labelPosition}`,
    `yd-form--size-${props.size}`,
    props.disabled && "yd-form--disabled",
  ),
);

const formStyle = computed(() => {
  const style: Record<string, string> = {};
  if (props.gap !== undefined) {
    /**
     * ⚠️ 数字分支必须校验有限性（第九十一轮）：`gap: NaN` 拼出 `"NaNpx"` 被浏览器
     * 丢弃后 `gap` 回到 `normal`（0），表单项全部贴在一起，而这正是 `gap` 的唯一作用面，
     * 组件渲染完全正常、没有任何报错。非法值不写该键，交给 CSS 的默认行间距。
     */
    if (typeof props.gap === "number") {
      if (Number.isFinite(props.gap)) style.gap = `${props.gap}px`;
    } else {
      style.gap = props.gap;
    }
  }
  // auto labelWidth：把计算好的最大宽度注入 CSS 变量
  if (isAutoLabelWidth.value && autoLabelWidthPx.value > 0) {
    style["--yd-form-label-auto-width"] = `${autoLabelWidthPx.value}px`;
  }
  return style;
});

// ——— labelWidth="auto" 实现 ———
const isAutoLabelWidth = computed(() => props.labelWidth === "auto");
/** 所有 FormItem 上报的 label 宽度收集 */
const labelWidths = reactive<Map<string, number>>(new Map());
/** 当前最大 label 宽度（px） */
const autoLabelWidthPx = ref(0);
let labelCounter = 0;

/** FormItem mounted 后上报 label 宽度 */
function reportLabelWidth(width: number): () => void {
  const id = `item-${++labelCounter}`;
  labelWidths.set(id, width);
  recomputeMaxLabelWidth();
  // 返回 cleanup 函数，FormItem unmounted 时调用
  return () => {
    labelWidths.delete(id);
    recomputeMaxLabelWidth();
  };
}

function recomputeMaxLabelWidth() {
  let max = 0;
  for (const w of labelWidths.values()) {
    if (w > max) max = w;
  }
  autoLabelWidthPx.value = max;
}

// labelWidth 切换时重新计算
watch(
  () => props.labelWidth,
  () => {
    if (isAutoLabelWidth.value) {
      nextTick(recomputeMaxLabelWidth);
    }
  },
);

const {
  errors,
  validate,
  validateField,
  resetFields,
  clearValidate,
  registerItem,
  unregisterItem,
} = useFormValidate(toRef(props, "rules"), toRef(props, "modelValue"));

const formInstance: FormInstance = {
  validate,
  validateField,
  resetFields: (resetType) => resetFields(resetType ?? props.resetType ?? "initial"),
  clearValidate,
};

provide(YD_FORM_KEY, {
  layout: computed(() => props.layout),
  labelWidth: computed(() => props.labelWidth),
  labelPosition: computed(() => props.labelPosition),
  labelAlign: computed(() => props.labelAlign),
  labelColon: computed(() => props.labelColon),
  requiredMarkPosition: computed(() => props.requiredMarkPosition),
  requiredMark: effectiveRequiredMark,
  labelOverflow: computed(() => props.labelOverflow),
  labelWrap: computed(() => props.labelWrap),
  disabled: computed(() => props.disabled),
  size: computed(() => props.size),
  model: toRef(props, "modelValue"),
  rules: toRef(props, "rules"),
  errors,
  validateField,
  registerItem,
  unregisterItem,
  // auto labelWidth 支持
  isAutoLabelWidth,
  reportLabelWidth,
});

async function handleSubmit() {
  if (props.disabled) return;
  try {
    const result = await validate();
    emit("validate", result);
    if (result.valid) {
      emit("submit", props.modelValue);
    } else if (props.scrollToFirstError && result.errors.length > 0) {
      await nextTick();
      const firstField = result.errors[0]?.field;
      if (!firstField) return;
      // field 名来自数据模型（可能含引号等选择器元字符），不转义会破坏选择器或误配节点
      const el = formRef.value?.querySelector(`[data-prop="${CSS.escape(firstField)}"]`);
      if (!el) return;
      // 字符串值是消费者的显式选择（"smooth"/"auto"），原样使用；
      // 布尔 true 只表达「要滚动」，动画与否交给系统偏好 —— 写死 smooth 会绕过 CSS 契约
      const behavior =
        typeof props.scrollToFirstError === "string" ? props.scrollToFirstError : scrollBehavior();
      el.scrollIntoView({ behavior, block: "center" });
    }
  } catch (err) {
    emit("validate", { valid: false, errors: [err] });
  }
}

defineExpose(formInstance);
</script>
