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
      <g :transform="`translate(${padding[3]}, ${padding[0]})`">
        <!-- Y轴标签 -->
        <text
          v-for="(row, ri) in rowNames"
          :key="'yl-' + ri"
          :x="-8"
          :y="rowCenter(ri)"
          text-anchor="end"
          dominant-baseline="central"
          font-size="11"
          :fill="getChartTextColor()"
        >
          {{ row }}
        </text>
        <!-- X轴标签 -->
        <text
          v-for="(col, ci) in columnNames"
          :key="'xl-' + ci"
          :x="colCenter(ci)"
          :y="heatChartHeight + 14"
          text-anchor="middle"
          font-size="11"
          :fill="getChartTextColor()"
        >
          {{ col }}
        </text>
        <!-- 热力格 -->
        <rect
          v-for="(cell, ci) in heatCells"
          :key="ci"
          :x="cell.x"
          :y="cell.y"
          :width="cell.w"
          :height="cell.h"
          :fill="cell.color"
          :rx="2"
          :style="{ '--i': ci }"
          :class="[
            'yd-chart-heatmap__cell',
            highlightedIndex !== undefined && ci !== highlightedIndex
              ? 'yd-chart-heatmap__cell--dimmed'
              : '',
            highlightedIndex !== undefined && ci === highlightedIndex
              ? 'yd-chart-heatmap__cell--highlighted'
              : '',
          ]"
          @mouseenter="(e) => handleCellHover(e, cell)"
          @mousemove="handleMouseMove"
          @mouseleave="handleMouseLeave"
        />
      </g>
      <!-- visualMap 渐变色条 -->
      <g
        v-if="showVisualMap"
        :transform="`translate(${chartWidth - vmWidth - padding[1] + 10}, ${padding[0]})`"
      >
        <defs>
          <linearGradient :id="`${uid}-vm-grad`" x1="0" y1="1" x2="0" y2="0">
            <stop
              v-for="(stop, si) in vmStops"
              :key="si"
              :offset="stop.offset"
              :stop-color="stop.color"
            />
          </linearGradient>
        </defs>
        <rect :width="vmWidth" :height="vmHeight" :fill="`url(#${uid}-vm-grad)`" rx="2" />
        <text
          v-for="(tick, ti) in vmTicks"
          :key="ti"
          :x="vmWidth + 4"
          :y="vmHeight - tick.ratio * vmHeight"
          font-size="10"
          :fill="getChartTextColor()"
          dominant-baseline="central"
        >
          {{ tick.label }}
        </text>
      </g>
    </svg>
    <div v-if="tooltipVisible" :class="e('tooltip')" :style="tooltipStyle">
      <div :class="e('tooltip-title')">{{ tooltipData?.title }}</div>
      <div :class="e('tooltip-value')">{{ tooltipData?.items?.[0]?.value }}</div>
    </div>
    <div v-if="!hasData" :class="e('empty')">
      <slot name="empty">
        <YdEmpty :description="emptyText" size="small" />
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./chart-heatmap.css";
import { ref, computed, onMounted, onBeforeUnmount, type Ref } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { generateId } from "../../../utils/core";
import { t } from "../../../locales";
import {
  useChart,
  useTooltipPosition,
  getChartTextColor,
  getHeatmapColors,
  getDivergingColors,
} from "./composables/use-chart";
import YdEmpty from "../empty/empty.vue";

defineOptions({ name: "YdChartHeatmap" });

const { e, b } = useNamespace("yd-chart-heatmap");

const uid = generateId("hm");

interface HeatDataRow {
  name: string;
  data: number[];
}

interface Props {
  columns?: string[];
  rows?: HeatDataRow[];
  data?: Array<{ x: string; y: string; value: number }>;
  height?: number;
  colors?: string[];
  showTooltip?: boolean;
  emptyText?: string;
  /** 是否显示 visualMap 渐变色条 */
  showVisualMap?: boolean;
  /** 色阶模式 */
  colorScale?: "sequential" | "diverging" | "custom";
  /** 自定义调色板 (colorScale='custom' 时使用) */
  customColors?: string[];
  /** 高亮单元格索引 */
  highlightedIndex?: number;
}

