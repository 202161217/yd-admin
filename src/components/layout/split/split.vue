<template>
  <div ref="containerRef" :class="splitClasses" :style="splitStyle">
    <!-- 第一个面板 -->
    <div :class="e('pane')" :style="firstPaneStyle">
      <slot name="first" />
    </div>

    <!-- 分割条 -->
    <div
      ref="dividerRef"
      :class="[e('divider'), isDragging && e('divider--active')]"
      :style="dividerStyle"
      tabindex="0"
      role="separator"
      :aria-orientation="direction"
      :aria-valuenow="Math.round(splitPercent)"
      :aria-valuemin="Math.round(minPercent)"
      :aria-valuemax="Math.round(maxPercent)"
      :aria-valuetext="`${Math.round(splitPercent)}%`"
      :aria-label="t('split.divider')"
      @mousedown="handleMouseDown"
      @touchstart="handleTouchStart"
      @dblclick="handleDoubleClick"
      @keydown="handleKeyDown"
    >
      <div :class="e('divider-handle')">
        <slot name="divider">
          <slot name="trigger">
            <div
              :class="[
                'yd-split__divider-bars',
                isHorizontal ? 'yd-split__divider-bars--h' : 'yd-split__divider-bars--v',
              ]"
            >
              <i v-for="n in 8" :key="n" :class="e('divider-bar')" />
            </div>
          </slot>
        </slot>
      </div>
    </div>

    <!-- 第二个面板 -->
    <div :class="e('pane')" :style="secondPaneStyle">
      <slot name="second" />
    </div>

    <!-- 折叠按钮（第一个面板） -->
    <button
      v-if="collapsible && !collapsedFirst"
      :class="[e('collapse-btn'), e('collapse-btn--first')]"
      :aria-label="isHorizontal ? t('split.collapseLeft') : t('split.collapseTop')"
      @click="collapseFirst"
    >
      <slot name="collapse-first">
        <span v-if="direction === 'horizontal'">◀</span>
        <span v-else>▲</span>
      </slot>
    </button>

    <!-- 折叠按钮（第二个面板） -->
    <button
      v-if="collapsible && !collapsedSecond"
      :class="[e('collapse-btn'), e('collapse-btn--second')]"
      :aria-label="isHorizontal ? t('split.collapseRight') : t('split.collapseBottom')"
      @click="collapseSecond"
    >
      <slot name="collapse-second">
        <span v-if="direction === 'horizontal'">▶</span>
        <span v-else>▼</span>
      </slot>
    </button>
  </div>
</template>

<script setup lang="ts">
import "./split.css";
import { computed, ref, onMounted, onBeforeUnmount } from "vue";
import { cn } from "../../../utils/core";
import { clamp } from "../../../utils/number";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";

defineOptions({ name: "YdSplit" });

const { e, b } = useNamespace("yd-split");
const { t } = useI18nSafe();

interface Props {
  /** 分割方向：horizontal（左右）| vertical（上下） */
  direction?: "horizontal" | "vertical";
  /** 默认分割位置（百分比 0-100 或像素值），默认 50% */
  defaultSplit?: number | string;
  /** 模型绑定分割位置 */
  modelValue?: number | string;
  /** 最小面板尺寸（百分比或像素，如 '40px' 或 20） */
  minSize?: number | string;
  /** 最大面板尺寸（百分比或像素，如 '40px' 或 80） */
  maxSize?: number | string;
  /** 是否可折叠 */
  collapsible?: boolean;
  /** 折叠后第一个面板的尺寸（百分比或像素） */
  collapsedSize?: number | string;
  /** 禁用拖拽调整 */
  disabled?: boolean;
  /** 分割条厚度（像素） */
  dividerThickness?: number;
  /** 键盘步进值（百分比） */
  step?: number;
  /** 面板内容溢出行为 */
  paneOverflow?: "auto" | "hidden" | "scroll" | "visible";
}

