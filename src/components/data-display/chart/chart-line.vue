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
        <g ref="axisGroupRef" />

        <!-- Series paths -->
        <g v-for="(series, si) in positionedData" :key="series.name">
          <!-- Step path -->
          <path
            v-if="step"
            :d="stepPath(series.points)"
            :stroke="chartColors[si % chartColors.length]"
            fill="none"
            :stroke-width="safeLineWidth"
            :stroke-dasharray="dashArray"
            stroke-linejoin="round"
            stroke-linecap="round"
            :class="e('path')"
            :ref="(el) => setPathRef(el, si)"
            @mouseenter="(e) => handleSeriesHover(e, series, si)"
            @mousemove="(e) => handleSeriesMove(e, series, si)"
            @mouseleave="handleMouseLeave"
          />
          <!-- Smooth path -->
          <path
            v-else-if="smooth"
            :d="smoothPath(series.points, si)"
            :stroke="chartColors[si % chartColors.length]"
            fill="none"
            :stroke-width="safeLineWidth"
            :stroke-dasharray="dashArray"
            stroke-linejoin="round"
            stroke-linecap="round"
            :class="e('path')"
            :ref="(el) => setPathRef(el, si)"
            @mouseenter="(e) => handleSeriesHover(e, series, si)"
            @mousemove="(e) => handleSeriesMove(e, series, si)"
            @mouseleave="handleMouseLeave"
          />
          <!-- Linear path -->
          <path
            v-else
            :d="linePath(series.points)"
            :stroke="chartColors[si % chartColors.length]"
            fill="none"
            :stroke-width="safeLineWidth"
            :stroke-dasharray="dashArray"
            stroke-linejoin="round"
            stroke-linecap="round"
            :class="e('path')"
            :ref="(el) => setPathRef(el, si)"
            @mouseenter="(e) => handleSeriesHover(e, series, si)"
            @mousemove="(e) => handleSeriesMove(e, series, si)"
            @mouseleave="handleMouseLeave"
          />

          <!-- Data points -->
          <g v-for="(pt, pi) in series.points" :key="pi">
            <circle
              v-if="showPoint || highlightedPointIndex === pi"
              :cx="pt.cx"
              :cy="pt.cy"
              :r="highlightedPointIndex === pi ? 6 : 3"
              :fill="chartColors[si % chartColors.length]"
              :stroke="'var(--yd-color-bg, #fff)'"
              :stroke-width="highlightedPointIndex === pi ? 2.5 : 1.5"
              :class="e('point')"
              :style="{
                animation: _animated ? `yd-chart-point-enter 0.3s ease-out both` : 'none',
                animationDelay: _animated ? `${pi * 30}ms` : '0s',
              }"
            />
          </g>
        </g>

        <!-- Area fill -->
        <g v-if="area">
          <path
            v-for="(series, si) in positionedData"
            :key="'area-' + si"
            :d="areaPath(series.points, si)"
            :fill="`url(#grad-${uid}-${si})`"
            opacity="0.15"
          />
          <defs>
            <linearGradient
              v-for="(_series, si) in positionedData"
              :key="'grad-def-' + si"
              :id="`grad-${uid}-${si}`"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0%"
                :stop-color="chartColors[si % chartColors.length]"
                stop-opacity="0.3"
              />
              <stop
                offset="100%"
                :stop-color="chartColors[si % chartColors.length]"
                stop-opacity="0"
              />
            </linearGradient>
          </defs>
        </g>

        <!-- markLines -->
        <template v-if="markLines && markLines.length > 0">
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
              :x="4"
              :y="(markLineYPositions[mli] ?? 0) - 4"
              text-anchor="start"
              :font-size="10"
              :fill="ml.color || getChartErrorColor()"
            >
              {{ ml.label || String(ml.value) }}
            </text>
          </g>
        </template>

        <!-- markPoints -->
        <template v-if="markPoints && markPoints.length > 0">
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

        <!-- dataZoom overlay -->
        <rect
          v-if="dataZoom"
          :x="0"
          :y="0"
          :width="viewWidth"
          :height="viewHeight"
          fill="transparent"
          :class="e('zoom-overlay')"
          @mousedown="onZoomMouseDown"
          @mousemove="onZoomMouseMove"
          @mouseup="onZoomMouseUp"
        />
        <!-- drag selection rect -->
        <rect
          v-if="dataZoom && zoom.getDragRect()"
          :x="zoom.getDragRect()?.x"
          :y="0"
          :width="zoom.getDragRect()?.width"
          :height="viewHeight"
          :fill="resolvedZoomFill"
          :stroke="resolvedZoomStroke"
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

    <!-- Tooltip -->
    <div v-if="tooltipVisible" :class="e('tooltip')" :style="tooltipStyle">
      <div :class="e('tooltip-title')">{{ tooltipData?.title }}</div>
      <div v-for="(item, i) in tooltipData?.items" :key="i" :class="e('tooltip-item')">
        <span :class="e('tooltip-dot')" :style="{ background: item.color }" />
        <span>{{ item.label }}: <strong>{{ item.value }}</strong></span>
      </div>
    </div>

    <!-- Empty state -->
    <div v-if="!dataLoaded" :class="e('empty')">
      <slot name="empty">
        <YdEmpty :description="emptyText" size="small" />
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./chart-line.css";
import {
  ref,
  shallowRef,
  computed,
  onMounted,
  onBeforeUnmount,
  watch,
  nextTick,
  useId,
  type Ref,
} from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
import {
  useChart,
  useTooltipPosition,
  getDefaultColors,
  getChartErrorColor,
  getChartPrimaryAlpha,
  formatChartValue,
} from "./composables/use-chart";
import { useDataZoom } from "./composables/use-data-zoom";
import { sampleMinMax, sampleLttb } from "./composables/chart-sampling";
import YdEmpty from "../empty/empty.vue";
import type { MarkLineConfig, MarkPointConfig } from "./types";

