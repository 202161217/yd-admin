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
    <!-- Breadcrumb bar for drill-down -->
    <div v-if="drillable && drillPath.length > 1" :class="e('breadcrumb')">
      <button type="button" :class="e('breadcrumb-back')" @click="drillUp" :title="t('chart.back')">
        ‹
      </button>
      <template v-for="(crumb, ci) in drillPath" :key="ci">
        <span
          v-if="ci < drillPath.length - 1"
          :class="e('breadcrumb-item')"
          role="button"
          tabindex="0"
          @click="drillTo(ci)"
          @keydown.enter="drillTo(ci)"
          @keydown.space.prevent="drillTo(ci)"
        >
          {{ crumb.name }}
        </span>
        <span v-else :class="e('breadcrumb-current')">{{ crumb.name }}</span>
        <span v-if="ci < drillPath.length - 1" :class="e('breadcrumb-sep')">›</span>
      </template>
    </div>

    <svg
      ref="svgRef"
      :width="chartWidth"
      :height="chartHeight"
      :viewBox="`0 0 ${chartWidth} ${chartHeight}`"
      :style="{ display: 'block', width: '100%', height: 'auto' }"
    >
      <g :transform="`translate(${safePadding}, ${safePadding})`">
        <transition-group name="yd-chart-tree-drill">
          <g v-for="(node, i) in flatNodes" :key="nodeKey(node, i)" :style="{ '--i': i }">
            <rect
              :x="node.x"
              :y="node.y"
              :width="node.w"
              :height="node.h"
              :fill="node.color"
              :rx="node.depth === 0 ? 6 : 3"
              :opacity="1 - node.depth * 0.15"
              stroke="var(--yd-color-bg, #fff)"
              :stroke-width="node.depth === 0 ? 2 : 1"
              :class="[
                'yd-chart-tree__node',
                highlightedIndex !== undefined && i !== highlightedIndex
                  ? 'yd-chart-tree__node--dimmed'
                  : '',
                highlightedIndex !== undefined && i === highlightedIndex
                  ? 'yd-chart-tree__node--highlighted'
                  : '',
                drillable && node.depth < 2 && node.hasChildren
                  ? 'yd-chart-tree__node--drillable'
                  : '',
              ]"
              @mouseenter="(e) => handleNodeHover(e, node)"
              @mousemove="handleMouseMove"
              @mouseleave="handleMouseLeave"
              @click="handleNodeClick(node, i)"
            />
            <text
              v-if="node.w > 40 && node.h > 24"
              :x="node.x + node.w / 2"
              :y="node.y + node.h / 2 - (node.h > 40 ? 0 : 0)"
              text-anchor="middle"
              dominant-baseline="central"
              :font-size="node.depth === 0 ? 14 : 11"
              fill="#fff"
              font-weight="bold"
              :style="{ pointerEvents: 'none', textShadow: '0 1px 2px rgba(0,0,0,0.3)' }"
            >
              {{ node.label }}
            </text>
            <text
              v-if="node.w > 60 && node.h > 36"
              :x="node.x + node.w / 2"
              :y="node.y + node.h / 2 + 14"
              text-anchor="middle"
              dominant-baseline="central"
              font-size="10"
              fill="rgba(255,255,255,0.8)"
              :style="{ pointerEvents: 'none', textShadow: '0 1px 2px rgba(0,0,0,0.2)' }"
            >
              {{ formatValue(node.value) }}
            </text>
          </g>
        </transition-group>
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
import "./chart-tree.css";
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

defineOptions({ name: "YdChartTree" });

const { e, b } = useNamespace("yd-chart-tree");

interface TreeNode {
  name: string;
  value?: number;
  children?: TreeNode[];
}

interface FlatNode {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  value: number;
  depth: number;
  color: string;
  hasChildren: boolean;
  /** Reference to original TreeNode for drill-down */
  treeNode?: TreeNode;
}

interface DrillCrumb {
  name: string;
  children: TreeNode[];
}

interface Props {
  data?: TreeNode;
  height?: number;
  colors?: string[];
  padding?: number;
  showTooltip?: boolean;
  emptyText?: string;
  valueFormatter?: (v: number) => string;
  drillable?: boolean;
  highlightedIndex?: number;
}

const props = withDefaults(defineProps<Props>(), {
  data: undefined,
  height: 400,
  colors: () => getDefaultColors(7),
  padding: 10,
  showTooltip: true,
  emptyText: t("common.noData"),
  valueFormatter: undefined,
  drillable: false,
  highlightedIndex: undefined,
});

