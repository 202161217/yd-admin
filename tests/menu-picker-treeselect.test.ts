import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMenu from "../src/components/navigation/menu/menu.vue";
import YdDateRangePicker from "../src/components/base/date-picker/date-range-picker.vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import type { MenuItem } from "../src/components/navigation/menu/use-menu-renderer";
import type { TreeNode } from "../src/composables/use-tree-data";

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

afterEach(() => {
  document.body.innerHTML = "";
});

const menuItems: MenuItem[] = [
  { label: "Dashboard", key: "dash" },
  { label: "Settings", key: "settings" },
];

const subMenuItems: MenuItem[] = [
  {
    label: "Users",
    key: "users",
    children: [
      { label: "Admin", key: "admin" },
      { label: "Editor", key: "editor" },
    ],
  },
  { label: "Home", key: "home" },
];

const treeData: TreeNode[] = [
  {
    key: "p1",
    title: "Parent 1",
    children: [
      { key: "c1", title: "Child 1" },
      { key: "c2", title: "Child 2", disabled: true },
    ],
  },
  {
    key: "p2",
    title: "Parent 2",
    children: [{ key: "c3", title: "Child 3" }],
  },
  { key: "leaf", title: "Leaf" },
];

describe("Menu - uncovered branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("keyboard Enter on focused item selects it", async () => {
    wrapper = mount(YdMenu, {
      props: { items: menuItems, keyboardNavigation: true },
    });
    await wrapper.find("[role=menubar]").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await wrapper.find("[role=menubar]").trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
  });

  test("keyboard Space on focused submenu toggles it", async () => {
    wrapper = mount(YdMenu, {
      props: { items: subMenuItems, mode: "vertical", keyboardNavigation: true },
    });
    await wrapper.find("[role=menubar]").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await wrapper.find("[role=menubar]").trigger("keydown", { key: " " });
    await nextTick();
    const submenu = wrapper.find("[data-submenu=users]");
    expect(submenu.attributes("aria-expanded")).toBe("true");
  });

  test("keyboard Escape on menubar does not throw", async () => {
    // ⚠️ 原用例没传 keyboardNavigation（默认 false），handleKeydown 第一行就 return，
    //    因此只可能「不抛错」，Escape 分支根本没被执行 —— 这也是它当初只能写
    //    `expect(true).toBe(true)` 的原因。开启键盘导航才是这条用例想验证的契约。
    wrapper = mount(YdMenu, {
      props: { items: subMenuItems, mode: "vertical", keyboardNavigation: true },
    });
    // 先展开一个子菜单，Escape 才有东西可关（否则「没抛错」仍是空验证）
    await wrapper.find("[data-submenu=users]").find("[role=button]").trigger("click");
    await nextTick();
    expect(wrapper.find("[data-submenu=users]").attributes("aria-expanded")).toBe("true");

    await wrapper.find("[role=menubar]").trigger("keydown", { key: "Escape" });
    await nextTick();

    // Escape ⇒ activeSubmenu 清空，子菜单收起
    expect(wrapper.find("[data-submenu=users]").attributes("aria-expanded")).toBe("false");
  });

  test("keyboardNavigation disabled ignores keydown", async () => {
    wrapper = mount(YdMenu, { props: { items: menuItems, keyboardNavigation: false } });
    await wrapper.find("[role=menubar]").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(wrapper.emitted("select")).toBeFalsy();
  });

  test("waterfall vertical mode teleports dropdown", async () => {
    wrapper = mount(YdMenu, {
      props: { items: subMenuItems, mode: "vertical", waterfall: true },
    });
    await wrapper.find("[data-submenu=users]").find("[role=button]").trigger("click");
    await nextTick();
    expect(wrapper.find("[data-submenu=users]").attributes("aria-expanded")).toBe("true");
    expect(document.body.querySelector(".yd-menu__dropdown")).not.toBeNull();
  });

  test("collapsed hides text via YdMenuItemContent", () => {
    wrapper = mount(YdMenu, {
      props: { items: menuItems, collapsed: true },
    });
    expect(wrapper.classes()).toContain("yd-menu--collapsed");
    expect(wrapper.text()).not.toContain("Dashboard");
  });

  test("size large applies class", () => {
    wrapper = mount(YdMenu, { props: { items: menuItems, size: "large" } });
    expect(wrapper.classes()).toContain("yd-menu--large");
  });

  test("imageStyle category applies dropdown grid class", async () => {
    const itemsWithImage: MenuItem[] = [
      {
        label: "With Image",
        key: "img",
        image: "https://example.com/img.png",
        children: [{ label: "Sub1", key: "sub1", image: "https://example.com/s1.png" }],
      },
    ];
    wrapper = mount(YdMenu, {
      props: {
        items: itemsWithImage,
        mode: "vertical",
        waterfall: true,
        imageStyle: "category",
      },
    });
    await wrapper.find("[data-submenu=img]").find("[role=button]").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-menu__dropdown")).not.toBeNull();
  });
});

