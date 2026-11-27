<template>
  <!-- Empty State -->
  <div v-if="isEmpty && emptyState === 'default'" :class="e('empty')">
    <slot name="empty">
      <YdEmpty :description="emptyText || t('empty.description')" size="large" />
    </slot>
  </div>

  <template v-else>
    <div
      :class="e('bar')"
      :style="maxHeight === undefined ? undefined : { maxHeight: `${maxHeight}px` }"
    >
      <!-- 左侧滚动箭头 -->
      <div
        v-if="showLeftArrow"
        :class="[e('arrow'), e('arrow--left')]"
        role="button"
        tabindex="0"
        :aria-label="t('tabs.scrollLeft')"
        @click="scrollLeft"
        @keydown.enter="scrollLeft"
        @keydown.space.prevent="scrollLeft"
      >
        <YdIcon name="chevron-left" :size="14" />
      </div>

      <div ref="headerRef" :class="e('header')" @wheel="handleWheel">
        <div ref="navRef" :class="e('nav')" :style="navStyle">
          <!-- 插入指示线 -->
          <div
            v-if="showInsertIndicator"
            :class="e('insert-indicator')"
            :style="insertIndicatorStyle"
          />

          <!-- Virtual scroll: leading spacer -->
          <div
            v-if="virtualScroll && mergedTabs.length > 10"
            :class="e('virtual-spacer')"
            :style="{ width: `${leadingSpacerWidth}px` }"
          />

          <!-- Virtual scroll tabs -->
          <template v-if="virtualScroll && mergedTabs.length > 10">
            <div
              v-for="(tab, idx) in visibleTabs"
              :key="tab.key"
              :data-key="tab.key"
              :data-index="visibleRange.start + idx"
              :class="[
                e('tab'),
                {
                  [e('tab--active')]: modelValue === tab.key,
                  [e('tab--disabled')]: tab.disabled,
                  [e('tab--dragging')]: dragIndex === visibleRange.start + idx,
                  [e('tab--placeholder')]: placeholderIndex === visibleRange.start + idx,
                  [e('tab--touch-dragging')]: touchDragState.isDragging,
                },
              ]"
              v-memo="[
                modelValue === tab.key,
                tab.label,
                tab.disabled,
                tab.closable,
                tab.icon,
                tabbableKey === tab.key,
                dragIndex,
                placeholderIndex,
                touchDragState.isDragging,
              ]"
              :id="tabDomId(tab.key)"
              role="tab"
              :aria-selected="modelValue === tab.key"
              :aria-controls="panelDomId"
              :aria-disabled="tab.disabled"
              :tabindex="tab.key === tabbableKey ? 0 : -1"
              draggable="true"
              @click="handleTabClick(tab)"
              @contextmenu.prevent="handleContextMenu($event, tab)"
              @dragstart="handleDragStart(visibleRange.start + idx, $event)"
              @dragover.prevent="handleDragOver($event, visibleRange.start + idx)"
              @dragend="handleDragEnd"
              @drop.prevent="handleDrop(visibleRange.start + idx)"
              @mouseenter="showTooltip($event, tab)"
              @mouseleave="hideTooltipDelayed"
              @touchstart="handleTouchStart($event, visibleRange.start + idx)"
              @touchmove="handleTouchMove($event, visibleRange.start + idx)"
              @touchend="handleTouchEnd($event)"
              @touchcancel="handleTouchCancel"
            >
              <span v-if="tab.icon" :class="e('icon')">{{ tab.icon }}</span>
              <span :class="e('label')" v-html="displayLabel(tab.label)" />
              <button
                type="button"
                v-if="tab.closable"
                :class="e('close')"
                :aria-label="t('tabs.closeTab', { label: tab.label })"
                @click.stop="handleTabClose(tab)"
              >
                <YdIcon name="close" :size="12" />
              </button>
            </div>
          </template>

          <!-- Virtual scroll: trailing spacer -->
          <div
            v-if="virtualScroll && mergedTabs.length > 10"
            :class="e('virtual-spacer')"
            :style="{ width: `${trailingSpacerWidth}px` }"
          />

          <!-- Non-virtual tabs -->
          <template v-if="!virtualScroll || mergedTabs.length <= 10">
            <div
              v-for="(tab, index) in mergedTabs"
              :key="tab.key"
              :data-key="tab.key"
              :data-index="index"
              :class="[
                e('tab'),
                {
                  [e('tab--active')]: modelValue === tab.key,
                  [e('tab--disabled')]: tab.disabled,
                  [e('tab--dragging')]: dragIndex === index,
                  [e('tab--placeholder')]: placeholderIndex === index,
                  [e('tab--touch-dragging')]: touchDragState.isDragging,
                },
              ]"
              v-memo="[
                modelValue === tab.key,
                tab.label,
                tab.disabled,
                tab.closable,
                tab.icon,
                tabbableKey === tab.key,
                dragIndex,
                placeholderIndex,
                touchDragState.isDragging,
              ]"
              :id="tabDomId(tab.key)"
              role="tab"
              :aria-selected="modelValue === tab.key"
              :aria-controls="panelDomId"
              :aria-disabled="tab.disabled"
              :tabindex="tab.key === tabbableKey ? 0 : -1"
              draggable="true"
              @click="handleTabClick(tab)"
              @contextmenu.prevent="handleContextMenu($event, tab)"
              @dragstart="handleDragStart(index, $event)"
              @dragover.prevent="handleDragOver($event, index)"
              @dragend="handleDragEnd"
              @drop.prevent="handleDrop(index)"
              @mouseenter="showTooltip($event, tab)"
              @mouseleave="hideTooltipDelayed"
              @touchstart="handleTouchStart($event, index)"
              @touchmove="handleTouchMove($event, index)"
              @touchend="handleTouchEnd($event)"
              @touchcancel="handleTouchCancel"
            >
              <span v-if="tab.icon" :class="e('icon')">{{ tab.icon }}</span>
              <span :class="e('label')" v-html="displayLabel(tab.label)" />
              <button
                type="button"
                v-if="tab.closable"
                :class="e('close')"
                :aria-label="t('tabs.closeTab', { label: tab.label })"
                @click.stop="handleTabClose(tab)"
              >
                <YdIcon name="close" :size="12" />
              </button>
            </div>
          </template>
        </div>
      </div>

      <!-- 右侧滚动箭头 -->
      <div
        v-if="showRightArrow"
        :class="[e('arrow'), e('arrow--right')]"
        role="button"
        tabindex="0"
        :aria-label="t('tabs.scrollRight')"
        @click="scrollRight"
        @keydown.enter="scrollRight"
        @keydown.space.prevent="scrollRight"
      >
        <YdIcon name="chevron-right" :size="14" />
      </div>

      <!-- 新增按钮（在滚动容器外部，不随 tabs 滚动）
           有右侧箭头时隐藏，避免空间冲突 -->
      <button
        type="button"
        v-if="editable && !showRightArrow"
        :class="e('add')"
        @click="$emit('add')"
        :aria-label="t('tabs.addTab')"
      >
        <YdIcon name="plus" :size="14" />
      </button>
    </div>

    <!-- Hover tooltip -->
    <Teleport to="body">
      <div
        v-if="tooltipVisible"
        :class="[
          'yd-tabs__tooltip',
          tooltipVisible ? 'yd-tabs__tooltip--visible' : '',
          effectiveTheme === 'dark' ? 'yd-tabs__tooltip--dark' : '',
        ]"
        :style="tooltipStyle"
        @mouseenter="keepTooltip"
        @mouseleave="hideTooltipDelayed"
        @click.stop
      >
        <div class="yd-tabs__tooltip-title">{{ hoveredTab?.label }}</div>
        <div v-if="hoveredTab?.description" class="yd-tabs__tooltip-desc">
          {{ hoveredTab.description }}
        </div>
        <div class="yd-tabs__tooltip-actions">
          <span
            v-if="hoveredTab?.tooltipRefresh ?? tooltipRefresh"
            class="yd-tabs__tooltip-action"
            @click="handleTooltipRefresh"
          >
            <YdIcon name="refresh" :size="12" />
            {{ t("tabs.refresh") }}
          </span>
          <span
            v-if="hoveredTab?.closable && (hoveredTab?.tooltipClose ?? tooltipClose)"
            class="yd-tabs__tooltip-action"
            @click="handleTooltipClose"
          >
            <YdIcon name="close" :size="12" />
            {{ t("tabs.close") }}
          </span>
        </div>
      </div>
    </Teleport>
  </template>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch, nextTick } from "vue";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import { sanitizeHtml } from "../../../utils/sanitize-html.js";