const props = withDefaults(defineProps<Props>(), {
  columns: () => [],
  rows: () => [],
  data: () => [],
  height: 350,
  colors: () => getHeatmapColors(),
  showTooltip: true,
  emptyText: t("common.noData"),
  showVisualMap: false,
  colorScale: "sequential",
  customColors: undefined,
  highlightedIndex: undefined,
});

const containerRef = ref<HTMLDivElement | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);

const chart = useChart(svgRef, ref(null) as Ref<HTMLDivElement | null>, {
  height: props.height,
  showTooltip: props.showTooltip,
  emptyText: props.emptyText,
  colors: props.colors,
});

const { width: chartWidth, height: chartHeight, tooltipData } = chart;
const { tooltipVisible, tooltipStyle, showAt, handleMouseMove, handleMouseLeave } =
  useTooltipPosition(containerRef as Ref<HTMLElement | null>);

const padding: [number, number, number, number] = [20, 20, 40, 60];
const vmWidth = 12;
const vmHeight = 100;

const heatChartWidth = computed(() => Math.max(chart.width.value - padding[1] - padding[3], 10));
const heatChartHeight = computed(() => Math.max(chart.height.value - padding[0] - padding[2], 10));

const hasData = computed(
  () => (props.rows.length > 0 || props.data.length > 0) && props.columns.length > 0,
);

const heatRows = computed(() => {
  if (props.rows.length > 0) return props.rows;
  if (props.data.length > 0) {
    const grouped = new Map<string, Map<string, number>>();
    props.data.forEach((d) => {
      if (!grouped.has(d.y)) grouped.set(d.y, new Map());
      grouped.get(d.y)!.set(d.x, d.value);
    });
    return Array.from(grouped.entries()).map(([name, vals]) => ({
      name,
      data: props.columns.map((c) => vals.get(c) ?? 0),
    }));
  }
  return [];
});

const columnNames = computed(() => props.columns);
const rowNames = computed(() => heatRows.value.map((r) => r.name));

const cellW = computed(() => heatChartWidth.value / Math.max(columnNames.value.length, 1));
const cellH = computed(() => heatChartHeight.value / Math.max(rowNames.value.length, 1));

const allValues = computed(() => heatRows.value.flatMap((r) => r.data).filter((v) => v > 0));
const minVal = computed(() => Math.min(...allValues.value, 0));
const maxVal = computed(() => Math.max(...allValues.value, 1));

/** Diverging palette: blue -> white -> red */
const DIVERGING_COLORS = getDivergingColors();

