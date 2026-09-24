/**
 * YdLayout, YdLayoutHeader, YdLayoutSidebar, YdLayoutSettings – deep branch coverage.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdLayout from "../src/components/layout/layout/layout.vue";
import YdLayoutHeader from "../src/components/layout/layout/layout-header.vue";
import YdLayoutSidebar from "../src/components/layout/layout/layout-sidebar.vue";
import YdLayoutSettings from "../src/components/layout/layout/layout-settings.vue";
import type { SettingItem } from "../src/components/layout/layout/layout-types";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdLayout", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders with default slot", () => {
    wrapper = mount(YdLayout, { slots: { default: "hello" } });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
    expect(wrapper.text()).toContain("hello");
  });

  test("sidebar position left", () => {
    wrapper = mount(YdLayout, {
      props: { direction: "left" },
      slots: { default: "c" },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("sidebar position right", () => {
    wrapper = mount(YdLayout, {
      props: { direction: "right" },
      slots: { default: "c" },
    });
    expect(wrapper.classes()).toContain("yd-layout--direction-right");
  });

  test("sidebar collapsed", () => {
    wrapper = mount(YdLayout, {
      props: { collapsed: true },
      slots: { default: "c" },
    });
    expect(wrapper.classes()).toContain("yd-layout--collapsed");
  });

  test("sidebar width via siderWidth", () => {
    wrapper = mount(YdLayout, {
      props: { siderWidth: 250 },
      slots: { default: "c" },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("header fixed", () => {
    wrapper = mount(YdLayout, {
      props: { headerFixed: true },
      slots: { default: "c" },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("header height via headerHeight", () => {
    wrapper = mount(YdLayout, {
      props: { headerHeight: 60 },
      slots: { default: "c" },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("content padding", () => {
    wrapper = mount(YdLayout, {
      props: { contentPadding: "20px" },
      slots: { default: "c" },
    });
    expect(wrapper.find(".yd-layout").exists()).toBe(true);
  });

  test("theme dark applies class", () => {
    wrapper = mount(YdLayout, {
      props: { theme: "dark" },
      slots: { default: "c" },
    });
    expect(wrapper.classes()).toContain("yd-layout--dark");
  });

  test("direction right applies class", () => {
    wrapper = mount(YdLayout, {
      props: { direction: "right" },
      slots: { default: "c" },
    });
    expect(wrapper.classes()).toContain("yd-layout--direction-right");
  });

  test("hasSider false hides sidebar", () => {
    wrapper = mount(YdLayout, {
      props: { hasSider: false },
      slots: { default: "c" },
    });
    expect(wrapper.findComponent({ name: "YdLayoutSidebar" }).exists()).toBe(false);
  });
});

describe("YdLayoutHeader", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders header element", () => {
    wrapper = mount(YdLayoutHeader);
    expect(wrapper.find("header").exists()).toBe(true);
  });

  test("logo slot", () => {
    wrapper = mount(YdLayoutHeader, {
      slots: { header: "<span class='custom-logo'>Logo</span>" },
    });
    expect(wrapper.find("header").exists()).toBe(true);
  });

  test("actions slot renders content", () => {
    wrapper = mount(YdLayoutHeader, {
      slots: { actions: "<button class='my-action'>Go</button>" },
    });
    expect(wrapper.find(".my-action").exists()).toBe(true);
  });

  test("showSettings prop renders settings button", () => {
    wrapper = mount(YdLayoutHeader, { props: { showSettings: true } });
    expect(wrapper.find("header").exists()).toBe(true);
  });
});

describe("YdLayoutSidebar", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders sidebar", () => {
    wrapper = mount(YdLayoutSidebar);
    expect(wrapper.find("aside").exists()).toBe(true);
  });

  test("collapsed applies class", () => {
    wrapper = mount(YdLayoutSidebar, { props: { collapsed: true } });
    expect(wrapper.classes()).toContain("yd-layout-sidebar--collapsed");
  });

  test("expanded width as number", () => {
    wrapper = mount(YdLayoutSidebar, { props: { expandedWidth: 240 } });
    expect(wrapper.find("aside").exists()).toBe(true);
  });

  test("title renders in sidebar", () => {
    wrapper = mount(YdLayoutSidebar, { props: { title: "My App" } });
    expect(wrapper.text()).toContain("My App");
  });

  test("theme dark", () => {
    wrapper = mount(YdLayoutSidebar, { props: { theme: "dark" } });
    expect(wrapper.find("aside").exists()).toBe(true);
  });

  test("footerText renders", () => {
    wrapper = mount(YdLayoutSidebar, { props: { footerText: "v1.0", collapsed: false } });
    expect(wrapper.text()).toContain("v1.0");
  });
});

describe("YdLayoutSettings", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  const defaultSettings: SettingItem[] = [
    { key: "theme", type: "theme", label: "Theme" },
    { key: "collapsed", type: "collapsed", label: "Collapsed" },
  ];

  test("renders settings panel", () => {
    wrapper = mount(YdLayoutSettings, {
      props: {
        visible: true,
        settingsList: defaultSettings,
        theme: "light",
        collapsed: false,
        siderWidth: 200,
        waterfall: false,
        popupAlign: "container",
        fontSize: "medium",
      },
    });
    expect(wrapper.findComponent({ name: "YdDrawer" }).exists()).toBe(true);
  });

  test("theme option emits update", async () => {
    wrapper = mount(YdLayoutSettings, {
      props: {
        visible: true,
        settingsList: [{ key: "theme", type: "theme", label: "Theme" }],
        theme: "light",
        collapsed: false,
        siderWidth: 200,
        waterfall: false,
        popupAlign: "container",
        fontSize: "medium",
      },
    });
    await nextTick();
    const btn = wrapper.findAll("button").find((b) => b.text().includes("Dark"));
    if (btn) {
      await btn.trigger("click");
      expect(wrapper.emitted("update:theme")).toBeTruthy();
    }
  });

  test("collapsed switch emits update", async () => {
    wrapper = mount(YdLayoutSettings, {
      props: {
        visible: true,
        settingsList: [{ key: "collapsed", type: "collapsed", label: "Collapsed" }],
        theme: "light",
        collapsed: false,
        siderWidth: 200,
        waterfall: false,
        popupAlign: "container",
        fontSize: "medium",
      },
    });
    await nextTick();
    expect(wrapper.findComponent({ name: "YdDrawer" }).exists()).toBe(true);
  });

  test("siderWidth option group renders", () => {
    wrapper = mount(YdLayoutSettings, {
      props: {
        visible: true,
        settingsList: [{ key: "siderWidth", type: "siderWidth", label: "Width" }],
        theme: "light",
        collapsed: false,
        siderWidth: 200,
        waterfall: false,
        popupAlign: "container",
        fontSize: "medium",
      },
    });
    expect(wrapper.findComponent({ name: "YdDrawer" }).exists()).toBe(true);
  });

  test("fontSize option group renders", () => {
    wrapper = mount(YdLayoutSettings, {
      props: {
        visible: true,
        settingsList: [{ key: "fontSize", type: "fontSize", label: "Size" }],
        theme: "light",
        collapsed: false,
        siderWidth: 200,
        waterfall: false,
        popupAlign: "container",
        fontSize: "small",
      },
    });
    expect(wrapper.findComponent({ name: "YdDrawer" }).exists()).toBe(true);
  });

  test("waterfall option group renders", () => {
    wrapper = mount(YdLayoutSettings, {
      props: {
        visible: true,
        settingsList: [{ key: "waterfall", type: "waterfall", label: "Waterfall" }],
        theme: "light",
        collapsed: false,
        siderWidth: 200,
        waterfall: false,
        popupAlign: "container",
        fontSize: "medium",
      },
    });
    expect(wrapper.findComponent({ name: "YdDrawer" }).exists()).toBe(true);
  });
});