const props = withDefaults(defineProps<Props>(), {
  direction: "horizontal",
  defaultSplit: 50,
  modelValue: undefined,
  minSize: 10,
  maxSize: 90,
  collapsible: false,
  collapsedSize: 0,
  disabled: false,
  dividerThickness: 6,
  step: 5,
  paneOverflow: "auto",
});

interface Emits {
  (e: "update:modelValue", value: number): void;
  (e: "drag-start"): void;
  (e: "move-start"): void;
  (
    e: "moving",
    payload: { value: number; atMin: boolean; atMax: boolean; event: MouseEvent | TouchEvent },
  ): void;
  (e: "drag-end"): void;
  (e: "move-end"): void;
  (e: "collapse", pane: "first" | "second"): void;
  (e: "expand", pane: "first" | "second"): void;
}

const emit = defineEmits<Emits>();

// ====== State ======
const containerRef = ref<HTMLElement | null>(null);
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- used via template string ref="dividerRef"
const dividerRef = ref<HTMLElement | null>(null);
void dividerRef.value;

const internalSplit = ref(0);
const isDragging = ref(false);
const collapsedFirst = ref(false);
const collapsedSecond = ref(false);

// Track container size for px↔% conversion
const containerSize = ref(0);

// ====== Computed ======
const isHorizontal = computed(() => props.direction === "horizontal");

const splitValue = computed(() => {
  if (props.modelValue !== undefined) return props.modelValue;
  return internalSplit.value;
});

/** Current split as a percentage (0–100) */
const splitPercent = computed(() => {
  const val = splitValue.value;
  if (typeof val === "string" && val.includes("%")) {
    return parseFloat(val);
  }
  if (typeof val === "string" && val.includes("px")) {
    return containerSize.value > 0 ? (parseFloat(val) / containerSize.value) * 100 : 50;
  }
  return typeof val === "number" ? val : 50;
});

const collapsedSizePercent = computed(() => {
  if (typeof props.collapsedSize === "number") return props.collapsedSize;
  if (props.collapsedSize.includes("%")) return parseFloat(props.collapsedSize);
  if (props.collapsedSize.includes("px") && containerSize.value > 0)
    return (parseFloat(props.collapsedSize) / containerSize.value) * 100;
  return 0;
});

const minPercent = computed(() => {
  if (
    typeof props.minSize === "string" &&
    props.minSize.includes("px") &&
    containerSize.value > 0
  ) {
    return (parseFloat(props.minSize) / containerSize.value) * 100;
  }
  if (typeof props.minSize === "number") return props.minSize;
  return parseFloat(props.minSize) || 0;
});

const maxPercent = computed(() => {
  if (
    typeof props.maxSize === "string" &&
    props.maxSize.includes("px") &&
    containerSize.value > 0
  ) {
    return (parseFloat(props.maxSize) / containerSize.value) * 100;
  }
  if (typeof props.maxSize === "number") return props.maxSize;
  // percentage string
  return parseFloat(props.maxSize) || 100;
});

const firstPaneStyle = computed(() => {
  if (collapsedFirst.value) {
    return isHorizontal.value
      ? { width: `${collapsedSizePercent.value}%`, overflow: "hidden", minWidth: 0 }
      : { height: `${collapsedSizePercent.value}%`, overflow: "hidden", minHeight: 0 };
  }
  if (isHorizontal.value) {
    return {
      width: `calc(${splitPercent.value}% - ${props.dividerThickness / 2}px)`,
      overflow: props.paneOverflow,
      minWidth: 0,
    };
  }
  return {
    height: `calc(${splitPercent.value}% - ${props.dividerThickness / 2}px)`,
    overflow: props.paneOverflow,
    minHeight: 0,
  };
});

