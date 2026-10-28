/**
 * FlowChart 拖拽合帧（I2 / W3-1）。
 *
 * 背景：指针 move 事件可达 120Hz+，而每次位置写回都要克隆全量 nodes 数组并
 * 使 displayNodes / 路由 / minimap 等 computed 失效重算。W3-1 起交互热路径
 * 合帧到 rAF（latest-wins）：同一帧内的 N 次 move 只产生一次数组写回、一次
 * update:nodes（sync watch）与一次 position-change 事件。
 *
 * ⚠️ 断言必须能证伪：若把交互路径改回逐事件 applyPositionChange，
 * 「3 次 move 仅 1 次事件」与「合并取最后位置」都会失败。
 */
import { describe, expect, test } from "vite-plus/test";
import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";
import type { FlowNode } from "../src/components/data-display/flow-chart/types";

// happy-dom 的 createSVGPoint 返回值没有 matrixTransform（同 reactive-props 的做法），
// 恒等变换桩让 SVG 坐标等于指针坐标，落点断言才有确定语义。
SVGSVGElement.prototype.createSVGPoint = function (this: SVGSVGElement) {
  const point = { x: 0, y: 0, matrixTransform: () => ({ x: point.x, y: point.y }) };
  return point;
} as unknown as SVGSVGElement["createSVGPoint"];

function node(id: string, x = 0, y = 0): FlowNode {
  return { id, type: "rect", x, y, label: id, width: 120, height: 60 };
}

async function raf(): Promise<void> {
  await new Promise((r) => requestAnimationFrame(() => r(null)));
}

function mountChart(nodes: FlowNode[]) {
  return mount(YdFlowChart, {
    props: { nodes, connections: [], editable: true, showSnapline: false, autoFit: false },
  });
}

describe("FlowChart 拖拽合帧", () => {
  test("同一帧内多次 mousemove 只上抛一次 position-change，且取最后位置", async () => {
    const wrapper = mountChart([node("n1")]);
    await wrapper.find('[data-node-id="n1"]').trigger("mousedown", { clientX: 10, clientY: 10 });

    for (const [x, y] of [
      [50, 50],
      [80, 60],
      [120, 90],
    ]) {
      document.dispatchEvent(new MouseEvent("mousemove", { clientX: x, clientY: y }));
      await nextTick();
    }
    await raf();
    await nextTick();

    const moves = wrapper.emitted("position-change");
    // 合帧核心断言：3 次 move → 恰好 1 次事件（逐事件实现会产生 3 次）
    expect(moves?.length).toBe(1);
    // latest-wins 断言：值来自最后一次 move（x≈120 家族），而非第一次（x≈50 家族）。
    // 抓取偏移的精确语义已由 reactive-props 的 N-15 覆盖，这里只锁合并行为。
    expect(moves?.[0]?.[0]).toBe("n1");
    expect(Number(moves?.[0]?.[1])).toBeGreaterThan(100);
    expect(Number(moves?.[0]?.[2])).toBeGreaterThan(70);

    document.dispatchEvent(new MouseEvent("mouseup", { clientX: 120, clientY: 90 }));
    await nextTick();
    wrapper.unmount();
  }, 30000);

  test("帧外的后续 move 触发新的独立事件（不吞帧）", async () => {
    const wrapper = mountChart([node("n2")]);
    await wrapper.find('[data-node-id="n2"]').trigger("mousedown", { clientX: 0, clientY: 0 });

    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 40, clientY: 40 }));
    await raf();
    await nextTick();

    document.dispatchEvent(new MouseEvent("mousemove", { clientX: 90, clientY: 90 }));
    await raf();
    await nextTick();

    const moves = wrapper.emitted("position-change");
    // 两帧各一次事件（不吞帧）；第二帧的值是增长方向（latest-wins），不是第一帧的旧值
    expect(moves?.length).toBe(2);
    expect(Number(moves?.[1]?.[1])).toBeGreaterThan(Number(moves?.[0]?.[1]));
    expect(Number(moves?.[1]?.[2])).toBeGreaterThan(Number(moves?.[0]?.[2]));

    document.dispatchEvent(new MouseEvent("mouseup", { clientX: 90, clientY: 90 }));
    await nextTick();
    wrapper.unmount();
  }, 30000);
});
