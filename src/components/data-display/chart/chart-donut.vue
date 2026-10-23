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
          :class="['yd-chart-donut__slice', _animated ? 'yd-chart-donut__slice--animated' : '']"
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
            :font-size="labelFontSize"
            :fill="labelColor"
            :style="{ pointerEvents: 'none' }"
          >
            {{ slice.label }}
          </text>
        </g>
      </g>
      <text
        v-if="centerText && !$slots.center"
        :x="cx"
        :y="cy"
        text-anchor="middle"
        dominant-baseline="central"
        :font-size="centerFontSize"
        :fill="centerColor"
      >
        {{ centerText }}
      </text>
    </svg>
    <!-- center 插槽走 HTML 浮层：SVG <text> 内不能放块级 HTML。
         SSR 直出 `<text><div>…</div></text>` 时浏览器解析器会把 div 移出 text，
         水合时 DOM 对不上 → "Hydration completed but contains mismatches"。 -->
    <div
      v-if="$slots.center"
      :class="e('center')"
      :style="{
        position: 'absolute',
        inset: '0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        textAlign: 'center',
        fontSize: `${centerFontSize}px`,
        color: centerColor,
      }"
    >
      <slot name="center" />
    </div>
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
import "./chart-donut.css";
import { ref, computed, onMounted, onBeforeUnmount, type Ref } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
import { useChart, useTooltipPosition, getDefaultColors } from "./composables/use-chart";
import { useChartState } from "./composables/use-chart-state";
import YdEmpty from "../empty/empty.vue";

defineOptions({ name: "YdChartDonut" });

const { e, b } = useNamespace("yd-chart-donut");

interface Props {
  data?: Array<{ label: string; value: number }>;
  height?: number;
  innerRadius?: number;
  colors?: string[];
  showLabel?: boolean;
  labelFontSize?: number;
  labelColor?: string;
  centerText?: string;
  centerFontSize?: number;
  centerColor?: string;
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
  innerRadius: 0.6,
  colors: () => getDefaultColors(8),
  showLabel: true,
  labelFontSize: 12,
  labelColor: "var(--yd-color-fg-muted, #374151)",
  centerText: "",
  centerFontSize: 20,
  centerColor: "var(--yd-color-fg, #111827)",
  showTooltip: true,
  emptyText: t("common.noData"),
  valueFormatter: undefined,
  highlightedIndex: undefined,
  roseType: false,
  showLabelLine: true,
  animated: undefined,
});

// 新名优先，deprecated 别名兜底，出厂默认 true
const _animated = computed(() => props.animated ?? true);

const containerRef = ref<HTMLDivElement | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);

const chartState = useChartState({
  highlightedIndex: computed(() => props.highlightedIndex),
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

const chart = useChart(
  svgRef as Ref<SVGSVGElement | null>,
  ref(null) as Ref<HTMLDivElement | null>,
  {
    height: props.height,
    showTooltip: props.showTooltip,
    emptyText: props.emptyText,
    colors: props.colors,
  },
);

const { width: chartWidth, height: chartHeight, tooltipData, colors: chartColors } = chart;
const { tooltipVisible, tooltipStyle, showAt, handleMouseMove, handleMouseLeave } =
  useTooltipPosition(containerRef as Ref<HTMLElement | null>);

const hasData = computed(() => props.data.length > 0);
const total = computed(() => props.data.reduce((s, d) => s + d.value, 0));
const cx = computed(() => chart.width.value / 2);
const cy = computed(() => chart.height.value / 2);
const outerR = computed(() => Math.min(cx.value, cy.value) - 20);
const innerR = computed(() => outerR.value * props.innerRadius);

const maxVal = computed(() => {
  if (!props.roseType || props.data.length === 0) return 0;
  return Math.max(...props.data.map((d) => d.value));
});

function polarToCartesian(r: number, angle: number) {
  return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
}

function donutPath(startAngle: number, endAngle: number, outer: number, inner: number) {
  const startOuter = polarToCartesian(outer, endAngle);
  const endOuter = polarToCartesian(outer, startAngle);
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
  return props.data.map((d, i) => {
    const sliceAngle = total.value > 0 ? (d.value / total.value) * Math.PI * 2 : 0;
    const midAngle = currentAngle + sliceAngle / 2;
    const sliceOuter =
      props.roseType && maxVal.value > 0 ? outerR.value * (d.value / maxVal.value) : outerR.value;
    const path = donutPath(currentAngle, currentAngle + sliceAngle, sliceOuter, innerR.value);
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
      midAngle,
      label: d.label,
      value: d.value,
      percent: total.value > 0 ? Math.round((d.value / total.value) * 100) : 0,
      labelX: labelPos.x,
      labelY: labelPos.y,
      labelAnchor: isLeft ? "end" : "start",
      labelLinePoints,
    };
  });
});

function formatValue(v: number) {
  if (props.valueFormatter) return props.valueFormatter(v);
  return v.toLocaleString();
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
        color: props.colors[i % props.colors.length] || "#1890ff",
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
