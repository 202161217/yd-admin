<template>
  <button
    :class="classes"
    :disabled="disabled || loading"
    :type="nativeType"
    :aria-disabled="disabled"
    :aria-busy="loading"
    :aria-label="ariaLabel"
    :title="title"
    role="button"
    @click="handleClick"
  >
    <span v-if="loading" :class="ns.e('loading')">
      <svg :class="ns.e('spinner')" viewBox="0 0 24 24">
        <circle
          cx="12"
          cy="12"
          fill="none"
          r="10"
          stroke="currentColor"
          stroke-width="3"
          stroke-dasharray="31.4 31.4"
          stroke-linecap="round"
        />
      </svg>
    </span>
    <template v-else>
      <YdIcon v-if="icon && iconPosition === 'start'" :name="icon" :size="resolvedIconSize" />
      <span v-if="$slots.default" :class="ns.e('content')">
        <slot />
      </span>
      <YdIcon v-if="suffixIcon" :name="suffixIcon" :size="resolvedIconSize" />
    </template>
  </button>
</template>

<script setup lang="ts">
import "./button.css";
/**
 * @component YdButton
 * @description 按钮组件，支持多种样式变体、尺寸和状态。集成 ConfigProvider 的全局尺寸配置。
 *
 * @features
 * - 9 种变体：default / primary / success / warning / error / info / outline / dashed / text / link
 * - 4 种尺寸：mini / small / medium / large（支持全局 ConfigProvider 尺寸）
 * - 状态图层：plain / round / circle / ghost / block / disabled / loading
 * - 原生 type 属性透传
 * - 前后图标支持
 * - 无障碍支持（aria 属性）
 *
 * @usage
 * ```vue
 * <YdButton>默认按钮</YdButton>
 * <YdButton variant="primary" round>主按钮-圆角</YdButton>
 * <YdButton variant="success" loading>加载中</YdButton>
 * <YdButton icon="search" circle />
 * <YdButton icon="edit" variant="primary">编辑</YdButton>
 * <YdButton variant="dashed">虚线按钮</YdButton>
 * <YdButton variant="text">文字按钮</YdButton>
 * <YdButton ghost>幽灵按钮</YdButton>
 * <YdButton block>全宽按钮</YdButton>
 * <YdButton icon="check" suffixIcon="arrow-down">下拉按钮</YdButton>
 * ```
 */
import { computed, inject } from "vue";
import { cn } from "../../../utils/core";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import type { VariantComponentProps } from "../../../types";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
import YdIcon from "../icon/icon.vue";

defineOptions({
  name: "YdButton",
});

/**
 * YdButton Props
 * @description 按钮组件的全部可配置属性
 */
interface Props extends VariantComponentProps {
  /** 按钮类型 */
  variant?: VariantComponentProps["variant"];
  /** 按钮尺寸 */
  size?: VariantComponentProps["size"];
  /** 是否为朴素按钮 */
  plain?: boolean;
  /** 是否为圆角按钮 */
  round?: boolean;
  /** 是否为圆形按钮 */
  circle?: boolean;
  /** 是否禁用 */
  disabled?: boolean;
  /** 是否加载中 */
  loading?: boolean;
  /** 原生 type 属性 */
  nativeType?: "button" | "submit" | "reset";
  /** 图标名称（显示在文字前） */
  icon?: string;
  /** 后缀图标名称（显示在文字后） */
  suffixIcon?: string;
  /** 图标位置（默认 start） */
  iconPosition?: "start" | "end";
  /** 图标尺寸（默认 14） */
  iconSize?: number;
  /** 幽灵按钮 - 背景透明，悬停时显示背景 */
  ghost?: boolean;
  /** 全宽按钮 */
  block?: boolean;
  /** 按钮提示文字（纯图标按钮建议设置） */
  title?: string;
}

const props = withDefaults(defineProps<Props>(), {
  variant: "default",
  size: undefined,
  plain: false,
  round: false,
  circle: false,
  disabled: false,
  loading: false,
  nativeType: "button",
  icon: undefined,
  suffixIcon: undefined,
  iconPosition: "start",
  iconSize: 14,
  ghost: false,
  block: false,
  title: undefined,
});

/**
 * YdButton Emits
 */
const emit = defineEmits<{
  /** 点击事件（disabled / loading 状态下不会触发） */
  (e: "click", event: MouseEvent): void;
}>();

const ns = useNamespace("yd-button");
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const { size: configSize } = useConfig();

const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

/** 纯图标按钮自动生成 aria-label */
const ariaLabel = computed(() => {
  if (props.title) return props.title;
  // 纯图标按钮（无文字内容）使用 icon 名称作为 aria-label
  if (props.icon && !props.suffixIcon) return props.icon;
  return undefined;
});

/** 根据按钮尺寸自动计算图标大小 */
const resolvedIconSize = computed(() => {
  if (props.iconSize !== 14) return props.iconSize; // 用户显式设置
  const sizeMap: Record<string, number> = {
    mini: 12,
    small: 14,
    medium: 14,
    large: 16,
  };
  return sizeMap[resolvedSize.value] ?? 14;
});

const classes = computed(() =>
  cn(
    ns.b(),
    ns.m(props.variant),
    ns.m(resolvedSize.value),
    props.plain && ns.m("plain"),
    props.round && ns.m("round"),
    props.circle && ns.m("circle"),
    props.ghost && ns.m("ghost"),
    props.block && ns.m("block"),
    props.disabled && ns.m("disabled"),
    props.loading && ns.m("loading"),
  ),
);

/**
 * 处理按钮点击
 * 在 disabled 或 loading 状态下静默忽略点击
 * @param event - 原生鼠标事件对象
 */
function handleClick(event: MouseEvent) {
  if (!props.disabled && !props.loading) {
    emit("click", event);
  }
}
</script>
