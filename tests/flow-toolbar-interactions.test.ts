/**
 * YdFlowToolbar 缩放编辑与搜索交互 — 直接挂载组件，
 * 覆盖百分比编辑的确认/取消/越界、搜索展开收起与快捷键。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdFlowToolbar from "../src/components/data-display/flow-chart/components/flow-toolbar.vue";

const stubs = {
  YdIcon: true,
  YdButton: { template: "<button class='btn-stub'><slot /></button>" },
};

function mountToolbar(props: Record<string, unknown> = {}) {
  return mount(YdFlowToolbar, {
    props: { zoom: 1, ...props },
    global: { stubs },
    attachTo: document.body,
  });
}

const ZOOM_VALUE = ".yd-flow-chart__toolbar-zoom-value";
const ZOOM_INPUT = ".yd-flow-chart__toolbar-zoom-input";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdFlowToolbar — 缩放编辑", () => {
  test("点击百分比进入编辑，Enter 提交为小数 zoom", async () => {
    const wrapper = mountToolbar({ zoom: 1.25 });
    await nextTick();
    expect(wrapper.find(ZOOM_VALUE).text()).toBe("125%");

    await wrapper.find(ZOOM_VALUE).trigger("click");
    await nextTick();
    const input = wrapper.find(ZOOM_INPUT);
    expect(input.exists()).toBe(true);
    expect((input.element as HTMLInputElement).value).toBe("125");

    await input.setValue("150");
    await input.trigger("keydown.enter");
    await nextTick();

    expect(wrapper.emitted("zoom-set")).toEqual([[1.5]]);
    expect(wrapper.find(ZOOM_INPUT).exists()).toBe(false);
  });

  test("Escape 取消编辑且不提交", async () => {
    const wrapper = mountToolbar();
    await wrapper.find(ZOOM_VALUE).trigger("click");
    await nextTick();
    await wrapper.find(ZOOM_INPUT).setValue("200");
    await wrapper.find(ZOOM_INPUT).trigger("keydown.escape");
    await nextTick();

    expect(wrapper.emitted("zoom-set")).toBeUndefined();
    expect(wrapper.find(ZOOM_INPUT).exists()).toBe(false);
  });

  test("越界或非数字不提交，仅退出编辑", async () => {
    for (const bad of ["5", "900", "abc", ""]) {
      const wrapper = mountToolbar();
      await wrapper.find(ZOOM_VALUE).trigger("click");
      await nextTick();
      await wrapper.find(ZOOM_INPUT).setValue(bad);
      await wrapper.find(ZOOM_INPUT).trigger("keydown.enter");
      await nextTick();
      expect(wrapper.emitted("zoom-set")).toBeUndefined();
      expect(wrapper.find(ZOOM_INPUT).exists()).toBe(false);
      wrapper.unmount();
    }
  });

  test("blur 也会提交（点击别处即生效）", async () => {
    const wrapper = mountToolbar();
    await wrapper.find(ZOOM_VALUE).trigger("click");
    await nextTick();
    const input = wrapper.find(ZOOM_INPUT);
    await input.setValue("80");
    await input.trigger("blur");
    await nextTick();
    expect(wrapper.emitted("zoom-set")).toEqual([[0.8]]);
  });
});

describe("YdFlowToolbar — 搜索", () => {
  test("展开后输入并回车派发 search-next，Shift+Enter 派发 search-prev", async () => {
    const wrapper = mountToolbar();
    await wrapper.find('[aria-label*="搜索节点"]').trigger("click");
    await nextTick();

    const input = wrapper.find(".yd-flow-chart__toolbar-search-input");
    expect(input.exists()).toBe(true);
    await input.setValue("node");
    expect(wrapper.emitted("update:searchQuery")?.at(-1)).toEqual(["node"]);

    await input.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("search-next")).toHaveLength(1);
    await input.trigger("keydown", { key: "Enter", shiftKey: true });
    expect(wrapper.emitted("search-prev")).toHaveLength(1);
  });

  test("收起搜索会清空查询并通知父级", async () => {
    const wrapper = mountToolbar();
    const toggle = wrapper.find('[aria-label*="搜索节点"]');
    await toggle.trigger("click");
    await nextTick();
    await wrapper.find(".yd-flow-chart__toolbar-search-input").setValue("abc");
    await toggle.trigger("click");
    await nextTick();

    expect(wrapper.find(".yd-flow-chart__toolbar-search-input").exists()).toBe(false);
    expect(wrapper.emitted("update:searchQuery")?.at(-1)).toEqual([""]);
  });

  test("Escape 收起搜索", async () => {
    const wrapper = mountToolbar();
    await wrapper.find('[aria-label*="搜索节点"]').trigger("click");
    await nextTick();
    await wrapper.find(".yd-flow-chart__toolbar-search-input").trigger("keydown", {
      key: "Escape",
    });
    await nextTick();
    expect(wrapper.find(".yd-flow-chart__toolbar-search-input").exists()).toBe(false);
  });

  test("仅在有多个匹配时显示上一个/下一个按钮", async () => {
    const nav = ".yd-flow-chart__toolbar-search-nav";
    // 展开前 localSearchQuery 取 props.searchQuery，需非空才渲染导航按钮
    const single = mountToolbar({ searchQuery: "a", searchMatchCount: 1 });
    await single.find('[aria-label*="搜索节点"]').trigger("click");
    await nextTick();
    expect(single.findAll(nav)).toHaveLength(0);
    single.unmount();

    const many = mountToolbar({ searchQuery: "a", searchMatchCount: 3 });
    await many.find('[aria-label*="搜索节点"]').trigger("click");
    await nextTick();
    expect(many.findAll(nav)).toHaveLength(2);
  });
});
