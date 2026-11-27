<template>
  <div ref="containerRef" :class="ns.b()" :style="containerStyle">
    <!-- 空状态 -->
    <div v-if="isEmpty" :class="ns.e('empty')">
      <slot name="empty">
        {{ emptyTextLocal }}
      </slot>
    </div>

    <template v-else>
      <svg
        ref="svgRef"
        :class="ns.e('canvas')"
        @wheel="onWheel"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerCancel"
        @click="onCanvasClick"
        @touchstart="onTouchStart"
        @touchmove="onTouchMove"
        @touchend="onTouchEnd"
        @touchcancel="onTouchEnd"
      >
        <defs>
          <marker
            :id="markerId"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M0,0 L10,5 L0,10 z" :fill="`var(--yd-knowledge-graph-relation-stroke)`" />
          </marker>
        </defs>
        <g :transform="panTransform">
          <g :class="ns.e('relations')">
            <kg-relation-node
              v-for="r in relationsForRender"
              :key="r.id"
              :id="r.id"
              :source="r.source"
              :target="r.target"
              :color="r.color"
              :dashed="r.dashed"
              :label="r.label"
              :highlighted="r.highlighted"
              :dimmed="
                !r.aggregated &&
                searchActive &&
                !(matchedIds.has(r.sourceId) || matchedIds.has(r.targetId))
              "
              :aggregated="r.aggregated"
              :count="r.count"
              :show-label="showLabels"
              :marker-id="markerId"
              @relation-click="onRelationClick"
            />
          </g>
          <g :class="ns.e('entities')">
            <kg-entity-node
              v-for="item in renderedEntities"
              :key="item.entity.id"
              :id="item.entity.id"
              :x="item.position.x"
              :y="item.position.y"
              :radius="item.radius"
              :color="item.config.color!"
              :shape="item.config.shape ?? 'circle'"
              :label="item.entity.label"
              :selected="selectedIds.has(item.entity.id)"
              :focused="focusedId === item.entity.id"
              :highlighted="highlightedIds.has(item.entity.id)"
              :hovered="hoveredId === item.entity.id"
              :loading="item.entity.loading"
              :expandable="expandable"
              :expandable-entity="item.entity.expandable"
              :expanded="expandedIds.has(item.entity.id)"
              :dimmed="searchActive && !matchedIds.has(item.entity.id)"
              :show-label="showLabels"
              @pointerdown.stop="(ev: PointerEvent) => onEntityPointerDown(item.entity.id, ev)"
              @click="(ev: MouseEvent) => onEntityClick(item.entity, ev)"
              @dblclick="(ev: MouseEvent) => onEntityDblclick(item.entity, ev)"
              @hover="(v: boolean) => onEntityHover(item.entity.id, v)"
              @toggle="() => onEntityToggle(item.entity)"
            />
          </g>
        </g>
        <!-- 拖拽圈选矩形（屏幕坐标，置于变换之外） -->
        <rect
          v-if="marqueeBox"
          :class="ns.e('marquee')"
          :x="marqueeBox.x"
          :y="marqueeBox.y"
          :width="marqueeBox.width"
          :height="marqueeBox.height"
        />
      </svg>

      <kg-toolbar
        v-if="showToolbar"
        :class="ns.e('overlay-toolbar')"
        :active="pathPickMode"
        @zoom-in="viewport.zoomIn()"
        @zoom-out="viewport.zoomOut()"
        @fit-view="fitView()"
        @fit-selected="fitSelected()"
        @find-path="onFindPathClick()"
        @reset-zoom="viewport.resetZoom()"
      />

      <kg-legend
        v-if="showLegend"
        :class="ns.e('overlay-legend')"
        :schema="graphData.schema"
        :hidden-entity-types="hiddenEntityTypes"
        :hidden-relation-types="hiddenRelationTypes"
        @toggle-entity-type="toggleEntityType"
        @toggle-relation-type="toggleRelationType"
      />

      <kg-minimap
        v-if="showMinimap"
        :class="ns.e('overlay-minimap')"
        :entities="graphData.entities"
        :positions="positions"
        :transform="viewport.transform.value"
        :view-size="viewport.viewSize.value"
        :schema="graphData.schema"
        @navigate="onMinimapNavigate"
      />

      <div v-if="showSearch" :class="ns.e('search')">
        <input
          ref="searchInputRef"
          :class="ns.e('search-input')"
          v-model="searchQuery"
          type="search"
          :placeholder="t('knowledgeGraph.searchPlaceholder')"
        />
        <span v-if="searchActive" :class="ns.e('search-count')">
          {{ matchedIds.size }} / {{ graphData.entities.length }}
        </span>
      </div>

      <div v-if="showDetailPanel && detailEntity" :class="ns.e('detail')">
        <div :class="ns.e('detail-header')">
          <strong>{{ detailEntity.label }}</strong>
          <button
            type="button"
            :class="ns.e('detail-close')"
            :title="t('knowledgeGraph.close')"
            @click="closeDetail"
          >
            ×
          </button>
        </div>
        <div :class="ns.e('detail-type')">
          {{ resolveEntityType(graphData.schema, detailEntity.type).label }}
        </div>
        <div :class="ns.e('detail-section')">
          <div :class="ns.e('detail-section-title')">{{ t("knowledgeGraph.properties") }}</div>
          <table
            v-if="detailEntity.properties && Object.keys(detailEntity.properties).length"
            :class="ns.e('detail-table')"
          >
            <tr v-for="(val, key) in detailEntity.properties" :key="key">
              <td :class="ns.e('detail-key')">{{ key }}</td>
              <td :class="ns.e('detail-val')">{{ val }}</td>
            </tr>
          </table>
          <div v-else :class="ns.e('detail-empty')">—</div>
        </div>
        <div :class="ns.e('detail-section')">
          <div :class="ns.e('detail-section-title')">{{ t("knowledgeGraph.relations") }}</div>
          <button
            v-for="rel in detailRelations"
            :key="rel.id + rel.direction"
            type="button"
            :class="ns.e('detail-rel')"
            @click="focus(rel.other.id)"
          >
            <span :class="ns.e('detail-rel-dir')">{{ rel.direction === "in" ? "←" : "→" }}</span>
            {{ rel.relationTypeLabel }}: {{ rel.other.label }}
          </button>
          <div v-if="detailRelations.length === 0" :class="ns.e('detail-empty')">—</div>
        </div>
      </div>

      <div v-if="toastMsg" :class="ns.e('toast')">{{ toastMsg }}</div>

      <slot />
    </template>
  </div>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  toRef,
  useId,
  watch,
} from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useResizeObserver } from "../../../composables/use-resize-observer";
import { stripXmlIllegalChars } from "../../../utils/strip-xml-illegal";
import { t } from "../../../locales";
import { useViewport } from "./use-viewport";
import { useGraphLayout } from "./use-graph-layout";
import { useVirtualRender } from "./use-virtual-render";
import { useCanvasEvents } from "./use-canvas-events";
import { resolveEntityType, resolveRelationType, KG_DEFAULT_ENTITY_SIZE } from "./kg-schema";
import { aggregateRelations, clientToWorld, computeBoundingBox, normalizeGraphData } from "./utils";
import type {
  KgEntity,
  KgLayoutConfig,
  KgLayoutType,
  KgPoint,
  KgPositions,
  KgRelation,
  KnowledgeGraphData,
} from "./types";
import KgEntityNode from "./components/kg-entity.vue";
import KgRelationNode from "./components/kg-relation.vue";
import KgLegend from "./components/kg-legend.vue";
import KgToolbar from "./components/kg-toolbar.vue";
import KgMinimap from "./components/kg-minimap.vue";
import { useMarquee } from "./use-marquee";
import type { GraphLayoutEngine } from "./engines/types";
import "./knowledge-graph.css";

