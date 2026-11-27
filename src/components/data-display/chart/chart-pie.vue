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
      <g :transform="`translate(${cx}, ${cy})`">
        <g
          v-for="(slice, i) in slices"
          :key="i"
          :class="['yd-chart-pie__slice', _animated ? 'yd-chart-pie__slice--animated' : '']"
          :style="{
            cursor: 'pointer',
            '--i': i,
            animationDelay: _animated ? `calc(var(--i) * 50ms)` : undefined,
          }"
          @mouseenter="(e) => handleSliceHover(e, slice, i)"
          @mousemove="handleMouseMove"
          @mouseleave="handleSliceLeave"
          @click="chartState.handleClick(i)"
        >
          <path
            :d="slice.path"
            :fill="chartColors[i % chartColors.length]"
            :opacity="chartState.getOpacity(i)"
            :transform="sliceTransforms[i]"
            :style="{
              transition:
                'transform var(--yd-duration-fast) var(--yd-ease-in-out), opacity var(--yd-duration-fast) var(--yd-ease-in-out)',
            }"
          />
          <polyline
            v-if="showLabelLine && showLabel"
            :points="slice.labelLinePoints"
            fill="none"
            :stroke="labelColor"
            stroke-width="1"
            opacity="0.5"
            :style="{ pointerEvents: 'none' }"
          />
          <text
            v-if="showLabel"
            :x="slice.labelX"
            :y="slice.labelY"
            :text-anchor="slice.labelAnchor"
            :font-size="safeLabelFontSize"
            :fill="labelColor"
            :style="{ pointerEvents: 'none' }"
          >
            {{ slice.label }}
          </text>
          <text
            v-if="showLabel && showPercent"
            :x="slice.labelX"
            :y="slice.labelY + 14"
            :text-anchor="slice.labelAnchor"
            :font-size="safeLabelFontSize - 2"
            :fill="labelColor"
            opacity="0.7"
            :style="{ pointerEvents: 'none' }"
          >
            {{ slice.percent }}%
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
import "./chart-pie.css";
import { ref, computed, onMounted, onBeforeUnmount, type Ref } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
import {
  useChart,
  useTooltipPosition,
  getDefaultColors,
  formatChartValue,
} from "./composables/use-chart";
import { useChartState } from "./composables/use-chart-state";
import YdEmpty from "../empty/empty.vue";

defineOptions({ name: "YdChartPie" });

const { e, b } = useNamespace("yd-chart-pie");

interface Props {
  data?: Array<{ label: string; value: number }>;
  height?: number;
  innerRadius?: number;
  colors?: string[];
  showLabel?: boolean;
  showPercent?: boolean;
  labelFontSize?: number;
  labelColor?: string;
  showTooltip?: boolean;
  emptyText?: string;
  valueFormatter?: (v: number) => string;
  highlightedIndex?: number;
  roseType?: boolean;
  showLabelLine?: boolean;
  /** Whether entry animations are enabled */
  animated?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  data: () => [],
  height: 300,
  innerRadius: 0,
  colors: () => getDefaultColors(8),
  showLabel: true,
  showPercent: true,
  labelFontSize: 12,
  labelColor: "var(--yd-color-fg-muted, #374151)",
  showTooltip: true,
  emptyText: t("common.noData"),
  valueFormatter: undefined,
  highlightedIndex: undefined,
  roseType: false,
  showLabelLine: true,
  animated: undefined,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
/**
 * ⚠️ 消费者数据里的单个非有限值会**毁掉整张饼图**，不是只坏一格：
 * `total = reduce((s, d) => s + d.value, 0)` 只要有一项是 `NaN`，整个 `total` 就是
 * `NaN` → `total > 0` 恒为 false → **每个扇区的 `sliceAngle` 都是 0**，饼图塌成一个点，
 * 百分比全部显示 `0%`。`Infinity` 更糟：`total` 为 `Infinity`，`d.value / total`
 * 对正常项是 0、对 `Infinity` 项是 `NaN` —— 实测 `roseType` 下渲染出
 * `path d="MNaN,NaN ANaN,NaN..."` 与标签 `NaN%`。
 *
 * 归一位置选在 `data` 这一个入口：`total` / `maxVal` / `slices` / `percent` 全部由它派生，
 * 一处归零即可覆盖，不必在每个 computed 里各写一遍。非有限值归 0（保留条目占位，
 * 与 funnel / heatmap 同口径），`NaN` / `±Infinity` 都不会再进入分母。
 */
const data = computed<Array<{ label: string; value: number }>>(() =>
  (props.data ?? []).map((d) => ({ ...d, value: Number.isFinite(d.value) ? d.value : 0 })),
);
// `colors` 只被 `withDefaults` 兜住 undefined：显式 null 会传到
// `props.colors[i % props.colors.length]`（渲染期读 `.length`）抛 TypeError，挂载即白屏。
const colors = computed<string[]>(() => props.colors ?? getDefaultColors(8));

// 新名优先，deprecated 别名兜底，出厂默认 true
const _animated = computed(() => props.animated ?? true);

const containerRef = ref<HTMLDivElement | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);

const chartState = useChartState({
  highlightedIndex: computed(() => props.highlightedIndex),
  items: data,
});

const hoverOffset = 10; // px, distance slice moves outward on hover

const sliceTransforms = computed(() => {
  return slices.value.map((slice, i) => {
    const scale = chartState.getScale(i);
    if (scale === 1) return undefined;
    const dx = hoverOffset * Math.cos(slice.midAngle);
    const dy = hoverOffset * Math.sin(slice.midAngle);
    return `translate(${dx}, ${dy}) scale(${scale})`;
  });
});

