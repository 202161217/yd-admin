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
      :aria-orientation="dividerOrientation"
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
      type="button"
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
      type="button"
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
    payload: {
      value: number;
      atMin: boolean;
      atMax: boolean;
      /** 键盘 / Home / End 等无指针事件的路径下为 undefined */
      event?: MouseEvent | TouchEvent;
    },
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

/**
 * 分隔条**自身**的朝向，供 `aria-orientation` 使用。
 *
 * `direction` 描述的是「分栏怎么排」：`horizontal` = 左右两栏，分隔条是一条**竖线**
 * （`cursor: col-resize`、`border-width: 0 1px`）；`vertical` = 上下两栏，分隔条是**横线**。
 * 而 ARIA `separator` 的 `aria-orientation` 描述的是**分隔条本身**的朝向 ——
 * 两者恰好相反。同族的 `YdLayoutSidebar` 拖拽手柄是竖线、写 `vertical`，可作对照。
 *
 * 直接绑 `direction` 会让读屏把竖分隔条播报成「水平」，把横的播报成「垂直」。
 */
const dividerOrientation = computed(() => (isHorizontal.value ? "vertical" : "horizontal"));

const splitValue = computed(() => {
  if (props.modelValue !== undefined) return props.modelValue;
  return internalSplit.value;
});

/**
 * 折叠态的宽度。`collapsedSize` 的类型是 `number | string`：
 *  - `NaN` / `±Infinity`（合法 `number`）会直接拼成 `width: "NaN%"`；
 *  - `"%abc"` 这类带后缀但数字部分的字符串，`parseFloat` 得到 `NaN`。
 * 两种都让**整条 width 声明失效**，浏览器保留上一个有效值（初始 `calc(50% - 3px)`）——
 * 实测折叠后左面板仍是 50% 宽、折叠按钮却已按 `collapsedFirst` 消失，
 * 面板「声称已折叠、看起来没折叠」且**再也无法展开**。与 `dividerThickness` /
 * `step` 同口径：非有限值回落到 0（真正的「折叠到无」）。
 */
const collapsedSizePercent = computed(() => {
  const raw = props.collapsedSize;
  let pct: number;
  if (typeof raw === "number") {
    pct = raw;
  } else if (raw.includes("%")) {
    pct = parseFloat(raw);
  } else if (raw.includes("px") && containerSize.value > 0) {
    pct = (parseFloat(raw) / containerSize.value) * 100;
  } else {
    return 0;
  }
  return Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
});

/**
 * `minSize` / `maxSize` 同为 `number | string`，`NaN` / `±Infinity` 都是合法 `number`，
 * 会直接进入 `clamp()` —— 而 clamp 是纯数学工具（`Math.min/max` 对 NaN 原样返回）。
 *
 * 实测两档后果：`minSize=NaN` 时拖拽 / 方向键 emit 的 `update:modelValue` **就是 NaN**，
 * `aria-valuemin` 渲染成字面量 `NaN`；`minSize=Infinity` 则把模型静默夹到上限 90
 * （模型值被改写但看不出是坏输入）。与 `collapsedSize` / `step` 同口径：
 * 非有限值回落到出厂默认（min 10 / max 90），越界仍交给 clamp。
 */
const minPercent = computed(() => {
  const raw = props.minSize;
  let pct: number;
  if (typeof raw === "string" && raw.includes("px") && containerSize.value > 0) {
    pct = (parseFloat(raw) / containerSize.value) * 100;
  } else if (typeof raw === "number") {
    pct = raw;
  } else {
    pct = parseFloat(raw) || 0;
  }
  if (!Number.isFinite(pct)) return 10;
  // 边界本身必须落在 [0, 100]：`-20` 让 Home 后面板 `calc(-20% - 3px)`（负宽度，
  // 浏览器整条丢弃、面板退回自然宽度），`150` 则让 End 后溢出容器。
  return Math.min(100, Math.max(0, pct));
});

