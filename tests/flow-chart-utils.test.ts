/**
 * flow-chart/utils 测试 — 退出/入口点、坐标转换、动画、包围盒、节点尺寸、端口定位与连接规则。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import {
  computeExitEntry,
  clientToSvg,
  animatedTransition,
  getContainerSize,
  computeFitToView,
  getNodeWidth,
  getNodeHeight,
  getNodeBounds,
  getNodeCenter,
  computeBoundingBox,
  getLayoutNodeDimensions,
  getPortPosition,
  computePortAbsolutePosition,
  resolveNodePorts,
  getClosestPort,
  canPortsConnect,
} from "../src/components/data-display/flow-chart/utils";
import type { FlowNode, FlowPort } from "../src/components/data-display/flow-chart/types";

function rect(
  x: number,
  y: number,
): { x: number; y: number; width: number; height: number; cx: number; cy: number } {
  return { x, y, width: 120, height: 60, cx: x + 60, cy: y + 30 };
}

describe("computeExitEntry", () => {
  test("horizontal right / left", () => {
    const right = computeExitEntry(rect(0, 0), rect(300, 0));
    expect(right).toEqual({
      exit: { x: 120, y: 30 },
      entry: { x: 300, y: 30 },
      direction: "horizontal",
    });

    const left = computeExitEntry(rect(300, 0), rect(0, 0));
    expect(left).toEqual({
      exit: { x: 300, y: 30 },
      entry: { x: 120, y: 30 },
      direction: "horizontal",
    });
  });

  test("vertical down / up", () => {
    const down = computeExitEntry(rect(0, 0), rect(0, 300));
    expect(down).toEqual({
      exit: { x: 60, y: 60 },
      entry: { x: 60, y: 300 },
      direction: "vertical",
    });

    const up = computeExitEntry(rect(0, 300), rect(0, 0));
    expect(up).toEqual({ exit: { x: 60, y: 300 }, entry: { x: 60, y: 60 }, direction: "vertical" });
  });
});

describe("clientToSvg", () => {
  test("transforms client coords through ctm inverse", () => {
    const point = { x: 0, y: 0, matrixTransform: () => ({ x: point.x * 2, y: point.y * 2 }) };
    const svg = {
      getScreenCTM: () => ({ inverse: () => ({}) }),
      createSVGPoint: () => point,
    } as unknown as SVGSVGElement;
    expect(clientToSvg(svg, 50, 25)).toEqual({ x: 100, y: 50 });
  });

  test("returns null when svg has no ctm", () => {
    const svg = {
      getScreenCTM: () => null,
      createSVGPoint: () => ({}),
    } as unknown as SVGSVGElement;
    expect(clientToSvg(svg, 50, 25)).toBeNull();
  });
});

describe("animatedTransition", () => {
  function setup() {
    const rafQueue: Array<(t: number) => void> = [];
    const cancelAnimationFrame = vi.fn();
    vi.stubGlobal("requestAnimationFrame", (cb: (t: number) => void) => {
      rafQueue.push(cb);
      return rafQueue.length;
    });
    vi.stubGlobal("cancelAnimationFrame", cancelAnimationFrame);
    let now = 1000;
    vi.spyOn(performance, "now").mockReturnValue(now);
    const advance = (ms: number) => {
      now += ms;
      rafQueue.shift()?.(now);
    };
    return { rafQueue, cancelAnimationFrame, advance };
  }

  test("eases values to targets over the duration", () => {
    const { advance } = setup();
    const set = vi.fn();
    animatedTransition({ alpha: { start: 0, target: 100, set } }, 300);

    advance(150);
    expect(set).toHaveBeenCalledWith(87.5);
    advance(150);
    expect(set).toHaveBeenCalledWith(100);
    expect(set).toHaveBeenCalledTimes(2);
  });

  test("clamps elapsed time at the duration", () => {
    const { advance } = setup();
    const set = vi.fn();
    animatedTransition({ alpha: { start: 10, target: 20, set } }, 300);

    advance(600);
    expect(set).toHaveBeenCalledWith(20);
  });

  test("cancel stops further frames and cancels the rAF handle", () => {
    const { rafQueue, cancelAnimationFrame, advance } = setup();
    const set = vi.fn();
    const cancel = animatedTransition({ alpha: { start: 0, target: 100, set } }, 300);

    cancel();
    expect(cancelAnimationFrame).toHaveBeenCalled();
    advance(150);
    expect(set).not.toHaveBeenCalled();
    expect(rafQueue.length).toBe(0);
  });
});

describe("getContainerSize", () => {
  test("returns null without parent or with zero size", () => {
    expect(getContainerSize({ parentElement: null } as unknown as SVGSVGElement)).toBeNull();
    expect(
      getContainerSize({
        parentElement: { clientWidth: 0, clientHeight: 0 },
      } as unknown as SVGSVGElement),
    ).toBeNull();
  });

  test("returns parent dimensions", () => {
    const svg = {
      parentElement: { clientWidth: 100, clientHeight: 80 },
    } as unknown as SVGSVGElement;
    expect(getContainerSize(svg)).toEqual({ width: 100, height: 80 });
  });
});

describe("computeFitToView", () => {
  test("returns null for empty container or bbox", () => {
    expect(
      computeFitToView({ x: 0, y: 0, width: 100, height: 100 }, { width: 0, height: 0 }, 2, 40),
    ).toBeNull();
    expect(
      computeFitToView({ x: 0, y: 0, width: 0, height: 0 }, { width: 800, height: 600 }, 2, 40),
    ).toBeNull();
  });

  test("computes zoom and pan respecting maxZoom", () => {
    const fit = computeFitToView(
      { x: 10, y: 0, width: 200, height: 100 },
      { width: 800, height: 600 },
      2,
      40,
    );
    expect(fit).toEqual({ zoom: 2, panX: 180, panY: 200 });
  });
});

describe("node dimensions", () => {
  test("getNodeWidth / getNodeHeight handle circle and defaults", () => {
    const circle: FlowNode = { id: "c", label: "c", type: "circle", x: 0, y: 0 };
    expect(getNodeWidth(circle)).toBe(60);
    expect(getNodeHeight(circle)).toBe(60);

    const circleR: FlowNode = { id: "c", label: "c", type: "circle", x: 0, y: 0, radius: 40 };
    expect(getNodeWidth(circleR)).toBe(80);

    const rect: FlowNode = { id: "r", label: "r", type: "rect", x: 0, y: 0 };
    expect(getNodeWidth(rect)).toBe(120);
    expect(getNodeHeight(rect)).toBe(60);

    const custom: FlowNode = {
      id: "r",
      label: "r",
      type: "rect",
      x: 0,
      y: 0,
      width: 200,
      height: 90,
    };
    expect(getNodeWidth(custom)).toBe(200);
    expect(getNodeHeight(custom)).toBe(90);

    const unknown: FlowNode = {
      id: "u",
      label: "u",
      type: "weird" as FlowNode["type"],
      x: 0,
      y: 0,
    };
    expect(getNodeWidth(unknown)).toBe(120);
    expect(getNodeHeight(unknown)).toBe(60);

    const noType: FlowNode = { id: "n", label: "n", x: 0, y: 0 };
    expect(getNodeWidth(noType)).toBe(120);
  });

  test("getNodeBounds and getNodeCenter", () => {
    const node: FlowNode = { id: "n", label: "n", type: "rect", x: 0, y: 0 };
    expect(getNodeBounds(node)).toEqual({
      id: "n",
      x: 0,
      y: 0,
      width: 120,
      height: 60,
      cx: 60,
      cy: 30,
    });
    expect(getNodeCenter(node)).toEqual({ x: 60, y: 30 });
  });

  test("getLayoutNodeDimensions handles circle, custom and fallback", () => {
    const circle: FlowNode = { id: "c", label: "c", type: "circle", x: 0, y: 0, radius: 15 };
    expect(getLayoutNodeDimensions(circle, 120, 60)).toEqual({ width: 30, height: 30 });

    const custom: FlowNode = { id: "r", label: "r", type: "rect", x: 0, y: 0, width: 200 };
    expect(getLayoutNodeDimensions(custom, 120, 60)).toEqual({ width: 200, height: 60 });

    const plain: FlowNode = { id: "p", label: "p", type: "rect", x: 0, y: 0 };
    expect(getLayoutNodeDimensions(plain, 120, 60)).toEqual({ width: 120, height: 60 });
  });
});

describe("computeBoundingBox", () => {
  test("returns null for empty nodes", () => {
    expect(computeBoundingBox([])).toBeNull();
  });

  test("computes padded bounds", () => {
    const nodes: FlowNode[] = [
      { id: "a", label: "A", type: "rect", x: 0, y: 0 },
      { id: "b", label: "B", type: "rect", x: 300, y: 100 },
    ];
    expect(computeBoundingBox(nodes, 0)).toEqual({
      minX: 0,
      minY: 0,
      maxX: 420,
      maxY: 160,
      width: 420,
      height: 160,
    });
    expect(computeBoundingBox(nodes, 40)).toEqual({
      minX: -40,
      minY: -40,
      maxX: 460,
      maxY: 200,
      width: 500,
      height: 240,
    });
  });
});

describe("port resolution and positioning", () => {
  const node: FlowNode = {
    id: "n",
    label: "n",
    type: "rect",
    x: 0,
    y: 0,
    ports: [
      { id: "p1", position: "right" },
      { id: "p2", position: "right" },
      { id: "p3", position: "right" },
    ],
  };

  test("resolveNodePorts returns manual ports", () => {
    expect(resolveNodePorts(node)).toHaveLength(3);
  });

  test("resolveNodePorts generates group ports with prefixes", () => {
    const grouped: FlowNode = {
      id: "g",
      label: "g",
      type: "rect",
      x: 0,
      y: 0,
      portGroups: [
        { id: "in", position: "left", count: 2, labelPrefix: "In" },
        { id: "out", position: "right" },
      ],
    };
    const ports = resolveNodePorts(grouped);
    expect(ports).toHaveLength(4);
    expect(ports[0]).toMatchObject({
      id: "group-in-0",
      position: "left",
      label: "In1",
      visible: true,
      shape: "circle",
    });
    expect(ports[1]).toMatchObject({ id: "group-in-1", position: "left", label: "In2" });
    expect(ports[2]).toMatchObject({ id: "group-out-0", position: "right", label: "out1" });
    expect(ports[3]).toMatchObject({ id: "group-out-1", position: "right", label: "out2" });
    expect(ports[2]!.canSource).toBe(true);
  });

  /**
   * `count` 是 `number`，`0` / 负数 / `NaN` / 小数全部合法，而它直接当循环边界。
   * 属性面板里清空 `<input type="number">` 得到空串 → `Number("") === 0`，
   * 于是该分组生成**零个端口**：`getClosestPort` 恒 `null`，节点再也无法从
   * 已配置端口接线，而输入框显示 0 —— 用户不知道是自己清空导致的。
   */
  test("resolveNodePorts clamps degenerate group counts to the default", () => {
    const make = (count: number) =>
      resolveNodePorts({
        id: "g",
        label: "g",
        type: "rect",
        x: 0,
        y: 0,
        portGroups: [{ id: "out", position: "right", count }],
      });

    expect(make(2)).toHaveLength(2); // 正对照
    expect(make(0)).toHaveLength(2); // 清空输入框
    expect(make(-1)).toHaveLength(2);
    expect(make(Number.NaN)).toHaveLength(2);
    expect(make(Number.POSITIVE_INFINITY)).toHaveLength(2);
    expect(make(3)).toHaveLength(3); // 合法值不被默认值吞掉
    expect(make(1)).toHaveLength(1);
  });

  test("computePortAbsolutePosition offsets multiple ports on a side", () => {
    expect(computePortAbsolutePosition(node, node.ports![0]!, 120, 60)).toEqual({ x: 120, y: 10 });
    expect(computePortAbsolutePosition(node, node.ports![1]!, 120, 60)).toEqual({ x: 120, y: 30 });
    expect(computePortAbsolutePosition(node, node.ports![2]!, 120, 60)).toEqual({ x: 120, y: 50 });

    const topNode: FlowNode = {
      id: "tn",
      label: "tn",
      type: "rect",
      x: 0,
      y: 0,
      ports: [
        { id: "t1", position: "top" },
        { id: "t2", position: "top" },
        { id: "t3", position: "top" },
      ],
    };
    expect(computePortAbsolutePosition(topNode, topNode.ports![0]!, 120, 60)).toEqual({
      x: 40,
      y: 0,
    });
    expect(computePortAbsolutePosition(topNode, topNode.ports![1]!, 120, 60)).toEqual({
      x: 60,
      y: 0,
    });
    expect(computePortAbsolutePosition(topNode, topNode.ports![2]!, 120, 60)).toEqual({
      x: 80,
      y: 0,
    });

    const leftNode: FlowNode = {
      id: "ln",
      label: "ln",
      type: "rect",
      x: 0,
      y: 0,
      ports: [
        { id: "l1", position: "left" },
        { id: "l2", position: "left" },
      ],
    };
    expect(computePortAbsolutePosition(leftNode, leftNode.ports![0]!, 120, 60)).toEqual({
      x: 0,
      y: 20,
    });
    expect(computePortAbsolutePosition(leftNode, leftNode.ports![1]!, 120, 60)).toEqual({
      x: 0,
      y: 40,
    });

    const bottomNode: FlowNode = {
      id: "bn",
      label: "bn",
      type: "rect",
      x: 0,
      y: 0,
      ports: [{ id: "b1", position: "bottom" }],
    };
    expect(computePortAbsolutePosition(bottomNode, bottomNode.ports![0]!, 120, 60)).toEqual({
      x: 60,
      y: 60,
    });
  });

  test("computePortAbsolutePosition defaults to center for unknown position", () => {
    const weird = { id: "w", position: "center" } as unknown as FlowPort;
    expect(computePortAbsolutePosition(node, weird, 120, 60)).toEqual({ x: 60, y: 30 });
  });

  test("getPortPosition returns null for unknown port", () => {
    expect(getPortPosition(node, "missing")).toBeNull();
    expect(getPortPosition(node, "p1")).toEqual({ x: 120, y: 10 });
  });

  test("getClosestPort picks nearest visible, filterable port", () => {
    const filtered: FlowNode = {
      id: "f",
      label: "f",
      type: "rect",
      x: 0,
      y: 0,
      ports: [
        { id: "source", position: "right", canSource: true, canTarget: false },
        { id: "hidden", position: "right", visible: false },
        { id: "other", position: "left", canSource: false, canTarget: true },
      ],
    };

    const closest = getClosestPort(filtered, 125, 30, { canSource: true });
    expect(closest!.port.id).toBe("source");

    const target = getClosestPort(filtered, -5, 30, { canTarget: true });
    expect(target!.port.id).toBe("other");

    expect(getClosestPort({ ...node, ports: [] }, 0, 0)).toBeNull();
  });
});