import type { TabItem } from "../../../types";
import { useNamespace } from "../../../composables/use-namespace";
import { useDirection } from "../../../composables/use-direction";
import { useTabBarDrag } from "../../../composables/use-tab-bar-drag";
import { useResizeObserver } from "../../../composables/use-resize-observer";
import { Z_INDEX } from "../../../styles/tokens";
import YdIcon from "../../base/icon/icon.vue";
import YdEmpty from "../../data-display/empty/empty.vue";

defineOptions({ name: "YdTabBar" });

const { t } = useI18nSafe();

const { e } = useNamespace("yd-tabs");
const { isRtl, dirSign } = useDirection();

interface Props {
  tabs: TabItem[];
  modelValue: string;
  virtualScroll?: boolean;
  itemHeight?: number;
  /** 标签栏最大高度（px）；不传则不限高（Layout Header 依赖标签栏撑满） */
  maxHeight?: number;
  editable?: boolean;
  effectiveTheme?: string;
  /** 标签文本 HTML 清洗（默认开）。⚠️ 逃生口仅供静态文案：关闭后 label 将以
   *  v-html 原样注入，含用户输入时是 XSS 注入点 */
  sanitizeLabel?: boolean;
  emptyState?: "default" | "none" | "slot";
  /** 是否在 tooltip 中显示刷新按钮 */
  tooltipRefresh?: boolean;
  /** 是否在 tooltip 中显示关闭按钮（需配合 tab.closable） */
  tooltipClose?: boolean;
  /** 右键菜单打开时，禁止 tooltip 弹窗 */
  suppressTooltip?: boolean;
  emptyText?: string;
  /** tab 元素 id 前缀（`${prefix}-tab-${key}`），供 panel 的 aria-labelledby 指向 */
  tabIdPrefix?: string;
  /** tabpanel 的 id，每个 tab 的 aria-controls 都指向它 */
  panelId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  virtualScroll: false,
  itemHeight: 32,
  maxHeight: undefined,
  editable: false,
  effectiveTheme: "light",
  sanitizeLabel: true,
  emptyState: "default",
  tooltipRefresh: true,
  tooltipClose: true,
  suppressTooltip: false,
  emptyText: "",
  tabIdPrefix: undefined,
  panelId: undefined,
});