const secondPaneStyle = computed(() => {
  if (collapsedSecond.value) {
    return isHorizontal.value
      ? { width: `${collapsedSizePercent.value}%`, overflow: "hidden", minWidth: 0 }
      : { height: `${collapsedSizePercent.value}%`, overflow: "hidden", minHeight: 0 };
  }
  return isHorizontal.value
    ? { flex: 1, overflow: props.paneOverflow, minWidth: 0 }
    : { flex: 1, overflow: props.paneOverflow, minHeight: 0 };
});

const splitClasses = computed(() =>
  cn(
    b(),
    `yd-split--${props.direction}`,
    isDragging.value && "yd-split--dragging",
    props.disabled && "yd-split--disabled",
  ),
);

const splitStyle = computed(() => {
  if (isHorizontal.value) {
    return { height: "100%", display: "flex", flexDirection: "row" as const };
  }
  return { height: "100%", display: "flex", flexDirection: "column" as const };
});

const dividerStyle = computed(() => {
  const t = `${props.dividerThickness}px`;
  if (isHorizontal.value) {
    return { width: t, cursor: "col-resize", flexShrink: 0 };
  }
  return { height: t, cursor: "row-resize", flexShrink: 0 };
});

// ====== Lifecycle ======
function addDragListeners() {
  document.addEventListener("mousemove", handleMouseMove);
  document.addEventListener("mouseup", handleMouseUp);
  document.addEventListener("touchmove", handleTouchMove, { passive: false });
  document.addEventListener("touchend", handleTouchEnd);
}

function removeDragListeners() {
  document.removeEventListener("mousemove", handleMouseMove);
  document.removeEventListener("mouseup", handleMouseUp);
  document.removeEventListener("touchmove", handleTouchMove);
  document.removeEventListener("touchend", handleTouchEnd);
}

onMounted(() => {
  internalSplit.value = parseInitialValue(props.defaultSplit, containerRef.value);
  updateContainerSize();
  window.addEventListener("resize", handleResize);
});

onBeforeUnmount(() => {
  window.removeEventListener("resize", handleResize);
  removeDragListeners();
});

// ====== Functions ======
function parseInitialValue(val: number | string, containerEl: HTMLElement | null): number {
  if (typeof val === "number") return val;
  if (val.includes("%")) return parseFloat(val);
  if (val.includes("px") && containerEl) {
    const sz = isHorizontal.value ? containerEl.offsetWidth : containerEl.offsetHeight;
    if (sz > 0) return (parseFloat(val) / sz) * 100;
  }
  return 50;
}

function updateContainerSize() {
  if (!containerRef.value) return;
  containerSize.value = isHorizontal.value
    ? containerRef.value.offsetWidth
    : containerRef.value.offsetHeight;
}

function handleResize() {
  updateContainerSize();
}

function clampSplit(pct: number): number {
  return clamp(pct, minPercent.value, maxPercent.value);
}

function computePercentage(clientPos: number): number {
  if (!containerRef.value) return 50;
  const rect = containerRef.value.getBoundingClientRect();
  const totalSize = isHorizontal.value ? rect.width : rect.height;
  if (totalSize <= 0) return 50;
  const offset = clientPos - (isHorizontal.value ? rect.left : rect.top);
  return (offset / totalSize) * 100;
}

/** Dispatch the moving event with boundary info */
function dispatchMoving(value: number, rawValue: number, event?: MouseEvent | TouchEvent) {
  const atMin = rawValue <= minPercent.value;
  const atMax = rawValue >= maxPercent.value;
  emit("moving", { value, atMin, atMax, event: event! });
}

// ====== Mouse Events ======
function handleMouseDown(e: MouseEvent) {
  if (props.disabled) return;
  if (collapsedFirst.value || collapsedSecond.value) return;
  isDragging.value = true;
  addDragListeners();
  updateContainerSize();
  emit("drag-start");
  emit("move-start");
  document.body.style.userSelect = "none";
  document.body.style.cursor = isHorizontal.value ? "col-resize" : "row-resize";
}

