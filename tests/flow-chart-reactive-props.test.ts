/**
 * N-5 ~ N-21 回归测试：flow-chart 各 composable / 组件的 props 响应式契约。
 *
 * 这一组缺陷同属「setup 期快照」家族：调用侧把 props 的当前值传进 composable，
 * 或 composable 在 setup 里解构 / 一次性求值，导致 prop 后续变更永不生效。
 * 每条测试都通过 ref / getter 驱动变更，并断言变更后的行为确实改变。
 */
import { describe, expect, test, vi } from "vite-plus/test";
import { computed, defineComponent, h, nextTick, ref, type MaybeRefOrGetter, type Ref } from "vue";
import { mount } from "@vue/test-utils";
import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";

/** 等一帧：拖拽位置更新已合帧到 rAF，事件在帧回调中到达 */
async function raf(): Promise<void> {
  await new Promise((r) => requestAnimationFrame(() => r(null)));
}
import { useConnectionRender } from "../src/components/data-display/flow-chart/use-connection-render";
import { useContextMenu } from "../src/components/data-display/flow-chart/use-context-menu";
import { useCanvasEvents } from "../src/components/data-display/flow-chart/use-canvas-events";
import { useNodeInteraction } from "../src/components/data-display/flow-chart/use-node-interaction";
import { useBezierRoute } from "../src/components/data-display/flow-chart/use-bezier-route";
import { useClipboard } from "../src/components/data-display/flow-chart/use-clipboard";
import { useDragResize } from "../src/components/data-display/flow-chart/use-drag-resize";
import { useFlowAnimation } from "../src/components/data-display/flow-chart/use-flow-animation";
import { useFlowShortcuts } from "../src/components/data-display/flow-chart/use-flow-shortcuts";
import { useGridSnap } from "../src/components/data-display/flow-chart/use-grid-snap";
import { useHistory } from "../src/components/data-display/flow-chart/use-history";
import { useKeyboardShortcuts } from "../src/components/data-display/flow-chart/use-keyboard-shortcuts";
import { useMinimap } from "../src/components/data-display/flow-chart/use-minimap";
import { useSelection } from "../src/components/data-display/flow-chart/use-selection";
import { useVirtualRender } from "../src/components/data-display/flow-chart/use-virtual-render";
import type {
  FlowAnimationConfig,
  FlowConnection,
  FlowNode,
  LayoutDirection,
  MinimapConfig,
  StencilNode,
} from "../src/components/data-display/flow-chart/types";
import type { ContextMenuItem } from "../src/components/feedback/context-menu/types";

function node(id: string, x: number, y: number): FlowNode {
  return { id, type: "rect", x, y, width: 120, height: 60, label: id };
}

// ─── N-5：useConnectionRender.layoutDirection ────────────────────────────

describe("N-5: useConnectionRender layoutDirection 响应式", () => {
  test("layoutDirection getter 切换后 rank-aware 端口选择即时改变", () => {
    // 几何启发式（absDx>absDy → 水平出）与 TB rank-aware（垂直出）刻意冲突，
    // 只有真正读到 layoutDirection 才会改变结果。
    const nodes = computed<FlowNode[]>(() => [node("n1", 0, 0), node("n2", 160, 140)]);
    const connections = computed<FlowConnection[]>(() => [{ id: "c1", from: "n1", to: "n2" }]);
    const dir = ref<LayoutDirection>("TB");
    const activeRoutingStyle = ref<"bezier" | "orthogonal" | "straight" | "manhattan">(
      "orthogonal",
    );

    const { connectionRenderData } = useConnectionRender(
      nodes,
      connections,
      connections,
      connections,
      {
        activeRoutingStyle,
        bezierRouteData: computed(() => []),
        rankMap: computed(
          () =>
            new Map([
              ["n1", 0],
              ["n2", 1],
            ]),
        ),
        layoutDirection: () => dir.value,
      },
    );

    // TB：首条分支跟随纵向主轴，从底边中点出
    expect(connectionRenderData.value[0]?.exitX).toBe(60);
    expect(connectionRenderData.value[0]?.exitY).toBe(60);

    dir.value = "LR";
    // LR：改为从右边中点出
    expect(connectionRenderData.value[0]?.exitX).toBe(120);
    expect(connectionRenderData.value[0]?.exitY).toBe(30);
  });
});

// ─── N-6：useContextMenu 打开时求值 ──────────────────────────────────────

function menuNodes(): Ref<FlowNode[]> {
  return ref([node("n1", 0, 0), node("n2", 200, 0)]);
}
function menuConnections(): Ref<FlowConnection[]> {
  return ref([{ id: "c1", from: "n1", to: "n2" }]);
}

describe("N-6: useContextMenu 菜单项打开时求值", () => {
  test("默认菜单标签在打开时按当前语言解析", async () => {
    const { setLocale } = await import("../src/locales/index.js");
    const nodes = menuNodes();
    const { state, showNodeMenu, hideMenu } = useContextMenu(nodes, menuConnections(), {});

    try {
      showNodeMenu("n1", 10, 10);
      const zhCopy = state.value.items.find((i) => i.key === "copy")?.label;
      expect(zhCopy).toBe("复制");

      hideMenu();
      await setLocale("en-US");
      showNodeMenu("n1", 10, 10);
      expect(state.value.items.find((i) => i.key === "copy")?.label).toBe("Copy");
      expect(state.value.items.find((i) => i.key === "delete")?.label).toBe("Delete");
    } finally {
      await setLocale("zh-CN");
    }
  });

  test("readonly getter 翻转后即时阻止菜单打开", () => {
    const ro = ref(false);
    const nodes = menuNodes();
    const { state, showNodeMenu, showCanvasMenu, hideMenu } = useContextMenu(
      nodes,
      menuConnections(),
      { readonly: () => ro.value },
    );

    showNodeMenu("n1", 0, 0);
    expect(state.value.visible).toBe(true);

    hideMenu();
    ro.value = true;
    showNodeMenu("n1", 0, 0);
    expect(state.value.visible).toBe(false);
    showCanvasMenu(0, 0);
    expect(state.value.visible).toBe(false);
  });

  test("nodeMenuItems getter 变更后即时并入自定义项", () => {
    const extra = ref<ContextMenuItem[]>([]);
    const nodes = menuNodes();
    const { state, showNodeMenu } = useContextMenu(nodes, menuConnections(), {
      nodeMenuItems: () => extra.value,
    });

    showNodeMenu("n1", 0, 0);
    expect(state.value.items.some((i) => i.key === "custom")).toBe(false);

    extra.value = [{ key: "custom", label: "自定义" }];
    showNodeMenu("n1", 0, 0);
    expect(state.value.items.at(-1)?.key).toBe("custom");
  });
});

