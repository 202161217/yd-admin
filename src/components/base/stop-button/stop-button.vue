<template>
  <button
    type="button"
    :class="classes"
    :disabled="disabled"
    :aria-label="accessLabel"
    :title="resolvedLabel"
    @click="handleClick"
  >
    <span :class="ns.e('square')" aria-hidden="true"></span>
    <span v-if="label || showLabel" :class="ns.e('label')">{{ resolvedLabel }}</span>
  </button>
</template>

<script setup lang="ts">
import "./stop-button.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import type { ComponentSize } from "../../../types";

defineOptions({ name: "YdStopButton" });

interface Props {
  /** 尺寸 */
  size?: ComponentSize;
  /** 形态：square（默认，圆角方块）| circle（圆形，输入器并排 submit 的家族形态，尺寸走 --yd-stop-button-size） */
  shape?: "square" | "circle";
  /** 按钮文案；为空时仅显示方形图标（默认纯图标） */
  label?: string;
  /** 是否始终显示文案 */
  showLabel?: boolean;
  /** 是否禁用 */
  disabled?: boolean;
  /** 无障碍描述（缺省用文案/默认文案） */
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  shape: "square",
  label: "",
  showLabel: false,
  disabled: false,
  ariaLabel: "",
});

const emit = defineEmits<{
  /** 点击停止 */
  stop: [];
}>();

const ns = useNamespace("yd-stop-button");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const resolvedSize = computed(() => props.size ?? configSize.value);
const resolvedLabel = computed(() => props.label || t("stopButton.stop"));
const accessLabel = computed(() => props.ariaLabel || resolvedLabel.value);

const classes = computed(() =>
  cn(
    "yd-stop-button",
    `yd-stop-button--${resolvedSize.value}`,
    props.shape === "circle" && "yd-stop-button--circle",
  ),
);

function handleClick() {
  if (props.disabled) return;
  emit("stop");
}
</script>