function handleMouseMove(e: MouseEvent) {
  if (!isDragging.value) return;
  const pos = isHorizontal.value ? e.clientX : e.clientY;
  const rawPct = computePercentage(pos);
  const clamped = clampSplit(rawPct);
  internalSplit.value = clamped;
  emit("update:modelValue", clamped);
  dispatchMoving(clamped, rawPct, e);
}

function handleMouseUp() {
  if (!isDragging.value) return;
  isDragging.value = false;
  removeDragListeners();
  emit("drag-end");
  emit("move-end");
  document.body.style.userSelect = "";
  document.body.style.cursor = "";
}

// ====== Touch Events ======
function handleTouchStart(e: TouchEvent) {
  if (props.disabled) return;
  if (collapsedFirst.value || collapsedSecond.value) return;
  if (!e.touches.length) return;
  e.preventDefault();
  isDragging.value = true;
  addDragListeners();
  updateContainerSize();
  emit("drag-start");
  emit("move-start");
  document.body.style.userSelect = "none";
}

function handleTouchMove(e: TouchEvent) {
  if (!isDragging.value || !e.touches.length) return;
  e.preventDefault();
  const touch = e.touches[0]!;
  const pos = isHorizontal.value ? touch.clientX : touch.clientY;
  const rawPct = computePercentage(pos);
  const clamped = clampSplit(rawPct);
  internalSplit.value = clamped;
  emit("update:modelValue", clamped);
  dispatchMoving(clamped, rawPct, e);
}

function handleTouchEnd() {
  if (!isDragging.value) return;
  isDragging.value = false;
  removeDragListeners();
  emit("drag-end");
  emit("move-end");
  document.body.style.userSelect = "";
}

// ====== Keyboard ======
function handleKeyDown(e: KeyboardEvent) {
  if (props.disabled) return;
  if (collapsedFirst.value || collapsedSecond.value) return;

  if (isHorizontal.value) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      adjustSplit(-props.step);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      adjustSplit(props.step);
    }
  } else {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      adjustSplit(-props.step);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      adjustSplit(props.step);
    }
  }

  if (e.key === "Home") {
    e.preventDefault();
    internalSplit.value = minPercent.value;
    emit("update:modelValue", minPercent.value);
  } else if (e.key === "End") {
    e.preventDefault();
    internalSplit.value = maxPercent.value;
    emit("update:modelValue", maxPercent.value);
  }
}

function adjustSplit(delta: number) {
  const current = splitPercent.value;
  const newVal = clampSplit(current + delta);
  internalSplit.value = newVal;
  emit("update:modelValue", newVal);
  dispatchMoving(newVal, newVal);
}

// ====== Double Click ======
function handleDoubleClick() {
  if (props.disabled) return;
  const parsed = parseInitialValue(props.defaultSplit, containerRef.value);
  internalSplit.value = clampSplit(parsed);
  if (props.modelValue !== undefined) {
    emit("update:modelValue", internalSplit.value);
  }
}

// ====== Collapse ======
function collapseFirst() {
  if (collapsedFirst.value) {
    collapsedFirst.value = false;
    emit("expand", "first");
  } else {
    collapsedFirst.value = true;
    collapsedSecond.value = false;
    emit("collapse", "first");
  }
}

function collapseSecond() {
  if (collapsedSecond.value) {
    collapsedSecond.value = false;
    emit("expand", "second");
  } else {
    collapsedSecond.value = true;
    collapsedFirst.value = false;
    emit("collapse", "second");
  }
}

function setSplit(value: number) {
  internalSplit.value = clampSplit(value);
  if (props.modelValue !== undefined) {
    emit("update:modelValue", internalSplit.value);
  }
}

defineExpose({
  setSplit,
  collapseFirst,
  collapseSecond,
  getCollapsedFirst: () => collapsedFirst.value,
  getCollapsedSecond: () => collapsedSecond.value,
});
</script>
