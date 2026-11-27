<template>
  <div
    :class="listClasses"
    role="list"
    :aria-label="ariaLabel || undefined"
    :aria-busy="loading || undefined"
  >
    <!-- Skeleton loading -->
    <div
      v-if="skeleton"
      :class="e('skeleton-wrapper')"
      :style="containerStyle"
      role="status"
      :aria-label="t('message.loading')"
    >
      <div v-if="$slots.header || header" :class="e('header')">
        <div v-if="skeletonTitle" :class="e('skeleton-title')" :style="skeletonTitleStyle" />
      </div>
      <div :class="e('body')">
        <div v-for="i in skeletonRows" :key="i" :class="[e('item'), e('item--skeleton')]">
          <div v-if="skeletonAvatar" :class="e('skeleton-avatar')" />
          <div :class="e('skeleton-content')">
            <div
              v-if="skeletonTitle"
              :class="e('skeleton-line')"
              :style="{ width: getSkeletonWidth(i, 0) }"
            />
            <div
              v-for="line in skeletonLines"
              :key="line"
              :class="e('skeleton-line')"
              :style="{ width: getSkeletonWidth(i, line) }"
            />
          </div>
        </div>
      </div>
    </div>
    <template v-else>
      <div v-if="$slots.header || header" :class="e('header')">
        <slot name="header">{{ header }}</slot>
      </div>
      <!-- 不进 live region：body 包着整个会自动刷新的列表（数据替换/虚拟滚动都会整片重播），
           加载态已由下方 loading 遮罩的 role="status" 播报 -->
      <div ref="bodyRef" :class="e('body')" :style="containerStyle" @scroll="handleScroll">
        <!-- Virtual scroll: spacer for total height -->
        <div v-if="isVirtual" :class="e('virtual-spacer')" :style="{ height: `${totalHeight}px` }">
          <div
            :class="e('virtual-content')"
            :style="{ transform: `translateY(${startIndex * safeRowHeight}px)` }"
          >
            <div
              v-for="meta in displayItems"
              :key="meta.key"
              :class="getItemClasses(meta.item, meta.index, meta.key)"
              role="listitem"
              :aria-setsize="dataSource?.length || 0"
              :aria-posinset="meta.index + 1"
              :aria-disabled="disabledKeySet.has(meta.key) || undefined"
              :aria-current="selectedKey === meta.key ? 'true' : undefined"
              tabindex="0"
              @click="handleItemClick(meta.item, meta.index, meta.key)"
              @keydown.enter="handleItemClick(meta.item, meta.index, meta.key)"
              @keydown.space.prevent="handleItemClick(meta.item, meta.index, meta.key)"
            >
              <slot :item="meta.item" :index="meta.index">
                <div v-if="meta.item.title" :class="e('item-title')">{{ meta.item.title }}</div>
                <div v-if="meta.item.description" :class="e('item-desc')">
                  {{ meta.item.description }}
                </div>
              </slot>
            </div>
          </div>
        </div>
        <!-- Normal render -->
        <template v-else>
          <div
            v-for="meta in displayItems"
            :key="meta.key"
            :class="getItemClasses(meta.item, meta.index, meta.key)"
            role="listitem"
            :aria-setsize="dataSource?.length || 0"
            :aria-posinset="meta.index + 1"
            :aria-disabled="disabledKeySet.has(meta.key) || undefined"
            :aria-current="selectedKey === meta.key ? 'true' : undefined"
            tabindex="0"
            @click="handleItemClick(meta.item, meta.index, meta.key)"
            @keydown.enter="handleItemClick(meta.item, meta.index, meta.key)"
            @keydown.space.prevent="handleItemClick(meta.item, meta.index, meta.key)"
          >
            <slot :item="meta.item" :index="meta.index">
              <div v-if="meta.item.title" :class="e('item-title')">{{ meta.item.title }}</div>
              <div v-if="meta.item.description" :class="e('item-desc')">
                {{ meta.item.description }}
              </div>
            </slot>
          </div>
        </template>
        <YdEmpty
          v-if="showEmpty && !dataSource?.length && !loading"
          :description="emptyText || t('empty.description')"
        />
        <!-- Loading overlay -->
        <div v-if="loading" :class="e('loading')" role="status">
          <YdSpin :tip="loadingText || t('table.loading')" />
        </div>
      </div>
      <div v-if="$slots.footer || footer" :class="e('footer')">
        <slot name="footer">{{ footer }}</slot>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import "./list.css";