defineOptions({ name: "YdKnowledgeGraph" });

const props = withDefaults(
  defineProps<{
    data: KnowledgeGraphData;
    type?: KgLayoutType;
    size?: "small" | "default" | "large";
    /**
     * 画布高度：数字按 px 处理，也可传任意 CSS 长度（`"60vh"`）。
     * 不传时由 `size` 预设决定（small 320 / default 480 / large 640）。
     */
    height?: number | string;
    rootId?: string;
    expandDepth?: number;
    mode?: "single" | "multiple" | "none";
    showLegend?: boolean;
    showMinimap?: boolean;
    showToolbar?: boolean;
    showSearch?: boolean;
    showDetailPanel?: boolean;
    expandable?: boolean;
    highlightNeighbors?: boolean;
    zoomable?: boolean;
    pannable?: boolean;
    layoutConfig?: KgLayoutConfig;
    /** 可插拔的力导向布局引擎（默认 kg-force） */
    engine?: GraphLayoutEngine;
    emptyText?: string;
  }>(),
  {
    type: "force",
    size: "default",
    rootId: undefined,
    expandDepth: 0,
    mode: "single",
    showLegend: true,
    showMinimap: false,
    showToolbar: true,
    showSearch: false,
    showDetailPanel: false,
    expandable: false,
    highlightNeighbors: false,
    zoomable: true,
    pannable: true,
    layoutConfig: () => ({}),
    emptyText: "",
  },
);

const emit = defineEmits<{
  (e: "entity-click", entity: KgEntity): void;
  (e: "entity-dblclick", entity: KgEntity): void;
  (e: "entity-expand", entity: KgEntity, direction?: "in" | "out"): void;
  (e: "relation-click", relation: KgRelation): void;
  (e: "selection-change", entities: KgEntity[]): void;
  (e: "canvas-click"): void;
  (e: "layout-end", positions: KgPositions): void;
}>();

