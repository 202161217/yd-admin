<template>
  <span
    :class="tagClasses"
    :role="checkable ? 'checkbox' : undefined"
    :tabindex="checkable ? 0 : undefined"
    :aria-checked="checkable ? checked : undefined"
    @click="handleClick"
    @keydown.enter="handleClick"
    @keydown.space.prevent="handleClick"
  >
    <span v-if="dot" :class="e('dot')" />
    <slot />
    <button
      type="button"
      v-if="closable"
      :class="e('close')"
      :aria-label="t('common.close')"
      @click.stop="handleClose"
    >
      <YdIcon name="close" :size="12" />
    </button>
  </span>
</template>

<script setup lang="ts">
import "./tag.css";
import { computed, inject } from "vue";
import { cn } from "../../../utils/core";
import type { ComponentSize } from "../../../types";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import type { FormContext } from "../../form/types";
import { YD_FORM_KEY } from "../../../constants/injection-keys";
import YdIcon from "../icon/icon.vue";
const { e } = useNamespace("yd-tag");
const { t } = useI18nSafe();

defineOptions({
  name: "YdTag",
});

interface Props {
  /** 颜色变体 */
  variant?: "default" | "primary" | "success" | "warning" | "error" | "info";
  /** 尺寸 */
  size?: ComponentSize;
  /** 镂空模式 */
  plain?: boolean;
  /** 圆角 */
  round?: boolean;
  /** 可关闭 */
  closable?: boolean;
  /** 状态指示器（圆点样式） */
  dot?: boolean;
  /** 描边标签 */
  bordered?: boolean;
  /** 可勾选模式 */
  checkable?: boolean;
  /** 勾选状态（v-model） */
  checked?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  variant: "default",
  size: "small",
  plain: false,
  round: false,
  closable: false,
  dot: false,
  bordered: false,
  checkable: false,
  checked: false,
});

interface Emits {
  (e: "close"): void;
  (e: "update:checked", value: boolean): void;
  (e: "change", value: boolean): void;
}

const emit = defineEmits<Emits>();

const { size: configSize } = useConfig();
const formContext = inject<FormContext | null>(YD_FORM_KEY, null);
const resolvedSize = computed(() => props.size ?? formContext?.size?.value ?? configSize.value);

const tagClasses = computed(() =>
  cn(
    "yd-tag",
    `yd-tag--${props.variant}`,
    `yd-tag--${resolvedSize.value}`,
    props.plain && "yd-tag--plain",
    props.round && "yd-tag--round",
    props.closable && "yd-tag--closable",
    props.dot && "yd-tag--dot",
    props.bordered && "yd-tag--border",
    props.checkable && "yd-tag--checkable",
    props.checkable && props.checked && "yd-tag--checked",
  ),
);

function handleClick() {
  if (props.checkable) {
    const newValue = !props.checked;
    emit("update:checked", newValue);
    emit("change", newValue);
  }
}

function handleClose() {
  emit("close");
}
</script>
