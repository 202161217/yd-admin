/**
 * FlowChart 卸载时必须取消排队中的合帧 rAF（第二百零五轮）。
 *
 * `applyPositionChangeCoalesced` 把位置写回推迟到下一帧；若组件在这一帧之前
 * 被卸载（路由切换、条件渲染翻转、弹窗关闭），帧回调仍会执行
 * `applyPositionChanges` → `emit("position-change")`。消费者收到的是一条
 * 来自**已销毁组件**的事件，此时其内部状态往往已经清空（典型是 `ref` 置 null），
 * 轻则无效、重则 `Cannot read properties of null`。
 *
 * ⚠️ 不能用 `wrapper.emitted()` 判定：实例卸载后记录已不可用，
 * 「没有迟到事件」与「事件被记录后丢弃」无法区分 —— 实测该写法在缺陷版上直接假绿。
 * 判据必须落在**机制**上：拦截 `cancelAnimationFrame`，断言卸载时确实取消了挂起的帧。
 */
import { describe, expect, test, afterEach } from "vite-plus/test";
import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import YdFlowChart from "../src/components/data-display/flow-chart/flow-chart.vue";
import type { FlowNode } from "../src/components/data-display/flow-chart/types";

SVGSVGElement.prototype.createSVGPoint = function () {
  const point = { x: 0, y: 0, matrixTransform: () => ({ x: point.x, y: point.y }) };
  return point;
} as unknown as SVGSVGElement["createSVGPoint"];

const origRaf = globalThis.requestAnimationFrame;
const origCancel = globalThis.cancelAnimationFrame;

afterEach(() => {
  globalThis.requestAnimationFrame = origRaf;
  globalThis.cancelAnimationFrame = origCancel;
  document.body.innerHTML = "";
});

function node(id: string, x = 0, y = 0): FlowNode {
  return { id, type: "rect", x, y, label: id, width: 120, height: 60 };
}

/** 接管 rAF，返回「已排队的回调」与「被取消的 id」两个观察点 */
function stubRaf() {
  const queued: FrameRequestCallback[] = [];
  const cancelled: number[] = [];
  globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
    queued.push(cb);
    return queued.length;
  }) as typeof requestAnimationFrame;
  globalThis.cancelAnimationFrame = ((id: number) => {
    cancelled.push(id);
  }) as typeof cancelAnimationFrame;
  return { queued, cancelled };
}

async function queueOneMove(wrapper: ReturnType<typeof mount>) {
  await wrapper.find('[data-node-id="n1"]').trigger("mousedown", { clientX: 10, clientY: 10 });
  document.dispatchEvent(new MouseEvent("mousemove", { clientX: 90, clientY: 70 }));
  await nextTick();
}

function mountChart(nodes: FlowNode[]) {
  return mount(YdFlowChart, {
    props: { nodes, connections: [], editable: true, showSnapline: false, autoFit: false },
    attachTo: document.body,
  });
}

describe("FlowChart 卸载取消合帧帧", () => {
  test("unmount cancels the pending coalescing frame", async () => {
    const { queued, cancelled } = stubRaf();
    const wrapper = mountChart([node("n1")]);
    await queueOneMove(wrapper);
    // 正向前提：确实有一个帧在排队（否则后面的「已取消」断言空转）
    expect(queued.length, "a coalescing frame must be queued").toBe(1);

    wrapper.unmount();

    expect(cancelled, "unmount must cancel the pending frame").toEqual([1]);
  });

  test("positive control: without unmount the frame runs and emits once", async () => {
    const { queued, cancelled } = stubRaf();
    const wrapper = mountChart([node("n1")]);
    await queueOneMove(wrapper);
    expect(queued.length).toBe(1);

    for (const cb of queued) cb(performance.now());
    await nextTick();

    // 不卸载时不得有任何取消，且事件照常产生 —— 证明上一条的红不是因为通路断了
    expect(cancelled).toEqual([]);
    const moves = wrapper.emitted("position-change");
    expect(moves?.length).toBe(1);
    expect(moves?.[0]?.[0]).toBe("n1");

    document.dispatchEvent(new MouseEvent("mouseup", { clientX: 90, clientY: 70 }));
    await nextTick();
    wrapper.unmount();
  });

  test("no frame queued means nothing to cancel on unmount", async () => {
    const { queued, cancelled } = stubRaf();
    const wrapper = mountChart([node("n1")]);
    await nextTick();
    expect(queued.length, "mounting alone must not schedule position frames").toBe(0);

    wrapper.unmount();
    expect(cancelled).toEqual([]);
  });
});