// ─── N-7：useCanvasEvents 开关 / 阈值响应式 ─────────────────────────────

interface CanvasHarness {
  zoom: Ref<number>;
  panX: Ref<number>;
  panY: Ref<number>;
  isPanning: Ref<boolean>;
  handlers: ReturnType<typeof useCanvasEvents>;
}

function makeCanvas(opts: Parameters<typeof useCanvasEvents>[0]): CanvasHarness {
  const zoom = ref(1);
  const panX = ref(0);
  const panY = ref(0);
  const isPanning = ref(false);
  const handlers = useCanvasEvents({
    svgRef: ref(null),
    zoom,
    panX,
    panY,
    isPanning,
    panStartX: ref(0),
    panStartY: ref(0),
    selectionBox: ref(null),
    isSelectionBoxActive: ref(false),
    connectionTargetNodeId: ref(null),
    displayNodes: ref<FlowNode[]>([]),
    clearSelection: () => {},
    selectNodes: () => {},
    updateConnectionPosition: () => {},
    isConnectionActive: () => false,
    ...opts,
  });
  return { zoom, panX, panY, isPanning, handlers };
}

function wheelEvent(deltaY: number) {
  return {
    deltaY,
    clientX: 100,
    clientY: 100,
    preventDefault: () => {},
    currentTarget: { getBoundingClientRect: () => ({ left: 0, top: 0 }) },
  } as unknown as WheelEvent;
}

describe("N-7: useCanvasEvents 开关与阈值响应式", () => {
  test("readonly 由 false 翻转为 true 后中键平移即时失效", () => {
    const ro = ref(false);
    const { isPanning, handlers } = makeCanvas({
      readonly: () => ro.value,
      editable: true,
      pannable: true,
      autoFit: false,
      zoomable: true,
      minZoom: 0.2,
      maxZoom: 4,
    });

    handlers.handleSvgMouseDown({ button: 1, clientX: 10, clientY: 10 } as unknown as MouseEvent);
    expect(isPanning.value).toBe(true);

    isPanning.value = false;
    ro.value = true;
    handlers.handleSvgMouseDown({ button: 1, clientX: 10, clientY: 10 } as unknown as MouseEvent);
    expect(isPanning.value).toBe(false);
  });

  test("maxZoom getter 提高后滚轮缩放即时突破旧上限", () => {
    const maxZoom = ref(1);
    const { zoom, handlers } = makeCanvas({
      readonly: false,
      editable: false,
      pannable: true,
      autoFit: false,
      zoomable: true,
      minZoom: 0.2,
      maxZoom: () => maxZoom.value,
    });

    handlers.handleWheel(wheelEvent(-100));
    expect(zoom.value).toBe(1);

    maxZoom.value = 3;
    handlers.handleWheel(wheelEvent(-100));
    expect(zoom.value).toBeGreaterThan(1);
  });

  test("autoFit getter 关闭后滚轮缩放即时生效", () => {
    const autoFit = ref(true);
    const { zoom, handlers } = makeCanvas({
      readonly: false,
      editable: false,
      pannable: true,
      autoFit: () => autoFit.value,
      zoomable: true,
      minZoom: 0.2,
      maxZoom: 4,
    });

    handlers.handleWheel(wheelEvent(-100));
    expect(zoom.value).toBe(1);

    autoFit.value = false;
    handlers.handleWheel(wheelEvent(-100));
    expect(zoom.value).not.toBe(1);
  });
});

// ─── N-8：useNodeInteraction 开关响应式 ─────────────────────────────────

interface InteractionHarness {
  calls: { nodeClicks: FlowNode[]; connections: Array<{ id: string; x: number; y: number }> };
  handlers: ReturnType<typeof useNodeInteraction>;
}

function makeInteraction(
  opts: Partial<Parameters<typeof useNodeInteraction>[0]> = {},
): InteractionHarness {
  const calls = {
    nodeClicks: [] as FlowNode[],
    connections: [] as { id: string; x: number; y: number }[],
  };
  const handlers = useNodeInteraction({
    svgRef: ref(null),
    inlineEditActive: ref(false),
    connectionRenderData: ref([]),
    connectionsRef: ref<FlowConnection[]>([]),
    readonly: false,
    editable: true,
    connectable: true,
    selectNode: () => {},
    selectConnection: () => {},
    startEditNode: () => {},
    startEditConnection: () => {},
    showNodeMenu: () => {},
    showConnectionMenu: () => {},
    showCanvasMenu: () => {},
    startCreateConnection: (id, x, y) => calls.connections.push({ id, x, y }),
    emitNodeClick: (n) => calls.nodeClicks.push(n),
    emitNodeSelect: () => {},
    emitConnectionSelect: () => {},
    emitContextMenu: () => {},
    contextMenuHandleSelect: () => {},
    contextMenuState: ref({ targetType: "canvas", targetId: null }),
    hideMenu: () => {},
    selectedNodeIds: ref(new Set<string>()),
    ...opts,
  });
  return { calls, handlers };
}

describe("N-8: useNodeInteraction readonly / connectable 响应式", () => {
  test("readonly getter 翻转后节点点击即时停止上抛", () => {
    const ro = ref(false);
    const { calls, handlers } = makeInteraction({ readonly: () => ro.value });
    const n = node("n1", 0, 0);

    handlers.handleNodeClick({ ctrlKey: false } as unknown as MouseEvent, n);
    expect(calls.nodeClicks).toHaveLength(1);

    ro.value = true;
    handlers.handleNodeClick({ ctrlKey: false } as unknown as MouseEvent, n);
    expect(calls.nodeClicks).toHaveLength(1);
  });

  test("connectable getter 打开后端口按下即时开始连线", () => {
    const connectable = ref(false);
    const { calls, handlers } = makeInteraction({ connectable: () => connectable.value });
    const n = node("n1", 0, 0);
    const e = { stopPropagation: () => {} } as unknown as MouseEvent;

    handlers.handlePortMouseDown(e, n, "right");
    expect(calls.connections).toHaveLength(0);

    connectable.value = true;
    handlers.handlePortMouseDown(e, n, "right");
    expect(calls.connections).toEqual([{ id: "n1", x: 120, y: 30 }]);
  });
});

