<template>
  <div
    ref="containerRef"
    :class="b()"
    :style="{
      width: '100%',
      position: 'relative',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }"
  >
    <svg
      ref="svgRef"
      :width="chartWidth"
      :height="chartHeight"
      :viewBox="`0 0 ${chartWidth} ${chartHeight}`"
      :style="{ display: 'block', width: '100%', height: 'auto' }"
    >
      <g :transform="`translate(${chartLeft}, ${chartTop})`">
        <!-- Grid lines -->
        <g v-if="showGrid && !racingData" ref="gridGroupRef" :class="e('grid')" />

        <!-- Axes -->
        <g v-if="!racingData" ref="axisGroupRef" :class="e('axis')" />

        <!-- Bar series (hidden in racing mode) -->
        <template v-if="!racingData" v-for="(series, si) in positionedData" :key="si">
          <g v-for="(bar, bi) in series.bars" :key="bi">
            <rect
              :x="bar.x"
              :y="bar.y"
              :width="bar.width"
              :height="bar.height"
              :fill="chartColors[si % chartColors.length]"
              :rx="safeBarRadius"
              class="yd-chart-bar__rect"
              :style="{
                '--bar-index': bi,
                animation: _animated
                  ? `yd-chart-enter 0.4s ease-out both, yd-chart-bar-grow 0.4s ease-out both`
                  : 'none',
                animationDelay: _animated ? `calc(var(--bar-index) * 30ms)` : '0s',
                opacity: chartState.getOpacity(getBarIndex(si, bi)),
                transition: 'opacity var(--yd-duration-fast) var(--yd-ease-in-out)',
              }"
              @mouseenter="handleBarEnter($event, series, bi, si)"
              @click="chartState.handleClick(getBarIndex(si, bi))"
              @mouseleave="handleBarLeave"
            />
            <!-- Bar value labels -->
            <text
              v-if="showBarLabel && bar.labelY !== undefined"
              :x="bar.x + bar.width / 2"
              :y="bar.labelY"
              text-anchor="middle"
              :font-size="11"
              :fill="bar.labelColor || getChartTextColor()"
              :style="{ pointerEvents: 'none' }"
            >
              {{ formatValue(bar.value) }}
            </text>
          </g>
        </template>

        <!-- Zero baseline for negative values -->
        <line
          v-if="!racingData && hasNegative"
          :x1="0"
          :y1="zeroY"
          :x2="viewWidth"
          :y2="zeroY"
          :stroke="getChartBorderColor()"
          stroke-width="1"
          stroke-dasharray="4,2"
        />

        <!-- markLines -->
        <template v-if="!racingData && markLines && markLines.length > 0">
          <g v-for="(ml, mli) in markLines" :key="'ml-' + mli">
            <line
              :x1="0"
              :y1="markLineYPositions[mli]"
              :x2="viewWidth"
              :y2="markLineYPositions[mli]"
              :stroke="ml.color || getChartErrorColor()"
              stroke-width="1"
              stroke-dasharray="6,3"
            />
            <text
              :x="ml.position === 'end' ? viewWidth - 4 : 4"
              :y="(markLineYPositions[mli] ?? 0) - 4"
              :text-anchor="ml.position === 'end' ? 'end' : 'start'"
              :font-size="10"
              :fill="ml.color || getChartErrorColor()"
            >
              {{ ml.label || String(ml.value) }}
            </text>
          </g>
        </template>

        <!-- markPoints -->
        <template v-if="!racingData && markPoints && markPoints.length > 0">
          <g v-for="(mp, mpi) in markPoints" :key="'mp-' + mpi">
            <circle
              v-if="markPointPositions[mpi]"
              :cx="markPointPositions[mpi].x"
              :cy="markPointPositions[mpi].y"
              r="5"
              :fill="mp.color || getChartErrorColor()"
              :stroke="'var(--yd-color-bg, #fff)'"
              stroke-width="1.5"
            />
            <text
              v-if="markPointPositions[mpi] && mp.label"
              :x="markPointPositions[mpi].x"
              :y="(markPointPositions[mpi]?.y ?? 0) - 10"
              text-anchor="middle"
              :font-size="10"
              :fill="mp.color || getChartErrorColor()"
            >
              {{ mp.label }}
            </text>
          </g>
        </template>

        <!-- Bar racing mode -->
        <template v-if="racingData && racingData.length > 0">
          <!-- Time label -->
          <text
            v-if="currentRacingTime"
            :x="viewWidth / 2"
            :y="-chartTop + 24"
            text-anchor="middle"
            :font-size="20"
            font-weight="bold"
            :fill="getChartTextColor()"
          >
            {{ currentRacingTime }}
          </text>

          <!-- Racing bars (sorted high to low, rendered top to bottom) -->
          <g
            v-for="(item, i) in currentRacingBars"
            :key="item.label"
            :style="{ transition: 'all var(--yd-duration-slow) var(--yd-ease-in-out)' }"
          >
            <!-- Bar background (full width placeholder) -->
            <rect
              :x="0"
              :y="i * (racingBarHeight + 4) + racingOffsetTop"
              :width="getRacingBarWidth(item.value, racingMaxValue)"
              :height="racingBarHeight"
              :rx="3"
              :fill="getRacingColor(item.label)"
              :style="{
                transition: 'all var(--yd-duration-slow) var(--yd-ease-in-out)',
              }"
            />
            <!-- Rank + Label -->
            <text
              :x="4"
              :y="i * (racingBarHeight + 4) + racingOffsetTop + racingBarHeight / 2 + 4"
              text-anchor="start"
              :font-size="11"
              fill="var(--yd-color-bg, #fff)"
              :style="{
                pointerEvents: 'none',
                transition: 'all var(--yd-duration-slow) var(--yd-ease-in-out)',
              }"
            >
              {{ i + 1 }}. {{ item.label }}
            </text>
            <!-- Value -->
            <text
              :x="Math.max(getRacingBarWidth(item.value, racingMaxValue) + 4, 60)"
              :y="i * (racingBarHeight + 4) + racingOffsetTop + racingBarHeight / 2 + 4"
              text-anchor="start"
              :font-size="11"
              :fill="getChartTextColor()"
              :style="{
                pointerEvents: 'none',
                transition: 'all var(--yd-duration-slow) var(--yd-ease-in-out)',
              }"
            >
              {{ formatValue(item.value) }}
            </text>
          </g>
        </template>

        <!-- dataZoom overlay -->
        <rect
          v-if="!racingData && dataZoom"
          :x="0"
          :y="0"
          :width="viewWidth"
          :height="viewHeight"
          fill="transparent"
          class="yd-chart-bar__zoom-overlay"
          @mousedown="onZoomMouseDown"
          @mousemove="onZoomMouseMove"
          @mouseup="onZoomMouseUp"
        />
        <!-- drag selection rect -->
        <rect
          v-if="!racingData && dataZoom && zoom.getDragRect()"
          :x="zoom.getDragRect()?.x"
          :y="0"
          :width="zoom.getDragRect()?.width"
          :height="viewHeight"
          :fill="getChartPrimaryAlpha(0.15)"
          :stroke="getChartPrimaryAlpha(0.5)"
          stroke-width="1"
          :style="{ pointerEvents: 'none' }"
        />
      </g>
    </svg>

    <!-- Reset zoom button -->
    <div
      v-if="dataZoom && zoom.isZoomed.value"
      :class="e('zoom-reset')"
      role="button"
      tabindex="0"
      @click="zoom.reset()"
      @keydown.enter="zoom.reset()"
      @keydown.space.prevent="zoom.reset()"
    >
      {{ t("chart.resetZoom") }}
    </div>

    <!-- Racing controls -->
    <div v-if="racingData && racingData.length > 1" :class="e('racing-controls')">
      <button
        type="button"
        :class="e('racing-btn')"
        :aria-label="isPlaying ? t('chart.pause') : t('chart.play')"
        @click="toggleRacing"
        :title="isPlaying ? t('chart.pause') : t('chart.play')"
      >
        {{ isPlaying ? "⏸" : "▶" }}
      </button>
      <button
        type="button"
        :class="e('racing-btn')"
        :aria-label="t('chart.reset')"
        @click="resetRacing"
        :title="t('chart.reset')"
      >
        ⏹
      </button>
      <input
        type="range"
        :class="e('racing-slider')"
        :min="0"
        :max="totalFrames - 1"
        :value="currentFrame"
        @input="onRacingSlider"
      />
      <span :class="e('racing-info')"> {{ currentFrame + 1 }} / {{ totalFrames }} </span>
    </div>

    <!-- Tooltip -->
    <div v-if="tooltipVisible" :class="e('tooltip')" :style="tooltipStyle">
      <div :class="e('tooltip-title')">{{ tooltipData?.title }}</div>
      <div v-for="(item, i) in tooltipData?.items" :key="i" :class="e('tooltip-item')">
        <span :class="e('tooltip-dot')" :style="{ background: item.color }" />
        <span>{{ item.label }}: <strong>{{ item.value }}</strong></span>
      </div>
    </div>

    <!-- Empty / loading state -->
    <div v-if="!loaded" :class="e('empty')">
      <slot name="empty">
        <YdEmpty :description="emptyText" size="small" />
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./chart-bar.css";
import { ref, computed, onMounted, watch, nextTick, onBeforeUnmount, type Ref } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
import {
  useChart,
  useTooltipPosition,
  getChartTextColor,
  getChartBorderColor,
  getChartGridColor,
  getDefaultColors,
  getChartErrorColor,
  getChartPrimaryAlpha,
  formatChartValue,
} from "./composables/use-chart";
import { useChartState } from "./composables/use-chart-state";
import { useDataZoom } from "./composables/use-data-zoom";
import { sampleMinMax, sampleLttb } from "./composables/chart-sampling";
import YdEmpty from "../empty/empty.vue";
import type { MarkLineConfig, MarkPointConfig } from "./types";