import { computed, ref, watch, onUnmounted } from "vue";
import { cn } from "../../../utils/core";
import { t } from "../../../locales";
import YdEmpty from "../empty/empty.vue";
import YdSpin from "../../feedback/spin/spin.vue";
import { useNamespace } from "../../../composables/use-namespace";
const { e } = useNamespace("yd-list");
defineOptions({ name: "YdList" });

const bodyRef = ref<HTMLDivElement>();

/** Skeleton configuration */
interface SkeletonConfig {
  /** Show title skeleton */
  title?: boolean;
  /** Number of content lines per row */
  lines?: number;
  /** Show avatar placeholder */
  avatar?: boolean;
  /** Title width percentage (0-100) */
  titleWidth?: number;
  /** Line width percentages per line index */
  lineWidths?: number[];
}

interface Props {
  dataSource?: Record<string, unknown>[];
  header?: string;
  footer?: string;
  bordered?: boolean;
  split?: boolean;
  emptyText?: string;
  /** Show empty state when dataSource is empty */
  showEmpty?: boolean;
  /** Show skeleton placeholder while loading */
  skeleton?: boolean;
  /** Number of skeleton rows */
  skeletonRows?: number;
  /** Skeleton configuration */
  skeletonConfig?: SkeletonConfig;
  /** Fixed height for the list container, prevents collapse during skeleton/content transitions */
  height?: string | number;
  /** Show loading overlay */
  loading?: boolean;
  /** Loading tip text */
  loadingText?: string;
  /** Enable virtual scrolling */
  virtual?: boolean;
  /** Virtual scroll row height in px */
  rowHeight?: number;
  /** Virtual scroll overscan count */
  overscan?: number;
  /** Unique key field name for list items */
  rowKey?: string;
  /** Disabled item keys */
  disabledKeys?: (string | number)[];
  /** Selected item key */
  selectedKey?: string | number;
  /** Accessible label for the list */
  ariaLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  dataSource: () => [],
  header: "",
  footer: "",
  bordered: false,
  split: true,
  emptyText: "",
  showEmpty: true,
  skeleton: false,
  skeletonRows: 5,
  skeletonConfig: () => ({}),
  height: undefined,
  loading: false,
  loadingText: "",
  virtual: false,
  rowHeight: 48,
  overscan: 5,
  rowKey: "",
  disabledKeys: () => [],
  selectedKey: undefined,
  ariaLabel: "",
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const dataSource = computed<Record<string, unknown>[]>(() => props.dataSource ?? []);
// `skeletonConfig` 同样只被 `withDefaults` 兜住 undefined。显式 null 时
// `props.skeletonConfig.avatar` / `.title` / `.lines` / `.titleWidth`（四个 computed）
// 与 `getSkeletonWidth` 里的 `.lineWidths` 全部抛 TypeError —— 一旦 `skeleton=true`
// 就在挂载阶段白屏。
const skeletonConfig = computed<SkeletonConfig>(() => props.skeletonConfig ?? {});
// `rowHeight` / `overscan` 参与虚拟滚动的**除法与切片**，脏值比「非空」要求更严：
// 实测 `rowHeight=0` / `NaN` / `null` 与 `overscan=NaN` 会让可见行数变 0（整表空白，
// HTML 里留下 `translateY(NaNpx)`），`rowHeight=-20` 反而渲染 190 行（≈全量，失去窗口化），
// `overscan=-5` 让 `count` 为负 → 同样 0 行。这里统一收到「有限数 + 下界」。
// ⚠️ 先用 `typeof` 排除非 number：`Number(null)` / `Number("")` 都是 **0**，
//    直接 `Number(v)` 会把「显式 null」误判成合法的 0（`overscan` 的 0 是有效值）。
const safeRowHeight = computed(() => {
  const v = props.rowHeight;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 48;
});
// `0` 是合法的「关闭预渲染」，故下界取 0。
const safeOverscan = computed(() => {
  const v = props.overscan;
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 5;
});

interface Emits {
  (e: "click", item: Record<string, unknown>, index: number): void;
  (e: "item-click", item: Record<string, unknown>, index: number): void;
  (e: "scroll-end"): void;
  (e: "update:selectedKey", key: string | number): void;
}
const emit = defineEmits<Emits>();

// Computed: skeleton config
const skeletonTitle = computed(() => skeletonConfig.value.title !== false);
const skeletonAvatar = computed(() => skeletonConfig.value.avatar === true);
const skeletonLines = computed(() => skeletonConfig.value.lines ?? 1);
const skeletonTitleStyle = computed(() => ({
  width: `${skeletonConfig.value.titleWidth ?? 30}%`,
}));

// Computed: container style
const containerStyle = computed(() => {
  const heightValue = props.height
    ? typeof props.height === "number"
      ? `${props.height}px`
      : props.height
    : undefined;

  return {
    // Virtual scroll needs a fixed height container for accurate viewport calculations.
    // Non-virtual uses maxHeight so content shorter than the prop value doesn't leave empty space.
    ...(isVirtual.value && heightValue ? { height: heightValue } : { maxHeight: heightValue }),
    overflow: props.height || isVirtual.value ? ("auto" as const) : undefined,
  };
});

// Computed: list classes
const listClasses = computed(() =>
  cn(
    "yd-list",
    props.bordered && "yd-list--bordered",
    props.split && "yd-list--split",
    props.virtual && "yd-list--virtual",
  ),
);

// Virtual scroll state
const scrollTop = ref(0);
const isVirtual = computed(() => props.virtual && dataSource.value.length > 0);
const hasReachedEnd = ref(false);
const lastNonZeroHeight = ref(0);
let rafId: number | null = null;

const totalHeight = computed(() => {
  const current = dataSource.value.length * safeRowHeight.value;
  if (current > 0) return current;
  // Fallback to last non-zero height to prevent layout collapse
  // when data is temporarily empty (e.g. during filter/reset)
  if (lastNonZeroHeight.value > 0) return lastNonZeroHeight.value;
  return 0;
});
// 记忆最近一次非零高度，供数据临时清空时回退（避免布局塌缩）。
// 放在 watch 内而非 computed 中，保持 computed 为纯函数。
watch(totalHeight, (h) => {
  if (h > 0) lastNonZeroHeight.value = h;
});

const startIndex = computed(() => {
  if (!isVirtual.value) return 0;
  return Math.max(0, Math.floor(scrollTop.value / safeRowHeight.value) - safeOverscan.value);
});

const visibleCount = computed(() => {
  if (!isVirtual.value) return dataSource.value.length;
  const containerHeight = bodyRef.value?.clientHeight || 400;
  return Math.ceil(containerHeight / safeRowHeight.value) + safeOverscan.value * 2;
});

// Cache visible rows (without mutating original data items)
let cachedStartIndex = -1;
let cachedVisibleCount = -1;
let cachedDataLength = -1;
let cachedData: Record<string, unknown>[] | null = null;
let cachedResult: Record<string, unknown>[] = [];

const visibleRows = computed(() => {
  if (!isVirtual.value) return dataSource.value;
  const start = startIndex.value;
  const count = visibleCount.value;
  const data = dataSource.value;
  // Only re-slice when bounds, data length, or data reference change
  if (
    start === cachedStartIndex &&
    count === cachedVisibleCount &&
    data.length === cachedDataLength &&
    data === cachedData
  ) {
    return cachedResult;
  }
  cachedStartIndex = start;
  cachedVisibleCount = count;
  cachedDataLength = data.length;
  cachedData = data;
  cachedResult = data.slice(start, start + count);
  return cachedResult;
});

/** Unified display items with resolved indices and pre-computed keys for both virtual and normal mode */
const displayItems = computed(() => {
  if (isVirtual.value) {
    const start = startIndex.value;
    return visibleRows.value.map((item, i) => ({
      item,
      index: start + i,
      key: getItemKey(item, start + i),
    }));
  }
  return dataSource.value.map((item, i) => ({
    item,
    index: i,
    key: getItemKey(item, i),
  }));
});

/** Set of disabled keys for O(1) lookup */
const disabledKeySet = computed(() => new Set(props.disabledKeys));

function handleScroll() {
  if (!bodyRef.value) return;

  // Trigger load more with dedup flag
  if (isVirtual.value) {
    const { scrollTop: st, scrollHeight, clientHeight } = bodyRef.value;
    const atBottom = scrollHeight - st - clientHeight < 50;
    if (atBottom && !hasReachedEnd.value) {
      hasReachedEnd.value = true;
      emit("scroll-end");
    } else if (!atBottom) {
      hasReachedEnd.value = false;
    }
  }

  // Throttle scrollTop updates to once per frame
  if (rafId !== null) return;
  rafId = requestAnimationFrame(() => {
    rafId = null;
    if (bodyRef.value) {
      scrollTop.value = bodyRef.value.scrollTop;
    }
  });
}

onUnmounted(() => {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
});

// Methods
function getItemKey(item: Record<string, unknown>, index: number): string | number {
  if (props.rowKey && item[props.rowKey] != null) {
    return item[props.rowKey] as string | number;
  }
  return index;
}

function getItemClasses(
  item: Record<string, unknown>,
  index: number,
  key: string | number,
): (string | false)[] {
  return [
    e("item"),
    disabledKeySet.value.has(key) && e("item--disabled"),
    props.selectedKey === key && e("item--selected"),
  ];
}

function handleItemClick(item: Record<string, unknown>, index: number, key: string | number) {
  // Ignore clicks on disabled items
  if (disabledKeySet.value.has(key)) return;
  // Update selected key if provided
  if (props.selectedKey !== undefined) {
    emit("update:selectedKey", key);
  }
  emit("click", item, index);
  emit("item-click", item, index);
}

function getSkeletonWidth(rowIndex: number, lineIndex: number): string {
  const lineWidths = skeletonConfig.value.lineWidths;
  if (lineWidths && lineWidths[lineIndex] != null) {
    return `${lineWidths[lineIndex]}%`;
  }
  // Default widths cycle
  const widths = ["100%", "90%", "80%", "70%", "85%"];
  return widths[(rowIndex + lineIndex) % widths.length] ?? "100%";
}

/**
 * Scroll the list body to a given position.
 * @param options - ScrollToOptions (top / left / behavior)
 */
function scrollTo(options: ScrollToOptions) {
  if (!bodyRef.value) return;
  bodyRef.value.scrollTo(options);
}

/**
 * Scroll to a specific item by index.
 *
 * - Virtual mode: calculates pixel offset from `rowHeight`.
 * - Non-virtual mode: uses `scrollIntoView({ block: "nearest" })` on the nth DOM element.
 *
 * @param index - Target item index (clamped to valid range)
 */
function scrollToIndex(index: number) {
  if (!bodyRef.value) return;
  const maxIndex = Math.max(0, (dataSource.value?.length || 1) - 1);
  const clampedIndex = Math.max(0, Math.min(index, maxIndex));

  if (isVirtual.value) {
    bodyRef.value.scrollTo({ top: clampedIndex * safeRowHeight.value });
  } else {
    const items = bodyRef.value.querySelectorAll<HTMLElement>(`[role="listitem"]`);
    items[clampedIndex]?.scrollIntoView({ block: "nearest" });
  }
}

defineExpose({
  scrollTo,
  scrollToIndex,
});
</script>
