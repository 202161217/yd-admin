<template>
  <div :class="e('wrapper')">
    <div
      ref="triggerRef"
      :class="e('trigger')"
      @mouseenter="onMouseEnter"
      @mouseleave="onMouseLeave"
      @click="onTriggerClick"
    >
      <slot />
    </div>
    <Teleport to="body">
      <Transition name="yd-tooltip">
        <div
          v-if="visible"
          ref="popupRef"
          :class="tooltipClasses"
          :style="tooltipStyle"
          role="tooltip"
        >
          <slot name="content">{{ content }}</slot>
          <span :class="[e('arrow'), e(`arrow--${props.placement}`)]" />
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./tooltip.css";
import { computed, ref } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { usePopper } from "../../../composables/use-popper";
import { usePopperPosition } from "../../../composables/use-popper-position";
import { Z_INDEX } from "../../../styles/tokens";

const { e } = useNamespace("yd-tooltip");

defineOptions({ name: "YdTooltip" });

interface Props {
  content?: string;
  placement?: "top" | "bottom" | "left" | "right";
  trigger?: "hover" | "click";
  delay?: number;
}

const props = withDefaults(defineProps<Props>(), {
  content: "",
  placement: "top",
  trigger: "hover",
  delay: 200,
});

// 箭头方位与 popover 一致：始终以传入 placement 为准（tooltip 本身会在视口溢出时翻转，
// 但箭头方向沿用原始实现，保持行为一致）
const popupRef = ref<HTMLElement>();

const popper = usePopper({
  trigger: () => props.trigger,
  delay: () => props.delay,
  onScroll: "reposition",
  repositionOnResize: true,
  excludePopupFromClickOutside: true,
  clickOpenDelay: false,
  interactiveHover: false,
  popupRef,
});

const { triggerRef, visible, repositionKey, onMouseEnter, onMouseLeave, onTriggerClick } = popper;

const tooltipClasses = computed(() => cn("yd-tooltip", `yd-tooltip--${props.placement}`));

// 定位统一由 usePopperPosition 计算
const { style: tooltipStyle } = usePopperPosition({
  triggerRef,
  repositionKey,
  params: computed(() => ({
    placement: props.placement,
    offset: 10,
    zIndex: Z_INDEX.OVERLAY,
    variant: "tooltip",
  })),
});
</script>