/**
 * 某个 tab 的 DOM id。
 * WAI-ARIA tabs 模式要求 tab 与 tabpanel 双向关联（`aria-controls` ↔ `aria-labelledby`），
 * 双方都需要稳定 id。用 tab.key 派生而不是索引：拖拽重排 / 关闭后索引会变，key 不变。
 * 没有 prefix（独立使用 YdTabBar）时不加 id，保持旧输出。
 */
function tabDomId(key: string): string | undefined {
  return props.tabIdPrefix ? `${props.tabIdPrefix}-tab-${key}` : undefined;
}

/** tab 的 aria-controls 目标；无 panel（noContent / 无插槽）时为 undefined */
const panelDomId = computed(() => props.panelId);

interface Emits {
  (e: "tab-click", tab: TabItem): void;
  (e: "tab-close", tab: TabItem): void;
  (e: "add"): void;
  (e: "context-menu", event: MouseEvent, tab: TabItem): void;
  (e: "drag-start", index: number, tab: TabItem): void;
  (e: "drag-end", payload: { from: number; to: number; success: boolean }): void;
  (e: "reorder", payload: { from: number; to: number; tabs: TabItem[]; tab: TabItem }): void;
  (e: "refresh", tab: TabItem): void;
}

const emit = defineEmits<Emits>();

const mergedTabs = computed(() => props.tabs);

/**
 * roving tabindex 的落点键：`modelValue` 命中且未被禁用时用它；
 * 否则回落到首个可用 tab（未传 v-model / 值指向已关闭的 tab 都是常见用法，
 * 那时若仍按 `modelValue === tab.key` 判定，整组 tab 全为 -1，键盘 Tab 不进来）。
 * 虚拟滚动与普通分支共用同一个键，避免两处判定漂移。
 */