const ns = useNamespace("yd-knowledge-graph");
const uid = useId();
const markerId = `yd-kg-arrow-${uid}`;

const svgRef = ref<SVGSVGElement | null>(null);
const containerRef = ref<HTMLElement | null>(null);

const viewport = useViewport();
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined；
// 下游（含布局引擎的 config）统一读这一份非空视图。
const safeLayoutConfig = computed<KgLayoutConfig>(() => props.layoutConfig ?? {});

const zoomableRef = toRef(props, "zoomable");
const pannableRef = toRef(props, "pannable");

// id 归一的唯一汇合点：缺 id / 重复 id / 数字 id 在类型上都是合法输入（JS 消费者与
// 后端回填的常态），而 id 同时是 positions 键、`v-for :key`、`find()` 定位依据 ——
// 不归一时会叠在同一个坐标、`find()` 恒命中第一个、搜索永远不命中。
// 下游（布局 / 渲染 / 搜索 / 详情 / 导出）一律读这份 graphData，不再直接读 props.data。
const graphData = computed<KnowledgeGraphData>(() => normalizeGraphData(props.data));

const { positions, relayout } = useGraphLayout({
  data: graphData,
  type: toRef(props, "type"),
  config: safeLayoutConfig,
  rootId: toRef(props, "rootId"),
  viewport,
  engine: props.engine,
  onLayoutEnd: (pos) => emit("layout-end", pos),
});
// 交互状态
const selectedIds = shallowRef<Set<string>>(new Set());
const focusedId = ref<string | null>(null);
const hoveredId = ref<string | null>(null);
const highlightedIds = shallowRef<Set<string>>(new Set());
const expandedIds = shallowRef<Set<string>>(new Set());
const hiddenEntityTypes = shallowRef<Set<string>>(new Set());
const hiddenRelationTypes = shallowRef<Set<string>>(new Set());

// 探索能力状态
const searchQuery = ref("");
const detailEntityId = ref<string | null>(null);
const pathSource = ref<string | null>(null);
const pathPickMode = ref(false);
const toastMsg = ref("");
const searchInputRef = ref<HTMLInputElement | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | null = null;

const isEmpty = computed(() => graphData.value.entities.length === 0);

const emptyTextLocal = computed(() => props.emptyText || t("knowledgeGraph.empty"));

const containerStyle = computed(() => {
  const heightMap = { small: "320px", default: "480px", large: "640px" } as const;
  // ⚠️ 判空用 `=== undefined`：`height: 0` 是合法输入（折叠态），
  //    写成 `props.height || ...` 会把它当成「没传」而回落预设高度。
  const resolvedHeight =
    props.height === undefined
      ? heightMap[props.size]
      : typeof props.height === "number"
        ? // 数字分支必须校验有限性（与 `transfer.cssSizeOf` 同一判据）：
          // `height: NaN` 拼出 `"NaNpx"` 被浏览器丢弃、回落到 CSS 默认高度；
          // `0` 则必须保留（折叠态合法）
          Number.isFinite(props.height)
          ? `${props.height}px`
          : heightMap[props.size]
        : props.height;
  return { width: "100%", height: resolvedHeight, position: "relative" } as Record<string, string>;
});

const panTransform = computed(
  () =>
    `translate(${viewport.transform.value.x}, ${viewport.transform.value.y}) scale(${viewport.transform.value.scale})`,
);

// ── 渲染计算 ────────────────────────────────────────────────
const renderEntities = computed<KgEntity[]>(() =>
  graphData.value.entities.filter(
    (e) => !hiddenEntityTypes.value.has(e.type) && positions.value[e.id],
  ),
);

const { visibleIds, markGridDirty } = useVirtualRender({
  entities: renderEntities,
  positions,
  transform: viewport.transform,
  viewSize: viewport.viewSize,
  // 直接由 schema 推导半径：renderedEntities 依赖 visibleIds，此处引用会形成循环
  getRadii: () => {
    const m = new Map<string, number>();
    for (const e of renderEntities.value) {
      const cfg = resolveEntityType(graphData.value.schema, e.type);
      m.set(e.id, (cfg.size ?? KG_DEFAULT_ENTITY_SIZE) / 2);
    }
    return m;
  },
});

const visibleSet = computed(() => new Set(visibleIds.value));

const renderedEntities = computed(() =>
  renderEntities.value
    .filter((e) => visibleSet.value.has(e.id))
    .map((entity) => {
      const config = resolveEntityType(graphData.value.schema, entity.type);
      const radius = (config.size ?? KG_DEFAULT_ENTITY_SIZE) / 2;
      return { entity, position: positions.value[entity.id] as KgPoint, config, radius };
    }),
);