const maxPercent = computed(() => {
  const raw = props.maxSize;
  let pct: number;
  if (typeof raw === "string" && raw.includes("px") && containerSize.value > 0) {
    pct = (parseFloat(raw) / containerSize.value) * 100;
  } else if (typeof raw === "number") {
    pct = raw;
  } else {
    // percentage string
    pct = parseFloat(raw) || 100;
  }
  if (!Number.isFinite(pct)) return 90;
  const bounded = Math.min(100, Math.max(0, pct));
  // `max < min` 时区间倒置，`clamp(pct, min, max)` 会恒等于 max —— 声明的下限被
  // 静默丢弃（min=80/max=20 时 Home/End/方向键全部 emit 20、键盘彻底失效），
  // 且渲染出 `aria-valuenow < aria-valuemin` 这一 ARIA 不允许的组合。
  // 回落 100（min 已被夹到 ≤100，故必满足 max ≥ min）；`max === min` 是合法的
  // 固定分栏写法，不在此列。
  return bounded >= minPercent.value ? bounded : 100;
});

/** Current split as a percentage, normalized into [minPercent, maxPercent] */
const splitPercent = computed(() => {
  const val = splitValue.value;
  let pct: number;
  if (typeof val === "string" && val.includes("%")) {
    pct = parseFloat(val);
  } else if (typeof val === "string" && val.includes("px")) {
    pct = containerSize.value > 0 ? (parseFloat(val) / containerSize.value) * 100 : 50;
  } else {
    pct = typeof val === "number" ? val : 50;
  }
  // 非有限数（NaN / ±Infinity）与越界值统一收口到 [minPercent, maxPercent]：
  // 分隔条的视觉尺寸与 aria-valuenow 必须同源，否则会出现
  // `aria-valuenow < aria-valuemin` 这类 ARIA 不允许的组合。
  if (!Number.isFinite(pct)) return minPercent.value;
  return Math.min(maxPercent.value, Math.max(minPercent.value, pct));
});

/**
 * 分隔条厚度同时决定**可拖拽区域的宽度**与两个面板的 `calc()` 扣减量。
 * 未归一时 `dividerThickness=NaN` 让 `dividerStyle` 的 `width` 变成 `"NaNpx"`，
 * 浏览器丢弃该声明 → 分隔条宽度归 0，**用户再也无法拖动面板**（DOM 仍在、无报错）；
 * 同时面板宽度写成 `calc(50% - NaNpx)` 而整条 `width` 声明失效，两个面板各占满一半。
 * `null` 更隐蔽：`Number(null)` 是 0，`calc(50% - 0px)` 是"合法"的，只是分隔条消失了。
 */
const safeDividerThickness = computed(() => {
  const v = props.dividerThickness;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 6;
});

/**
 * 键盘步长。`step` 是 `number` —— `NaN` / `Infinity` 都是合法值，而
 * `clamp(current + NaN, min, max)` 里 `clamp` 是纯数学工具（`Math.min/max` 对 `NaN`
 * 原样返回），于是**直接 emit 出 `null`（序列化后的 NaN）**。实测 `step=NaN` 时
 * 按一次方向键：`update:modelValue` 收到 `NaN`、`moving` 事件载荷 `{ value: NaN }`
 * —— 污染的是消费者的 `v-model`，且没有任何报错（`Infinity` 会被夹到边界，碰巧
 * "合理"，但同属未定义输入，一并归一）。与 `dividerThickness` 同口径：非正/非有限
 * 值回落到默认 5。
 */
const safeStep = computed(() => {
  const v = props.step;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 5;
});