function interpolateColor(c1: string, c2: string, t: number): string {
  // 支持 `#abc` 3 位简写（展开为 `#aabbcc`）与 `#aabbcc` 6 位；非法输入回 0。
  // ⚠️ 只按 6 位切分会把 `#fee` 解析成 [254, 14, NaN]，插值后产出 `#f000NaN` 这种
  //    非法色值（同族：`#000`/`#fff` 会产出 `#ff0fNaN`）。3 位简写是合法 CSS，
  //    必须与 6 位等价处理。
  const parse = (c: string): [number, number, number] => {
    let hex = c.trim().replace(/^#/, "");
    if (hex.length === 3) hex = hex.replace(/./g, (ch) => ch + ch);
    const channel = (start: number): number => {
      const v = parseInt(hex.slice(start, start + 2), 16);
      return Number.isNaN(v) ? 0 : v;
    };
    return [channel(0), channel(2), channel(4)];
  };
  const [r1, g1, b1] = parse(c1);
  const [r2, g2, b2] = parse(c2);
  const lerp = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `#${[lerp(r1, r2), lerp(g1, g2), lerp(b1, b2)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Interpolate across a full palette array (multi-stop) */
function interpolatePalette(palette: string[], ratio: number): string {
  if (palette.length === 0) return "#ffffff";
  if (palette.length === 1) return palette[0] ?? "#ffffff";
  const clampedRatio = Math.max(0, Math.min(1, ratio));
  const idx = Math.min(Math.floor(clampedRatio * (palette.length - 1)), palette.length - 2);
  const localRatio = clampedRatio * (palette.length - 1) - idx;
  return interpolateColor(palette[idx] ?? "#ffffff", palette[idx + 1] ?? "#ffffff", localRatio);
}

function colorScaleSequential(value: number): string {
  if (maxVal.value === minVal.value) return props.colors[0] ?? "#1890ff";
  const ratio = (value - minVal.value) / (maxVal.value - minVal.value);
  return interpolatePalette(props.colors, ratio);
}

function colorScaleDiverging(value: number): string {
  const mid = (maxVal.value + minVal.value) / 2;
  const halfRange = (maxVal.value - minVal.value) / 2 || 1;
  const ratio = (value - mid) / halfRange; // -1 to 1
  const normalized = (ratio + 1) / 2; // 0 to 1
  return interpolatePalette(DIVERGING_COLORS, normalized);
}

function colorScaleCustom(value: number): string {
  const palette = props.customColors;
  if (!palette || palette.length === 0) return colorScaleSequential(value);
  if (maxVal.value === minVal.value) return palette[0] ?? "#1890ff";
  const ratio = (value - minVal.value) / (maxVal.value - minVal.value);
  return interpolatePalette(palette, ratio);
}

function colorScaleFn(value: number): string {
  if (props.colorScale === "diverging") return colorScaleDiverging(value);
  if (props.colorScale === "custom") return colorScaleCustom(value);
  return colorScaleSequential(value);
}

/** Get active palette for visualMap */
const activePalette = computed(() => {
  if (props.colorScale === "diverging") return DIVERGING_COLORS;
  if (props.colorScale === "custom" && props.customColors && props.customColors.length > 0)
    return props.customColors;
  return props.colors;
});

function rowCenter(ri: number) {
  return ri * cellH.value + cellH.value / 2;
}
function colCenter(ci: number) {
  return ci * cellW.value + cellW.value / 2;
}

const heatCells = computed(() => {
  const cells: Array<{
    x: number;
    y: number;
    w: number;
    h: number;
    color: string;
    value: number;
    label: string;
    col: string;
    row: string;
  }> = [];
  heatRows.value.forEach((row, ri) => {
    row.data.forEach((val, ci) => {
      cells.push({
        x: ci * cellW.value + 1,
        y: ri * cellH.value + 1,
        w: Math.max(0, cellW.value - 2),
        h: Math.max(0, cellH.value - 2),
        color: val === 0 ? "var(--yd-color-bg-muted, #f9fafb)" : colorScaleFn(val),
        value: val,
        label: `${columnNames.value[ci] ?? ""}, ${rowNames.value[ri] ?? ""}`,
        col: columnNames.value[ci] ?? "",
        row: rowNames.value[ri] ?? "",
      });
    });
  });
  return cells;
});

// visualMap
const vmStops = computed(() => {
  const palette = activePalette.value;
  const n = palette.length;
  return palette.map((c, i) => ({ offset: `${(i / (n - 1)) * 100}%`, color: c }));
});

const vmTicks = computed(() => {
  const count = 5;
  const step = (maxVal.value - minVal.value) / count;
  return Array.from({ length: count + 1 }, (_, i) => {
    const v = minVal.value + step * i;
    return { label: v.toFixed(0), ratio: i / count };
  });
});

function handleCellHover(e: MouseEvent, cell: (typeof heatCells.value)[number]) {
  if (!props.showTooltip) return;
  chart.showTooltip({
    title: `${cell.col} / ${cell.row}`,
    items: [{ label: "", value: cell.value.toLocaleString(), color: cell.color }],
    x: e.clientX,
    y: e.clientY,
  });
  // ⚠️ 必须显式置位：`chart.showTooltip()` 只写 `tooltipData`，而模板的
  //    `v-if="tooltipVisible"` 只由 `showAt()` 打开 —— 缺这一步则 tooltip 永不渲染。
  showAt(e);
}

onMounted(() => {
  if (containerRef.value) chart.initResize(containerRef.value);
});

onBeforeUnmount(() => {
  chart.destroy();
});
</script>