const tabbableKey = computed(() => {
  const list = mergedTabs.value;
  const active = list.find((tab) => tab.key === props.modelValue);
  if (active && !active.disabled) return active.key;
  return list.find((tab) => !tab.disabled)?.key;
});

// Refs
const headerRef = ref<HTMLElement>();
const navRef = ref<HTMLElement>();

// Drag + Touch + Auto-scroll
const {
  dragIndex,
  placeholderIndex,
  insertIndicatorStyle,
  showInsertIndicator,
  handleDragStart,
  handleDragOver,
  handleDragEnd,
  handleDrop,
  touchDragState,
  handleTouchStart,
  handleTouchMove,
  handleTouchEnd,
  handleTouchCancel,
} = useTabBarDrag(headerRef, navRef, mergedTabs, emit);

// Tooltip state
const tooltipVisible = ref(false);
const tooltipStyle = ref<Record<string, string>>({});
const hoveredTab = ref<TabItem | null>(null);
const tooltipTimer = ref<number | null>(null);
const TOOLTIP_DELAY = 2000;
const HIDE_TOOLTIP_DELAY = 200;
const hideTooltipTimer = ref<number | null>(null);

// ===== Virtual Scroll =====
// 派生自 `navOffset`，不再单独维护：曾用独立 ref 且只在 `checkScroll` 里同步，
// 而左右箭头 / 滚轮只改 `navOffset`、不调 `checkScroll` —— 滚动后可见窗口纹丝不动，
// 可视区右侧只剩 trailing spacer 的空白（实测点 5 次右箭头已 translateX(-1000px)，
// 渲染的仍是 t0..t16）。派生量让任何改变 `navOffset` 的入口自动带动窗口。
const scrollOffset = computed(() => navOffset.value);

/**
 * 用户是否主动滚动过（箭头 / 滚轮）。
 *
 * 激活项夹取（见 `visibleRange`）是给「切换到窗口外的标签」用的：此时必须先把
 * 目标渲染出来，`scrollToActive` 才量得到元素、偏移才会动。但它不能一直生效 ——
 * 否则用户滚动后窗口仍被固定回激活项，可视区右侧只剩 trailing spacer 的空白
 * （实测点 5 次右箭头已 `translateX(-1000px)`，渲染的仍是 t0..t16）。
 * 滚动入口置真、激活项变化置假。
 */
const userScrolled = ref(false);

// `itemHeight` 参与**除法与乘法**，脏值让标签栏整片消失。实测（40 个标签 + `virtualScroll`）：
// `itemHeight=0` / `NaN` / `null` → **渲染 0 个标签**（栏全空、零报错）；`-20` → 只渲染 4 个，
// 且两侧 spacer 宽度成负数（`-1520px`，占位反向拉伸、布局错乱）。
// ⚠️ 先判 `typeof`：`Number(null)` / `Number("")` 都是 **0**。
const safeItemHeight = computed(() => {
  const v = props.itemHeight;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 32;
});

const visibleRange = computed(() => {
  if (!props.virtualScroll || mergedTabs.value.length <= 10) {
    return { start: 0, end: mergedTabs.value.length };
  }
  // 宽度取已绑定的 headerRef：此前读的是一个从未在模板绑定过的 ref，
  // `?? 800` 因此不是兜底而是唯一取值，可见窗口恒按 800px 估算、与真实宽度脱钩。
  const rawWidth = headerRef.value?.clientWidth;
  const containerWidth = typeof rawWidth === "number" && rawWidth > 0 ? rawWidth : 800;
  const visibleCount = Math.ceil(containerWidth / safeItemHeight.value) + 4;
  const startIndex = Math.floor(scrollOffset.value / safeItemHeight.value);
  let start = Math.max(0, startIndex - 2);
  let end = Math.min(mergedTabs.value.length, start + visibleCount);
  // 激活项必须始终在窗口内：窗口是按 scrollOffset 算的，而 scrollOffset 又只在
  // scrollToActive 量到激活元素后才更新 —— 激活项一旦在窗口外，scrollToActive
  // 找不到元素直接返回，偏移永远不动，窗口锁死（实测 60 个标签激活 t29 起：
  // 该标签完全不渲染、aria-selected 归零、整条标签栏失去 tabindex=0 的键盘入口）。
  // 仅用于「激活项刚变化」这一次布局；用户随后手动滚动时让位给真实偏移。
  const activeIndex = userScrolled.value
    ? -1
    : mergedTabs.value.findIndex((tab) => tab.key === props.modelValue);
  if (activeIndex >= 0) {
    if (activeIndex < start) {
      start = Math.max(0, activeIndex - 2);
      end = Math.min(mergedTabs.value.length, start + visibleCount);
    } else if (activeIndex >= end) {
      end = Math.min(mergedTabs.value.length, activeIndex + 3);
      start = Math.max(0, end - visibleCount);
    }
  }
  return { start, end };
});

