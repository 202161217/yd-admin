/**
 * 画布点击与拖拽圈选的交互边界：
 * 圈选手势结束后浏览器仍会派发 click，此时不得清空选中、不得派发 canvas-click。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdKnowledgeGraph from "../src/components/data-display/knowledge-graph/knowledge-graph.vue";

const data = {
  entities: [
    { id: "a", name: "A", type: "person" },
    { id: "b", name: "B", type: "person" },
  ],
  relations: [],
};

function pointerEvent(type: string, init: Record<string, unknown>): PointerEvent {
  const ev = new MouseEvent(type, { bubbles: true, ...(init as MouseEventInit) });
  Object.assign(ev, { pointerId: 1, pointerType: "mouse", button: 0, ...init });
  return ev as PointerEvent;
}

function mountGraph() {
  return mount(YdKnowledgeGraph, {
    props: { data, mode: "multiple" },
    attachTo: document.body,
  });
}

function canvas(wrapper: ReturnType<typeof mountGraph>): Element {
  return wrapper.find(".yd-knowledge-graph__canvas").element;
}

describe("knowledge-graph — 圈选与画布点击", () => {
  test("拖拽圈选后的 click 不清空选中、不派发 canvas-click", async () => {
    const wrapper = mountGraph();
    await nextTick();
    const el = canvas(wrapper);

    el.dispatchEvent(pointerEvent("pointerdown", { clientX: 0, clientY: 0 }));
    await nextTick();
    el.dispatchEvent(pointerEvent("pointermove", { clientX: 500, clientY: 500 }));
    await nextTick();
    el.dispatchEvent(pointerEvent("pointerup", { clientX: 500, clientY: 500 }));
    await nextTick();

    const selections = wrapper.emitted("selection-change");
    expect(selections?.length).toBeGreaterThan(0);

    // 浏览器在同一手势后仍会派发 click
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTick();

    expect(wrapper.emitted("canvas-click")).toBeUndefined();
  });

  test("原地点击仍会派发 canvas-click（不因上述抑制而失联）", async () => {
    const wrapper = mountGraph();
    await nextTick();
    const el = canvas(wrapper);

    el.dispatchEvent(pointerEvent("pointerdown", { clientX: 100, clientY: 100 }));
    await nextTick();
    el.dispatchEvent(pointerEvent("pointerup", { clientX: 100, clientY: 100 }));
    await nextTick();
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTick();

    expect(wrapper.emitted("canvas-click")).toHaveLength(1);
  });
});
