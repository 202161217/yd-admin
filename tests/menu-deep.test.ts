import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMenu from "../src/components/navigation/menu/menu.vue";
import type { MenuItem } from "../src/components/navigation/menu/use-menu-renderer";

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

const simpleItems: MenuItem[] = [
  { label: "Item 1", key: "1" },
  { label: "Item 2", key: "2" },
  { label: "Item 3", key: "3" },
];

const itemsWithChildren: MenuItem[] = [
  {
    label: "Sub Menu",
    key: "sub1",
    children: [
      { label: "Child 1", key: "c1" },
      { label: "Child 2", key: "c2" },
    ],
  },
  { label: "Item A", key: "a" },
];

const disabledItems: MenuItem[] = [
  { label: "Enabled", key: "e1" },
  { label: "Disabled", key: "d1", disabled: true },
];

describe("YdMenu deep", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders menu items", () => {
    wrapper = mount(YdMenu, { props: { items: simpleItems } });
    const items = wrapper.findAll("[role=menuitem]");
    expect(items.length).toBe(3);
    expect(wrapper.text()).toContain("Item 1");
    expect(wrapper.text()).toContain("Item 2");
    expect(wrapper.text()).toContain("Item 3");
  });

  test("vertical mode", () => {
    wrapper = mount(YdMenu, { props: { items: simpleItems, mode: "vertical" } });
    expect(wrapper.find("[role=menubar]").attributes("aria-orientation")).toBe("vertical");
    expect(wrapper.classes()).toContain("yd-menu--vertical");
  });

  test("horizontal mode", () => {
    wrapper = mount(YdMenu, { props: { items: simpleItems, mode: "horizontal" } });
    expect(wrapper.find("[role=menubar]").attributes("aria-orientation")).toBe("horizontal");
    expect(wrapper.classes()).toContain("yd-menu--horizontal");
  });

  test("collapsed state", () => {
    wrapper = mount(YdMenu, { props: { items: simpleItems, collapsed: true } });
    expect(wrapper.classes()).toContain("yd-menu--collapsed");
  });

  test("selected keys", () => {
    wrapper = mount(YdMenu, { props: { items: simpleItems, modelValue: "1" } });
    const activeItem = wrapper.find(".yd-menu__item--active");
    expect(activeItem.exists()).toBe(true);
    expect(activeItem.text()).toContain("Item 1");
  });

  test("open keys", async () => {
    wrapper = mount(YdMenu, {
      props: { items: itemsWithChildren, modelValue: "" },
    });
    const submenu = wrapper.find("[data-submenu=sub1]");
    expect(submenu.exists()).toBe(true);
    await submenu.find("[role=button]").trigger("click");
    await nextTick();
    expect(submenu.attributes("aria-expanded")).toBe("true");
  });

  test("sub-menu renders children", async () => {
    wrapper = mount(YdMenu, {
      props: { items: itemsWithChildren, mode: "vertical" },
    });
    const submenu = wrapper.find("[data-submenu=sub1]");
    expect(submenu.exists()).toBe(true);
    await submenu.find("[role=button]").trigger("click");
    await nextTick();
    expect(submenu.attributes("aria-expanded")).toBe("true");
    const submenuList = wrapper.find(".yd-menu__submenu-list");
    expect(submenuList.exists()).toBe(true);
    expect(submenuList.text()).toContain("Child 1");
    expect(submenuList.text()).toContain("Child 2");
  });

  test("disabled menu item", () => {
    wrapper = mount(YdMenu, { props: { items: disabledItems } });
    const disabled = wrapper.find(".yd-menu__item--disabled");
    expect(disabled.exists()).toBe(true);
    expect(disabled.attributes("aria-disabled")).toBe("true");
  });

  test("menu item click emits", async () => {
    wrapper = mount(YdMenu, { props: { items: simpleItems } });
    const item = wrapper.findAll(".yd-menu__item")[0];
    await item.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")![0]).toEqual(["1"]);
  });

  test("theme dark", () => {
    wrapper = mount(YdMenu, { props: { items: simpleItems, dropdownTheme: "dark" } });
    expect(wrapper.classes()).toContain("yd-menu");
  });

  test("size prop", () => {
    wrapper = mount(YdMenu, { props: { items: simpleItems, size: "small" } });
    expect(wrapper.classes()).toContain("yd-menu");
  });

  test("custom class", () => {
    wrapper = mount(YdMenu, { props: { items: simpleItems, class: "my-menu" } });
    expect(wrapper.classes()).toContain("my-menu");
  });

  test("width prop", () => {
    wrapper = mount(YdMenu, {
      props: { items: simpleItems, style: { width: "200px" } },
    });
    expect(wrapper.attributes("style")).toContain("200px");
  });

  test("active item indicator", () => {
    wrapper = mount(YdMenu, { props: { items: simpleItems, modelValue: "2" } });
    const active = wrapper.find(".yd-menu__item--active");
    expect(active.exists()).toBe(true);
    expect(active.text()).toContain("Item 2");
    expect(active.attributes("data-menu-key")).toBe("2");
  });

  test("submenu expand/collapse", async () => {
    wrapper = mount(YdMenu, {
      props: { items: itemsWithChildren, mode: "vertical" },
    });
    const submenu = wrapper.find("[data-submenu=sub1]");
    const trigger = submenu.find("[role=button]");
    await trigger.trigger("click");
    await nextTick();
    expect(submenu.attributes("aria-expanded")).toBe("true");
    await trigger.trigger("click");
    await nextTick();
    expect(submenu.attributes("aria-expanded")).toBe("false");
  });

  test("aria-label attribute", () => {
    wrapper = mount(YdMenu, {
      props: { items: simpleItems, ariaLabel: "Main navigation" },
    });
    expect(wrapper.find("[role=menubar]").attributes("aria-label")).toBe("Main navigation");
  });

  test("empty items renders empty menu", () => {
    wrapper = mount(YdMenu, { props: { items: [] } });
    expect(wrapper.findAll("[role=menuitem]").length).toBe(0);
  });

  test("default props render", () => {
    wrapper = mount(YdMenu);
    expect(wrapper.find("[role=menubar]").exists()).toBe(true);
  });

  test("multiple submenus", async () => {
    const multiSub: MenuItem[] = [
      {
        label: "First",
        key: "f",
        children: [{ label: "F1", key: "f1" }],
      },
      {
        label: "Second",
        key: "s",
        children: [{ label: "S1", key: "s1" }],
      },
    ];
    wrapper = mount(YdMenu, { props: { items: multiSub, mode: "vertical" } });
    const submenus = wrapper.findAll("[data-submenu]");
    expect(submenus.length).toBe(2);
    await submenus[0].find("[role=button]").trigger("click");
    await nextTick();
    expect(submenus[0].attributes("aria-expanded")).toBe("true");
    expect(submenus[1].attributes("aria-expanded")).toBe("false");
  });

  test("disabled submenu item click does not select", async () => {
    wrapper = mount(YdMenu, { props: { items: disabledItems } });
    const disabledItem = wrapper.find(".yd-menu__item--disabled");
    await disabledItem.trigger("click");
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeFalsy();
  });
});