// ⚠️ 传 getter 对象而不是裸值：裸值在 setup 期求值一次就固化，prop 后续变化静默失效。
const chart = useChart(
  svgRef as Ref<SVGSVGElement | null>,
  ref(null) as Ref<HTMLDivElement | null>,
  {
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
  },
);

const { width: chartWidth, height: chartHeight, tooltipData, colors: chartColors } = chart;
const { tooltipVisible, tooltipStyle, showAt, handleMouseMove, handleMouseLeave } =
  useTooltipPosition(containerRef as Ref<HTMLElement | null>);

const hasData = computed(() => data.value.length > 0);
const total = computed(() => data.value.reduce((s, d) => s + d.value, 0));
const cx = computed(() => chart.width.value / 2);
const cy = computed(() => chart.height.value / 2);
/**
 * ⚠️ `labelFontSize` 直接进 SVG `font-size` 属性（不以 CSS 方式兜底）：`NaN` / `Infinity`
 * 实测渲染出 `font-size="NaN"` —— 非法值被浏览器忽略，标签退回继承字号，消费者的字号
 * 配置**静默失效**。归一为「有限正数」。
 */
const safeLabelFontSize = computed(() => {
  const v = props.labelFontSize;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 12;
});
const outerR = computed(() => Math.min(cx.value, cy.value) - 20);
/**
 * 内半径是全图几何的基底，脏值会让**每一个扇区**一起失效。
 * `Math.min(脏值, outerR * 0.9)` 对 `NaN` 原样返回 `NaN`，于是 path 变成
 * `LNaN,NaN ANaN,NaN` —— 浏览器丢弃整条 path，饼图**完全空白且无任何报错**；
 * `Infinity` 则被夹到 `outerR * 0.9`，碰巧无害，但仍应按缺省处理而非依赖夹取。
 */
const innerR = computed(() => {
  const outer = outerR.value;
  const v = props.innerRadius;
  const ratio = typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : 0;
  return Math.min(ratio * outer, outer * 0.9);
});

const maxVal = computed(() => {
  if (!props.roseType || data.value.length === 0) return 0;
  return Math.max(...data.value.map((d) => d.value));
});

function polarToCartesian(r: number, angle: number) {
  return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
}

function arcPath(startAngle: number, endAngle: number, outer: number, inner: number) {
  const startOuter = polarToCartesian(outer, endAngle);
  const endOuter = polarToCartesian(outer, startAngle);
  if (inner <= 0) {
    const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
    return [
      `M${startOuter.x},${startOuter.y}`,
      `A${outer},${outer} 0 ${largeArc} 0 ${endOuter.x},${endOuter.y}`,
      `L0,0`,
      "Z",
    ].join(" ");
  }
  const startInner = polarToCartesian(inner, endAngle);
  const endInner = polarToCartesian(inner, startAngle);
  const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
  return [
    `M${startOuter.x},${startOuter.y}`,
    `A${outer},${outer} 0 ${largeArc} 0 ${endOuter.x},${endOuter.y}`,
    `L${endInner.x},${endInner.y}`,
    `A${inner},${inner} 0 ${largeArc} 1 ${startInner.x},${startInner.y}`,
    "Z",
  ].join(" ");
}

const slices = computed(() => {
  let currentAngle = -Math.PI / 2;
  return data.value.map((d, i) => {
    const sliceAngle = total.value > 0 ? (d.value / total.value) * Math.PI * 2 : 0;
    const midAngle = currentAngle + sliceAngle / 2;
    const sliceOuter =
      props.roseType && maxVal.value > 0 ? outerR.value * (d.value / maxVal.value) : outerR.value;
    const path = arcPath(currentAngle, currentAngle + sliceAngle, sliceOuter, innerR.value);
    const labelR = outerR.value + 16;
    const labelPos = polarToCartesian(labelR, midAngle);
    const isLeft = midAngle > Math.PI / 2 && midAngle < Math.PI * 1.5;

    // Label line: from slice outer edge to just past the label position
    const edgePos = polarToCartesian(sliceOuter, midAngle);
    const labelEndPos = polarToCartesian(labelR + 4, midAngle);
    const labelLinePoints = `${edgePos.x},${edgePos.y} ${labelEndPos.x},${labelEndPos.y}`;

    currentAngle += sliceAngle;
    return {
      path,
      label: d.label,
      value: d.value,
      percent: total.value > 0 ? Math.round((d.value / total.value) * 100) : 0,
      labelX: labelPos.x,
      labelY: labelPos.y,
      labelAnchor: isLeft ? "end" : "start",
      labelLinePoints,
      startAngle: currentAngle - sliceAngle,
      endAngle: currentAngle,
      midAngle,
    };
  });
});

function formatValue(v: number) {
  if (props.valueFormatter) return props.valueFormatter(v);
  return formatChartValue(v);
}

function handleSliceHover(
  e: MouseEvent,
  slice: { label: string; percent: number; value: number },
  i: number,
) {
  if (!props.showTooltip) return;
  chartState.handleHover(i);
  chart.showTooltip({
    title: slice.label,
    items: [
      {
        label: `${slice.percent}%`,
        value: formatValue(slice.value),
        color: colors.value[i % colors.value.length] ?? "#1890ff",
      },
    ],
    x: e.clientX,
    y: e.clientY,
  });
  // ⚠️ 必须显式置位：`chart.showTooltip()` 只写 `tooltipData`，而模板的
  //    `v-if="tooltipVisible"` 只由 `showAt()` 打开 —— 缺这一步则 tooltip 永不渲染。
  showAt(e);
}

function handleSliceLeave() {
  chartState.handleLeave();
  handleMouseLeave();
}

onMounted(() => {
  if (containerRef.value) chart.initResize(containerRef.value);
});

onBeforeUnmount(() => {
  chart.destroy();
});
</script>
