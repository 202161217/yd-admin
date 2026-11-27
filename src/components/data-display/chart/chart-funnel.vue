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
      <g :transform="`translate(${padding}, ${padding})`">
        <g v-for="(stage, i) in stages" :key="i" :style="{ '--i': i }">
          <polygon
            :points="stage.points"
            :fill="stage.color"
            :opacity="resolvedStageOpacity(stage, i)"
            :class="[
              'yd-chart-funnel__stage',
              highlightedIndex !== undefined && i !== highlightedIndex
                ? 'yd-chart-funnel__stage--dimmed'
                : '',
              highlightedIndex !== undefined && i === highlightedIndex
                ? 'yd-chart-funnel__stage--highlighted'
                : '',
            ]"
            @mouseenter="(e) => handleStageHover(e, stage, i)"
            @mousemove="handleMouseMove"
            @mouseleave="handleMouseLeave"
          />
          <text
            :x="stage.textX"
            :y="stage.centerY"
            text-anchor="middle"
            dominant-baseline="central"
            :font-size="stage.compact ? safeLabelFontSize - 2 : safeLabelFontSize"
            fill="#fff"
            font-weight="bold"
            :style="{ pointerEvents: 'none' }"
          >
            {{ stage.label }}
          </text>
          <text
            v-if="!stage.compact"
            :x="stage.textX"
            :y="stage.centerY + safeLabelFontSize + 2"
            text-anchor="middle"
            dominant-baseline="central"
            :font-size="safeLabelFontSize - 2"
            fill="rgba(255,255,255,0.85)"
            :style="{ pointerEvents: 'none' }"
          >
            {{ formatValue(stage.value) }}
            <tspan v-if="showPercent" fill="rgba(255,255,255,0.7)">({{ stage.percent }}%)</tspan>
          </text>
        </g>
      </g>
    </svg>
    <div v-if="tooltipVisible" :class="e('tooltip')" :style="tooltipStyle">
      <div :class="e('tooltip-title')">{{ tooltipData?.title }}</div>
      <div :class="e('tooltip-value')">
        <strong>{{ tooltipData?.items?.[0]?.value }}</strong>
      </div>
      <div v-if="tooltipData?.items?.[0]?.label" :class="e('tooltip-percent')">
        {{ tooltipData?.items?.[0]?.label }}
      </div>
    </div>
    <div v-if="!hasData" :class="e('empty')">
      <slot name="empty">
        <YdEmpty :description="emptyText" size="small" />
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./chart-funnel.css";
import { ref, computed, onMounted, onBeforeUnmount, type Ref } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
import {
  useChart,
  useTooltipPosition,
  getDefaultColors,
  formatChartValue,
} from "./composables/use-chart";
import YdEmpty from "../empty/empty.vue";

defineOptions({ name: "YdChartFunnel" });

const { e, b } = useNamespace("yd-chart-funnel");

interface Props {
  data?: Array<{ label: string; value: number }>;
  height?: number;
  colors?: string[];
  showPercent?: boolean;
  labelFontSize?: number;
  stageOpacity?: number;
  showTooltip?: boolean;
  emptyText?: string;
  valueFormatter?: (v: number) => string;
  sort?: "desc" | "asc" | "none";
  align?: "center" | "left" | "right";
  highlightedIndex?: number;
}