interface RenderedRelation {
  id: string;
  source: KgPoint;
  target: KgPoint;
  sourceId: string;
  targetId: string;
  color: string;
  dashed?: boolean;
  label?: string;
  highlighted: boolean;
  aggregated: boolean;
  count?: number;
}

const relationsToRender = computed<RenderedRelation[]>(() => {
  const pos = positions.value;
  return graphData.value.relations
    .filter((r) => {
      if (hiddenRelationTypes.value.has(r.type)) return false;
      const s = pos[r.source];
      const t = pos[r.target];
      if (!s || !t) return false;
      if (!visibleSet.value.has(r.source) && !visibleSet.value.has(r.target)) return false;
      return true;
    })
    .map((r) => {
      const cfg = resolveRelationType(graphData.value.schema, r.type);
      const isHi = highlightedIds.value.has(r.source) || highlightedIds.value.has(r.target);
      return {
        id: r.id,
        source: pos[r.source] as KgPoint,
        target: pos[r.target] as KgPoint,
        sourceId: r.source,
        targetId: r.target,
        color: isHi ? "var(--yd-knowledge-graph-relation-active)" : cfg.color!,
        dashed: cfg.dashed,
        label: r.label,
        highlighted: isHi,
        aggregated: false,
        count: undefined,
      };
    });
});

// ── 渲染关系项（统一形状：单条 / 聚合） ──────────────────────────
// 边聚合 LOD：缩放到阈值以下且实体量较大时，按 (sourceType → targetType) 归并为质心连线
const AGGREGATE_LOD_SCALE = 0.3;
const AGG_ENTITY_THRESHOLD = 60;
const useAggregation = computed(
  () =>
    viewport.transform.value.scale <= AGGREGATE_LOD_SCALE &&
    graphData.value.entities.length > AGG_ENTITY_THRESHOLD,
);
const aggregatedRelations = computed<RenderedRelation[]>(() =>
  aggregateRelations(graphData.value, positions.value).map((a) => ({
    id: a.id,
    source: a.source,
    target: a.target,
    sourceId: "",
    targetId: "",
    color: a.color,
    dashed: false,
    label: undefined,
    highlighted: false,
    aggregated: true,
    count: a.count,
  })),
);
const relationsForRender = computed<RenderedRelation[]>(() =>
  useAggregation.value ? aggregatedRelations.value : relationsToRender.value,
);

function onRelationClick(id: string): void {
  const r = graphData.value.relations.find((x) => x.id === id);
  if (!r) return;
  const ends = new Set([r.source, r.target]);
  highlightedIds.value = ends;
  if (props.mode !== "none") selectedIds.value = ends;
  emit("relation-click", r);
}

// ── 探索能力派生数据 ───────────────────────────────────────────
const LABEL_LOD_SCALE = 0.45;

const searchActive = computed(() => searchQuery.value.trim().length > 0);

const matchedIds = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return new Set<string>();
  const set = new Set<string>();
  for (const e of graphData.value.entities) {
    // ⚠️ `label` / `id` 在类型上是必填 string，但 JS 消费者与后端回填的数据常常缺字段；
    // 裸 `.toLowerCase()` 会抛 TypeError（Vue 吞进 errorHandler），实测搜索后**全部实体消失**，
    // 且命中判据还会在 `e.label` 短路时掩盖 `e.id` 的同类缺陷。与 flow-chart 的
    // `use-search.ts`（`node.label?.toLowerCase()`）保持同一口径。
    // id 已由 normalizeGraphData 归一为唯一非空 string（含合成 id），此处无需再判空。
    const typeLabel = resolveEntityType(graphData.value.schema, e.type).label.toLowerCase();
    if (
      (typeof e.label === "string" && e.label.toLowerCase().includes(q)) ||
      e.id.toLowerCase().includes(q) ||
      typeLabel.includes(q)
    ) {
      set.add(e.id);
    }
  }
  return set;
});

const showLabels = computed(() => viewport.transform.value.scale > LABEL_LOD_SCALE);

const detailEntity = computed(
  () => graphData.value.entities.find((e) => e.id === detailEntityId.value) ?? null,
);

// 邻接表与实体索引：随 data 变化重算一次，供高亮/路径/详情复用（避免每次查询全量扫边）。
const adjacency = computed(() => adjacencyMap());
const entityById = computed(() => new Map(graphData.value.entities.map((e) => [e.id, e])));

const detailRelations = computed(() => {
  const e = detailEntity.value;
  if (!e) return [];
  const out: { id: string; direction: "in" | "out"; other: KgEntity; relationTypeLabel: string }[] =
    [];
  for (const r of graphData.value.relations) {
    if (r.source === e.id) {
      const other = entityById.value.get(r.target);
      if (other) {
        out.push({
          id: r.target,
          direction: "out",
          other,
          relationTypeLabel: resolveRelationType(graphData.value.schema, r.type).label,
        });
      }
    } else if (r.target === e.id) {
      const other = entityById.value.get(r.source);
      if (other) {
        out.push({
          id: r.source,
          direction: "in",
          other,
          relationTypeLabel: resolveRelationType(graphData.value.schema, r.type).label,
        });
      }
    }
  }
  return out;
});

