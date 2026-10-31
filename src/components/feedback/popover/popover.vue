<template>
  <div
    ref="triggerRef"
    :class="e('wrapper')"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
    @click="onTriggerClick"
  >
    <slot name="trigger" />
    <Teleport to="body">
      <Transition name="yd-popover">
        <div
          v-if="popperVisible || keepAlive"
          v-show="popperVisible"
          ref="popupRef"
          :class="popoverClasses"
          :style="popoverStyle"
          @mouseenter="onPopupMouseEnter"
          @mouseleave="onPopupMouseLeave"
        >
          <div v-if="$slots.title || title" :class="e('title')">
            <slot name="title">{{ title }}</slot>
          </div>
          <div :class="e('inner')">
            <slot name="content" />
          </div>
          <span :class="[e('arrow'), e(`arrow--${arrowPlacement}`)]" />
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./popover.css";
import { computed, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { usePopper } from "../../../composables/use-popper";
import { usePopperPosition } from "../../../composables/use-popper-position";
import type { PopperPlacement } from "../../../composables/popper-position";
import { Z_INDEX } from "../../../styles/tokens";

const { e } = useNamespace("yd-popover");

defineOptions({ name: "YdPopover" });

type TriggerType = "hover" | "click" | "focus" | "manual";

interface Props {
  title?: string;
  placement?: PopperPlacement;
  trigger?: TriggerType;
  delay?: number;
  offset?: number;
  width?: number | string;
  maxHeight?: number | string;
  visible?: boolean;
  destroyOnClose?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  title: "",
  placement: "top",
  trigger: "hover",
  delay: 150,
  offset: 10,
  width: "auto",
  maxHeight: 400,
  visible: undefined,
  destroyOnClose: false,
});

interface Emits {
  (e: "update:visible", value: boolean): void;
  (e: "show"): void;
  (e: "hide"): void;
}

const emit = defineEmits<Emits>();

const keepAlive = ref(false);

const popupRef = ref<HTMLElement>();

const popper = usePopper({
  trigger: () => props.trigger,
  delay: () => props.delay,
  interactiveHover: true,
  onScroll: "reposition",
  repositionOnResize: true,
  clickOpenDelay: true,
  excludePopupFromClickOutside: true,
  popupRef,
  getControlled: () => props.visible !== undefined,
  getControlledValue: () => props.visible as boolean,
  emitVisible: (v) => emit("update:visible", v),
  onShow: () => emit("show"),
  onHide: () => emit("hide"),
});

const {
  triggerRef,
  visible: popperVisible,
  onMouseEnter,
  onMouseLeave,
  onFocusIn,
  onFocusOut,
  onTriggerClick,
  onPopupMouseEnter,
  onPopupMouseLeave,
} = popper;

// When destroyOnClose is false, keep the popover in DOM after first show
watch(popperVisible, (v) => {
  if (!props.destroyOnClose && v) keepAlive.value = true;
});

const popoverClasses = computed(() => cn("yd-popover", `yd-popover--${props.placement}`));

// 定位与箭头方位统一由 usePopperPosition 计算
const { style: popoverStyle, arrowPlacement } = usePopperPosition({
  triggerRef,
  repositionKey: popper.repositionKey,
  params: computed(() => ({
    placement: props.placement,
    offset: props.offset,
    zIndex: Z_INDEX.POPOVER,
    variant: "popover",
    width: props.width,
    maxHeight: props.maxHeight,
  })),
  fallback: { arrowPlacement: "bottom" },
});

defineExpose({ show: popper.show, hide: popper.hide, toggle: popper.toggle });
</script>