// ─── 组件级：prop 变更即时生效（N-7 / N-8 / N-9 / N-10 调用侧） ──────────

const chartNodes: FlowNode[] = [node("n1", 0, 0), node("n2", 200, 120)];
const chartConnections: FlowConnection[] = [{ id: "c1", from: "n1", to: "n2" }];

// happy-dom 的 createSVGPoint 返回值没有 matrixTransform，组件级拖拽走不到 clientToSvg。
// 恒等变换桩让 SVG 坐标等于指针坐标，落点断言才有确定语义。
SVGSVGElement.prototype.createSVGPoint = function (this: SVGSVGElement) {
  const point = { x: 0, y: 0, matrixTransform: () => ({ x: point.x, y: point.y }) };
  return point;
} as unknown as SVGSVGElement["createSVGPoint"];

function mountChart(props: Record<string, unknown> = {}) {
  return mount(YdFlowChart, {
    props: {
      nodes: chartNodes,
      connections: chartConnections,
      width: 800,
      height: 600,
      ...props,
    },
    global: { stubs: { teleport: true } },
    attachTo: document.body,
  });
}

function connectionPath(wrapper: ReturnType<typeof mountChart>): string {
  return wrapper.find(".yd-flow-chart__connection-path").attributes("d") ?? "";
}

function connectionPaths(wrapper: ReturnType<typeof mountChart>): string[] {
  return wrapper.findAll(".yd-flow-chart__connection-path").map((el) => el.attributes("d") ?? "");
}

describe("组件级 prop 采纳（N-7 / N-8 / N-9 / N-10）", () => {
  test("routingStyle prop 由 bezier 切到 orthogonal 后连线 path 即时改写", async () => {
    const wrapper = mountChart();
    const bezier = connectionPath(wrapper);
    expect(bezier).toContain(" C ");

    await wrapper.setProps({ routingStyle: "orthogonal" });
    const orthogonal = connectionPath(wrapper);
    expect(orthogonal).not.toBe(bezier);
    expect(orthogonal).toContain(" L ");
    expect(orthogonal).not.toContain(" C ");
  });

  test("minimap prop 打开后小地图即时出现", async () => {
    const wrapper = mountChart({ minimap: false });
    expect(wrapper.find(".yd-flow-chart__minimap").exists()).toBe(false);

    await wrapper.setProps({ minimap: true });
    expect(wrapper.find(".yd-flow-chart__minimap").exists()).toBe(true);
  });

  test("nodes prop 保持不变、内部新增节点后小地图仍出现（读内部状态而非 prop 快照）", async () => {
    const wrapper = mountChart({ nodes: [], connections: [], minimap: true, editable: true });
    expect(wrapper.find(".yd-flow-chart__minimap").exists()).toBe(false);

    const template = {
      id: "tpl",
      type: "rect",
      label: "New",
      width: 120,
      height: 60,
    } as StencilNode;
    (
      wrapper.vm as unknown as {
        addNodeFromStencil: (t: StencilNode, x: number, y: number) => unknown;
      }
    ).addNodeFromStencil(template, 100, 100);
    await nextTick();

    expect(wrapper.find(".yd-flow-chart__minimap").exists()).toBe(true);
  });

  test("connectable prop 打开后端口按下即时创建临时连线", async () => {
    // 端口圈由节点数据显式声明，故用带 ports 的图
    const portedNodes: FlowNode[] = [
      {
        id: "p1",
        type: "rect",
        x: 0,
        y: 0,
        width: 120,
        height: 60,
        label: "P1",
        ports: [{ id: "out", position: "right", visible: true }],
      },
    ];
    const wrapper = mountChart({
      nodes: portedNodes,
      connections: [],
      editable: true,
      connectable: false,
    });
    await wrapper.setProps({ connectable: true });
    const ports = wrapper.findAll(".yd-flow-chart__port");
    expect(ports.length).toBeGreaterThan(0);
    expect(wrapper.find(".yd-flow-chart__temp-connection").exists()).toBe(false);

    await ports[0]!.trigger("mousedown");
    expect(wrapper.find(".yd-flow-chart__temp-connection").exists()).toBe(true);
  });

  test("readonly prop 打开后新的中键平移即时失效", async () => {
    const wrapper = mountChart({ editable: true, readonly: false, autoFit: false });
    const svg = wrapper.find(".yd-flow-chart__svg");
    const viewTransform = () => wrapper.find(".yd-flow-chart__svg > g").attributes("transform");

    await svg.trigger("mousedown", { button: 1, clientX: 40, clientY: 40 });
    await svg.trigger("mousemove", { clientX: 140, clientY: 90 });
    const moved = viewTransform();
    expect(moved).toContain("translate(100, 50)");
    await svg.trigger("mouseup", { clientX: 140, clientY: 90 });

    await wrapper.setProps({ readonly: true });
    await svg.trigger("mousedown", { button: 1, clientX: 0, clientY: 0 });
    await svg.trigger("mousemove", { clientX: 200, clientY: 200 });
    expect(viewTransform()).toBe(moved);
  });

  test("layoutDirection 切换后连线路径与直接以新方向挂载等价（N-5 调用侧）", async () => {
    const chartProps = { autoLayout: true, routingStyle: "orthogonal" } as const;
    const mountedTB = mountChart({ ...chartProps, layoutDirection: "TB" });
    const mountedLR = mountChart({ ...chartProps, layoutDirection: "LR" });

    // 前提：两种方向的默认挂载确实不同，否则下面的等价断言会退化成恒真
    const tbPaths = connectionPaths(mountedTB);
    const lrPaths = connectionPaths(mountedLR);
    expect(tbPaths.length).toBe(chartConnections.length);
    expect(tbPaths.every((d) => d.length > 0)).toBe(true);
    expect(tbPaths).not.toEqual(lrPaths);

    await mountedLR.setProps({ layoutDirection: "TB" });
    expect(connectionPaths(mountedLR)).toEqual(tbPaths);
  });

  test("nodeMenuItems prop 增删即时反映到右键菜单（N-6 调用侧）", async () => {
    const wrapper = mountChart({ nodeMenuItems: [{ key: "custom", label: "自定义项" }] });
    await wrapper.find('[data-node-id="n1"]').trigger("contextmenu", { clientX: 20, clientY: 20 });
    expect(wrapper.findAll(".yd-context-menu__item-label").map((el) => el.text())).toContain(
      "自定义项",
    );

    await wrapper.setProps({ nodeMenuItems: [] });
    await wrapper.find(".yd-context-menu__item-label").trigger("click");
    await wrapper.find('[data-node-id="n1"]').trigger("contextmenu", { clientX: 20, clientY: 20 });
    expect(wrapper.findAll(".yd-context-menu__item-label").map((el) => el.text())).not.toContain(
      "自定义项",
    );
  });

  test("readonly 由 true 切到 false 后右键菜单即时可用（N-6 调用侧）", async () => {
    const wrapper = mountChart({ readonly: true });
    await wrapper.find('[data-node-id="n1"]').trigger("contextmenu", { clientX: 20, clientY: 20 });
    expect(wrapper.find(".yd-context-menu").exists()).toBe(false);

    await wrapper.setProps({ readonly: false });
    await wrapper.find('[data-node-id="n1"]').trigger("contextmenu", { clientX: 20, clientY: 20 });
    expect(wrapper.find(".yd-context-menu").exists()).toBe(true);
    expect(wrapper.findAll(".yd-context-menu__item-label").map((el) => el.text())).toContain(
      "复制",
    );
  });

  test("readonly prop 打开后节点点击即时停止上抛（N-8 调用侧）", async () => {
    const wrapper = mountChart({ readonly: false, editable: true });
    const target = wrapper.find('[data-node-id="n1"]');
    await target.trigger("click");
    expect(wrapper.emitted("node-click")).toHaveLength(1);

    await wrapper.setProps({ readonly: true });
    await target.trigger("click");
    expect(wrapper.emitted("node-click")).toHaveLength(1);
  });
});