// ── 交互 ─────────────────────────────────────────────────────
const canvasEvents = useCanvasEvents({
  svgRef,
  viewport,
  zoomable: zoomableRef,
  pannable: pannableRef,
  onCanvasClick: () => {
    if (props.mode === "none") return;
    selectedIds.value = new Set();
    emit("canvas-click");
  },
});

// 拖拽圈选（多选模式）：与平移互斥，空白处按住拖动即框选
const marquee = useMarquee({
  svgRef,
  enabled: computed(() => props.mode === "multiple"),
  transform: viewport.transform,
  positions,
  getSelectableIds: () => renderedEntities.value.map((item) => item.entity.id),
  getRadii: () => {
    const m = new Map<string, number>();
    for (const item of renderedEntities.value) m.set(item.entity.id, item.radius);
    return m;
  },
  onSelect: (ids, additive) => {
    const next = additive ? new Set(selectedIds.value) : new Set<string>();
    for (const id of ids) next.add(id);
    selectedIds.value = next;
    const picked = graphData.value.entities.filter((e) => next.has(e.id));
    if (picked.length) emit("selection-change", picked);
  },
});

/** 圈选矩形 → 屏幕坐标样式（世界坐标 × scale + 平移） */
const marqueeBox = computed(() => {
  const r = marquee.rect.value;
  if (!r) return null;
  const { scale, x, y } = viewport.transform.value;
  const left = Math.min(r.x0, r.x1);
  const top = Math.min(r.y0, r.y1);
  return {
    x: left * scale + x,
    y: top * scale + y,
    width: Math.abs(r.x1 - r.x0) * scale,
    height: Math.abs(r.y1 - r.y0) * scale,
  };
});

const onWheel = canvasEvents.handleWheel;
const onPointerDown = (e: PointerEvent): void => {
  // 触摸手势交由 touch 事件处理器接管，避免与单指平移/捏合冲突。
  if (e.pointerType === "touch") return;
  if (marquee.handlePointerDown(e)) return;
  canvasEvents.handlePointerDown(e);
};
const onPointerMove = (e: PointerEvent): void => {
  if (marquee.active.value) {
    marquee.handlePointerMove(e);
    return;
  }
  canvasEvents.handlePointerMove(e);
};
/** 框选结束后的第一次 click 属于同一次拖拽手势，须忽略（否则会清空刚选中的实体） */
let suppressCanvasClick = false;
const onPointerUp = (e: PointerEvent): void => {
  if (marquee.active.value) {
    suppressCanvasClick = marquee.handlePointerUp(e);
    return;
  }
  canvasEvents.handlePointerUp(e);
};
const onPointerCancel = (e: PointerEvent): void => {
  if (marquee.active.value) {
    marquee.cancel();
    return;
  }
  canvasEvents.handlePointerCancel(e);
};
const onCanvasClick = (): void => {
  if (suppressCanvasClick) {
    suppressCanvasClick = false;
    return;
  }
  canvasEvents.handleCanvasClick();
};
// 触摸手势（单指平移 / 双指捏合）由 useCanvasEvents 统一管理，与 pointer 事件分离。
const onTouchStart = (e: TouchEvent): void => canvasEvents.handleTouchStart(e);
const onTouchMove = (e: TouchEvent): void => canvasEvents.handleTouchMove(e);
const onTouchEnd = (e: TouchEvent): void => canvasEvents.handleTouchEnd(e);

function onEntityClick(entity: KgEntity, ev: MouseEvent): void {
  if (suppressClick) {
    suppressClick = false; // 刚结束拖拽，忽略本次 click 选中
    return;
  }
  if (pathPickMode.value) {
    handlePathPick(entity);
    ev?.stopPropagation();
    return;
  }
  if (props.mode === "none") {
    emit("entity-click", entity);
    return;
  }
  const next = new Set(selectedIds.value);
  if (props.mode === "multiple" && (ev.ctrlKey || ev.metaKey || ev.shiftKey)) {
    if (next.has(entity.id)) next.delete(entity.id);
    else next.add(entity.id);
  } else {
    next.clear();
    next.add(entity.id);
  }
  selectedIds.value = next;
  if (props.showDetailPanel) detailEntityId.value = entity.id;
  emit("entity-click", entity);
}

function onEntityDblclick(entity: KgEntity, _ev: MouseEvent): void {
  emit("entity-dblclick", entity);
}

function onEntityHover(id: string, value: boolean): void {
  hoveredId.value = value ? id : null;
  if (props.highlightNeighbors) {
    if (value) highlightedIds.value = new Set(neighborIds(id));
    else highlightedIds.value = new Set();
  }
}