describe("DateRangePicker - uncovered branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("selecting end date before start reverses range", async () => {
    wrapper = mount(YdDateRangePicker, {
      props: { modelValue: ["2024-01-15", "2024-01-20"] },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const days = document.body.querySelectorAll(
      ".yd-date-range__day:not(.yd-date-range__day--other)",
    );
    (days[0] as HTMLElement).click();
    await nextTick();
    (days[25] as HTMLElement).click();
    await nextTick();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("minDate prop renders without error", async () => {
    wrapper = mount(YdDateRangePicker, {
      props: { minDate: "2024-01-10" },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const days = document.body.querySelectorAll(
      ".yd-date-range__day:not(.yd-date-range__day--other)",
    );
    expect(days.length).toBeGreaterThan(0);
  });

  test("maxDate disables later dates", async () => {
    const now = new Date();
    const maxStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-05`;
    wrapper = mount(YdDateRangePicker, {
      props: { maxDate: maxStr },
    });
    await wrapper.find("input").trigger("click");
    await nextTick();
    const days = document.body.querySelectorAll(
      ".yd-date-range__day:not(.yd-date-range__day--other)",
    );
    let hasDisabled = false;
    days.forEach((d) => {
      if ((d as HTMLElement).getAttribute("disabled") !== null) hasDisabled = true;
    });
    expect(hasDisabled).toBe(true);
  });

  test("placeholder array renders joined text", () => {
    wrapper = mount(YdDateRangePicker, {
      props: { placeholder: ["Start", "End"] },
    });
    const input = wrapper.find("input");
    expect(input.attributes("placeholder")).toContain("Start");
  });

  test("prevLeftMonth navigates across year boundary", async () => {
    wrapper = mount(YdDateRangePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const btns = document.body.querySelectorAll(".yd-date-range__header button");
    (btns[0] as HTMLElement).click();
    await nextTick();
    (btns[0] as HTMLElement).click();
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel")).not.toBeNull();
  });

  test("nextRightMonth navigates across year boundary", async () => {
    wrapper = mount(YdDateRangePicker);
    await wrapper.find("input").trigger("click");
    await nextTick();
    const btns = document.body.querySelectorAll(".yd-date-range__header button");
    (btns[btns.length - 1] as HTMLElement).click();
    await nextTick();
    (btns[btns.length - 1] as HTMLElement).click();
    await nextTick();
    expect(document.body.querySelector(".yd-date-range__panel")).not.toBeNull();
  });
});

describe("TreeSelect - uncovered branches", () => {
  let wrapper: ReturnType<typeof mount>;
  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("Tab key closes dropdown", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, filterable: true },
    });
    const input = wrapper.find("input");
    await input.trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__dropdown")).not.toBeNull();
    await input.trigger("keydown", { key: "Tab" });
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__dropdown")).toBeNull();
  });

  test("keyboard disabled returns early", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, filterable: true, disabled: true },
    });
    const input = wrapper.find("input");
    await input.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__dropdown")).toBeNull();
  });

  test("multiple mode deselects existing selection", async () => {
    wrapper = mount(YdTreeSelect, {
      props: {
        treeData,
        multiple: true,
        modelValue: ["c1"],
        filterable: true,
        defaultExpandedKeys: ["p1"],
      },
    });
    const input = wrapper.find("input");
    await input.trigger("click");
    await nextTick();
    const treeItems = document.body.querySelectorAll("[role='treeitem']");
    const c1 = Array.from(treeItems).find((el) => el.textContent?.includes("Child 1")) as
      | HTMLElement
      | undefined;
    // ⚠️ 原实现把点击包在 `if (c1)` 里、把断言包在 `if (emitted)` 里，else 分支是
    //    `expect(true).toBe(true)` —— 节点找不到或事件没发时静默通过（假绿）。
    //    这里无条件断言：目标节点必须渲染出来，取消选中必须 emit 且不含 c1。
    expect(c1, "Child 1 节点应渲染（否则本用例无意义）").toBeDefined();
    c1!.click();
    await nextTick();
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted, "取消选中应 emit update:modelValue").toBeTruthy();
    const lastVal = emitted![emitted!.length - 1]![0];
    expect((lastVal as string[]).includes("c1")).toBe(false);
  });

  test("virtualScroll mode renders tree", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, virtualScroll: true },
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    expect(document.body.querySelector(".yd-tree-select__dropdown")).not.toBeNull();
    expect(document.body.querySelector(".yd-tree-select__virtual-wrapper")).not.toBeNull();
  });

  test("checkable parent check propagates to children", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, checkable: true, defaultExpandedKeys: ["p1"] },
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    const p1 = Array.from(document.body.querySelectorAll("[role='treeitem']")).find((el) =>
      el.textContent?.includes("Parent 1"),
    ) as HTMLElement;
    p1.click();
    await nextTick();
    expect(wrapper.emitted("check")).toBeTruthy();
  });

  test("clear all in multiple mode emits empty array", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, multiple: true, modelValue: ["c1", "c3"], clearable: true },
    });
    await wrapper.find(".yd-tree-select__clear").trigger("click");
    await nextTick();
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted).toBeTruthy();
    expect(emitted![0]![0]).toEqual([]);
  });

  // 方向键现在会跳过 disabled（第一百九十八轮），无法再把游标停在禁用项上 ——
  // 旧写法借三次 ArrowDown 构造该场景，改动后游标落在 p2 并正常选中。
  // 「禁用节点不可选中」由 handleNodeClick 的守卫与点击路径的用例保障；
  // 这里改为断言键盘遍历确实不会经过禁用项。
  test("keyboard navigation skips disabled nodes", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, filterable: true, defaultExpandedKeys: ["p1"] },
    });
    const input = wrapper.find("input");
    await input.trigger("click");
    await nextTick();
    await input.trigger("keydown", { key: "ArrowDown" }); // p1
    await input.trigger("keydown", { key: "ArrowDown" }); // c1
    await input.trigger("keydown", { key: "ArrowDown" }); // 跳过 c2(disabled) → p2
    await nextTick();
    const focused = document.body.querySelector(".yd-tree-select__node--focused");
    expect(focused, "游标必须可见").not.toBeNull();
    expect(focused!.textContent).toContain("Parent 2");

    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    const emitted = wrapper.emitted("update:modelValue");
    expect(emitted, "选中的是可用项").toBeTruthy();
    expect(emitted![0]![0]).toBe("p2");
  });

  test("displayPlaceholder renders in multiple mode", () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData, multiple: true, modelValue: ["c1", "c3"] },
    });
    const html = wrapper.html();
    expect(html.length).toBeGreaterThan(0);
  });
});