// ─── N-11：useDragResize 开关 / 图数据来源响应式 ─────────────────────────

function mouseEvent(clientX: number, clientY: number): MouseEvent {
  return {
    clientX,
    clientY,
    button: 0,
    ctrlKey: false,
    metaKey: false,
    target: null,
    preventDefault: () => {},
    stopPropagation: () => {},
  } as unknown as MouseEvent;
}

interface DragHarness {
  calls: {
    pushHistory: number;
    positionChange: Array<{ id: string; x: number; y: number }>;
    rotationChange: Array<{ id: string; rotation: number }>;
    dragEnd: Array<{ id: string; x: number; y: number }>;
    snapLines: number;
  };
  nodes: Ref<FlowNode[]>;
  drag: ReturnType<typeof useDragResize>;
}

function makeDragResize(overrides: Partial<Parameters<typeof useDragResize>[0]> = {}): DragHarness {
  const nodes = ref<FlowNode[]>([node("n1", 0, 0)]);
  const calls = {
    pushHistory: 0,
    positionChange: [] as Array<{ id: string; x: number; y: number }>,
    rotationChange: [] as Array<{ id: string; rotation: number }>,
    dragEnd: [] as Array<{ id: string; x: number; y: number }>,
    snapLines: 0,
  };
  const drag = useDragResize({
    svgRef: ref(null),
    displayNodes: computed(() => nodes.value),
    propsNodes: () => nodes.value,
    readonly: false,
    editable: true,
    autoFit: false,
    connectionTargetNodeId: ref(null),
    selection: { selectedNodeIds: ref(new Set<string>()), selectNode: () => {} },
    gridSnap: { enabled: ref(false), snapNodePosition: (x, y) => ({ x, y }) },
    isGridSnapEnabled: ref(false),
    snapline: {
      computeSnapLines: () => {
        calls.snapLines++;
        return { dx: 0, dy: 0 };
      },
      clearSnapLines: () => {},
    },
    isSnaplineEnabled: ref(true),
    createConnection: {
      state: ref({ active: false, fromNodeId: null }),
      updateCreatePosition: () => {},
      completeCreate: () => {},
    },
    onPushHistory: () => {
      calls.pushHistory++;
    },
    onPositionChange: (id, x, y) => calls.positionChange.push({ id, x, y }),
    onRotationChange: (id, rotation) => calls.rotationChange.push({ id, rotation }),
    onNodeDragStart: () => {},
    onNodeDragEnd: (id, x, y) => calls.dragEnd.push({ id, x, y }),
    ...overrides,
  });
  return { calls, nodes, drag };
}

describe("N-11: useDragResize 开关与图数据来源响应式", () => {
  test("readonly getter 翻转后拖拽 / 缩放 / 旋转按下即时全部拒止", () => {
    const ro = ref(false);
    const { calls, drag } = makeDragResize({ readonly: () => ro.value });
    const n1 = node("n1", 0, 0);

    drag.handleNodeMouseDown(mouseEvent(5, 5), n1);
    drag.handleGlobalMouseMove(mouseEvent(40, 40));
    expect(calls.positionChange).toEqual([{ id: "n1", x: 35, y: 35 }]);
    drag.handleGlobalMouseUp(mouseEvent(40, 40));
    drag.handleResizeMouseDown(mouseEvent(120, 60), n1, "se");
    drag.handleGlobalMouseUp(mouseEvent(120, 60));
    drag.handleRotationMouseDown(mouseEvent(60, 60), n1);
    drag.handleGlobalMouseUp(mouseEvent(60, 60));
    // 三种按下动作在可编辑态都放行（各自推一次历史）
    expect(calls.pushHistory).toBe(3);

    ro.value = true;
    drag.handleNodeMouseDown(mouseEvent(5, 5), n1);
    drag.handleResizeMouseDown(mouseEvent(120, 60), n1, "se");
    drag.handleRotationMouseDown(mouseEvent(60, 60), n1);
    drag.handleGlobalMouseMove(mouseEvent(400, 400));
    expect(calls.pushHistory).toBe(3);
    expect(calls.positionChange).toHaveLength(1);
    expect(calls.rotationChange).toHaveLength(0);
  });

  test("autoFit getter 翻转即时改变对齐参考线门控", () => {
    const autoFit = ref(false);
    const { calls, drag } = makeDragResize({ autoFit: () => autoFit.value });
    const n1 = node("n1", 0, 0);

    drag.handleNodeMouseDown(mouseEvent(5, 5), n1);
    drag.handleGlobalMouseMove(mouseEvent(40, 40));
    expect(calls.snapLines).toBe(1);

    autoFit.value = true;
    drag.handleGlobalMouseMove(mouseEvent(60, 60));
    expect(calls.snapLines).toBe(1);

    autoFit.value = false;
    drag.handleGlobalMouseMove(mouseEvent(80, 80));
    expect(calls.snapLines).toBe(2);
  });

  test("propsNodes 传 getter 时 mouseup 读到最新节点，传数组快照则读到旧值", () => {
    const live = makeDragResize();
    live.drag.handleNodeMouseDown(mouseEvent(5, 5), node("n1", 0, 0));
    live.nodes.value = [{ id: "n1", type: "rect", x: 77, y: 88, width: 120, height: 60 }];
    live.drag.handleGlobalMouseUp(mouseEvent(40, 40));
    expect(live.calls.dragEnd).toEqual([{ id: "n1", x: 77, y: 88 }]);

    // 改造前的传参形态：数组快照 → 只能报告 setup 期那份数据
    const stale = node("n1", 0, 0);
    const fixed = makeDragResize({ propsNodes: [stale] });
    fixed.drag.handleNodeMouseDown(mouseEvent(5, 5), stale);
    fixed.nodes.value = [{ id: "n1", type: "rect", x: 77, y: 88, width: 120, height: 60 }];
    fixed.drag.handleGlobalMouseUp(mouseEvent(40, 40));
    expect(fixed.calls.dragEnd).toEqual([{ id: "n1", x: 0, y: 0 }]);
  });

  test("readonly prop 打开后新的拖拽即时停止上抛 position-change（N-11 调用侧）", async () => {
    const wrapper = mountChart({ editable: true, readonly: false, autoFit: false });
    const dragOnce = async () => {
      await wrapper.find('[data-node-id="n1"]').trigger("mousedown", { clientX: 10, clientY: 10 });
      document.dispatchEvent(new MouseEvent("mousemove", { clientX: 120, clientY: 120 }));
      await raf();
      document.dispatchEvent(new MouseEvent("mouseup", { clientX: 120, clientY: 120 }));
      await nextTick();
    };

    await dragOnce();
    const moves = wrapper.emitted("position-change");
    expect(moves?.length).toBe(1);

    await wrapper.setProps({ readonly: true });
    await dragOnce();
    expect(wrapper.emitted("position-change")).toHaveLength(1);
    wrapper.unmount();
  });
});

