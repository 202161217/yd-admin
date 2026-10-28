/**
 * YdSourcePanel 测试 — 可见性、来源渲染、选择、关闭与键盘焦点管理。
 */
import { describe, test, expect } from "vite-plus/test";
import { nextTick } from "vue";
import { flushPromises } from "@vue/test-utils";
import { mount } from "@vue/test-utils";
import YdSourcePanel from "../src/components/base/source-panel/source-panel.vue";

const sources = [
  { title: "来源A", url: "https://a.example", snippet: "A 的内容" },
  { title: "来源B", url: "https://b.example" },
];

async function mountVisible() {
  const wrapper = mount(YdSourcePanel, {
    props: { visible: false, sources },
    attachTo: document.body,
  });
  await wrapper.setProps({ visible: true });
  await nextTick();
  await flushPromises();
  return wrapper;
}

describe("YdSourcePanel", () => {
  test("shows panel when visible", () => {
    const wrapper = mount(YdSourcePanel, { props: { visible: true, sources } });
    expect(wrapper.find(".yd-source-panel--visible").exists()).toBe(true);
    expect(wrapper.text()).toContain("来源A");
    expect(wrapper.text()).toContain("来源B");
  });

  test("emits update:visible(false) on close button", async () => {
    const wrapper = mount(YdSourcePanel, { props: { visible: true, sources } });
    await wrapper.find(".yd-source-panel__close").trigger("click");
    expect(wrapper.emitted("update:visible")?.[0]).toEqual([false]);
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  test("emits select with source and index", async () => {
    const wrapper = mount(YdSourcePanel, { props: { visible: true, sources } });
    const items = wrapper.findAll(".yd-source-panel__item");
    await items[1].trigger("click");
    expect(wrapper.emitted("select")?.[0]).toEqual([sources[1], 1]);
  });

  test("renders empty state", () => {
    const wrapper = mount(YdSourcePanel, { props: { visible: true, sources: [] } });
    expect(wrapper.find(".yd-source-panel__empty").exists()).toBe(true);
  });

  test("moves focus into the dialog when opened", async () => {
    const wrapper = await mountVisible();
    const panel = wrapper.find(".yd-source-panel").element as HTMLElement;
    expect(document.activeElement).toBe(panel);
  });

  test("restores focus to the previously focused element on close", async () => {
    const btn = document.createElement("button");
    document.body.appendChild(btn);
    btn.focus();
    try {
      const wrapper = await mountVisible();
      await wrapper.setProps({ visible: false });
      await nextTick();
      expect(document.activeElement).toBe(btn);
    } finally {
      btn.remove();
    }
  });

  test("closes on Escape keydown", async () => {
    const wrapper = mount(YdSourcePanel, { props: { visible: true, sources } });
    const panel = wrapper.find(".yd-source-panel").element as HTMLElement;
    panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await nextTick();
    expect(wrapper.emitted("update:visible")?.[0]).toEqual([false]);
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  test("wraps Tab forward from the last focusable to the first", async () => {
    const wrapper = await mountVisible();
    const closeBtn = wrapper.find(".yd-source-panel__close").element as HTMLElement;
    const detailLink = wrapper.find(".yd-source-panel__detail-link").element as HTMLElement;
    const panel = wrapper.find(".yd-source-panel").element as HTMLElement;

    // 默认选中第一个来源，详情预览会渲染 <a> 链接，其为面板内最后一个可聚焦元素
    detailLink.focus();
    await nextTick();
    panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    await nextTick();
    expect(document.activeElement).toBe(closeBtn);
  });

  test("wraps Tab backward from the first focusable to the last", async () => {
    const wrapper = await mountVisible();
    const closeBtn = wrapper.find(".yd-source-panel__close").element as HTMLElement;
    const detailLink = wrapper.find(".yd-source-panel__detail-link").element as HTMLElement;
    const panel = wrapper.find(".yd-source-panel").element as HTMLElement;

    closeBtn.focus();
    await nextTick();
    panel.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true }),
    );
    await nextTick();
    expect(document.activeElement).toBe(detailLink);
  });

  test("does not trap Tab when there are no focusable items", async () => {
    const wrapper = mount(YdSourcePanel, { props: { visible: true, sources: [] } });
    const panel = wrapper.find(".yd-source-panel").element as HTMLElement;
    expect(() =>
      panel.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true })),
    ).not.toThrow();
  });
});

describe("YdSourcePanel — 列表/详情联动", () => {
  test("点击列表项切换右侧详情与高亮", async () => {
    const wrapper = mount(YdSourcePanel, { props: { visible: true, sources } });
    const items = wrapper.findAll(".yd-source-panel__item");
    expect(items[0].classes()).toContain("yd-source-panel__item--active");
    await items[1].trigger("click");
    expect(wrapper.find(".yd-source-panel__detail-title").text()).toBe("来源B");
    expect(items[1].classes()).toContain("yd-source-panel__item--active");
    expect(items[0].classes()).not.toContain("yd-source-panel__item--active");
  });

  test("重新打开面板回到 defaultSelectedIndex", async () => {
    const wrapper = await mountVisible();
    await wrapper.findAll(".yd-source-panel__item")[1].trigger("click");
    expect(wrapper.find(".yd-source-panel__detail-title").text()).toBe("来源B");
    await wrapper.setProps({ visible: false });
    await wrapper.setProps({ visible: true });
    await nextTick();
    expect(wrapper.find(".yd-source-panel__detail-title").text()).toBe("来源A");
  });

  test("外部更新 defaultSelectedIndex 时跟随", async () => {
    const wrapper = mount(YdSourcePanel, {
      props: { visible: true, sources, defaultSelectedIndex: 0 },
    });
    await wrapper.setProps({ defaultSelectedIndex: 1 });
    await nextTick();
    expect(wrapper.find(".yd-source-panel__detail-title").text()).toBe("来源B");
  });

  test("来源列表收缩时夹紧选中索引", async () => {
    const wrapper = mount(YdSourcePanel, { props: { visible: true, sources } });
    await wrapper.findAll(".yd-source-panel__item")[1].trigger("click");
    await wrapper.setProps({ sources: sources.slice(0, 1) });
    await nextTick();
    expect(wrapper.find(".yd-source-panel__detail-title").text()).toBe("来源A");
  });
});