const leadingSpacerWidth = computed(() => {
  if (!props.virtualScroll) return 0;
  return visibleRange.value.start * safeItemHeight.value;
});

const trailingSpacerWidth = computed(() => {
  if (!props.virtualScroll) return 0;
  return (mergedTabs.value.length - visibleRange.value.end) * safeItemHeight.value;
});

const visibleTabs = computed(() => {
  if (!props.virtualScroll || mergedTabs.value.length <= 10) {
    return mergedTabs.value;
  }
  const { start, end } = visibleRange.value;
  return mergedTabs.value.slice(start, end);
});

// ===== Transform Scroll State =====
/**
 * 基于 transform: translateX() 的滚动方案。
 *
 * 原理：用 nav 的 transform 偏移量替代原生 scrollLeft，彻底绕过 Chrome
 * flex scrollWidth/offsetWidth bug。overflow 检测使用 getBoundingClientRect
 * 比较 nav 实际宽度与 header 可视宽度，不受任何 flex 约束影响。
 */
const navOffset = ref(0);

// 首次加载时不启动过渡动画（避免 scrollToActive 时产生滑动视觉）
// 仅在用户点击箭头按钮 / 滚轮滚动时启用过渡（runWithTransition）
const enableTransition = ref(false);
let transitionTimer: number | null = null;
/**
 * 挂载期的延迟测量句柄。
 *
 * `checkScroll` 会读 `window.getComputedStyle` —— 组件在 500ms 内被卸载时，
 * 裸 `setTimeout` 仍会执行并抛 `ReferenceError: window is not defined`
 * （实测：全量跑用例时由 `layout-extra-coverage` 命中未捕获异常）。
 * 卸载时必须连同 rAF 一起取消。
 */
const pendingTimers: number[] = [];
const pendingFrames: number[] = [];
function later(fn: () => void, delay: number): void {
  const id = window.setTimeout(() => {
    const at = pendingTimers.indexOf(id);
    if (at >= 0) pendingTimers.splice(at, 1);
    fn();
  }, delay);
  pendingTimers.push(id);
}
function nextFrame(fn: () => void): void {
  const id = requestAnimationFrame(() => {
    const at = pendingFrames.indexOf(id);
    if (at >= 0) pendingFrames.splice(at, 1);
    fn();
  });
  pendingFrames.push(id);
}

function runWithTransition(fn: () => void) {
  if (transitionTimer) {
    clearTimeout(transitionTimer);
    transitionTimer = null;
  }
  enableTransition.value = true;
  fn();
  // 动画完成后自动禁用 transition，保证程序化滚动不产生滑动
  transitionTimer = window.setTimeout(() => {
    enableTransition.value = false;
  }, 350);
}

/**
 * 滚动位移的**视觉方向**符号。
 *
 * `navOffset` 是「内容向左移动多少像素」的绝对量（0 → max）。
 * LTR 下内容向左移 = `translateX(-offset)`；RTL 下内容要向右移才对，
 * 即 `translateX(+offset)` —— 所以乘 `dirSign`（LTR=1 / RTL=-1）。
 *
 * ⚠️ 只翻**位移符号**，不翻 `navOffset` 本身与 `getMaxNavOffset` 的数学 ——
 * `offsetLeft` / `clientWidth` 都是物理量，正负号才是方向语义。
 */
const navStyle = computed(() => ({
  transform: `translateX(${-navOffset.value * dirSign.value}px)`,
  transition: enableTransition.value
    ? `transform var(--yd-duration-slow) var(--yd-ease-in-out)`
    : "none",
}));