defineOptions({ name: "YdChartLine" });

const { e, b } = useNamespace("yd-chart-line");

interface SeriesItem {
  name: string;
  data: number[];
}

interface Props {
  categories?: string[];
  series?: SeriesItem[];
  data?: Array<{ label: string; value: number }>;
  height?: number;
  lineWidth?: number;
  smooth?: boolean;
  showPoint?: boolean;
  area?: boolean;
  showGrid?: boolean;
  colors?: string[];
  showTooltip?: boolean;
  emptyText?: string;
  valueFormatter?: (v: number) => string;
  /** Step line mode (overrides smooth) */
  step?: boolean;
  /** Enable dataZoom brush selection */
  dataZoom?: boolean;
  /** Mark lines across chart */
  markLines?: MarkLineConfig[];
  /** Mark points on data positions */
  markPoints?: MarkPointConfig[];
  /** Sampling mode for large data */
  sampling?: "lttb" | "minmax" | "none";
  /** Highlighted point index */
  highlightedPointIndex?: number;
  /** Enable entrance animation */
  /** Whether entry animations are enabled */
  animated?: boolean;
  /** Broken line effect - dashed/stroked line segments.
   * - `false` (default): solid line
   * - `true`: use default dash pattern ("5,3")
   * - `string`: custom SVG stroke-dasharray (e.g., "8,4,2,4") */
  dashed?: boolean | string;
}

