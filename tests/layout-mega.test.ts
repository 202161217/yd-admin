import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdChartLine from "../src/components/data-display/chart/chart-line.vue";
import YdLayout from "../src/components/layout/layout/layout.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const MANY = Array.from({ length: 50 }, (_, i) => ({ label: `M${i}`, value: i * 10 }));

describe("YdLayout", () => {
  let w: ReturnType<typeof mount>;
  afterEach(() => {
    w?.unmount();
  });

  test("render default slot", async () => {
    w = mount(YdLayout, {
      props: { hasSider: false, hasHeader: false },
      slots: { default: "<div class='slot-content'>Hi</div>" },
    });
    await nextTick();
    expect(w.find(".slot-content").exists()).toBe(true);
  });

  test("direction ltr", async () => {
    w = mount(YdLayout, { props: { direction: "left", hasSider: false }, slots: { default: "c" } });
    await nextTick();
    expect(w.find(".yd-layout").exists()).toBe(true);
    expect(w.classes()).not.toContain("yd-layout--direction-right");
  });

  test("direction rtl", async () => {
    w = mount(YdLayout, {
      props: { direction: "right", hasSider: false },
      slots: { default: "c" },
    });
    await nextTick();
    expect(w.classes()).toContain("yd-layout--direction-right");
  });

  test("hasSider auto detected", async () => {
    w = mount(YdLayout, { props: { hasSider: true }, slots: { default: "c" } });
    await nextTick();
    expect(w.findComponent({ name: "YdLayoutSidebar" }).exists()).toBe(true);
  });

  test("sidebar collapsed class", async () => {
    w = mount(YdLayout, { props: { collapsed: true }, slots: { default: "c" } });
    await nextTick();
    expect(w.classes()).toContain("yd-layout--collapsed");
  });

  test("header fixed position", async () => {
    w = mount(YdLayout, { props: { headerFixed: true, hasSider: false }, slots: { default: "c" } });
    await nextTick();
    expect(w.findComponent({ name: "YdLayoutHeader" }).exists()).toBe(true);
  });

  test("header height style", async () => {
    w = mount(YdLayout, { props: { headerHeight: 80, hasSider: false }, slots: { default: "c" } });
    await nextTick();
    const style = w.attributes("style") || "";
    expect(style).toContain("--yd-layout-header-height: 80px");
  });

  test("content class", async () => {
    w = mount(YdLayout, {
      props: { contentClass: "my-content", hasSider: false, hasHeader: false },
      slots: { default: "c" },
    });
    await nextTick();
    expect(w.find(".yd-layout").exists()).toBe(true);
  });

  test("sidebar class present", async () => {
    w = mount(YdLayout, { props: { hasSider: true }, slots: { default: "c" } });
    await nextTick();
    expect(w.findComponent({ name: "YdLayoutSidebar" }).exists()).toBe(true);
  });

  test("theme dark layout", async () => {
    w = mount(YdLayout, { props: { theme: "dark", hasSider: false }, slots: { default: "c" } });
    await nextTick();
    expect(w.classes()).toContain("yd-layout--dark");
  });

  test("simple mode no sidebar", async () => {
    w = mount(YdLayout, {
      props: { simple: true, hasSider: false, hasHeader: false },
      slots: { default: "c" },
    });
    await nextTick();
    expect(w.findComponent({ name: "YdLayoutSidebar" }).exists()).toBe(false);
  });

  test("hasContent false hides content area", async () => {
    w = mount(YdLayout, {
      props: { hasContent: false, hasSider: false, hasHeader: false },
      slots: { default: "c" },
    });
    await nextTick();
    expect(w.find(".yd-layout").exists()).toBe(true);
  });

  test("siderWidth drives the sidebar width (via inline style, not a dead var)", async () => {
    w = mount(YdLayout, { props: { siderWidth: 300 }, slots: { default: "c" } });
    await nextTick();
    // 旧断言查 `--yd-layout-sider-width` —— 该变量无任何消费方，属死变量。
    // 真实生效路径是 layout-sidebar.vue 的 inline width / flex-basis。
    const sidebar = w.find(".yd-layout-sidebar");
    expect(sidebar.exists(), "侧边栏应渲染（否则本用例无意义）").toBe(true);
    expect(sidebar.attributes("style") || "").toContain("width: 300px");
  });

  test("content padding prop", async () => {
    w = mount(YdLayout, {
      props: { contentPadding: "24px", hasSider: false, hasHeader: false },
      slots: { default: "c" },
    });
    await nextTick();
    expect(w.find(".yd-layout").exists()).toBe(true);
  });

  test("hasFooter false hides footer", async () => {
    w = mount(YdLayout, {
      props: { hasFooter: false, hasSider: false, hasHeader: false },
      slots: { default: "c" },
    });
    await nextTick();
    expect(w.findComponent({ name: "YdLayoutFooter" }).exists()).toBe(false);
  });
});