const canScroll = ref(false);
const scrollState = ref({ left: false, right: false });

/**
 * 箭头显隐。
 *
 * `scrollState.left` / `.right` 是**物理**方向（内容还有多少没滚出来），
 * 而箭头本身渲染在容器起始侧/结束侧（CSS 已用逻辑属性定位）。
 * 所以箭头显隐也要按方向互换，否则 RTL 下起始侧箭头会一直不出现。
 */
const showLeftArrow = computed(
  () => canScroll.value && (isRtl.value ? scrollState.value.right : scrollState.value.left),
);
const showRightArrow = computed(
  () => canScroll.value && (isRtl.value ? scrollState.value.left : scrollState.value.right),
);

const isEmpty = computed(() => mergedTabs.value.length === 0);

function getMaxNavOffset(): number {
  if (!headerRef.value || !navRef.value) return 0;
  // 延迟测量会在卸载 / 宿主环境销毁之后才执行（实测全量跑命中
  // `ReferenceError: window is not defined`）：无 window 时按「不可滚动」处理
  if (typeof window === "undefined") return 0;

  // 使用 header.clientWidth（padding-box 宽度）减去 computed padding，
  // 得到 header 的实际内容区宽度（content area）。
  // getBoundingClientRect().width 返回的是 border-box 宽度包含 padding，
  // 无法反映 padding 对内容区的压缩。
  const style = window.getComputedStyle(headerRef.value);
  const padLeft = parseFloat(style.paddingLeft) || 0;
  const padRight = parseFloat(style.paddingRight) || 0;
  const headerContentW = headerRef.value.clientWidth - padLeft - padRight;

  const children = Array.from(navRef.value.children) as HTMLElement[];
  if (children.length === 0) return 0;

  // offsetLeft 是相对 nav (position:relative) 内边距边缘的偏移。
  // 不受父级 overflow:hidden 裁剪影响，也不受 transform 影响。
  // 对于 flex 子项，offsetLeft 包含 gap 间距。
  let minLeft = Infinity;
  let maxRight = -Infinity;
  for (const child of children) {
    const left = child.offsetLeft;
    const right = left + child.offsetWidth;
    if (left < minLeft) minLeft = left;
    if (right > maxRight) maxRight = right;
  }
  const contentW = maxRight - minLeft;
  return Math.max(0, contentW - headerContentW);
}

function checkScroll() {
  if (!headerRef.value || !navRef.value) return;
  const maxOffset = getMaxNavOffset();
  canScroll.value = maxOffset > 0;

  // 容器缩小时，clamp navOffset 防止溢出
  if (navOffset.value > maxOffset) {
    navOffset.value = maxOffset;
  }

  if (canScroll.value) updateScrollState();
}

function updateScrollState() {
  if (!headerRef.value || !navRef.value) return;
  const maxOffset = getMaxNavOffset();
  scrollState.value = {
    left: navOffset.value > 0,
    right: navOffset.value < maxOffset - 1,
  };
}

function scrollStep(): number {
  if (!headerRef.value) return 200;
  const headerW = headerRef.value.getBoundingClientRect().width;
  return Math.max(200, headerW * 0.4);
}

/** 剩余距离不足一步时，直接滚到尽头，避免多次点击 */
function adaptiveStep(remainingForward: number, remainingBack: number): number {
  const step = scrollStep();
  if (remainingForward > 0 && remainingForward < step) return remainingForward;
  if (remainingBack > 0 && remainingBack < step) return remainingBack;
  return step;
}

function scrollLeft() {
  if (!navRef.value) return;
  userScrolled.value = true;
  runWithTransition(() => {
    const step = adaptiveStep(navOffset.value, 0);
    navOffset.value = Math.max(0, navOffset.value - step);
    updateScrollState();
  });
}

function scrollRight() {
  if (!navRef.value) return;
  userScrolled.value = true;
  runWithTransition(() => {
    const maxOffset = getMaxNavOffset();
    const remaining = maxOffset - navOffset.value;
    const step = remaining > 0 && remaining < scrollStep() ? remaining : scrollStep();
    navOffset.value = Math.min(maxOffset, navOffset.value + step);
    updateScrollState();
  });
}