const props = withDefaults(defineProps<Props>(), {
  categories: () => [],
  series: () => [],
  data: () => [],
  height: 300,
  lineWidth: 2,
  smooth: false,
  showPoint: false,
  area: false,
  showGrid: true,
  colors: () => getDefaultColors(5),
  showTooltip: true,
  emptyText: t("common.noData"),
  valueFormatter: undefined,
  step: false,
  dataZoom: false,
  markLines: undefined,
  markPoints: undefined,
  sampling: "none",
  highlightedPointIndex: undefined,
  animated: undefined,
  dashed: false,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const categories = computed<string[]>(() => props.categories ?? []);
const series = computed<SeriesItem[]>(() => {
  const list = Array.isArray(props.series) ? props.series : [];
  return list.some((item) => !item) ? list.filter(Boolean) : list;
});
const data = computed<Array<{ label: string; value: number }>>(() => props.data ?? []);
// `colors` 只被 `withDefaults` 兜住 undefined：显式 null 会传到
// `props.colors[i % props.colors.length]`（渲染期读 `.length`）抛 TypeError，挂载即白屏。
const colors = computed<string[]>(() => props.colors ?? getDefaultColors(5));

// 新名优先，deprecated 别名兜底，出厂默认 true
const _animated = computed(() => props.animated ?? true);

const containerRef = ref<HTMLDivElement | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);
const axisGroupRef = ref<SVGGElement | null>(null);

// Path refs for stroke-dashoffset animation
const pathRefs = shallowRef<Map<number, SVGPathElement>>(new Map());
function setPathRef(el: unknown, si: number) {
  if (el instanceof SVGPathElement) {
    pathRefs.value.set(si, el);
  }
}

// ⚠️ 传 getter 对象而不是裸值：裸值在 setup 期求值一次就固化，prop 后续变化静默失效。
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
    get showTooltip() {
      return props.showTooltip;
    },
    get emptyText() {
      return props.emptyText;
    },
    get colors() {
      return colors.value;
    },
  },
);

const {
  width: chartWidth,
  height: chartHeight,
  viewWidth,
  viewHeight,
  chartLeft,
  chartTop,
  tooltipData,
  dataLoaded,
  colors: chartColors,
} = chart;
const { tooltipVisible, tooltipStyle, handleMouseLeave, showAt } = useTooltipPosition(
  containerRef as Ref<HTMLElement | null>,
);

/**
 * ⚠️ `lineWidth` 直接进 SVG `stroke-width`：`NaN` / `Infinity` 实测渲染
 * `stroke-width="NaN"` —— 非法值被忽略，折线退回默认 1px 描边，消费者的线宽
 * 配置**静默失效**。归一为「有限正数」。
 */
const safeLineWidth = computed(() => {
  const v = props.lineWidth;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 2;
});

// ====== Data normalization ======
const normalizedData = computed(() => {
  if (series.value.length > 0) {
    return series.value.map((s) => ({
      name: s.name,
      points: s.data.map((v, i) => ({
        value: v,
        label: categories.value[i] || String(i),
        cx: 0,
        cy: 0,
      })),
    }));
  }
  if (data.value.length > 0) {
    return [
      {
        name: "",
        points: data.value.map((d) => ({
          value: d.value,
          label: d.label,
          cx: 0,
          cy: 0,
        })),
      },
    ];
  }
  return [];
});

const cats = computed(() => {
  if (categories.value.length > 0) return categories.value;
  if (normalizedData.value.length > 0 && (normalizedData.value[0]?.points.length ?? 0) > 0)
    return normalizedData.value[0]!.points.map((p) => p.label);
  return [];
});

// ====== DataZoom ======
const zoom = useDataZoom({
  totalCount: computed(() => cats.value.length),
});

const uid = ref(useId());

// ====== Theme-resolved colors (computed to avoid repeated hex parsing) ======
const resolvedZoomFill = computed(() => getChartPrimaryAlpha(0.15));
const resolvedZoomStroke = computed(() => getChartPrimaryAlpha(0.5));

// ====== Dashed / broken line style ======
const dashArray = computed(() => {
  if (props.dashed === false) return "";
  if (typeof props.dashed === "string") return props.dashed;
  return "5,3";
});

// ====== Apply sampling then dataZoom ======
const sampledData = computed(() => {
  if (props.sampling === "none") return normalizedData.value;
  const totalPoints = normalizedData.value.reduce((acc, s) => acc + s.points.length, 0);
  if (totalPoints <= 1000) return normalizedData.value;

  const threshold = Math.floor(1000 / Math.max(normalizedData.value.length, 1));
  return normalizedData.value.map((s) => {
    const sampledValues =
      props.sampling === "minmax"
        ? sampleMinMax(
            s.points.map((p) => p.value),
            threshold,
          )
        : sampleLttb(
            s.points.map((p) => p.value),
            threshold,
          );
    return {
      name: s.name,
      points: sampledValues.map((v, i) => ({
        value: v,
        label: s.points[i * Math.floor(s.points.length / sampledValues.length)]?.label || String(i),
        cx: 0,
        cy: 0,
      })),
    };
  });
});