defineOptions({ name: "YdChartBar" });

const { e, b } = useNamespace("yd-chart-bar");

// ====== Types ======
interface SeriesItem {
  name: string;
  data: number[];
}

interface BarData {
  x: number;
  y: number;
  width: number;
  height: number;
  value: number;
  label: string;
  labelY: number | undefined;
  labelColor: string | undefined;
}

interface PositionedSeries {
  name: string;
  bars: BarData[];
}

interface RacingFrame {
  time?: string;
  data: { label: string; value: number }[];
}

interface Props {
  categories?: string[];
  series?: SeriesItem[];
  data?: Array<{ label: string; value: number }>;
  height?: number;
  barRadius?: number;
  /** Bar width in pixels. Auto-computed from category spacing if not set */
  barWidth?: number;
  showGrid?: boolean;
  colors?: string[];
  showAxis?: boolean;
  /** 是否显示类目轴标签 */
  showLabel?: boolean;
  /** 类目轴标签位置 */
  labelPosition?: "top" | "inside";
  showTooltip?: boolean;
  emptyText?: string;
  animationDuration?: number;
  valueFormatter?: (v: number) => string;
  /** Stacked mode */
  stacked?: boolean;
  /** Show value label on each bar */
  showBarLabel?: boolean;
  /** Bar label position */
  barLabelPosition?: "top" | "inside";
  /** Enable dataZoom brush selection */
  dataZoom?: boolean;
  /** Mark lines across chart */
  markLines?: MarkLineConfig[];
  /** Mark points on data positions */
  markPoints?: MarkPointConfig[];
  /** Sampling mode for large data */
  sampling?: "lttb" | "minmax" | "none";
  /** Externally highlighted bar index */
  highlightedIndex?: number;
  /** Enable entrance animation */
  /** Whether entry animations are enabled */
  animated?: boolean;
  /** Bar racing dataset */
  racingData?: RacingFrame[];
  /** Interval between racing frames in ms */
  racingInterval?: number;
  /** Auto-play racing on mount */
  racingAutoPlay?: boolean;
}

