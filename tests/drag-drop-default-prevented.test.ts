/**
 * 拖放区的品牌默认行为必须被取消。
 *
 * 这些容器都带 `@dragover.prevent`（声明「我接受拖放」），而浏览器对 drop 的
 * 默认行为是「导航到被拖入的内容」—— 把操作系统的文件拖进画布/标签栏，若不
 * 在 drop 上 preventDefault，整个页面会跳到那个文件。模板 `.prevent` 是唯一
 * 正确的加固位置：两个宿主 handler（`useStencil.handleDragEnd()` /
 * `useTabBarDrag.handleDrop(index)`）都不接收事件对象，结构上无法自己取消。
 *
 * 判据落在事件对象上：VTU 的 `trigger()` 不返回事件，必须原生派发并保留引用。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import StencilPanel from "../src/components/data-display/flow-chart/components/stencil-panel.vue";
import YdTabBar from "../src/components/navigation/tabs/tab-bar.vue";
import type { TabItem } from "../src/types";

const stencilGroups = [
  {
    id: "basic",
    label: "Basic Shapes",
    nodes: [
      { id: "tpl-rect", label: "Rectangle", type: "rect" as const },
      { id: "tpl-diamond", label: "Diamond", type: "diamond" as const },
    ],
  },
];

function dropEvent(): DragEvent {
  return new DragEvent("drop", { bubbles: true, cancelable: true });
}

function dragStartEvent(): DragEvent {
  const e = new DragEvent("dragstart", { bubbles: true, cancelable: true });
  Object.defineProperty(e, "dataTransfer", {
    value: { effectAllowed: "", setData: vi.fn() },
  });
  return e;
}

const makeTabs = (n: number): TabItem[] =>
  Array.from({ length: n }, (_, i) => ({ key: `t${i}`, label: `Tab ${i}` }));

describe("drop zones cancel the browser default action", () => {
  let wrapper: ReturnType<typeof mount> | undefined;

  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = "";
  });

  test("stencil panel: drop is prevented, and the drop event still reaches the host", () => {
    wrapper = mount(StencilPanel, {
      props: { groups: stencilGroups },
      attachTo: document.body,
    });
    const zone = wrapper.find(".yd-flow-chart__stencil");
    expect(zone.exists()).toBe(true);

    const event = dropEvent();
    zone.element.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(wrapper.emitted("drop")).toHaveLength(1);
  });

  test("tab bar (normal branch): drop is prevented, and the drop still reorders", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(5), modelValue: "t0" },
      attachTo: document.body,
    });
    await nextTick();

    const tabs = wrapper.findAll("[role='tab']");
    expect(tabs).toHaveLength(5);

    tabs[0]!.element.dispatchEvent(dragStartEvent());
    const event = dropEvent();
    tabs[2]!.element.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    const reorder = wrapper.emitted("reorder");
    expect(reorder).toHaveLength(1);
    expect((reorder![0]![0] as { from: number; to: number }).from).toBe(0);
    expect((reorder![0]![0] as { from: number; to: number }).to).toBe(2);
  });

  test("tab bar (virtual branch): drop is prevented, and the drop still reorders", async () => {
    wrapper = mount(YdTabBar, {
      props: { tabs: makeTabs(15), modelValue: "t0", virtualScroll: true },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();

    const tabs = wrapper.findAll("[role='tab']");
    // 虚拟分支的渲染前提：> 10 个标签且宽度回落 800 ⇒ 15 个全在窗口内
    expect(tabs.length).toBeGreaterThan(0);

    tabs[0]!.element.dispatchEvent(dragStartEvent());
    const event = dropEvent();
    tabs[1]!.element.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    const reorder = wrapper.emitted("reorder");
    expect(reorder).toHaveLength(1);
    expect((reorder![0]![0] as { from: number; to: number }).from).toBe(0);
    expect((reorder![0]![0] as { from: number; to: number }).to).toBe(1);
  });
});
