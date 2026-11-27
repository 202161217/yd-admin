import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdMenu from "../src/components/navigation/menu/menu.vue";

const items = [
  { key: "a", label: "Alpha" },
  { key: "b", label: "Beta", children: [{ key: "b1", label: "Beta-1" }] },
];

let wrapper: ReturnType<typeof mount> | null = null;

beforeEach(() => {
  document.body.innerHTML = "";
});

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
  document.body.innerHTML = "";
});

function expandedOf(): string | undefined {
  return wrapper!.find(".yd-menu__submenu").attributes("aria-expanded");
}

describe("YdMenu 键盘激活", () => {
  test("子菜单标题上按空格能展开与收起（与回车等价）", async () => {
    wrapper = mount(YdMenu, { props: { items }, attachTo: document.body });
    const title = wrapper.find(".yd-menu__submenu-title");

    expect(expandedOf()).toBe("false");
    await title.trigger("keydown", { key: " " });
    expect(expandedOf()).toBe("true");
    await title.trigger("keydown", { key: " " });
    expect(expandedOf()).toBe("false");
  });

  test("Tab 进入叶子项后直接按回车即可选中（无需先按方向键）", async () => {
    wrapper = mount(YdMenu, {
      props: { items, keyboardNavigation: true },
      attachTo: document.body,
    });
    const leaf = wrapper.find('[data-menu-key="a"]');
    expect(leaf.attributes("tabindex")).toBe("0");

    await leaf.trigger("keydown", { key: "Enter" });

    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual(["a"]);
    expect(wrapper.emitted("select")?.[0]?.[0]).toMatchObject({ key: "a" });
  });

  test("焦点在子菜单标题上时回车只切换一次（根处理器必须让行）", async () => {
    wrapper = mount(YdMenu, {
      props: { items, keyboardNavigation: true },
      attachTo: document.body,
    });
    const bar = wrapper.find('[role="menubar"]');
    await bar.trigger("keydown", { key: "ArrowDown" });
    await bar.trigger("keydown", { key: "ArrowDown" });
    expect(expandedOf()).toBe("false");

    // 两次 toggle 会互相抵消，净效果为「按了没反应」—— 断言必须落在展开态上
    await wrapper.find(".yd-menu__submenu-title").trigger("keydown", { key: "Enter" });
    expect(expandedOf()).toBe("true");
  });

  test("方向键的焦点落在带 tabindex 的元素上（包裹层无法被聚焦）", async () => {
    wrapper = mount(YdMenu, {
      props: { items, keyboardNavigation: true },
      attachTo: document.body,
    });
    const bar = wrapper.find('[role="menubar"]');
    await bar.trigger("keydown", { key: "ArrowDown" });
    await bar.trigger("keydown", { key: "ArrowDown" });

    const focused = document.activeElement as HTMLElement | null;
    expect(focused).not.toBeNull();
    // 子菜单的 data-menu-key 挂在无 tabindex 的包裹层上；真正能聚焦的是内部标题
    expect(focused!.hasAttribute("tabindex")).toBe(true);
    expect(focused!.classList.contains("yd-menu__submenu-title")).toBe(true);
    expect(focused!.closest("[data-menu-key]")?.getAttribute("data-menu-key")).toBe("b");
  });
});