const props = withDefaults(defineProps<Props>(), {
  data: () => [],
  height: 300,
  colors: () => getDefaultColors(5),
  showPercent: true,
  labelFontSize: 12,
  stageOpacity: 0.85,
  showTooltip: true,
  emptyText: t("common.noData"),
  valueFormatter: undefined,
  sort: "none",
  align: "center",
  highlightedIndex: undefined,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const data = computed<Array<{ label: string; value: number }>>(() => props.data ?? []);
// `colors` 只被 `withDefaults` 兜住 undefined：显式 null 会传到
// `props.colors[i % props.colors.length]`（渲染期读 `.length`）抛 TypeError，挂载即白屏。
const colors = computed<string[]>(() => props.colors ?? getDefaultColors(5));

const containerRef = ref<HTMLDivElement | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);

// ⚠️ 传 getter 对象而不是裸值：裸值在 setup 期求值一次就固化，prop 后续变化静默失效。
const chart = useChart(svgRef, ref(null) as Ref<HTMLDivElement | null>, {
  get height() {
    return props.height;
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
});

const { width: chartWidth, height: chartHeight, tooltipData } = chart;
const { tooltipVisible, tooltipStyle, showAt, handleMouseMove, handleMouseLeave } =
  useTooltipPosition(containerRef as Ref<HTMLElement | null>);

const padding = 24;

const hasData = computed(() => data.value.length > 0);

/**
 * ⚠️ `value` 来自消费者的 `data` prop，类型是 `number` —— `NaN` / `Infinity` 都是合法值。
 * 不归一的话有两个后果，且都**静默**：
 * - `Math.round((NaN / total) * 100)` 得 `NaN`，模板直接渲染出 `"(NaN%)"` 字面量；
 * - 若坏点排序后落到首位，`total = sortedData[0].value` 是 `NaN`，`NaN > 0` 为 false，
 *   于是**所有正常阶段都显示 0%** —— 比显示错误更糟：看起来像数据全为 0。
 * 非有限值统一归零：坏点仍占一格（高度 0），但不污染其余阶段的比例。
 */
const sortedData = computed(() => {
  const safe = data.value.map((d) => ({
    ...d,
    value: Number.isFinite(d.value) ? d.value : 0,
  }));
  if (props.sort === "none") return safe;
  if (props.sort === "desc") return safe.sort((a, b) => b.value - a.value);
  return safe.sort((a, b) => a.value - b.value);
});

/**
 * 漏斗的比例分母是**最大阶段值**，不是「排序后第一个」。
 * 原实现 `sortedData[0].value` 隐含假设「首元素即最大」，而 `sort="none"` 时
 * 数据按消费者传入顺序排列 —— 乱序传入（`[50, 100]`）会让所有阶段 >100% 或全 0。
 * 归零后的 `sortedData` 里已无非有限值，`Math.max` 因此不会得到 `NaN`。
 */
const total = computed(() => {
  const values = sortedData.value.map((d) => d.value);
  return values.length > 0 ? Math.max(...values) : 0;
});
const drawWidth = computed(() => chart.width.value - padding * 2);
const drawHeight = computed(() => chart.height.value - padding * 2);
const stageHeight = computed(() => drawHeight.value / Math.max(sortedData.value.length, 1));

/**
 * ⚠️ `stageOpacity` 是消费者的 `number`，直接进 SVG 的 `opacity` 属性。
 * `NaN` / `Infinity` 实测渲染 `opacity="NaN"` / `"Infinity"` —— 非法 SVG 值，
 * 浏览器按 1（或忽略）处理，高亮/变暗的视觉区分**静默失效**。归一为 [0,1]。
 */
const safeStageOpacity = computed(() => {
  const v = props.stageOpacity;
  if (typeof v !== "number" || !Number.isFinite(v)) return 1;
  return Math.min(1, Math.max(0, v));
});

/**
 * ⚠️ `labelFontSize` 直接进 SVG `font-size`，还参与 `stage.centerY + labelFontSize + 2`
 * 的坐标计算：`NaN` 时字号渲染成 `font-size="NaN"`（被忽略、退回继承字号），
 * 同时百分比行的 `y` 变成 `NaN`（整行文字被丢弃）—— 两处都静默。归一为「有限正数」。
 */
const safeLabelFontSize = computed(() => {
  const v = props.labelFontSize;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 12;
});

function resolvedStageOpacity(stage: { avgRatio: number }, i: number): number {
  if (props.highlightedIndex !== undefined) {
    return i === props.highlightedIndex ? safeStageOpacity.value : safeStageOpacity.value * 0.35;
  }
  return safeStageOpacity.value;
}

const stages = computed(() => {
  const data = sortedData.value;
  // 与 `total` 同一个分母：原来的 `data[0]?.value || 1` 同样假设「首元素即最大」，
  // 在 `sort="none"` + 乱序数据下会让上面几级的宽度超过画布。
  const maxVal = total.value || 1;
  return data.map((d, i) => {
    const ratio = d.value / maxVal;
    const nextD = i < data.length - 1 ? data[i + 1] : undefined;
    const avgRatio = nextD !== undefined ? (ratio + nextD.value / maxVal) / 2 : ratio;
    const y = i * stageHeight.value;
    const nextRatio = nextD !== undefined ? nextD.value / maxVal : ratio;
    const topHalf = (drawWidth.value * ratio) / 2;
    const botHalf = (drawWidth.value * nextRatio) / 2;

    let points: string;
    let textX: number;

    if (props.align === "left") {
      // Left edge is straight (x=0), right edge varies
      const topRight = drawWidth.value * ratio;
      const botRight = drawWidth.value * nextRatio;
      points = [
        `0,${y}`,
        `${topRight},${y}`,
        `${botRight},${y + stageHeight.value}`,
        `0,${y + stageHeight.value}`,
      ].join(" ");
      textX = topRight / 2;
    } else if (props.align === "right") {
      // Right edge is straight (x=drawWidth), left edge varies
      const topLeft = drawWidth.value - drawWidth.value * ratio;
      const botLeft = drawWidth.value - drawWidth.value * nextRatio;
      points = [
        `${topLeft},${y}`,
        `${drawWidth.value},${y}`,
        `${drawWidth.value},${y + stageHeight.value}`,
        `${botLeft},${y + stageHeight.value}`,
      ].join(" ");
      textX = topLeft + (drawWidth.value - topLeft) / 2;
    } else {
      // Center alignment (default)
      const cx = drawWidth.value / 2;
      points = [
        `${cx - topHalf},${y}`,
        `${cx + topHalf},${y}`,
        `${cx + botHalf},${y + stageHeight.value}`,
        `${cx - botHalf},${y + stageHeight.value}`,
      ].join(" ");
      textX = cx;
    }

    const compact = avgRatio < 0.35;
    return {
      points,
      label: d.label,
      value: d.value,
      percent: total.value > 0 ? Math.round((d.value / total.value) * 100) : 0,
      color: colors.value[i % colors.value.length],
      centerY: y + stageHeight.value / 2,
      compact,
      textX,
      avgRatio,
    };
  });
});

function formatValue(v: number) {
  if (props.valueFormatter) return props.valueFormatter(v);
  return formatChartValue(v);
}

function handleStageHover(e: MouseEvent, stage: (typeof stages.value)[number], i: number) {
  if (!props.showTooltip) return;
  chart.showTooltip({
    title: stage.label,
    items: [
      {
        label: `${stage.percent}%`,
        value: formatValue(stage.value),
        color: colors.value[i % colors.value.length] || "#1890ff",
      },
    ],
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
