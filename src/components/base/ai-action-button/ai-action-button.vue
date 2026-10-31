<template>
  <button
    type="button"
    :class="classes"
    :style="style"
    :aria-label="label"
    :title="label"
    :aria-pressed="pressed"
    :aria-controls="controls"
    :aria-expanded="expanded"
    :disabled="disabled"
    @click="handleClick"
  >
    <YdIcon :name="icon" :size="iconSize" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
import "./ai-action-button.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import YdIcon from "../icon/icon.vue";
import type { AiActionButtonProps } from "./types";

/**
 * 库内部共享基件：AI 图标按钮（R11-2）
 *
 * 不导出给外部使用；`YdFeedbackButtons` / `YdMessageActions` 通过它共享
 * 按钮模板与交互样式，几何（盒尺寸 / 图标尺寸 / 圆角）由 prop 传入。
 */
defineOptions({
  name: "YdAiActionButton",
});

const props = withDefaults(defineProps<AiActionButtonProps>(), {
  active: false,
  boxSize: "var(--yd-ai-control-sm)",
  iconSize: "var(--yd-ai-icon-sm)",
  radius: undefined,
  pressed: undefined,
  controls: undefined,
  expanded: undefined,
  disabled: false,
});

const emit = defineEmits<{
  click: [event: MouseEvent];
}>();

const classes = computed(() =>
  cn("yd-ai-action-button", { "yd-ai-action-button--active": props.active }),
);

const style = computed<Record<string, string>>(() => {
  const vars: Record<string, string> = {
    "--yd-ai-action-button-size": props.boxSize,
  };
  if (props.radius) vars["--yd-ai-action-button-radius"] = props.radius;
  return vars;
});

function handleClick(event: MouseEvent): void {
  emit("click", event);
}
</script>