/** 鼠标滚轮滚动 tabs（deltaY 正 = 向右，负 = 向左） */
function handleWheel(event: WheelEvent) {
  if (!headerRef.value || !navRef.value) return;
  const maxOffset = getMaxNavOffset();
  if (maxOffset <= 0) return;
  event.preventDefault();
  userScrolled.value = true;
  runWithTransition(() => {
    const remaining = maxOffset - navOffset.value;
    const rawStep = scrollStep();
    const step =
      event.deltaY > 0
        ? remaining > 0 && remaining < rawStep
          ? remaining
          : rawStep
        : navOffset.value > 0 && navOffset.value < rawStep
          ? navOffset.value
          : rawStep;
    const delta = event.deltaY > 0 ? step : -step;
    navOffset.value = Math.max(0, Math.min(maxOffset, navOffset.value + delta));
    updateScrollState();
  });
}

function cancelTransition() {
  if (transitionTimer) {
    clearTimeout(transitionTimer);
    transitionTimer = null;
  }
  enableTransition.value = false;
}

function scrollToActive() {
  if (!headerRef.value || !navRef.value || !props.modelValue) return;
  cancelTransition();
  // 激活项变化会走到这里，此时窗口必须让位给激活项（见 `userScrolled`）。
  userScrolled.value = false;
  // 与 chat-page 同口径：`CSS` 在小程序 / 旧 WebView / happy-dom 里不存在，
  // 裸调用会抛 ReferenceError，而本函数经 `nextTick` 调度、脱离组件错误边界。
  const key = String(props.modelValue);
  const escapedKey = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(key) : key;
  const activeTab = navRef.value.querySelector(`[data-key="${escapedKey}"]`) as HTMLElement;
  if (!activeTab) return;

  const containerW = headerRef.value.getBoundingClientRect().width;
  const maxOffset = getMaxNavOffset();
  // 居中激活 tab：tab 中心 - 容器一半宽度
  const targetOffset = activeTab.offsetLeft + activeTab.offsetWidth / 2 - containerW / 2;
  navOffset.value = Math.max(0, Math.min(maxOffset, targetOffset));
  updateScrollState();
}

// ===== Tab Click/Close =====
function handleTabClick(tab: TabItem) {
  if (tab.disabled) return;
  hideTooltip();
  emit("tab-click", tab);
}

function handleTabClose(tab: TabItem) {
  hideTooltip();
  emit("tab-close", tab);
}

function handleContextMenu(event: MouseEvent, tab: TabItem) {
  // 右键时立即隐藏 tooltip，避免与上下文菜单重叠
  hideTooltip();
  emit("context-menu", event, tab);
}

// ===== Tooltip =====
function isTooltipSuppressed(): boolean {
  return props.suppressTooltip || dragIndex.value !== null || touchDragState.value.isDragging;
}

function showTooltip(event: MouseEvent, tab: TabItem) {
  if (isTooltipSuppressed()) return;
  if (tooltipTimer.value) clearTimeout(tooltipTimer.value);
  if (hideTooltipTimer.value) clearTimeout(hideTooltipTimer.value);
  if (tab.tooltipDisabled || tab.disabled) {
    hideTooltip();
    return;
  }
  if (!tab.label && !tab.description) return;
  // 切换到新 tab 时立即隐藏旧 tooltip，需重新等待延迟
  tooltipVisible.value = false;
  hoveredTab.value = tab;
  const rect = (event.target as HTMLElement).getBoundingClientRect();
  tooltipStyle.value = {
    left: `${rect.left + rect.width / 2}px`,
    top: `${rect.bottom + 8}px`,
    transform: "translateX(-50%)",
    zIndex: String(Z_INDEX.TOP_LAYER),
  };
  tooltipTimer.value = window.setTimeout(() => {
    tooltipVisible.value = true;
  }, TOOLTIP_DELAY);
}

function hideTooltip() {
  if (tooltipTimer.value) {
    clearTimeout(tooltipTimer.value);
    tooltipTimer.value = null;
  }
  if (hideTooltipTimer.value) {
    clearTimeout(hideTooltipTimer.value);
    hideTooltipTimer.value = null;
  }
  tooltipVisible.value = false;
  hoveredTab.value = null;
}