// ─── N-12：快捷键启用态 / 编辑态注册时机 ────────────────────────────────

function keyEvent(key: string, mods: { ctrl?: boolean; shift?: boolean } = {}): KeyboardEvent {
  return {
    key,
    ctrlKey: !!mods.ctrl,
    shiftKey: !!mods.shift,
    altKey: false,
    metaKey: false,
    preventDefault: () => {},
  } as unknown as KeyboardEvent;
}

describe("N-12: 快捷键启用态与编辑态注册时机", () => {
  test("enabled getter 翻转后内置与运行时注册的快捷键即时一同失效", () => {
    const on = ref(true);
    let undos = 0;
    let customs = 0;
    const ks = useKeyboardShortcuts({
      enabled: () => on.value,
      callbacks: { onUndo: () => undos++ },
    });
    ks.register({
      key: "custom",
      combo: "ctrl+shift+1",
      description: "",
      handler: () => customs++,
    });

    expect(ks.handleKeydown(keyEvent("z", { ctrl: true }))).toBe(true);
    expect(ks.handleKeydown(keyEvent("1", { ctrl: true, shift: true }))).toBe(true);
    expect(undos).toBe(1);
    expect(customs).toBe(1);
    expect(ks.shortcuts.value.every((s) => s.enabled === true)).toBe(true);

    on.value = false;
    expect(ks.handleKeydown(keyEvent("z", { ctrl: true }))).toBe(false);
    expect(ks.handleKeydown(keyEvent("1", { ctrl: true, shift: true }))).toBe(false);
    expect(undos).toBe(1);
    expect(customs).toBe(1);
    expect(ks.shortcuts.value.every((s) => s.enabled === false)).toBe(true);
  });

  test("editable 翻转即时挂载 / 摘除对齐与成组快捷键", async () => {
    const editable = ref(false);
    const nodes = ref<FlowNode[]>([node("n1", 0, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const alignCalls: string[] = [];
    let groups = 0;
    const { keyboardShortcuts } = useFlowShortcuts({
      readonly: false,
      editable: () => editable.value,
      copyable: true,
      selection: useSelection(nodes, connections),
      clipboard: useClipboard(nodes, connections),
      history: useHistory(nodes, connections),
      displayNodes: computed(() => nodes.value),
      connections,
      createConnectionState: ref({ active: false, fromNodeId: null }),
      cancelCreateConnection: () => {},
      connectionTargetNodeId: ref(null),
      selectionBox: ref(null),
      isSelectionBoxActive: ref(false),
      handleDeleteSelected: () => {},
      handleUndo: () => {},
      handleRedo: () => {},
      selectAllNodes: () => {},
      alignSelectedNodes: (dir) => alignCalls.push(dir),
      handleGroupSelected: () => {
        groups++;
      },
      handleUngroupSelected: () => {},
      emitPositionChange: () => {},
      t: (key) => key,
    });

    expect(keyboardShortcuts.handleKeydown(keyEvent("1", { ctrl: true, shift: true }))).toBe(false);
    expect(keyboardShortcuts.handleKeydown(keyEvent("g", { ctrl: true }))).toBe(false);

    editable.value = true;
    await nextTick();
    expect(keyboardShortcuts.handleKeydown(keyEvent("1", { ctrl: true, shift: true }))).toBe(true);
    expect(keyboardShortcuts.handleKeydown(keyEvent("g", { ctrl: true }))).toBe(true);
    expect(alignCalls).toEqual(["left"]);
    expect(groups).toBe(1);

    editable.value = false;
    await nextTick();
    expect(keyboardShortcuts.handleKeydown(keyEvent("1", { ctrl: true, shift: true }))).toBe(false);
    expect(keyboardShortcuts.handleKeydown(keyEvent("g", { ctrl: true }))).toBe(false);
    expect(alignCalls).toEqual(["left"]);
    expect(groups).toBe(1);
  });
});

// ─── N-13：useBezierRoute defaultStyle ──────────────────────────────────

describe("N-13: useBezierRoute defaultStyle 响应式", () => {
  test("defaultStyle getter 切换后路径几何与缓存键即时跟随", () => {
    const style = ref<"bezier" | "orthogonal">("bezier");
    const nodes = ref<FlowNode[]>([node("n1", 0, 0), node("n2", 200, 120)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n2" }]);
    const route = useBezierRoute(nodes, connections, { defaultStyle: () => style.value });
    // 对照组：始终以 orthogonal 配置构造
    const orthoOnly = useBezierRoute(
      ref<FlowNode[]>([node("n1", 0, 0), node("n2", 200, 120)]),
      ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n2" }]),
      { defaultStyle: "orthogonal" },
    );

    expect(route.routeData.value[0]?.path).toContain(" C ");
    style.value = "orthogonal";
    expect(route.routeData.value[0]?.path).not.toContain(" C ");
    expect(route.routeData.value[0]?.path).toBe(orthoOnly.routeData.value[0]?.path);
    // generatePath 走同一 defaultStyle()，未显式传 style 时也必须跟随
    const [from, to] = nodes.value;
    expect(route.generatePath(from!, to!, undefined).path).toBe(orthoOnly.routeData.value[0]?.path);
  });

  test("routingStyle 由 orthogonal 切回 bezier 后连线即时恢复曲线（N-13 调用侧）", async () => {
    const wrapper = mountChart({ routingStyle: "orthogonal" });
    const orthogonal = connectionPath(wrapper);
    expect(orthogonal).toContain(" L ");
    expect(orthogonal).not.toContain(" C ");

    await wrapper.setProps({ routingStyle: "bezier" });
    const bezier = connectionPath(wrapper);
    expect(bezier).toContain(" C ");
    // 与直接以 bezier 挂载等价：切回来不能沿用挂载期算好的旧几何
    const fresh = mountChart({ routingStyle: "bezier" });
    expect(bezier).toBe(connectionPath(fresh));
    wrapper.unmount();
    fresh.unmount();
  });
});

// ─── N-14 / N-15：小地图与网格配置响应式 ────────────────────────────────

describe("N-14: useMinimap config 响应式", () => {
  test("config getter 变更后 scale / offset / config 即时重算", () => {
    const cfg = ref<MinimapConfig>({ width: 120, height: 90 });
    const nodes = ref<FlowNode[]>([node("n1", 0, 0), node("n2", 1000, 0)]);
    const connections = ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n2" }]);
    const viewport = ref({
      panX: 0,
      panY: 0,
      zoom: 1,
      containerWidth: 800,
      containerHeight: 600,
    });
    const mm = useMinimap(nodes, connections, viewport, () => cfg.value);

    const scaleBefore = mm.scale.value;
    expect(mm.config.value.width).toBe(120);
    expect(mm.config.value.draggable).toBe(true);

    cfg.value = { width: 240, height: 90, draggable: false };
    expect(mm.config.value.width).toBe(240);
    expect(mm.config.value.draggable).toBe(false);
    expect(mm.scale.value).toBeCloseTo(scaleBefore * 2, 6);

    const a = mm.toMinimapCoords(0, 0);
    const b = mm.toMinimapCoords(1000, 0);
    expect(b.x - a.x).toBeGreaterThan(0);
  });

  test("minimapConfig prop 变更后小地图尺寸即时更新", async () => {
    const wrapper = mountChart({ minimap: true, minimapConfig: { width: 100, height: 80 } });
    const svg = wrapper.find(".yd-flow-chart__minimap-svg");
    expect(svg.attributes("width")).toBe("100");

    await wrapper.setProps({ minimapConfig: { width: 400, height: 300 } });
    expect(wrapper.find(".yd-flow-chart__minimap-svg").attributes("width")).toBe("400");
    expect(wrapper.find(".yd-flow-chart__minimap-svg").attributes("height")).toBe("300");
  });
});

describe("N-15: 网格步进 / 剪贴板上限响应式", () => {
  test("gridSize getter 变更后取整步长即时改变", () => {
    const gridSize = ref(20);
    const snap = useGridSnap(() => ({ gridSize: gridSize.value, enabled: true }));
    expect(snap.snapToGrid(25)).toBe(20);

    gridSize.value = 50;
    expect(snap.gridSize.value).toBe(50);
    expect(snap.snapToGrid(25)).toBe(50);
    expect(snap.snapNodePosition(24, 76)).toEqual({ x: 0, y: 100 });
  });

  test("maxItems / pasteOffset getter 变更后 copy / paste 即时生效", () => {
    const nodes = ref<FlowNode[]>([node("a", 0, 0), node("b", 100, 0), node("c", 200, 0)]);
    const connections = ref<FlowConnection[]>([]);
    const opts = ref({ maxItems: 2, pasteOffset: 10 });
    const cb = useClipboard(nodes, connections, () => opts.value);

    cb.copy(["a", "b", "c"]);
    expect(cb.state.value.count).toBe(2);

    opts.value = { maxItems: 3, pasteOffset: 10 };
    cb.copy(["a", "b", "c"]);
    expect(cb.state.value.count).toBe(3);

    const firstIds = cb.paste();
    expect(nodes.value.find((n) => n.id === firstIds[0])?.x).toBe(10);

    opts.value = { maxItems: 3, pasteOffset: 25 };
    const secondIds = cb.paste();
    expect(nodes.value.find((n) => n.id === secondIds[0])?.x).toBe(35);
  });

  test("gridSize prop 变更后同一指针位置落到新步长（N-15 调用侧）", async () => {
    const wrapper = mountChart({
      nodes: [node("g1", 0, 0)],
      connections: [],
      editable: true,
      gridSnap: true,
      gridSize: 20,
      showSnapline: false,
      autoFit: false,
    });
    /** mousedown 于 (10,10) → 抓取偏移 10；move 到 (127,127) → 未取整 117 */
    const dragTo = async () => {
      await wrapper.find('[data-node-id="g1"]').trigger("mousedown", { clientX: 10, clientY: 10 });
      document.dispatchEvent(new MouseEvent("mousemove", { clientX: 127, clientY: 127 }));
      await raf();
      document.dispatchEvent(new MouseEvent("mouseup", { clientX: 127, clientY: 127 }));
      await nextTick();
      return wrapper.emitted("position-change")?.at(-1) as [string, number, number];
    };

    expect((await dragTo()).slice(1)).toEqual([120, 120]);
    // 拖拽结果已写回组件自有图数据：节点真的停在 (120,120)
    expect(wrapper.find('[data-node-id="g1"]').attributes("transform")).toBe("translate(120, 120)");

    await wrapper.setProps({ gridSize: 50 });
    // 抓取偏移基于已提交位置：10 − 120 = −110，move 到 127 → 未取整 237 → 步长 50 → 250
    expect((await dragTo()).slice(1)).toEqual([250, 250]);
    wrapper.unmount();
  });

  test("clipboardMaxItems prop 变更后复制数量即时受限", async () => {
    const wrapper = mountChart({ editable: true, readonly: false, clipboardMaxItems: 1 });
    const vm = wrapper.vm as unknown as {
      copySelected: () => void;
      pasteClipboard: () => string[];
    };

    await wrapper.trigger("keydown", { key: "a", ctrlKey: true });
    vm.copySelected();
    expect(vm.pasteClipboard()).toHaveLength(1);

    await wrapper.setProps({ clipboardMaxItems: 2 });
    await wrapper.trigger("keydown", { key: "a", ctrlKey: true });
    vm.copySelected();
    expect(vm.pasteClipboard()).toHaveLength(2);
  });
});

// ─── N-16 / N-17：动画配置按次读取 + 粒子重分布 ─────────────────────────

function mountAnimationHarness(
  connections: Ref<FlowConnection[]>,
  paths: Ref<string[]>,
  config: MaybeRefOrGetter<FlowAnimationConfig>,
) {
  let api!: ReturnType<typeof useFlowAnimation>;
  const wrapper = mount(
    defineComponent({
      setup() {
        api = useFlowAnimation(connections, paths, config);
        return () => h("div");
      },
    }),
  );
  return { api, wrapper };
}

const oneAnimated = (): Ref<FlowConnection[]> =>
  ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n2", animated: true }]);

describe("N-16 / N-17: 动画配置响应式", () => {
  test("挂载后新增 animated 连线即时补齐粒子", async () => {
    const connections = ref<FlowConnection[]>([]);
    const paths = ref<string[]>([]);
    const { api, wrapper } = mountAnimationHarness(connections, paths, { particle: true });
    expect(api.particlePositions.value).toHaveLength(0);
    expect(api.isAnimating.value).toBe(false);

    connections.value = [{ id: "c1", from: "n1", to: "n2", animated: true }];
    paths.value = ["M 0 0 L 100 0"];
    await nextTick();
    expect(api.isAnimating.value).toBe(true);
    expect(api.particlePositions.value).toHaveLength(2);

    // 连线撤下后同样要撤下粒子，否则残留在已不存在的连线索引上
    connections.value = [];
    paths.value = [];
    await nextTick();
    expect(api.particlePositions.value).toHaveLength(0);
    wrapper.unmount();
  });

  test("particle 由关到开即时生成，particleSize / particleColor 即时改变半径与配色", async () => {
    const cfg = ref<FlowAnimationConfig>({ particle: false });
    const paths = ref(["M 0 0 L 100 0"]);
    const { api, wrapper } = mountAnimationHarness(oneAnimated(), paths, () => cfg.value);
    expect(api.particlePositions.value).toHaveLength(0);
    expect(api.particleSize.value).toBe(4);

    cfg.value = { particle: true, particleSize: 9, particleColor: "rgb(255, 0, 0)" };
    await nextTick();
    expect(api.particlePositions.value).toHaveLength(2);
    expect(api.particleSize.value).toBe(9);
    expect(api.particlePositions.value[0]?.size).toBe(9);
    expect(api.particlePositions.value[0]?.color).toBe("rgb(255, 0, 0)");
    wrapper.unmount();
  });

  test("particleSpeed getter 变更后每帧推进距离即时改变", () => {
    let frame: ((t: number) => void) | null = null;
    vi.stubGlobal("requestAnimationFrame", (cb: (t: number) => void) => {
      frame = cb;
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", () => {
      frame = null;
    });

    try {
      const speed = ref(0.1);
      const paths = ref(["M 0 0 L 100 0"]);
      const { api, wrapper } = mountAnimationHarness(oneAnimated(), paths, () => ({
        particle: true,
        particleSpeed: speed.value,
      }));
      /** 手动推进一帧：粒子 0 / 0.5 起步，x 即 progress * 100（progress 浮点累加，按 3 位取整比较） */
      const step = () => {
        const run = frame;
        expect(run).not.toBeNull();
        run!(0);
      };
      const xs = () =>
        api.particlePositions.value.map((p) => Math.round(p.x * 1000) / 1000).sort((a, b) => a - b);

      step();
      expect(xs()).toEqual([10, 60]);

      speed.value = 0.2;
      step();
      expect(xs()).toEqual([30, 80]);
      wrapper.unmount();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("connectionDrawDuration getter 变更后 computeDrawClips 进度即时改变", () => {
    // 关掉真实 rAF：本用例只验证按次读取的配置，不需要跑动画循环
    vi.stubGlobal("requestAnimationFrame", () => 1);
    vi.stubGlobal("cancelAnimationFrame", () => {});
    try {
      const duration = ref(100);
      const connections = ref<FlowConnection[]>([{ id: "c1", from: "n1", to: "n2" }]);
      const paths = ref(["M 0 0 L 100 0"]);
      const { api, wrapper } = mountAnimationHarness(connections, paths, () => ({
        connectionDraw: true,
        connectionDrawDuration: duration.value,
      }));

      expect(api.connectionDraw.value).toBe(true);
      expect(api.computeDrawClips(50).get("c1")).toBe(50);
      expect(api.computeDrawClips(1000).get("c1")).toBe(0);

      duration.value = 1000;
      expect(api.computeDrawClips(50).get("c1")).toBe(95);
      wrapper.unmount();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("画布粒子随 animationConfig prop 运行时开启并即时改半径（组件调用侧）", async () => {
    const animated: FlowConnection[] = [{ id: "c1", from: "n1", to: "n2", animated: true }];
    const wrapper = mountChart({ connections: animated, animationConfig: {} });
    expect(wrapper.find(".yd-flow-chart__particle").exists()).toBe(false);

    await wrapper.setProps({ animationConfig: { particle: true, particleSize: 9 } });
    await nextTick();
    const particles = wrapper.findAll(".yd-flow-chart__particle");
    expect(particles).toHaveLength(2);
    expect(particles[0]?.attributes("r")).toBe("9");

    await wrapper.setProps({ animationConfig: { particle: true, particleSize: 3 } });
    expect(wrapper.findAll(".yd-flow-chart__particle")[0]?.attributes("r")).toBe("3");
    wrapper.unmount();
  });
});

// ─── N-19 / N-20 / N-21：虚拟渲染配置响应式 ─────────────────────────────

describe("N-19: virtualRenderConfig 响应式", () => {
  test("threshold / buffer getter 变更后可见集合即时重算", () => {
    const nodes = ref<FlowNode[]>([
      node("n1", 0, 0),
      node("n2", 100, 0),
      node("n3", 2000, 0),
      node("n4", 3000, 0),
    ]);
    const connections = ref<FlowConnection[]>([
      { id: "k1", from: "n1", to: "n2" },
      { id: "k2", from: "n2", to: "n3" },
      { id: "k3", from: "n3", to: "n4" },
    ]);
    const viewport = ref({ x: 0, y: 0, width: 800, height: 600, zoom: 1 });
    const threshold = ref(10);
    const buffer = ref(200);
    const vr = useVirtualRender(nodes, connections, viewport, {
      threshold: () => threshold.value,
      buffer: () => buffer.value,
    });

    expect(vr.isActive.value).toBe(false);
    expect(vr.visibleNodes.value).toHaveLength(4);
    expect(vr.visibleConnections.value).toHaveLength(3);

    threshold.value = 2;
    expect(vr.isActive.value).toBe(true);
    expect(vr.visibleNodes.value.map((n) => n.id)).toEqual(["n1", "n2"]);
    expect(vr.visibleConnections.value.map((c) => c.id)).toEqual(["k1"]);

    buffer.value = 1900;
    expect(vr.visibleNodes.value.map((n) => n.id)).toEqual(["n1", "n2", "n3"]);
    expect(vr.visibleConnections.value.map((c) => c.id)).toEqual(["k1", "k2"]);
  });

  test("virtualRenderConfig prop 变更后渲染连线数量即时改变（组件调用侧）", async () => {
    const farNodes: FlowNode[] = [node("a", 0, 0), node("b", 100, 0), node("c", 2000, 0)];
    const farConns: FlowConnection[] = [
      { id: "k1", from: "a", to: "b" },
      { id: "k2", from: "b", to: "c" },
    ];
    const wrapper = mountChart({
      nodes: farNodes,
      connections: farConns,
      autoFit: false,
      virtualRenderConfig: { threshold: 2, buffer: 200 },
    });
    const vm = wrapper.vm as unknown as { getIsVirtualRendering: () => boolean };
    expect(vm.getIsVirtualRendering()).toBe(true);
    expect(wrapper.findAll(".yd-flow-chart__connection-path")).toHaveLength(1);

    await wrapper.setProps({ virtualRenderConfig: { threshold: 10 } });
    expect(vm.getIsVirtualRendering()).toBe(false);
    expect(wrapper.findAll(".yd-flow-chart__connection-path")).toHaveLength(2);
  });
});

describe("N-20 / N-21: 空间网格尺寸响应式", () => {
  function gridNodes(count: number): FlowNode[] {
    // 500+ 才会启用空间索引，构造 500 个 10px 间距的节点
    return Array.from({ length: count }, (_, i) => ({
      id: `n${i}`,
      type: "rect" as const,
      x: i * 10,
      y: 0,
      width: 8,
      height: 8,
      label: `n${i}`,
    }));
  }

  test("cellSize 以 computed 暴露，gridSize ref 变更后即时更新", () => {
    const gridSize = ref(300);
    const nodes = ref<FlowNode[]>(gridNodes(5));
    const connections = ref<FlowConnection[]>([]);
    const viewport = ref({ x: 0, y: 0, width: 800, height: 600, zoom: 1 });
    const vr = useVirtualRender(nodes, connections, viewport, { gridSize });

    expect(vr.cellSize.value).toBe(300);
    gridSize.value = 500;
    expect(vr.cellSize.value).toBe(500);
  });

  test("gridSize 变更后已建索引必须重排，否则视口查询按旧分格漏取节点", () => {
    const gridSize = ref(100);
    const nodes = ref<FlowNode[]>(gridNodes(500));
    const connections = ref<FlowConnection[]>([]);
    // 视口落在 x 4800~5000：最后一个节点 x = 4990
    const viewport = ref({ x: 4800, y: 0, width: 200, height: 600, zoom: 1 });
    const vr = useVirtualRender(nodes, connections, viewport, {
      gridSize,
      threshold: 1,
      buffer: 0,
      spatialIndex: true,
    });

    expect(vr.isActive.value).toBe(true);
    // 分格 100：视口 4800..5000 覆盖 cell 48/49，命中该两格的 n480..n499
    expect(vr.visibleNodes.value.map((n) => n.id)).toEqual(
      Array.from({ length: 20 }, (_, i) => `n${480 + i}`),
    );

    gridSize.value = 5000;
    // 单格即覆盖全图：若沿用按 100 建的旧索引，这里仍只会返回 n480..n499
    expect(vr.visibleNodes.value).toHaveLength(500);
  });
});

// ─── N-22：showSnapline 渲染门与拖拽计算门必须同源 ──────────────────────

describe("N-22: showSnapline prop 变更后辅助线即时生效", () => {
  /**
   * s1 固定于原点，把 s2 拖到与其中心完全对齐：
   * mousedown 偏移 10，mousemove 到 (10,10) → s2 落点 (0,0)，两轴精确对齐 → 应有 2 条辅助线。
   * 每次拖拽前整体替换 nodes 复位坐标，避免上一次写回影响下一次落点。
   */
  async function guidesAfterDrag(wrapper: ReturnType<typeof mountChart>): Promise<number> {
    await wrapper.setProps({ nodes: [node("s1", 0, 0), node("s2", 400, 400)] });
    await nextTick();
    await wrapper.find('[data-node-id="s2"]').trigger("mousedown", { clientX: 410, clientY: 410 });
    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 10, clientY: 10 }));
    await nextTick();
    const count = wrapper.findAll(".yd-flow-chart__snapline").length;
    document.dispatchEvent(new MouseEvent("mouseup", { clientX: 10, clientY: 10 }));
    await nextTick();
    return count;
  }

  function mountSnapline(showSnapline: boolean) {
    return mountChart({
      nodes: [node("s1", 0, 0), node("s2", 400, 400)],
      connections: [],
      editable: true,
      gridSnap: false,
      showSnapline,
      autoFit: false,
    });
  }

  test("挂载后由 false 打开：拖拽即算出并画出辅助线", async () => {
    const wrapper = mountSnapline(false);
    expect(await guidesAfterDrag(wrapper)).toBe(0);

    await wrapper.setProps({ showSnapline: true });
    expect(await guidesAfterDrag(wrapper)).toBe(2);
    wrapper.unmount();
  });

  test("挂载后由 true 关闭：拖拽不再算也不再画", async () => {
    const wrapper = mountSnapline(true);
    expect(await guidesAfterDrag(wrapper)).toBe(2);

    await wrapper.setProps({ showSnapline: false });
    expect(await guidesAfterDrag(wrapper)).toBe(0);
    wrapper.unmount();
  });
});
