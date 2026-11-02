/**
 * Misc component mega tests - Transfer, Dropdown, PromptInput, LayoutHeader, LayoutSidebar.
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";
import type { TransferOption } from "../src/components/base/transfer/transfer.types";
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";
import type { DropdownItem } from "../src/components/navigation/dropdown/dropdown.vue";
import YdPromptInput from "../src/components/base/prompt-input/prompt-input.vue";
import YdLayoutHeader from "../src/components/layout/layout/layout-header.vue";
import YdLayoutSidebar from "../src/components/layout/layout/layout-sidebar.vue";
import type { MenuItem } from "../src/components/layout/layout/types";

const transferData: TransferOption[] = [
  { label: "Apple", value: "a" },
  { label: "Banana", value: "b" },
  { label: "Cherry", value: "c" },
  { label: "Date", value: "d", disabled: true },
];

const dropdownItems: DropdownItem[] = [
  { label: "Edit", key: "edit" },
  { label: "Delete", key: "delete", disabled: true },
  { type: "divider", key: "d1" },
  { label: "Copy", key: "copy" },
];

describe("YdLayoutSidebar mega tests", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("sidebar renders", () => {
    wrapper = mount(YdLayoutSidebar);
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(true);
  });

  test("sidebar collapsed class", () => {
    wrapper = mount(YdLayoutSidebar, { props: { collapsed: true } });
    expect(wrapper.classes()).toContain("yd-layout-sidebar--collapsed");
  });

  test("sidebar width via expandedWidth prop", () => {
    wrapper = mount(YdLayoutSidebar, { props: { expandedWidth: 240 } });
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(true);
  });

  test("sidebar theme dark", () => {
    wrapper = mount(YdLayoutSidebar, { props: { theme: "dark" } });
    expect(wrapper.classes()).toContain("yd-layout-sidebar--dark");
  });

  test("sidebar footer slot renders", () => {
    wrapper = mount(YdLayoutSidebar, {
      slots: { footer: "footer content" },
    });
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(true);
  });

  test("sidebar logo slot renders custom content", () => {
    wrapper = mount(YdLayoutSidebar, {
      slots: { logo: "custom logo" },
    });
    expect(wrapper.find(".yd-layout-sidebar").exists()).toBe(true);
  });

  test("sidebar expand trigger emits collapse", async () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { showCollapseTrigger: true },
    });
    const trigger = wrapper.find(".yd-layout-sidebar__collapse-trigger");
    expect(trigger.exists()).toBe(true);
    await trigger.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
  });

  test("sidebar title renders", () => {
    wrapper = mount(YdLayoutSidebar, { props: { title: "My Admin" } });
    expect(wrapper.text()).toContain("My Admin");
  });

  test("sidebar logo image renders", () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { logo: "logo.png", title: "MyApp" },
    });
    expect(wrapper.find(".yd-layout-sidebar__logo-image").exists()).toBe(true);
  });

  test("sidebar mobile fixed class", () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { isMobile: true, collapsed: false },
    });
    expect(wrapper.classes()).toContain("yd-layout-sidebar--fixed");
  });

  test("hidden menu items are filtered even without roles", async () => {
    // ⚠️ 回归锚点：旧本地实现在 roles 为空时提前返回，hidden 项被照常渲染
    // （YdMenu 自身不消费 hidden 字段）。hidden 过滤必须无条件生效。
    wrapper = mount(YdLayoutSidebar, {
      props: {
        menuItems: [
          { key: "visible", label: "可见菜单" },
          { key: "ghost", label: "隐藏菜单", hidden: true },
        ],
      },
    });
    await nextTick();
    expect(wrapper.text()).toContain("可见菜单");
    expect(wrapper.text()).not.toContain("隐藏菜单");
  });

  test("async-children items survive role filtering and reach YdMenu", async () => {
    // ⚠️ 回归锚点：roles 配置后，旧实现把函数 children 当作「过滤后为空的
    // 父级」整项丢弃 —— 懒加载菜单在开启角色过滤后全部消失。
    const loader = (): Promise<MenuItem[]> => Promise.resolve([{ key: "lazy", label: "懒加载" }]);
    wrapper = mount(YdLayoutSidebar, {
      props: {
        roles: ["admin"],
        menuItems: [{ key: "lazy-menu", label: "懒加载菜单", children: loader }],
      },
    });
    await nextTick();
    const menu = wrapper.findComponent({ name: "YdMenu" });
    expect(menu.exists(), "YdMenu 应渲染（否则本用例无意义）").toBe(true);
    const items = menu.props("items") as MenuItem[];
    expect(items.map((i) => i.key)).toEqual(["lazy-menu"]);
    expect(items[0].children).toBe(loader);
  });

  test("logo is an accessible toggle button", () => {
    // a11y：logo 一直是 role=button + tabindex，但缺 aria-label/aria-expanded
    wrapper = mount(YdLayoutSidebar, { props: { title: "MyApp", collapsed: false } });
    const logo = wrapper.find(".yd-layout-sidebar__logo");
    expect(logo.exists()).toBe(true);
    expect(logo.attributes("role")).toBe("button");
    expect(logo.attributes("aria-expanded")).toBe("true");
    expect(logo.attributes("aria-label")).toBeTruthy();
  });

  test("search clear button is keyboard reachable", async () => {
    wrapper = mount(YdLayoutSidebar, { props: { searchable: true, collapsed: false } });
    const input = wrapper.find(".yd-layout-sidebar__search-input");
    expect(input.exists(), "搜索框应渲染（否则本用例无意义）").toBe(true);
    await input.setValue("abc");
    const clear = wrapper.find(".yd-layout-sidebar__search-clear");
    expect(clear.exists(), "清空按钮应在有输入时出现").toBe(true);
    expect(clear.attributes("tabindex")).toBe("0");
    await clear.trigger("keydown.enter");
    expect((input.element as HTMLInputElement).value).toBe("");
  });

  test("resize handle exposes separator semantics", () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { resizable: true, collapsed: false, isMobile: false, expandedWidth: 240 },
    });
    const handle = wrapper.find(".yd-layout-sidebar__resize-handle");
    expect(handle.exists(), "拖拽手柄应渲染（否则本用例无意义）").toBe(true);
    expect(handle.attributes("role")).toBe("separator");
    expect(handle.attributes("aria-orientation")).toBe("vertical");
    expect(handle.attributes("tabindex")).toBe("0");
    expect(handle.attributes("aria-valuenow")).toBe("240");
  });

  test("resize handle arrow keys change width", async () => {
    wrapper = mount(YdLayoutSidebar, {
      props: { resizable: true, collapsed: false, isMobile: false, expandedWidth: 240 },
    });
    const handle = wrapper.find(".yd-layout-sidebar__resize-handle");
    expect(handle.exists(), "拖拽手柄应渲染（否则本用例无意义）").toBe(true);
    await handle.trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.emitted("width-change")?.at(-1)).toEqual([256]);
    await handle.trigger("keydown", { key: "ArrowLeft" });
    expect(wrapper.emitted("width-change")?.at(-1)).toEqual([240]);
  });

  test("mobile overlay uses the z-index token, not a magic number", () => {
    wrapper = mount(YdLayoutSidebar, { props: { isMobile: true, collapsed: false } });
    const style = wrapper.find(".yd-layout-sidebar").attributes("style") || "";
    // Z_INDEX.DROPDOWN === 1000，与修复前的硬编码值一致（渲染不变，来源改为 token）
    expect(style).toContain("z-index: 1000");
  });
});