const containerRef = ref<HTMLDivElement | null>(null);
const svgRef = ref<SVGSVGElement | null>(null);

// `colors` 只被 `withDefaults` 兜住 undefined：显式 null 会传到
// `colors.value[0]` / `colors.value[i % colors.value.length]`（渲染期读下标）抛 TypeError，挂载即白屏。
const colors = computed<string[]>(() => props.colors ?? getDefaultColors(7));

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

const hasData = computed(() => !!props.data);
/**
 * `padding` 同时进入根 `<g>` 的 `translate()` 与 treemap 的可用宽高，是整图几何的基底。
 * 未归一时实测：`padding=NaN` → `translate(NaN, NaN)` 且矩形宽高全为 `NaN`，
 * **整张 treemap 消失**（连文字节点都算不出坐标）；`padding=null` → `translate(null, null)`，
 * 属性值非法但浏览器按 0 处理，图形照常显示在左上角 —— 碰巧可看，语义却是错的。
 */
const safePadding = computed(() => {
  const v = props.padding;
  return typeof v === "number" && Number.isFinite(v) ? Math.max(0, v) : 10;
});
const drawW = computed(() => Math.max(chart.width.value - safePadding.value * 2, 0));
const drawH = computed(() => Math.max(chart.height.value - safePadding.value * 2, 0));

// ====== Drill-down state ======
const drillPath = ref<DrillCrumb[]>([]);

/** Initialize drill path when data changes */
const initData = computed(() => props.data);
function ensureDrillPath() {
  if (initData.value && drillPath.value.length === 0) {
    drillPath.value = [{ name: initData.value.name, children: initData.value.children || [] }];
  }
}

/** Current node children to display */
const currentChildren = computed((): TreeNode[] => {
  ensureDrillPath();
  if (drillPath.value.length === 0) return props.data?.children || [];
  return drillPath.value[drillPath.value.length - 1]!.children;
});

function drillInto(node: FlatNode) {
  if (!node.treeNode?.children || node.treeNode.children.length === 0) return;
  drillPath.value.push({
    name: node.label,
    children: node.treeNode.children,
  });
}

function drillUp() {
  if (drillPath.value.length > 1) {
    drillPath.value = drillPath.value.slice(0, -1);
  }
}

function drillTo(level: number) {
  if (level < drillPath.value.length - 1) {
    drillPath.value = drillPath.value.slice(0, level + 1);
  }
}

function handleNodeClick(node: FlatNode, _i: number) {
  if (!props.drillable) return;
  if (node.depth >= 2) return;
  if (!node.hasChildren) return;
  drillInto(node);
}

function treemap(rawValues: number[], x: number, y: number, w: number, h: number): FlatNode[] {
  /**
   * ⚠️ 调用方用 `Math.max(c.value || 1, 1)` 归一，**但 `Infinity` 能穿过它**
   * （`Infinity || 1` 是 `Infinity`，`Math.max` 也保留它）。一个无穷值就让
   * `total` 变 `Infinity`，于是所有正常项的 `ratio` 都算成 0、无穷项算成 `NaN` ——
   * 实测渲染出 `rect x="NaN" width="0"` / `width="NaN"`，**整张 treemap 散架**
   * （3 个矩形里 2 个坐标非法，浏览器只画出一个宽度 0 的条）。
   * 归一放在这里而不是四个调用点：`treemap()` 是唯一汇合点，改一处即可全覆盖。
   */
  const values = rawValues.map((v) => (Number.isFinite(v) && v > 0 ? v : 1));
  if (values.length === 0) return [];
  if (values.length === 1) {
    return [
      {
        x,
        y,
        w,
        h,
        label: "",
        value: values[0]!,
        depth: 0,
        color: colors.value[0] ?? "#1890ff",
        hasChildren: false,
      },
    ];
  }
  const total = values.reduce((s, v) => s + v, 0);
  if (total === 0) return [];
  const isVertical = w <= h;
  let currentX = x,
    currentY = y;
  const result: FlatNode[] = [];
  values.forEach((val) => {
    const ratio = val / total;
    if (isVertical) {
      const sliceH = h * ratio;
      result.push({
        x: currentX,
        y: currentY,
        w,
        h: sliceH,
        label: "",
        value: val,
        depth: 0,
        color: "",
        hasChildren: false,
      });
      currentY += sliceH;
    } else {
      const sliceW = w * ratio;
      result.push({
        x: currentX,
        y: currentY,
        w: sliceW,
        h,
        label: "",
        value: val,
        depth: 0,
        color: "",
        hasChildren: false,
      });
      currentX += sliceW;
    }
  });
  return result;
}

