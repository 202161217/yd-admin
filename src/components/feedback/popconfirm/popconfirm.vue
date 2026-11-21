<template>
  <div
    ref="triggerRef"
    :class="cn('yd-popconfirm')"
    role="button"
    tabindex="0"
    @click="onTriggerClick"
    @keydown.enter="onTriggerClick"
    @keydown.space.prevent="onTriggerClick"
  >
    <slot />
    <Teleport to="body">
      <div
        v-if="visible"
        ref="popupRef"
        :class="popoverClasses"
        :style="popoverStyle"
        role="dialog"
        :aria-label="title || t('popconfirm.confirmation')"
      >
        <div :class="e('body')">
          <span v-if="!hideIcon" :class="e('icon')">?</span>
          <span :class="e('title')">{{ title || t("modal.content") }}</span>
        </div>
        <div :class="e('footer')">
          <YdButton size="mini" @click="handleCancel">{{
            cancelText || t("modal.cancel")
          }}</YdButton>
          <YdButton size="mini" variant="primary" @click="handleConfirm">{{
            confirmText || t("modal.confirm")
          }}</YdButton>
        </div>
        <span :class="[e('arrow'), e(`arrow--${arrowPlacement}`)]" />
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./popconfirm.css";
import { computed, nextTick, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import YdButton from "../../base/button/button.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { usePopper } from "../../../composables/use-popper";
import { usePopperPosition } from "../../../composables/use-popper-position";
import { Z_INDEX } from "../../../styles/tokens";
import { t } from "../../../locales/index.js";

const { e } = useNamespace("yd-popconfirm");
defineOptions({ name: "YdPopconfirm" });

interface Props {
  title?: string;
  confirmText?: string;
  cancelText?: string;
  offset?: number;
  hideIcon?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  title: "",
  confirmText: "",
  cancelText: "",
  offset: 8,
  hideIcon: false,
});

interface Emits {
  (e: "confirm"): void;
  (e: "cancel"): void;
}

const emit = defineEmits<Emits>();

// popconfirm 仅 click 触发，滚动时关闭（不重定位），不把气泡排除在点击外部判断之外
const popupRef = ref<HTMLElement>();

const popper = usePopper({
  trigger: () => "click",
  delay: () => 0,
  onScroll: "close",
  repositionOnResize: false,
  excludePopupFromClickOutside: false,
  clickOpenDelay: false,
  interactiveHover: false,
  popupRef,
});

const { triggerRef, visible, repositionKey, setVisible, onTriggerClick } = popper;

const measuredHeight = ref(90);

const POPOVER_MIN_WIDTH = 150;

// 气泡首次显示后测量真实高度，供垂直翻转判断使用
watch(visible, async (val) => {
  if (val) {
    await nextTick();
    if (popupRef.value) {
      measuredHeight.value = popupRef.value.offsetHeight || 90;
    }
  }
});

// 定位与箭头方位统一由 usePopperPosition 计算
const { style: popoverStyle, arrowPlacement } = usePopperPosition({
  triggerRef,
  repositionKey,
  params: computed(() => ({
    placement: "bottom",
    offset: props.offset,
    zIndex: Z_INDEX.OVERLAY,
    variant: "popconfirm",
    minWidth: POPOVER_MIN_WIDTH,
    popupHeight: measuredHeight.value,
  })),
  fallback: { arrowPlacement: "top" },
});

const popoverClasses = computed(() => cn(e("popover"), `yd-popconfirm--${arrowPlacement.value}`));

function handleConfirm() {
  setVisible(false);
  emit("confirm");
}

function handleCancel() {
  setVisible(false);
  emit("cancel");
}
</script>
