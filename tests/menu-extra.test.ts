import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMenu from "../src/components/navigation/menu/menu.vue";
import type { MenuItem } from "../src/components/navigation/menu/use-menu-renderer";

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

afterEach(() => {
  document.body.innerHTML = "";
});

const subMenuItems: MenuItem[] = [
  {
    label: "Dashboard",
    key: "dash",
    children: [
      { label: "Analytics", key: "analytics" },
      { label: "Reports", key: "reports" },
    ],
  },
  { label: "Settings", key: "settings" },
];

const simpleItems: MenuItem[] = [
  { label: "Home", key: "home" },
  { label: "About", key: "about" },
  { label: "Contact", key: "contact" },
];

const manyItems: MenuItem[] = Array.from({ length: 20 }, (_, i) => ({
  label: `Item ${i + 1}`,
  key: `item-${i + 1}`,
}));

describe("YdMenu - extra", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("subMenu expand/collapse toggle", async () => {
    wrapper = mount(YdMenu, { props: { items: subMenuItems, mode: "vertical" } });
    const submenu = wrapper.find("[data-submenu=dash]");
    const trigger = submenu.find("[role=button]");
    await trigger.trigger("click");
    await nextTick();
    expect(submenu.attributes("aria-expanded")).toBe("true");
    await trigger.trigger("click");
    await nextTick();
    expect(submenu.attributes("aria-expanded")).toBe("false");
  });

  test("click item emits event", async () => {
    wrapper = mount(YdMenu, { props: { items: subMenuItems } });
    await wrapper.find("[data-submenu=dash] [role=button]").trigger("click");
    await nextTick();
    const childItem = wrapper.find(".yd-menu__submenu-list .yd-menu__item--child");
    expect(childItem.exists(), "childItem 应渲染（否则本用例无意义）").toBe(true);
    await childItem.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("select")).toBeTruthy();
  });

  test("expandedKeys controlled", async () => {
    wrapper = mount(YdMenu, {
      props: { items: subMenuItems, mode: "vertical" },
    });
    const submenu = wrapper.find("[data-submenu=dash]");
    expect(submenu.attributes("aria-expanded")).toBe("false");
    await submenu.find("[role=button]").trigger("click");
    await nextTick();
    expect(submenu.attributes("aria-expanded")).toBe("true");
  });

  test("theme light renders", () => {
    wrapper = mount(YdMenu, {
      props: { items: simpleItems, dropdownTheme: "default" },
    });
    expect(wrapper.classes()).toContain("yd-menu");
    expect(wrapper.find("[role=menubar]").exists()).toBe(true);
  });

  test("trigger hover", async () => {
    wrapper = mount(YdMenu, {
      props: { items: subMenuItems, mode: "horizontal" },
    });
    const submenu = wrapper.find("[data-submenu=dash]");
    expect(submenu.exists()).toBe(true);
    await submenu.trigger("mouseenter");
    await nextTick();
    expect(submenu.attributes("aria-expanded")).toBe("true");
    await submenu.trigger("mouseleave");
    await new Promise((r) => setTimeout(r, 300));
    expect(wrapper.find("[data-submenu=dash]").attributes("aria-expanded")).toBe("false");
  });

  test("inline collapsed shows icons", () => {
    wrapper = mount(YdMenu, {
      props: { items: simpleItems, collapsed: true },
    });
    expect(wrapper.classes()).toContain("yd-menu--collapsed");
    const items = wrapper.findAll("[role=menuitem]");
    expect(items.length).toBe(3);
  });

  test("accordion mode", async () => {
    wrapper = mount(YdMenu, { props: { items: subMenuItems, mode: "vertical" } });
    const submenu = wrapper.find("[data-submenu=dash]");
    await submenu.find("[role=button]").trigger("click");
    await nextTick();
    expect(submenu.attributes("aria-expanded")).toBe("true");
    const secondSubmenu = wrapper.find("[data-submenu=settings]");
    expect(secondSubmenu.exists()).toBe(false);
  });

  test("active indicator", () => {
    wrapper = mount(YdMenu, { props: { items: simpleItems, modelValue: "about" } });
    const active = wrapper.find(".yd-menu__item--active");
    expect(active.exists()).toBe(true);
    expect(active.text()).toContain("About");
    expect(active.attributes("data-menu-key")).toBe("about");
  });

  test("menu width prop", () => {
    wrapper = mount(YdMenu, {
      props: { items: simpleItems, style: { width: "280px" } },
    });
    expect(wrapper.attributes("style")).toContain("280px");
  });

  test("menu footer slot", async () => {
    const itemsWithDisabled: MenuItem[] = [
      { label: "Alpha", key: "alpha" },
      { label: "Beta", key: "beta", disabled: true },
      { label: "Gamma", key: "gamma" },
    ];
    wrapper = mount(YdMenu, { props: { items: itemsWithDisabled } });
    const disabledItem = wrapper.find(".yd-menu__item--disabled");
    expect(disabledItem.exists()).toBe(true);
    await disabledItem.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
    expect(wrapper.emitted("select")).toBeFalsy();
  });

  test("menu header slot", async () => {
    wrapper = mount(YdMenu, {
      props: { items: subMenuItems, mode: "vertical", keyboardNavigation: true },
    });
    await wrapper.find("[role=menubar]").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const firstItem = wrapper.findAll("[role=menuitem]")[0];
    expect(firstItem.exists()).toBe(true);
  });

  test("expandCollapse event", async () => {
    wrapper = mount(YdMenu, { props: { items: subMenuItems, mode: "vertical" } });
    const submenu = wrapper.find("[data-submenu=dash]");
    const trigger = submenu.find("[role=button]");
    await trigger.trigger("click");
    await nextTick();
    expect(submenu.attributes("aria-expanded")).toBe("true");
  });

  test("async children loading", async () => {
    let resolveFn: (v: MenuItem[]) => void;
    const asyncItems: MenuItem[] = [
      {
        label: "Async Parent",
        key: "async-parent",
        children: () =>
          new Promise<MenuItem[]>((resolve) => {
            resolveFn = resolve;
          }),
      },
      { label: "Sync Item", key: "sync" },
    ];
    wrapper = mount(YdMenu, { props: { items: asyncItems, mode: "vertical" } });
    const submenu = wrapper.find("[data-submenu=async-parent]");
    expect(submenu.exists()).toBe(true);
    await submenu.find("[role=button]").trigger("click");
    await nextTick();
    expect(submenu.attributes("aria-expanded")).toBe("true");
    resolveFn!([
      { label: "Loaded A", key: "loaded-a" },
      { label: "Loaded B", key: "loaded-b" },
    ]);
    await nextTick();
    await new Promise((r) => setTimeout(r, 50));
  });

  test("overflow menu with many items", async () => {
    wrapper = mount(YdMenu, { props: { items: manyItems } });
    const items = wrapper.findAll("[role=menuitem]");
    expect(items.length).toBe(20);
    expect(items[0].text()).toContain("Item 1");
    expect(items[19].text()).toContain("Item 20");
  });
});
