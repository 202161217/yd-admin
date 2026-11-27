import { ref, watch, type Ref } from "vue";
import type { KgLayoutConfig, KgLayoutType, KgPositions, KnowledgeGraphData } from "./types";
import { simulateForce } from "./force-simulation";
import { circularLayout, concentricLayout, radialLayout } from "./circular-layout";
import { computeBoundingBox } from "./utils";
import type { UseViewportReturn } from "./use-viewport";
import type { GraphLayoutEngine } from "./engines/types";

export interface UseGraphLayoutParams {
  data: Ref<KnowledgeGraphData>;
  type: Ref<KgLayoutType>;
  config: Ref<KgLayoutConfig>;
  rootId?: Ref<string | undefined>;
  viewport: UseViewportReturn;
  /** 可插拔的力导向布局引擎（默认 kg-force）；仅对 force 类型生效 */
  engine?: GraphLayoutEngine;
  /** 布局结束回调（仅当坐标发生变化时触发） */
  onLayoutEnd?: (positions: KgPositions) => void;
}

export function useGraphLayout(params: UseGraphLayoutParams) {
  const positions = ref<KgPositions>({});

  function compute(
    data: KnowledgeGraphData | undefined,
    type: KgLayoutType,
    config: KgLayoutConfig,
    rootId?: string,
    initial?: KgPositions,
  ): KgPositions {
    // data 未就绪时按空图算坐标：布局是绘制的前置步骤，空图应当产出空坐标而不是抛错
    const graph = data ?? { entities: [], relations: [] };
    const layoutSize = { width: config.width, height: config.height };
    switch (type) {
      case "preset": {
        const preset: KgPositions = {};
        for (const e of graph.entities) {
          // `typeof x === "number"` 拦不住 `NaN` / `±Infinity` —— 它们都是合法 `number`。
          // 坏坐标一旦进 positions，`computeBoundingBox` 的 min/max 累加器被污染
          // （`Math.min(NaN, …)` 返回 NaN）⇒ `fitView` 算出 `scale: NaN` ⇒ 整图空白；
          // 同时 `onLayoutEnd` 把坏坐标交给消费者。缺坐标的实体按「未定位」跳过。
          if (
            typeof e.x === "number" &&
            Number.isFinite(e.x) &&
            typeof e.y === "number" &&
            Number.isFinite(e.y)
          ) {
            preset[e.id] = { x: e.x, y: e.y };
          }
        }
        return preset;
      }
      case "circular":
        return circularLayout(graph.entities, layoutSize);
      case "radial":
        return radialLayout(graph.entities, graph.relations, rootId, layoutSize);
      case "concentric":
        return concentricLayout(graph.entities, layoutSize);
      case "force":
      default: {
        // 大规模图默认开启 Barnes-Hut（O(N log N)），避免朴素 O(N²) 斥力。
        const forceConfig: KgLayoutConfig = {
          ...config,
          barnesHut: config.barnesHut ?? graph.entities.length > 200,
        };
        // 传入现有坐标 → 增量布局：保留已定位节点，仅松弛新增节点，
        // 避免每次展开都从随机初值重跑全量力导导致布局跳变。
        const hasInitial = !!initial && Object.keys(initial).length > 0;
        if (hasInitial) forceConfig.preserveExisting = true;
        const ctx = { rootId, initial: hasInitial ? initial : undefined };
        if (params.engine) return params.engine.compute(graph, forceConfig, ctx);
        return simulateForce(graph.entities, graph.relations, forceConfig, ctx.initial);
      }
    }
  }

  function relayout(): void {
    // 力导使用已有坐标作为初值，实现增量布局。
    const initial = params.type.value === "force" ? positions.value : undefined;
    const next = compute(
      params.data.value,
      params.type.value,
      params.config.value,
      params.rootId?.value,
      initial,
    );
    positions.value = next;
    const box = computeBoundingBox(params.data.value?.entities ?? [], next);
    params.viewport.fitView(box);
    params.onLayoutEnd?.(next);
  }

  // 数据/类型/配置变化时重算。
  // 注意：这里必须基于「结构签名」而非数组引用 —— 消费者常用
  // `data.entities.push(...)` 原地追加节点（如展开邻居），引用不变时
  // 仅监听引用会导致新节点永远拿不到坐标、无法渲染。config 同理用
  // JSON 比对避免深层响应式误触发。
  //
  // `data` 是必需 prop，但组件渲染与布局是两条独立的路径：挂载后
  // `nextTick(() => relayout())` 可能早于父级把 data 传下来，此时读
  // `entities` 会抛未捕获 rejection（同步渲染看起来正常，只有控制台报错）。
  // 这里按空图处理，宁可渲染空画布也不抛。
  const entitiesOf = (data?: KnowledgeGraphData) => data?.entities ?? [];
  const relationsOfRecord = (data?: KnowledgeGraphData) => data?.relations ?? [];

  watch(
    [
      () =>
        entitiesOf(params.data.value)
          .map((e) => `${e.id}:${e.x ?? ""}:${e.y ?? ""}`)
          .join("|"),
      () =>
        relationsOfRecord(params.data.value)
          .map((r) => `${r.id}:${r.source}:${r.target}`)
          .join("|"),
      () => params.type.value,
      () => JSON.stringify(params.config.value),
      () => params.rootId?.value,
    ],
    () => relayout(),
    { immediate: true },
  );

  return { positions, relayout };
}