// ── 节点拖拽（手动重定位 + 固定） ──────────────────────────────
// 拖拽仅移动节点坐标；其坐标已写入 positions，后续增量布局（preserveExisting）
// 会自动将其固定，避免回弹。拖拽结束后不重跑全量力导，邻居保持原位（手动编排）。
const draggingId = ref<string | null>(null);
let dragPointerId = -1;
let dragStartX = 0;
let dragStartY = 0;
let dragMoved = false;
let suppressClick = false;

function onEntityPointerDown(id: string, e: PointerEvent): void {
  if (e.pointerType === "touch") return; // 触摸拖拽由 touch 手势接管
  e.stopPropagation(); // 阻止触发画布平移 / 圈选
  draggingId.value = id;
  dragPointerId = e.pointerId;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  dragMoved = false;
  window.addEventListener("pointermove", onDragMove);
  window.addEventListener("pointerup", onDragUp);
  // pointercancel：系统手势（滚动/触摸板/笔中断）会取消指针序列，
  // 不监听则 pointerup 永不到来 —— 拖拽态与 window 监听一并卡死
  window.addEventListener("pointercancel", onDragUp);
}

function onDragMove(e: PointerEvent): void {
  // 用 `=== null` 而不是真假判断：`""` 是合法 id（normalizeGraphData 保留它），
  // `!draggingId.value` 会让空串 id 的实体整个拖不动（pointerdown 已生效、
  // 监听也已挂上，唯独移动被丢弃，松手后坐标复原）。
  if (draggingId.value === null) return;
  if (Math.abs(e.clientX - dragStartX) + Math.abs(e.clientY - dragStartY) > 3) dragMoved = true;
  const svg = svgRef.value;
  if (!svg) return;
  const world = clientToWorld(svg, e.clientX, e.clientY, viewport.transform.value);
  const id = draggingId.value;
  // 就地写单个 key：保持 positions 对象引用不变，拖拽期不触发
  // use-virtual-render 的网格全量重建（引用变化才是重建信号）；
  // 松手时统一 markGridDirty 一次，把被拖节点的最终落点同步回网格
  positions.value[id] = { x: world.x, y: world.y };
}

function onDragUp(e: PointerEvent): void {
  if (e.pointerId !== dragPointerId) return;
  window.removeEventListener("pointermove", onDragMove);
  window.removeEventListener("pointerup", onDragUp);
  window.removeEventListener("pointercancel", onDragUp);
  // pointercancel 中断的拖拽没有紧随的 click，无需抑制选中
  if (dragMoved && e.type !== "pointercancel") suppressClick = true;
  else suppressClick = false;
  draggingId.value = null;
  if (dragMoved) markGridDirty(); // 拖拽期网格未重建，结束（含取消）后按最终位置重建一次
}

function toggleEntityType(type: string): void {
  const next = new Set(hiddenEntityTypes.value);
  if (next.has(type)) next.delete(type);
  else next.add(type);
  hiddenEntityTypes.value = next;
  markGridDirty();
}

function toggleRelationType(type: string): void {
  const next = new Set(hiddenRelationTypes.value);
  if (next.has(type)) next.delete(type);
  else next.add(type);
  hiddenRelationTypes.value = next;
}

function onMinimapNavigate(world: { x: number; y: number }): void {
  viewport.centerOn(world.x, world.y);
}

// ── 探索能力（搜索 / 详情 / 路径） ────────────────────────────
function showToast(msg: string): void {
  toastMsg.value = msg;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastMsg.value = "";
  }, 2200);
}

function onEntityToggle(entity: KgEntity): void {
  if (expandedIds.value.has(entity.id)) collapse(entity.id);
  else expand(entity.id);
}

function highlightPath(sourceId: string, targetId: string): KgEntity[] | null {
  const path = findPath(sourceId, targetId);
  if (path && path.length) {
    highlightedIds.value = new Set(path.map((e) => e.id));
    return path;
  }
  highlightedIds.value = new Set();
  return null;
}

function clearHighlight(): void {
  highlightedIds.value = new Set();
  pathPickMode.value = false;
  pathSource.value = null;
}

function fitSelected(): void {
  const ids = [...selectedIds.value];
  if (ids.length === 0) return;
  const pos = positions.value;
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const id of ids) {
    const p = pos[id];
    if (!p) continue;
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  if (!isFinite(minX)) return;
  viewport.fitView({ minX, minY, maxX, maxY }, 60);
}

function handlePathPick(entity: KgEntity): void {
  if (pathSource.value == null) {
    pathSource.value = entity.id;
    showToast(t("knowledgeGraph.pathTarget"));
    return;
  }
  const path = highlightPath(pathSource.value, entity.id);
  if (!path) showToast(t("knowledgeGraph.pathNotFound"));
  pathPickMode.value = false;
  pathSource.value = null;
}