const zoomFilteredData = computed(() => {
  if (!props.dataZoom || !zoom.isZoomed.value) return sampledData.value;
  return sampledData.value.map((s) => ({
    name: s.name,
    points: s.points.slice(zoom.visibleRange.value.start, zoom.visibleRange.value.end),
  }));
});

const zoomFilteredCats = computed(() => {
  if (!props.dataZoom || !zoom.isZoomed.value) return cats.value;
  return cats.value.slice(zoom.visibleRange.value.start, zoom.visibleRange.value.end);
});

// ====== Positioned data ======
const positionedData = computed(() => {
  const localCats = zoomFilteredCats.value;
  const cData = zoomFilteredData.value;
  if (cData.length === 0 || cData[0]?.points.length === 0) return [];
  if (localCats.length === 0) return [];
  const yScale = chart.createYScale([0, ...cData.flatMap((s) => s.points.map((p) => p.value))]);
  const xScale = chart.createXScale(localCats);
  const bandwidth = "bandwidth" in xScale ? xScale.bandwidth : 0;
  const totalSeries = cData.length;
  const groupWidth = bandwidth * 0.7;
  const perWidth = groupWidth / (totalSeries || 1);
  const offset = (bandwidth - groupWidth) / 2;
  return cData.map((series, si) => ({
    name: series.name,
    points: series.points.map((p, i) => {
      const x =
        "bandwidth" in xScale ? xScale.map(p.label) + offset + perWidth * si + perWidth / 2 : 0;
      return { ...p, cx: x, cy: yScale.map(p.value) };
    }),
  }));
});

// ====== Path functions ======
function linePath(points: Array<{ cx: number; cy: number }>) {
  if (points.length === 0) return "";
  return points.map((p, i) => `${i === 0 ? "M" : "L"}${p.cx},${p.cy}`).join(" ");
}

function smoothPath(points: Array<{ cx: number; cy: number }>, _si: number) {
  if (points.length < 2) return linePath(points);
  let d = `M${points[0]!.cx},${points[0]!.cy}`;
  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1]!;
    const p1 = points[i]!;
    const cpx = (p0.cx + p1.cx) / 2;
    d += ` C${cpx},${p0.cy} ${cpx},${p1.cy} ${p1.cx},${p1.cy}`;
  }
  return d;
}

/** Step path: horizontal then vertical segments */
function stepPath(points: Array<{ cx: number; cy: number }>) {
  if (points.length === 0) return "";
  if (points.length === 1) return `M${points[0]!.cx},${points[0]!.cy}`;
  let d = `M${points[0]!.cx},${points[0]!.cy}`;
  for (let i = 1; i < points.length; i++) {
    const p0 = points[i - 1]!;
    const p1 = points[i]!;
    d += ` L${p1.cx},${p0.cy} L${p1.cx},${p1.cy}`;
  }
  return d;
}

function areaPath(points: Array<{ cx: number; cy: number }>, si: number) {
  if (points.length === 0) return "";
  const yScale = chart.createYScale([
    0,
    ...zoomFilteredData.value.flatMap((s) => s.points.map((p) => p.value)),
  ]);
  const baseY = yScale.map(0);
  const top = props.step
    ? stepPath(points)
    : props.smooth
      ? smoothPath(points, si)
      : linePath(points);
  if (!top) return "";
  const bottom = points
    .map((p) => `L${p.cx},${baseY}`)
    .reverse()
    .join(" ");
  return `${top} ${bottom} Z`;
}

function formatValue(v: number) {
  if (props.valueFormatter) return props.valueFormatter(v);
  return formatChartValue(v);
}

// ====== Mark line Y positions ======
const markLineYPositions = computed(() => {
  if (!props.markLines || props.markLines.length === 0) return [];
  const cData = zoomFilteredData.value;
  if (cData.length === 0 || cData[0]?.points.length === 0) return [];
  const yScale = chart.createYScale([0, ...cData.flatMap((s) => s.points.map((p) => p.value))]);
  return props.markLines.map((ml) => yScale.map(ml.value));
});