/** 鼠标离开 tab 时延迟隐藏 tooltip，让用户有时间移动到 tooltip 上 */
function hideTooltipDelayed() {
  if (tooltipTimer.value) {
    clearTimeout(tooltipTimer.value);
    tooltipTimer.value = null;
  }
  if (hideTooltipTimer.value) clearTimeout(hideTooltipTimer.value);
  hideTooltipTimer.value = window.setTimeout(() => {
    tooltipVisible.value = false;
    hoveredTab.value = null;
    hideTooltipTimer.value = null;
  }, HIDE_TOOLTIP_DELAY);
}

/** 鼠标进入 tooltip 时取消隐藏计时，保持 tooltip 显示 */
function keepTooltip() {
  if (hideTooltipTimer.value) {
    clearTimeout(hideTooltipTimer.value);
    hideTooltipTimer.value = null;
  }
}

function handleTooltipRefresh() {
  if (hoveredTab.value) emit("refresh", hoveredTab.value);
  hideTooltip();
}

function handleTooltipClose() {
  if (hoveredTab.value) emit("tab-close", hoveredTab.value);
  hideTooltip();
}

// ===== Label Display =====
function displayLabel(label: string): string {
  if (!props.sanitizeLabel) {
    if (import.meta.env?.DEV && /<[^>]*>/.test(label)) {
      console.warn(
        `[yd-tab-bar] Unsanitized HTML detected in tab label: "${label.slice(0, 50)}...". ` +
          "Enable sanitizeLabel or sanitize manually.",
      );
    }
    return label;
  }
  return sanitizeHtml(label, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
  });
}

// ===== Lifecycle =====
// RAF 防抖（防止 observer 回调与布局互相触发的自激循环）
let rafPending = false;
const resizeObserver = useResizeObserver(() => {
  if (rafPending) return;
  rafPending = true;
  cancelTransition();
  requestAnimationFrame(() => {
    rafPending = false;
    checkScroll();
    nextTick(scrollToActive);
  });
});
let resizeHandler: (() => void) | null = null;

function handleWindowBlur() {
  hideTooltip();
}

onMounted(() => {
  window.addEventListener("blur", handleWindowBlur);
  // 1. 立即触发（macrotask 确保 DOM 已渲染）
  later(checkScroll, 0);
  // 2. requestAnimationFrame 确保布局已计算
  nextFrame(() => {
    checkScroll();
    // 3. 额外一帧兜底（CSS 变量/字体可能需要两帧才能完全解析）
    nextFrame(checkScroll);
  });
  // 4. 长延迟兜底（适配动态加载/CSS 变量延迟解析场景）
  later(checkScroll, 500);
  // 6. 首次滚动到激活 tab（无过渡动画）
  later(scrollToActive, 100);
  // 7. ResizeObserver 监听 header 尺寸变化（RAF 防抖回调见上方 Lifecycle 声明处）
  if (headerRef.value) {
    resizeObserver.observe(headerRef.value);
  }
  // 8. 全局 resize 兜底（也带 RAF 防抖）
  let rafResizePending = false;
  resizeHandler = () => {
    if (rafResizePending) return;
    rafResizePending = true;
    cancelTransition();
    requestAnimationFrame(() => {
      rafResizePending = false;
      checkScroll();
    });
  };
  window.addEventListener("resize", resizeHandler);
});

onUnmounted(() => {
  window.removeEventListener("resize", resizeHandler as unknown as EventListener);
  window.removeEventListener("blur", handleWindowBlur);
  resizeObserver.disconnect();
  if (tooltipTimer.value) clearTimeout(tooltipTimer.value);
  if (hideTooltipTimer.value) clearTimeout(hideTooltipTimer.value);
  if (transitionTimer) clearTimeout(transitionTimer);
  // 卸载后回调仍会读 window / DOM ref —— 必须在此统一取消
  for (const id of pendingTimers.splice(0)) clearTimeout(id);
  for (const id of pendingFrames.splice(0)) cancelAnimationFrame(id);
});
watch(
  () => props.modelValue,
  () => {
    nextTick(() => {
      scrollToActive();
      checkScroll();
    });
  },
);
watch(
  () => props.tabs,
  () => {
    later(checkScroll, 0);
  },
  { deep: true },
);
watch(
  () => props.editable,
  () => {
    later(checkScroll, 0);
  },
);
</script>