const firstPaneStyle = computed(() => {
  if (collapsedFirst.value) {
    return isHorizontal.value
      ? { width: `${collapsedSizePercent.value}%`, overflow: "hidden", minWidth: 0 }
      : { height: `${collapsedSizePercent.value}%`, overflow: "hidden", minHeight: 0 };
  }
  if (isHorizontal.value) {
    return {
      width: `calc(${splitPercent.value}% - ${safeDividerThickness.value / 2}px)`,
      overflow: props.paneOverflow,
      minWidth: 0,
    };
  }
  return {
    height: `calc(${splitPercent.value}% - ${safeDividerThickness.value / 2}px)`,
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
  const t = `${safeDividerThickness.value}px`;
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
  // ⚠️ `touchcancel` 必须与 `touchend` 同等对待：来电、系统手势、浏览器接管滚动
  // 都会只发 cancel、**不发 end**。缺这一条时拖拽状态永不结束 —— 实测
  // `--dragging` 类、`body.userSelect:"none"` 与挂在 document 上的
  // `touchmove`(passive:false) 监听器全部残留，而该监听器内部 `preventDefault()`
  // ⇒ **整页触摸滚动被永久锁死**，直到组件卸载。
  document.addEventListener("touchcancel", handleTouchEnd);
}

function removeDragListeners() {
  document.removeEventListener("mousemove", handleMouseMove);
  document.removeEventListener("mouseup", handleMouseUp);
  document.removeEventListener("touchmove", handleTouchMove);
  document.removeEventListener("touchend", handleTouchEnd);
  document.removeEventListener("touchcancel", handleTouchEnd);
}

/**
 * 拖拽期间本实例往 `body` 上写过哪些声明。
 *
 * ⚠️ 不能无条件清两条：`body` 上的 `userSelect` / `cursor` 是**全局共享**的，
 * 嵌套布局里很可能有另一个 `YdSplit` 正在拖拽。实测两种错法：
 * ① 卸载一个**从未拖拽过**的实例 → 把正在拖拽那层的 `userSelect: none` 抹掉
 *    （拖动中突然又能选中文本）；② 触摸路径只写 `userSelect`、不写 `cursor`，
 *    却在结束时清 `cursor` —— 抹掉的是别人的值。
 *
 * 按路径记账后，只有「本实例真的写过」才清，且清的顺序与写相反无妨（两者独立）。
 */
const bodyStylesWritten = { userSelect: false, cursor: false };

/** 写拖拽期全局样式，并记录本实例写过哪些 */
function applyDragBodyStyle(cursor?: string) {
  document.body.style.userSelect = "none";
  bodyStylesWritten.userSelect = true;
  if (cursor) {
    document.body.style.cursor = cursor;
    bodyStylesWritten.cursor = true;
  }
}

/**
 * 清除本实例写到 `body` 上的全局样式。
 *
 * ⚠️ 必须与 `removeDragListeners` **一并**在卸载路径调用：用户正拖拽时组件被卸载
 * （路由切换 / 条件渲染 / 弹窗内使用时父层关闭）会走不到 `mouseup`/`touchend`，
 * 而 `body { user-select: none }` 是全局的 —— 卸载后**整页都无法选中文本**，
 * 且没有任何视觉线索指向「曾经拖过分栏」。
 *
 * 用空串而非 `"none"`：这两条声明是拖拽期临时加的，清空即回到样式表里的值。
 */
function clearDragBodyStyle() {
  if (bodyStylesWritten.userSelect) {
    document.body.style.userSelect = "";
    bodyStylesWritten.userSelect = false;
  }
  if (bodyStylesWritten.cursor) {
    document.body.style.cursor = "";
    bodyStylesWritten.cursor = false;
  }
}

onMounted(() => {
  internalSplit.value = parseInitialValue(props.defaultSplit, containerRef.value);
  updateContainerSize();
  window.addEventListener("resize", handleResize);
});

onBeforeUnmount(() => {
  window.removeEventListener("resize", handleResize);
  removeDragListeners();
  clearDragBodyStyle();
});

// ====== Functions ======
function parseInitialValue(val: number | string, containerEl: HTMLElement | null): number {
  // `withDefaults` 只兜 `undefined`：显式 `:default-split="null"` 会穿透到
  // 下面的 `.includes` 并在 `onMounted` 抛 TypeError。同文件的 `minSize` /
  // `maxSize` 早已用 `typeof raw === "string"` 守住，这里补齐同一口径。
  if (typeof val === "number") return val;
  if (typeof val !== "string") return 50;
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
  emit("moving", { value, atMin, atMax, event });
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
  applyDragBodyStyle(isHorizontal.value ? "col-resize" : "row-resize");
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
  clearDragBodyStyle();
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
  // 触摸路径不写 cursor（手指没有光标概念），记账后也不会去清别人的
  applyDragBodyStyle();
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
  clearDragBodyStyle();
}

// ====== Keyboard ======
function handleKeyDown(e: KeyboardEvent) {
  if (props.disabled) return;
  if (collapsedFirst.value || collapsedSecond.value) return;

  if (isHorizontal.value) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      adjustSplit(-safeStep.value);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      adjustSplit(safeStep.value);
    }
  } else {
    if (e.key === "ArrowUp") {
      e.preventDefault();
      adjustSplit(-safeStep.value);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      adjustSplit(safeStep.value);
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