function onFindPathClick(): void {
  pathPickMode.value = !pathPickMode.value;
  pathSource.value = null;
  if (pathPickMode.value) showToast(t("knowledgeGraph.pathSource"));
}

function closeDetail(): void {
  detailEntityId.value = null;
}

function focusSearch(): void {
  searchInputRef.value?.focus();
  searchInputRef.value?.select();
}

function onGlobalKeydown(ev: KeyboardEvent): void {
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "f" && props.showSearch) {
    ev.preventDefault();
    focusSearch();
  }
}

// ── 图查询（纯逻辑） ─────────────────────────────────────────
function adjacencyMap(): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const e of graphData.value.entities) map.set(e.id, new Set());
  for (const r of graphData.value.relations) {
    map.get(r.source)?.add(r.target);
    map.get(r.target)?.add(r.source);
  }
  return map;
}

function neighborIds(id: string): string[] {
  return [...(adjacency.value.get(id) ?? [])];
}

function findPath(sourceId: string, targetId: string): KgEntity[] | null {
  if (sourceId === targetId) return [entityById.value.get(sourceId)!].filter(Boolean) as KgEntity[];
  const adj = adjacency.value;
  const prev = new Map<string, string>();
  const visited = new Set<string>([sourceId]);
  const queue = [sourceId];
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur === targetId) break;
    for (const nb of adj.get(cur) ?? []) {
      if (!visited.has(nb)) {
        visited.add(nb);
        prev.set(nb, cur);
        queue.push(nb);
      }
    }
  }
  if (!visited.has(targetId)) return null;
  const path: string[] = [];
  // 不能用 `while (cur)`：`""` 是合法 id，空串会让循环在第一跳就结束、丢掉源节点。
  let cur: string | undefined = targetId;
  while (cur !== undefined) {
    path.unshift(cur);
    cur = prev.get(cur);
  }
  return path.map((id) => entityById.value.get(id)).filter((e): e is KgEntity => Boolean(e));
}

/**
 * `expandDepth` 自动展开：从 `rootId`（缺省取首个实体）出发做 BFS，
 * 收集距离 0 ~ depth-1 层的实体 id —— 这些节点的「已展开」状态由本计算驱动。
 * 用 computed 而非一次性初始化：`adjacency` 是 computed，异步挂载 / 数据替换后能跟着重算。
 */
const autoExpandedIds = computed(() => {
  const depth = props.expandDepth ?? 0;
  if (depth <= 0) return [] as string[];
  const startId = props.rootId ?? graphData.value.entities[0]?.id;
  // `""` 是合法 id（normalizeGraphData 保留它），`!startId` 会把空串根判成「没有根」，
  // 于是 expandDepth 对整张图静默失效。
  if (startId === undefined || !entityById.value.has(startId)) return [] as string[];

  const adj = adjacency.value;
  const collected: string[] = [];
  const visited = new Set<string>([startId]);
  let frontier = [startId];

  for (let level = 0; level < depth && frontier.length > 0; level++) {
    const nextFrontier: string[] = [];
    for (const id of frontier) {
      collected.push(id);
      for (const nb of adj.get(id) ?? []) {
        if (visited.has(nb)) continue;
        visited.add(nb);
        nextFrontier.push(nb);
      }
    }
    frontier = nextFrontier;
  }
  return collected;
});

/**
 * 自动展开只 preset 展开态，不发 `entity-expand`（那是用户动作的事件语义，
 * 首屏静默发车会让使用方误以为发生了交互）。
 */
watch(
  autoExpandedIds,
  (ids) => {
    if (ids.length === 0) return;
    const next = new Set(expandedIds.value);
    let changed = false;
    for (const id of ids) {
      if (!next.has(id)) {
        next.add(id);
        changed = true;
      }
    }
    if (changed) expandedIds.value = next;
  },
  { immediate: true },
);

// ── 暴露在模板上的事件别名（useCanvasEvents 返回函数，已绑定） ──
function fitView(): void {
  const box = computeBoundingBox(graphData.value.entities, positions.value);
  viewport.fitView(box);
}

// ── Expose（§9.5 命令式动词 + get 前缀） ────────────────────
function focus(id: string): void {
  const p = positions.value[id];
  if (p) {
    focusedId.value = id;
    viewport.centerOn(p.x, p.y);
  }
}

function expand(id: string, direction: "in" | "out" = "out"): void {
  // 未命中任何实体时直接返回：旧实现用 `find()!` 把 `undefined` 当作实体 emit，
  // 消费者监听器里 `entity.id` 立即抛 TypeError（无 id 实体叠在同一坐标时更易触发）。
  const target = entityById.value.get(id);
  if (!target) return;
  const next = new Set(expandedIds.value);
  next.add(id);
  expandedIds.value = next;
  emit("entity-expand", target, direction);
}