describe("YdMenu — 过渡名与 CSS 规则对齐（第一百九十轮）", () => {
  // 主题动画块曾写成 `.yd-menu__dropdown-enter-active`（BEM 元素名），
  // 而模板是 name="yd-menu-dropdown" —— 8 条规则永远匹配不到。
  const readPair = () => {
    const dir = resolve(import.meta.dirname, "..", "src", "components", "navigation", "menu");
    return {
      vue: readFileSync(resolve(dir, "menu.vue"), "utf-8"),
      css: readFileSync(resolve(dir, "menu.css"), "utf-8"),
    };
  };

  test("模板中的每个过渡名都有 enter-active 与 leave-active 规则", () => {
    const { vue, css } = readPair();
    const names = [
      ...new Set([...vue.matchAll(/<Transition[^>]*\bname="([^"]+)"/g)].map((m) => m[1]!)),
    ];
    expect(names.length).toBeGreaterThanOrEqual(2);
    for (const name of names) {
      expect(css).toContain(`.${name}-enter-active`);
      expect(css).toContain(`.${name}-leave-active`);
    }
  });

  test("主题动画规则不再使用 BEM 元素名（__dropdown 不是过渡名）", () => {
    const { css } = readPair();
    expect(css).not.toMatch(/\.yd-menu__dropdown-(enter|leave)-(active|from|to)/);
  });

  test("minimal / elegant 主题都覆盖到 dropdown 过渡（各 4 条）", () => {
    const { css } = readPair();
    for (const theme of ["minimal", "elegant"]) {
      for (const suffix of ["enter-active", "leave-active", "enter-from", "leave-to"]) {
        expect(css).toContain(`.yd-menu--${theme} .yd-menu-dropdown-${suffix}`);
      }
    }
  });
});