describe("canPortsConnect", () => {
  const source: FlowNode = {
    id: "s",
    label: "s",
    type: "rect",
    x: 0,
    y: 0,
    ports: [{ id: "sp", position: "right", canSource: true, canTarget: true, maxConnections: 2 }],
  };
  const target: FlowNode = {
    id: "t",
    label: "t",
    type: "rect",
    x: 300,
    y: 0,
    ports: [{ id: "tp", position: "left", canSource: true, canTarget: true, maxConnections: 2 }],
  };

  test("rejects self connections", () => {
    expect(canPortsConnect(source, "sp", source, "sp", [])).toBe(false);
  });

  test("rejects unknown ports", () => {
    expect(canPortsConnect(source, "nope", target, "tp", [])).toBe(false);
    expect(canPortsConnect(source, "sp", target, "nope", [])).toBe(false);
  });

  test("respects canSource / canTarget flags", () => {
    const noSource: FlowNode = { ...source, ports: [{ ...source.ports![0]!, canSource: false }] };
    expect(canPortsConnect(noSource, "sp", target, "tp", [])).toBe(false);

    const noTarget: FlowNode = { ...target, ports: [{ ...target.ports![0]!, canTarget: false }] };
    expect(canPortsConnect(source, "sp", noTarget, "tp", [])).toBe(false);
  });

  test("respects source/target maxConnections", () => {
    const oneSlot: FlowNode = { ...source, ports: [{ ...source.ports![0]!, maxConnections: 1 }] };
    const existing = [{ from: "s", fromPort: "sp", to: "t", toPort: "tp" }];
    expect(canPortsConnect(oneSlot, "sp", target, "tp", existing)).toBe(false);
    expect(canPortsConnect(oneSlot, "sp", target, "tp", [])).toBe(true);

    const targetOne: FlowNode = { ...target, ports: [{ ...target.ports![0]!, maxConnections: 1 }] };
    expect(canPortsConnect(source, "sp", targetOne, "tp", existing)).toBe(false);
  });

  test("respects group-level maxConnections", () => {
    const groupNode: FlowNode = {
      id: "g",
      label: "g",
      type: "rect",
      x: 0,
      y: 0,
      portGroups: [{ id: "grp", position: "right", count: 2, maxConnections: 1 }],
    };
    const existing = [{ from: "g", fromPort: "group-grp-0", to: "t", toPort: "tp" }];
    expect(canPortsConnect(groupNode, "group-grp-1", target, "tp", existing)).toBe(false);
    expect(canPortsConnect(groupNode, "group-grp-1", target, "tp", [])).toBe(true);

    const targetGroup: FlowNode = {
      id: "tg",
      label: "tg",
      type: "rect",
      x: 300,
      y: 0,
      portGroups: [{ id: "grp", position: "left", count: 2, maxConnections: 1 }],
    };
    const toExisting = [{ from: "s", fromPort: "sp", to: "tg", toPort: "group-grp-0" }];
    expect(canPortsConnect(source, "sp", targetGroup, "group-grp-1", toExisting)).toBe(false);
  });

  test("rejects duplicate connections", () => {
    const existing = [{ from: "s", fromPort: "sp", to: "t", toPort: "tp" }];
    expect(canPortsConnect(source, "sp", target, "tp", existing)).toBe(false);
  });

  test("allows valid connections", () => {
    expect(canPortsConnect(source, "sp", target, "tp", [])).toBe(true);
  });
});