function collapse(id: string): void {
  const next = new Set(expandedIds.value);
  next.delete(id);
  expandedIds.value = next;
}

function expandAll(): void {
  const next = new Set(expandedIds.value);
  for (const e of graphData.value.entities) {
    if (!next.has(e.id)) {
      next.add(e.id);
      emit("entity-expand", e, "out");
    }
  }
  expandedIds.value = next;
}

function collapseAll(): void {
  expandedIds.value = new Set();
}

function getNeighbors(id: string): KgEntity[] {
  return neighborIds(id)
    .map((nid) => entityById.value.get(nid))
    .filter((e): e is KgEntity => Boolean(e));
}

function getSelected(): KgEntity[] {
  return [...selectedIds.value]
    .map((id) => graphData.value.entities.find((e) => e.id === id))
    .filter((e): e is KgEntity => Boolean(e));
}

async function exportSvgString(full = true): Promise<string> {
  const svg = svgRef.value;
  if (!svg) return "";
  const clone = svg.cloneNode(true) as SVGSVGElement;
  if (full) {
    const b = computeBoundingBox(graphData.value.entities, positions.value);
    if (b) {
      const pad = 40;
      const w = b.maxX - b.minX + pad * 2;
      const h = b.maxY - b.minY + pad * 2;
      clone.setAttribute("viewBox", `${b.minX - pad} ${b.minY - pad} ${w} ${h}`);
      clone.setAttribute("width", String(w));
      clone.setAttribute("height", String(h));
      const world = clone.querySelector("g[transform]");
      if (world) world.setAttribute("transform", "translate(0,0) scale(1)");
    }
  }
  // 实体 / 关系名来自消费者的 `data`：`XMLSerializer` 只转义 `<` `&` `"`，
  // 不过滤 XML 1.0 非法码点 —— 带一个控制字符就让整份 `.svg` 不良构。
  const xml = new XMLSerializer().serializeToString(clone);
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + stripXmlIllegalChars(xml);
}

async function exportSvg(): Promise<string> {
  return exportSvgString(true);
}

async function exportPng(scale = 2): Promise<string> {
  const svg = svgRef.value;
  if (!svg) return "";
  // `scale` 是公开方法的可选参数（`exportPng(2)`），`Math.max(1, Math.round(w * scale))`
  // 是**假守卫**：`Math.max` 对 `NaN` 原样返回 ⇒ `canvas.width = NaN` 被浏览器钳回
  // 默认 300×150，导出图静默降级成缩略图；`Infinity` / 负数 / `0` 同理。
  const pixelRatio = typeof scale === "number" && Number.isFinite(scale) && scale > 0 ? scale : 2;
  const xml = await exportSvgString(true);
  const b = computeBoundingBox(graphData.value.entities, positions.value);
  const pad = 40;
  const w = b ? b.maxX - b.minX + pad * 2 : 800;
  const h = b ? b.maxY - b.minY + pad * 2 : 480;
  const svgBlob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * pixelRatio));
      canvas.height = Math.max(1, Math.round(h * pixelRatio));
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/png"));
      } else {
        reject(new Error("canvas context unavailable"));
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("svg render failed"));
    };
    img.src = url;
  });
  return dataUrl;
}

defineExpose({
  fitView,
  zoomIn: viewport.zoomIn,
  zoomOut: viewport.zoomOut,
  resetZoom: viewport.resetZoom,
  focus,
  expand,
  collapse,
  expandAll,
  collapseAll,
  findPath,
  getNeighbors,
  getSelected,
  highlightPath,
  clearHighlight,
  fitSelected,
  exportPng,
  exportSvg,
});

// ── 视图尺寸观测 ─────────────────────────────────────────────
const resizeObserver = useResizeObserver((entries) => {
  const entry = entries[0];
  if (entry) {
    const cr = entry.contentRect;
    viewport.setViewSize(cr.width || 800, cr.height || 480);
  }
});

onMounted(() => {
  const el = containerRef.value;
  if (el) {
    const rect = el.getBoundingClientRect();
    viewport.setViewSize(rect.width || 800, rect.height || 480);
    resizeObserver.observe(el);
  }
  nextTick(() => relayout());
  if (typeof window !== "undefined") window.addEventListener("keydown", onGlobalKeydown);
});

onBeforeUnmount(() => {
  resizeObserver.disconnect();
  if (typeof window !== "undefined") window.removeEventListener("keydown", onGlobalKeydown);
  if (toastTimer) clearTimeout(toastTimer);
  // 拖拽中卸载：window 级拖拽监听必须摘除，否则闭包泄漏且卸载后仍响应指针
  window.removeEventListener("pointermove", onDragMove);
  window.removeEventListener("pointerup", onDragUp);
  window.removeEventListener("pointercancel", onDragUp);
});

// 选择变化通知
watch(selectedIds, () => {
  emit("selection-change", getSelected());
});

void containerRef;
</script>