// ====== Mark point positions ======
const markPointPositions = computed(() => {
  if (!props.markPoints || props.markPoints.length === 0)
    return [] as Array<{ x: number; y: number }>;
  const cData = positionedData.value;
  if (cData.length === 0) return [] as Array<{ x: number; y: number }>;
  const positions: Array<{ x: number; y: number }> = [];
  for (const mp of props.markPoints) {
    const di = mp.dataIndex;
    const firstSeries = cData[0];
    if (!firstSeries || di < 0 || di >= firstSeries.points.length) {
      positions.push({ x: 0, y: 0 });
      continue;
    }
    const pt = firstSeries.points[di]!;
    positions.push({ x: pt.cx, y: pt.cy });
  }
  return positions;
});

// ====== Axis rendering ======
function renderAxes() {
  if (!axisGroupRef.value) return;
  axisGroupRef.value.innerHTML = "";
  const localCats = zoomFilteredCats.value;
  if (localCats.length === 0) return;
  const yScale = chart.createYScale([
    0,
    ...zoomFilteredData.value.flatMap((s) => s.points.map((p) => p.value)),
  ]);
  const xScale = chart.createXScale(localCats);
  const svgEl = axisGroupRef.value as unknown as SVGSVGElement;
  // 网格线单独绘制（drawAxis 不再代画，避免与调用方自己的 renderGrid 重合一遍）
  if (props.showGrid) chart.drawGrid(svgEl, yScale);
  chart.drawAxis(svgEl, xScale, yScale, localCats);
}

// ====== Tooltip handling ======
function handleSeriesHover(e: MouseEvent, series: SeriesData, si: number) {
  if (!props.showTooltip) return;
  showTooltipWithData(e, series, si);
}

function handleSeriesMove(e: MouseEvent, series: SeriesData, si: number) {
  if (!props.showTooltip || !tooltipVisible.value) return;
  // Find nearest point
  const containerRect = containerRef.value?.getBoundingClientRect();
  if (!containerRect) return;
  const mouseX = e.clientX - containerRect.left - chartLeft.value;
  let nearestPt: PointData | null = null;
  let nearestIdx = 0;
  let nearestDx = Infinity;
  for (let i = 0; i < series.points.length; i++) {
    const pt = series.points[i]!;
    const dx = Math.abs(pt.cx - mouseX);
    if (dx < nearestDx) {
      nearestDx = dx;
      nearestPt = pt;
      nearestIdx = i;
    }
  }
  if (nearestPt && nearestDx < 50) {
    showTooltipWithData(e, series, nearestIdx);
  }
}

function showTooltipWithData(e: MouseEvent, _series: SeriesData, ptIdx: number) {
  if (!zoomFilteredData.value[0]?.points[ptIdx]) return;
  const catLabel = zoomFilteredData.value[0].points[ptIdx].label;
  chart.showTooltip({
    title: catLabel,
    items: zoomFilteredData.value.map((s, si) => ({
      label: s.name || catLabel,
      value: formatValue(s.points[ptIdx]?.value ?? 0),
      color: colors.value[si % colors.value.length] ?? "#1890ff",
    })),
    x: e.clientX,
    y: e.clientY,
  });
  showAt(e);
}

// ====== Path animation via stroke-dashoffset ======
function animatePaths() {
  if (!_animated.value) return;
  pathRefs.value.forEach((pathEl) => {
    chart.animatePath(pathEl, _animated.value ? undefined : 0);
  });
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
    () => series.value,
    () => categories.value,
    () => chart.viewWidth.value,
    () => chart.viewHeight.value,
    () => zoom.visibleRange.value,
  ],
  async () => {
    await nextTick();
    renderAxes();
    chart.dataLoaded.value =
      zoomFilteredData.value.length > 0 && (zoomFilteredData.value[0]?.points.length ?? 0) > 0;
    nextTick(() => animatePaths());
  },
  { immediate: true },
);

onMounted(() => {
  if (containerRef.value) chart.initResize(containerRef.value);
});

onBeforeUnmount(() => {
  chart.destroy();
});

// ====== Type aliases for template ======
interface PointData {
  value: number;
  label: string;
  cx: number;
  cy: number;
}

interface SeriesData {
  name: string;
  points: PointData[];
}
</script>
