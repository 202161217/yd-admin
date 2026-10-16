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
            :font-size="stage.compact ? labelFontSize - 2 : labelFontSize"
            fill="#fff"
            font-weight="bold"
            :style="{ pointerEvents: 'none' }"
          >
            {{ stage.label }}
          </text>
          <text
            v-if="!stage.compact"
            :x="stage.textX"
            :y="stage.centerY + labelFontSize + 2"
            text-anchor="middle"
            dominant-baseline="central"
            :font-size="labelFontSize - 2"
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
import { useChart, useTooltipPosition, getDefaultColors } from "./composables/use-chart";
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

const padding = 24;

const hasData = computed(() => props.data.length > 0);

/** Sorted data based on sort prop */
const sortedData = computed(() => {
  if (props.sort === "none") return props.data;
  const copy = [...props.data];
  if (props.sort === "desc") copy.sort((a, b) => b.value - a.value);
  else copy.sort((a, b) => a.value - b.value);
  return copy;
});

const total = computed(() => sortedData.value[0]?.value || 0);
const drawWidth = computed(() => chart.width.value - padding * 2);
const drawHeight = computed(() => chart.height.value - padding * 2);
const stageHeight = computed(() => drawHeight.value / Math.max(sortedData.value.length, 1));

function resolvedStageOpacity(stage: { avgRatio: number }, i: number): number {
  if (props.highlightedIndex !== undefined) {
    return i === props.highlightedIndex ? props.stageOpacity : props.stageOpacity * 0.35;
  }
  return props.stageOpacity;
}

const stages = computed(() => {
  const data = sortedData.value;
  const maxVal = data[0]?.value || 1;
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
      color: props.colors[i % props.colors.length],
      centerY: y + stageHeight.value / 2,
      compact,
      textX,
      avgRatio,
    };
  });
});

function formatValue(v: number) {
  if (props.valueFormatter) return props.valueFormatter(v);
  return v.toLocaleString();
}

function handleStageHover(e: MouseEvent, stage: (typeof stages.value)[number], i: number) {
  if (!props.showTooltip) return;
  chart.showTooltip({
    title: stage.label,
    items: [
      {
        label: `${stage.percent}%`,
        value: formatValue(stage.value),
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

onMounted(() => {
  if (containerRef.value) chart.initResize(containerRef.value);
});

onBeforeUnmount(() => {
  chart.destroy();
});
</script>
