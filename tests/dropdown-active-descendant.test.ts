/**
 * YdDropdown —— 键盘高亮必须能被辅助技术播报。
 *
 * 焦点始终停在菜单容器上（条目 `tabindex="-1"`），高亮只改 `--highlighted` CSS 类。
 * 没有 `aria-activedescendant` 时，读屏用户按方向键**听不到任何变化**，
 * 按 Enter 却会激活一个看不见的条目 —— 与 `YdTree`（第一百九十八轮）同一条 ARIA 契约。
 *
 * 库内已有 9 个组件采用该模式（select / tree-select / cascader / auto-complete /
 * mention / prompt-input / time-picker …），`dropdown` 是落单的那一个。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, nextTick, ref } from "vue";
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";
import type { DropdownItem } from "../src/components/navigation/dropdown/dropdown.vue";

const items: DropdownItem[] = [
  { key: "a", label: "Alpha" },
  { key: "d1", type: "divider" },
  { key: "b", label: "Beta" },
  { key: "c", label: "Gamma" },
];

describe("YdDropdown – active descendant", () => {
  const wrappers: ReturnType<typeof mount>[] = [];

  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = "";
  });

  async function openMenu(list: DropdownItem[] = items) {
    const wrapper = mount(YdDropdown, { props: { trigger: "click", items: list } });
    wrappers.push(wrapper);
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    menu.focus();
    return { wrapper, menu };
  }

  function press(menu: HTMLElement, key: string) {
    menu.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  }

  function resolvedText(menu: HTMLElement): string | null {
    const id = menu.getAttribute("aria-activedescendant");
    if (!id) return null;
    const el = document.getElementById(id);
    return el ? el.textContent : null;
  }

  test("no highlight ⇒ no aria-activedescendant", async () => {
    const { menu } = await openMenu();
    expect(menu.getAttribute("aria-activedescendant")).toBeNull();
  });

  test("ArrowDown points aria-activedescendant at the highlighted row", async () => {
    const { menu } = await openMenu();

    press(menu, "ArrowDown");
    await nextTick();
    expect(resolvedText(menu)).toContain("Alpha");

    // 跨过分隔线后引用必须跟着走（id 按扁平下标编号）
    press(menu, "ArrowDown");
    await nextTick();
    expect(resolvedText(menu)).toContain("Beta");
  });

  test("End resolves to the last item behind a divider", async () => {
    const { menu } = await openMenu();
    press(menu, "End");
    await nextTick();
    expect(resolvedText(menu)).toContain("Gamma");
  });

  test("the reference always resolves to a real DOM node", async () => {
    const { menu } = await openMenu();
    press(menu, "ArrowDown");
    await nextTick();

    const id = menu.getAttribute("aria-activedescendant");
    expect(id).toBeTruthy();
    const node = document.getElementById(id!);
    expect(node).not.toBeNull();
    expect(node!.getAttribute("role")).toBe("menuitem");
    // 指向的必须正是被高亮的那一行
    expect(node!.classList.contains("yd-dropdown__item--highlighted")).toBe(true);
  });

  test("Escape clears the reference along with the highlight", async () => {
    const { menu } = await openMenu();
    press(menu, "ArrowDown");
    await nextTick();
    expect(menu.getAttribute("aria-activedescendant")).toBeTruthy();

    press(menu, "Escape");
    await nextTick();
    // 菜单关闭后节点已卸载 —— 残留引用就是悬空 idref
    expect(document.body.querySelector(".yd-dropdown__menu")).toBeNull();
  });

  test("two instances in the same app do not share item ids", async () => {
    // ⚠️ 必须挂在**同一个 app** 里：`useId()` 的计数器是 app 级的，
    // 两次独立 `mount()` 各起一个 app，都从 `v-0` 开始（宿主行为，不是产品缺陷）。
    // 真实应用只有一个 app —— 那才是需要验证的场景。
    const Host = defineComponent({
      components: { YdDropdown },
      setup() {
        const first = ref<{ open: () => void } | null>(null);
        const second = ref<{ open: () => void } | null>(null);
        return { first, second, items };
      },
      template: `
        <div>
          <YdDropdown ref="first" trigger="click" :items="items" />
          <YdDropdown ref="second" trigger="click" :items="items" />
        </div>
      `,
    });
    const wrapper = mount(Host);
    wrappers.push(wrapper);

    const vm = wrapper.vm as unknown as {
      first: { open: () => void };
      second: { open: () => void };
    };
    vm.first.open();
    vm.second.open();
    await nextTick();

    const menus = document.body.querySelectorAll(".yd-dropdown__menu");
    expect(menus.length).toBe(2);

    const idsOf = (menu: Element) =>
      Array.from(menu.querySelectorAll(".yd-dropdown__item")).map((el) => el.id);
    const firstIds = idsOf(menus[0]!);
    const secondIds = idsOf(menus[1]!);

    expect(firstIds.length).toBeGreaterThan(0);
    expect(secondIds.length).toBeGreaterThan(0);
    // 同下标条目必须有不同的 id，否则 idref 会命中另一个实例的行
    expect(firstIds.filter((v) => secondIds.includes(v))).toEqual([]);

    // 且 idref 必须解析到自己菜单内的节点
    const firstMenu = menus[0] as HTMLElement;
    firstMenu.focus();
    press(firstMenu, "ArrowDown");
    await nextTick();
    const node = document.getElementById(firstMenu.getAttribute("aria-activedescendant")!);
    expect(node).not.toBeNull();
    expect(firstMenu.contains(node)).toBe(true);
  });

  test("virtual mode also exposes an id on visible rows", async () => {
    const many: DropdownItem[] = Array.from({ length: 150 }, (_, i) => ({
      key: `k${i}`,
      label: `Item ${i}`,
    }));
    const { menu } = await openMenu(many);

    press(menu, "ArrowDown");
    await nextTick();

    const id = menu.getAttribute("aria-activedescendant");
    expect(id).toBeTruthy();
    const node = document.getElementById(id!);
    expect(node).not.toBeNull();
    expect(node!.textContent).toContain("Item 0");
  });
});