function nodeKey(node: FlatNode, i: number): string {
  return `${node.label}-${node.x}-${node.y}-${i}`;
}

const flatNodes = computed(() => {
  const children = currentChildren.value;

  // If drilling, render from current level
  if (props.drillable && drillPath.value.length > 1) {
    if (children.length === 0) {
      return [
        {
          x: 0,
          y: 0,
          w: drawW.value,
          h: drawH.value,
          label: drillPath.value[drillPath.value.length - 1]!.name,
          value: 0,
          depth: 0,
          color: colors.value[0] ?? "#1890ff",
          hasChildren: false,
        },
      ];
    }

    const values = children.map((c) => Math.max(c.value || 1, 1));
    const firstLevel = treemap(values, 0, 0, drawW.value, drawH.value);
    const result: FlatNode[] = [];

    firstLevel.forEach((node, i) => {
      const child = children[i];
      if (!child) return;
      node.label = child.name;
      node.color = colors.value[i % colors.value.length] ?? "#1890ff";
      node.depth = 0;
      node.hasChildren = !!(child.children && child.children.length > 0);
      node.treeNode = child;
      result.push(node);

      const childNodes = child.children;
      if (childNodes && childNodes.length > 0) {
        const subValues = childNodes.map((c) => Math.max(c.value || 1, 1));
        const gap = 3;
        const subNodes = treemap(
          subValues,
          node.x + gap,
          node.y + gap,
          Math.max(0, node.w - gap * 2),
          Math.max(0, node.h - gap * 2),
        );
        subNodes.forEach((sn, j) => {
          const cn = childNodes[j];
          if (!cn) return;
          sn.label = cn.name;
          sn.color = colors.value[(i + j + 1) % colors.value.length] ?? "#1890ff";
          sn.depth = 1;
          sn.value = cn.value || 0;
          sn.hasChildren = !!(cn.children && cn.children.length > 0);
          sn.treeNode = cn;
          result.push(sn);
        });
      }
    });

    return result;
  }

  // Original (non-drilling) behavior
  if (!props.data) return [];
  const root = props.data;
  const rootChildren = root.children || [];
  if (rootChildren.length === 0) {
    return [
      {
        x: 0,
        y: 0,
        w: drawW.value,
        h: drawH.value,
        label: root.name,
        value: root.value || 0,
        depth: 0,
        color: colors.value[0] ?? "#1890ff",
        hasChildren: false,
      },
    ];
  }

  const values = rootChildren.map((c) => Math.max(c.value || 1, 1));
  const firstLevel = treemap(values, 0, 0, drawW.value, drawH.value);
  const result: FlatNode[] = [];

  firstLevel.forEach((node, i) => {
    const rc = rootChildren[i];
    if (!rc) return;
    node.label = rc.name;
    node.color = colors.value[i % colors.value.length] ?? "#1890ff";
    node.depth = 0;
    node.hasChildren = !!(rc.children && rc.children.length > 0);
    node.treeNode = rc;
    result.push(node);

    const childNodes = rc.children;
    if (childNodes && childNodes.length > 0) {
      const subValues = childNodes.map((c) => Math.max(c.value || 1, 1));
      const gap = 3;
      const subNodes = treemap(
        subValues,
        node.x + gap,
        node.y + gap,
        Math.max(0, node.w - gap * 2),
        Math.max(0, node.h - gap * 2),
      );
      subNodes.forEach((sn, j) => {
        const cn = childNodes[j];
        if (!cn) return;
        sn.label = cn.name;
        sn.color = colors.value[(i + j + 1) % colors.value.length] ?? "#1890ff";
        sn.depth = 1;
        sn.value = cn.value || 0;
        sn.hasChildren = !!(cn.children && cn.children.length > 0);
        sn.treeNode = cn;
        result.push(sn);
      });
    }
  });

  return result;
});

function formatValue(v: number) {
  if (props.valueFormatter) return props.valueFormatter(v);
  return formatChartValue(v);
}

function handleNodeHover(e: MouseEvent, node: FlatNode) {
  if (!props.showTooltip) return;
  chart.showTooltip({
    title: node.label,
    items: [{ label: "", value: formatValue(node.value), color: node.color }],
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