// ====== Props ======
const props = withDefaults(defineProps<Props>(), {
  categories: () => [],
  series: () => [],
  data: () => [],
  height: 300,
  barRadius: 2,
  barWidth: undefined,
  showGrid: true,
  colors: () => getDefaultColors(4),
  showAxis: true,
  showLabel: true,
  labelPosition: "top",
  showTooltip: true,
  emptyText: t("common.noData"),
  animationDuration: 300,
  valueFormatter: undefined,
  stacked: false,
  showBarLabel: false,
  barLabelPosition: "top",
  dataZoom: false,
  markLines: undefined,
  markPoints: undefined,
  sampling: "none",
  highlightedIndex: undefined,
  animated: undefined,
  racingData: undefined,
  racingInterval: 500,
  racingAutoPlay: false,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const categories = computed<string[]>(() => props.categories ?? []);
const data = computed<Array<{ label: string; value: number }>>(() => props.data ?? []);
// `colors` / `series` 同样只被 `withDefaults` 兜住 undefined：显式 null 会一路传到
// `props.colors[i % props.colors.length]`（渲染期读 `.length`）抛 TypeError，
// 组件在挂载阶段就白屏，且错误栈指向 `computed` 内部，调用方很难定位到「少传一个数组」。
// 命名避开 `series`：模板 `v-for="(series, si) in positionedData"` 已占用该标识符。
const safeColors = computed<string[]>(() => props.colors ?? getDefaultColors(4));
// `series` 同样只兜 undefined：数组项为 null 时模板读 `series.name` 会抛 TypeError。
const safeSeries = computed<SeriesItem[]>(() => {
  const list = Array.isArray(props.series) ? props.series : [];
  return list.some((item) => !item) ? list.filter(Boolean) : list;
});

// 新名优先，deprecated 别名兜底，出厂默认 true
const _animated = computed(() => props.animated ?? true);

// ====== Refs ======
const containerRef = ref<HTMLDivElement | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);
const axisGroupRef = ref<SVGGElement | null>(null);
const gridGroupRef = ref<SVGGElement | null>(null);

// ====== Composables ======
// ⚠️ 传 getter 对象而不是裸值：裸值在 setup 期求值一次就固化，
// 父组件改 height / showAxis / colors 等 prop 后图表不会更新（实测全部静默失效）。
const chart = useChart(
  svgRef as Ref<SVGSVGElement | null>,
  ref(null) as Ref<HTMLDivElement | null>,
  {
    get height() {
      return props.height;
    },
    get showGrid() {
      return props.showGrid;
    },
    get showAxis() {
      return props.showAxis;
    },
    get showLabel() {
      return props.showLabel;
    },
    get labelPosition() {
      return props.labelPosition;
    },
    get showTooltip() {
      return props.showTooltip;
    },
    get emptyText() {
      return props.emptyText;
    },
    get colors() {
      return safeColors.value;
    },
    get animationDuration() {
      return props.animationDuration;
    },
  },
);

// ====== Data normalization ======
const normalizedData = computed(() => {
  if (safeSeries.value.length > 0) {
    return safeSeries.value.map((s) => ({
      name: s.name,
      values: s.data,
    }));
  }
  if (data.value.length > 0) {
    return [{ name: "", values: data.value.map((d) => d.value) }];
  }
  return [];
});

const cats = computed(() => {
  if (categories.value.length > 0) return categories.value;
  if (data.value.length > 0) return data.value.map((d) => d.label);
  return [];
});

const zoom = useDataZoom({
  totalCount: computed(() => cats.value.length),
});

const {
  width: chartWidth,
  height: chartHeight,
  viewWidth,
  viewHeight,
  chartLeft,
  chartTop,
  tooltipData,
  colors: chartColors,
} = chart;
const { tooltipVisible, tooltipStyle, showAt, handleMouseLeave } = useTooltipPosition(
  containerRef as Ref<HTMLElement | null>,
);

/**
 * ⚠️ `barRadius` 直接进 SVG `rx`：`NaN` / `Infinity` 实测渲染 `rx="NaN"`，
 * 负数渲染 `rx="-3"` —— 两者都是非法/无意义值，浏览器按 0 处理 ⇒ 圆角配置
 * **静默失效**。归一为「有限非负数」。
 */
const safeBarRadius = computed(() => {
  const v = props.barRadius;
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 2;
});

const sampledData = computed(() => {
  if (props.sampling === "none") return normalizedData.value;
  const totalPoints = normalizedData.value.reduce((acc, s) => acc + s.values.length, 0);
  if (totalPoints <= 1000) return normalizedData.value;

  const threshold = Math.floor(1000 / Math.max(normalizedData.value.length, 1));
  return normalizedData.value.map((s) => ({
    name: s.name,
    values:
      props.sampling === "minmax"
        ? sampleMinMax(s.values, threshold)
        : sampleLttb(s.values, threshold),
  }));
});

// ====== DataZoom filtered data ======
const zoomFilteredCats = computed(() => {
  if (!props.dataZoom || !zoom.isZoomed.value) return cats.value;
  return cats.value.slice(zoom.visibleRange.value.start, zoom.visibleRange.value.end);
});

const zoomFilteredData = computed(() => {
  if (!props.dataZoom || !zoom.isZoomed.value) return sampledData.value;
  return sampledData.value.map((s) => ({
    name: s.name,
    values: s.values.slice(zoom.visibleRange.value.start, zoom.visibleRange.value.end),
  }));
});

const highlightedIndexRef = computed(() => props.highlightedIndex);
// 索引空间是 `getBarIndex()`：分母取 `zoomFilteredData[0].values.length`，
// 所以数据替换与缩放都会改变下标含义，两者都必须清空游标。
const chartState = useChartState({
  highlightedIndex: highlightedIndexRef,
  items: zoomFilteredData,
});

const loaded = computed(() => {
  if (props.racingData && props.racingData.length > 0) return true;
  return (
    zoomFilteredCats.value.length > 0 &&
    zoomFilteredData.value.length > 0 &&
    (zoomFilteredData.value[0]?.values.length ?? 0) > 0
  );
});

// ====== Negative value detection ======
const hasNegative = computed(() => {
  if (!loaded.value) return false;
  return zoomFilteredData.value.some((s) => s.values.some((v) => v < 0));
});

// ====== Bar index helper for emphasis/select/blur ======
function getBarIndex(seriesIndex: number, barIndex: number): number {
  // Flatten: series 0 has N bars, series 1 has N bars, etc.
  const barsPerSeries = zoomFilteredData.value[0]?.values.length ?? 0;
  return seriesIndex * barsPerSeries + barIndex;
}

// ====== Bar Racing ======
const currentFrame = ref(0);
const isPlaying = ref(false);
let racingTimer: ReturnType<typeof setInterval> | null = null;

const totalFrames = computed(() => props.racingData?.length ?? 0);

const currentRacingTime = computed(() => {
  if (!props.racingData || props.racingData.length === 0) return "";
  const frame = props.racingData[currentFrame.value];
  return frame?.time ?? "";
});

const racingMaxValue = computed(() => {
  if (!props.racingData) return 0;
  // ⚠️ `value` 来自消费者的 `racingData`（类型是 `number`，`NaN` / `Infinity` 都合法）。
  // 不归一有两个静默后果：`Infinity` 直接把 max 抬成 `Infinity` ⇒ 全部正常条
  // `value / Infinity` 算 0 ⇒ **整张图只剩空气**；`NaN` 虽被 `>` 天然挡住，
  // 但它自己那条的宽度仍是 `NaN / max` ⇒ 渲染 `width="NaN"`（非法属性被浏览器丢弃）。
  let max = -Infinity;
  for (const frame of props.racingData) {
    for (const d of frame.data) {
      if (Number.isFinite(d.value) && d.value > max) max = d.value;
    }
  }
  return max === -Infinity ? 0 : max;
});

const racingBarHeight = computed(() => Math.min(28, (viewHeight.value - 40) / 10));

const racingOffsetTop = computed(() => {
  if (currentRacingTime.value) return 40;
  return 10;
});

const currentRacingBars = computed(() => {
  if (!props.racingData || props.racingData.length === 0) return [];
  const frame = props.racingData[currentFrame.value];
  if (!frame) return [];
  // 与 `racingMaxValue` 同一口径：非有限值归 0。只归一 max 不够 —— 坏值自己那条
  // 的 width 是 `Infinity / max` 或 `NaN / max`，会渲染成非法 SVG 属性。
  const sorted = frame.data
    .map((d) => ({ ...d, value: Number.isFinite(d.value) ? d.value : 0 }))
    .sort((a, b) => b.value - a.value);
  const maxBars = Math.floor(
    (viewHeight.value - racingOffsetTop.value - 10) / (racingBarHeight.value + 4),
  );
  return sorted.slice(0, maxBars);
});

function getRacingBarWidth(value: number, maxVal: number): number {
  if (maxVal <= 0) return 0;
  return (value / maxVal) * (viewWidth.value - 20);
}

function getRacingColor(label: string): string {
  const palette = safeColors.value;
  // Consistent color per label using simple hash
  let hash = 0;
  for (let i = 0; i < label.length; i++) {
    hash = label.charCodeAt(i) + ((hash << 5) - hash);
  }
  return palette[Math.abs(hash) % palette.length] || palette[0] || "#1890ff";
}

// ⚠️ `setInterval` 的延时会被浏览器钳到 0（≈4ms）。`racingInterval={0}` / 负数 / NaN
// 时每一 tick 都会重跑整条图表渲染管线（`positionedData` 起的 computed 链 + SVG 重绘），
// `racingAutoPlay` 下挂载即把 CPU 打满、页面卡死。下限取 16ms（一帧），与逐帧动画的
// 语义一致；非有限数回落默认值。同时兜住 `withDefaults` 管不到的显式 `null`。
const safeRacingInterval = computed(() => {
  const raw = props.racingInterval;
  return typeof raw === "number" && Number.isFinite(raw) ? Math.max(16, raw) : 500;
});

function startRacing() {
  if (racingTimer) return;
  isPlaying.value = true;
  racingTimer = setInterval(() => {
    if (currentFrame.value >= totalFrames.value - 1) {
      currentFrame.value = 0;
    } else {
      currentFrame.value++;
    }
  }, safeRacingInterval.value);
}

// `setInterval` 的延时只在创建时生效：运行中改 prop 不重建定时器就一直按旧值走，
// 新值静默不生效。仅在播放中才重建（未播放时下次 startRacing 自然读到新值）。
watch(safeRacingInterval, () => {
  if (!racingTimer) return;
  stopRacing();
  startRacing();
});

function stopRacing() {
  if (racingTimer) {
    clearInterval(racingTimer);
    racingTimer = null;
  }
  isPlaying.value = false;
}

function toggleRacing() {
  if (isPlaying.value) stopRacing();
  else startRacing();
}

function resetRacing() {
  stopRacing();
  currentFrame.value = 0;
}

function onRacingSlider(e: Event) {
  const target = e.target as HTMLInputElement;
  currentFrame.value = Number(target.value);
}

// Watch racingData to reset frame
watch(
  () => props.racingData,
  () => {
    resetRacing();
  },
);

// ====== Lifecycle ======
onMounted(() => {
  if (containerRef.value) chart.initResize(containerRef.value);
  if (props.racingAutoPlay && props.racingData && props.racingData.length > 1) {
    startRacing();
  }
});

onBeforeUnmount(() => {
  stopRacing();
  chart.destroy();
});

// ====== Positioned bar data (supports grouped, stacked, negative) ======
const positionedData = computed((): PositionedSeries[] => {
  if (!loaded.value) return [];
  const allValues = zoomFilteredData.value.flatMap((s) => s.values);
  const yScale = chart.createYScale([0, ...allValues]);
  const xScale = chart.createXScale(zoomFilteredCats.value);
  const bandwidth = "bandwidth" in xScale ? xScale.bandwidth : 0;
  const total = zoomFilteredData.value.length;

  // Width calculations differ for stacked vs grouped
  let perWidth: number;
  let offset: number;
  // `Math.min(props.barWidth, bandwidth)` 对 `NaN` 返回 `NaN` → 每根柱子宽度都是 `NaN`，
  // 整个数据系列静默消失（坐标轴、图例照常渲染，最容易误判成"没有数据"）。
  // `null` 走 `undefined` 之外的分支时会变成 0 宽，同样需要按缺省处理。
  if (typeof props.barWidth === "number" && Number.isFinite(props.barWidth) && props.barWidth > 0) {
    // User-specified bar width
    perWidth = Math.min(props.barWidth, bandwidth);
    if (props.stacked) {
      offset = (bandwidth - perWidth) / 2;
    } else {
      const totalGroupWidth = perWidth * total;
      if (totalGroupWidth > bandwidth) {
        perWidth = bandwidth / total;
        offset = 0;
      } else {
        offset = (bandwidth - totalGroupWidth) / 2;
      }
    }
  } else if (props.stacked) {
    // Stacked: bars occupy full group width
    const groupWidth = bandwidth * 0.7;
    perWidth = groupWidth;
    offset = (bandwidth - groupWidth) / 2;
  } else {
    // Grouped: divide group width among series
    const groupWidth = bandwidth * 0.8;
    perWidth = groupWidth / total;
    offset = (bandwidth - groupWidth) / 2;
  }

  return zoomFilteredData.value.map((series, si) => ({
    name: series.name,
    bars: series.values.map((v, i) => {
      const cat = zoomFilteredCats.value[i] || "";
      const x =
        "bandwidth" in xScale
          ? props.stacked
            ? xScale.map(cat) + offset
            : xScale.map(cat) + offset + perWidth * si
          : 0;

      let y: number, h: number;
      if (props.stacked) {
        // Compute cumulative base from previous series
        let stackBase = 0;
        for (let s = 0; s < si; s++) {
          const prevSeries = zoomFilteredData.value[s];
          stackBase += prevSeries ? prevSeries.values[i] || 0 : 0;
        }
        const stackTop = stackBase + v;
        y = v >= 0 ? yScale.map(stackTop) : yScale.map(stackBase);
        h = Math.abs(yScale.map(stackBase) - yScale.map(stackTop));
      } else {
        y = yScale.map(Math.max(0, v));
        h = Math.abs(yScale.map(v) - yScale.map(0));
      }

      // Bar value label positioning
      let labelY: number | undefined;
      let labelColor: string | undefined;
      if (props.showBarLabel) {
        if (props.barLabelPosition === "top") {
          labelY = v >= 0 ? y - 4 : y + h + 14;
        } else {
          // inside
          labelY = y + h / 2 + 4;
          labelColor = "#fff";
        }
      }

      return {
        x,
        y,
        width: Math.max(0, perWidth - 1),
        height: Math.max(0, h),
        value: v,
        label: zoomFilteredCats.value[i] || "",
        labelY,
        labelColor,
      };
    }),
  }));
});

// ====== Zero baseline Y position ======
const zeroY = computed(() => {
  if (!loaded.value) return 0;
  const yScale = chart.createYScale([0, ...zoomFilteredData.value.flatMap((s) => s.values)]);
  return yScale.map(0);
});

// ====== Mark line Y positions ======
const markLineYPositions = computed(() => {
  if (!props.markLines || props.markLines.length === 0 || !loaded.value) return [];
  const allValues = zoomFilteredData.value.flatMap((s) => s.values);
  const yScale = chart.createYScale([0, ...allValues]);
  return props.markLines.map((ml) => yScale.map(ml.value));
});

// ====== Mark point positions ======
const markPointPositions = computed(() => {
  if (!props.markPoints || props.markPoints.length === 0 || !loaded.value)
    return [] as Array<{ x: number; y: number }>;
  const allValues = zoomFilteredData.value.flatMap((s) => s.values);
  const yScale = chart.createYScale([0, ...allValues]);
  const xScale = chart.createXScale(zoomFilteredCats.value);
  const bandwidth = "bandwidth" in xScale ? xScale.bandwidth : 0;
  const positions: Array<{ x: number; y: number }> = [];
  for (const mp of props.markPoints) {
    const di = mp.dataIndex;
    if (di < 0 || di >= zoomFilteredCats.value.length) {
      positions.push({ x: 0, y: 0 });
      continue;
    }
    const cat = zoomFilteredCats.value[di] || "";
    const x = ("bandwidth" in xScale ? xScale.map(cat) : 0) + bandwidth / 2;
    const firstSeriesValue = zoomFilteredData.value[0]?.values[di];
    const y = firstSeriesValue !== undefined ? yScale.map(firstSeriesValue) : 0;
    positions.push({ x, y });
  }
  return positions;
});

// ====== Value formatting ======
function formatValue(v: number) {
  if (props.valueFormatter) return props.valueFormatter(v);
  return formatChartValue(v);
}

// ====== Grid rendering ======
function renderGrid() {
  if (!gridGroupRef.value) return;
  gridGroupRef.value.innerHTML = "";

  if (!loaded.value || !props.showGrid) return;

  const yScale = chart.createYScale([0, ...zoomFilteredData.value.flatMap((s) => s.values)]);
  const ticks = yScale.ticks(5);
  const gridColor = getChartGridColor();

  ticks.forEach((t) => {
    const y = yScale.map(t);
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", "0");
    line.setAttribute("y1", String(y));
    line.setAttribute("x2", String(viewWidth.value));
    line.setAttribute("y2", String(y));
    line.setAttribute("stroke", gridColor);
    line.setAttribute("stroke-width", "1");
    gridGroupRef.value!.appendChild(line);
  });
}

// ====== Axis rendering ======
function renderAxes() {
  if (!axisGroupRef.value) return;
  axisGroupRef.value.innerHTML = "";

  if (!loaded.value) return;

  const yScale = chart.createYScale([0, ...zoomFilteredData.value.flatMap((s) => s.values)]);
  const xScale = chart.createXScale(zoomFilteredCats.value);
  chart.drawAxis(
    axisGroupRef.value as unknown as SVGSVGElement,
    xScale,
    yScale,
    zoomFilteredCats.value,
  );
}

// ====== Tooltip handling ======
function handleBarEnter(e: MouseEvent, series: PositionedSeries, bi: number, si: number) {
  // emphasis/select/blur
  chartState.handleHover(getBarIndex(si, bi));

  if (!props.showTooltip) return;

  const bar = series.bars[bi];
  if (!bar) return;

  chart.showTooltip({
    title: bar.label,
    items: zoomFilteredData.value.map((s, sIdx) => ({
      label: s.name || bar.label,
      value: formatValue(s.values[bi] ?? 0),
      color: safeColors.value[sIdx % safeColors.value.length] || "#1890ff",
    })),
    x: e.clientX,
    y: e.clientY,
  });
  showAt(e);
}

/**
 * 离开柱子：既复位 emphasis 状态，也要收起 tooltip。
 *
 * ⚠️ 原先只调 `chartState.handleLeave()`（只复位 hover 高亮），tooltip 的
 * `tooltipVisible` 无人复位 ⇒ 一旦显示就永久停留。同级图表（line/pie/donut/
 * funnel/heatmap/tree）的 mouseleave 都走 `useTooltipPosition().handleMouseLeave`。
 */
function handleBarLeave() {
  chartState.handleLeave();
  handleMouseLeave();
}

// ====== DataZoom event handlers ======
function onZoomMouseDown(e: MouseEvent) {
  const svgEl = svgRef.value;
  if (!svgEl) return;
  const rect = svgEl.getBoundingClientRect();
  const offsetX = e.clientX - rect.left - chartLeft.value;
  zoom.brushStart(offsetX);
}

function onZoomMouseMove(e: MouseEvent) {
  const svgEl = svgRef.value;
  if (!svgEl) return;
  const rect = svgEl.getBoundingClientRect();
  const offsetX = e.clientX - rect.left - chartLeft.value;
  zoom.brushMove(offsetX);
}

function onZoomMouseUp() {
  zoom.brushEnd(viewWidth.value);
}

// ====== Watchers ======
watch(
  [
    () => data.value,
    () => props.series,
    () => categories.value,
    () => chart.viewWidth.value,
    () => chart.viewHeight.value,
    () => props.stacked,
    () => props.showGrid,
    // 轴/标签的显隐与位置由 drawAxis 在重绘时读取，不重绘就永远停在挂载时的配置
    () => props.showAxis,
    () => props.showLabel,
    () => props.labelPosition,
    () => zoom.visibleRange.value,
  ],
  async () => {
    await nextTick();
    renderAxes();
    renderGrid();
  },
  { immediate: true },
);
</script>
