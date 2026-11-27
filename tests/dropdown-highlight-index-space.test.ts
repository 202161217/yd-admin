/**
 * YdDropdown —— 高亮游标与渲染必须共用同一套下标。
 *
 * `highlightedIndex` 的语义是「`nonDividerItems` 中的位置」（键盘导航与虚拟列表
 * 都按它写入），而模板曾拿 `v-for` 的原始下标比较 —— 两者仅在分隔线之前相等。
 * 分隔线之后的条目整体错位一格：键盘高亮画在错的行上、鼠标 hover 又把原始下标
 * 写回游标，下一次方向键从错误位置继续。
 *
 * 另两条同族缺口一并锁住：菜单容器持有焦点（条目 `tabindex="-1"`），Enter /
 * Space 只能由容器转交；数据整体替换后游标必须复位，否则同一个下标指向另一个条目。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdDropdown from "../src/components/navigation/dropdown/dropdown.vue";
import type { DropdownItem } from "../src/components/navigation/dropdown/dropdown.vue";

const itemsWithDivider: DropdownItem[] = [
  { key: "a", label: "Alpha" },
  { key: "d1", type: "divider" },
  { key: "b", label: "Beta" },
  { key: "c", label: "Gamma" },
];

describe("YdDropdown – highlight index space", () => {
  const wrappers: ReturnType<typeof mount>[] = [];

  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = "";
  });

  async function openMenu(list: DropdownItem[]): Promise<{
    wrapper: ReturnType<typeof mount>;
    menu: HTMLElement;
  }> {
    const wrapper = mount(YdDropdown, { props: { trigger: "click", items: list } });
    wrappers.push(wrapper);
    await wrapper.find("[role='button']").trigger("click");
    await nextTick();
    const menu = document.body.querySelector(".yd-dropdown__menu") as HTMLElement;
    menu.focus();
    return { wrapper, menu };
  }

  function highlightedText(): string | null {
    const el = document.body.querySelector(".yd-dropdown__item--highlighted");
    return el ? el.textContent : null;
  }

  function press(menu: HTMLElement, key: string) {
    menu.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  }

  test("keyboard navigation past a divider lands on the right row", async () => {
    const { menu } = await openMenu(itemsWithDivider);

    press(menu, "ArrowDown");
    await nextTick();
    expect(highlightedText()).toContain("Alpha");

    // 扁平空间的下一个是 Beta；原始下标空间里 next=1 落在分隔线上
    press(menu, "ArrowDown");
    await nextTick();
    expect(highlightedText()).toContain("Beta");
  });

  test("End highlights the last item behind a divider", async () => {
    const { menu } = await openMenu(itemsWithDivider);

    press(menu, "End");
    await nextTick();
    expect(highlightedText()).toContain("Gamma");
  });

  test("hover and keyboard agree on the index basis", async () => {
    const { menu } = await openMenu(itemsWithDivider);

    const gamma = Array.from(menu.querySelectorAll(".yd-dropdown__item")).find((el) =>
      el.textContent?.includes("Gamma"),
    ) as HTMLElement;
    gamma.dispatchEvent(new MouseEvent("mouseenter"));
    await nextTick();
    expect(highlightedText()).toContain("Gamma");

    // 若 hover 写入的是原始下标，ArrowUp 会从错位的位置继续
    press(menu, "ArrowUp");
    await nextTick();
    expect(highlightedText()).toContain("Beta");
  });

  test("Enter on the menu container activates the highlighted item", async () => {
    const { wrapper, menu } = await openMenu(itemsWithDivider);

    press(menu, "ArrowDown");
    await nextTick();
    expect(highlightedText()).toContain("Alpha");

    press(menu, "Enter");
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("select")![0][0]).toEqual(expect.objectContaining({ key: "a" }));
  });

  test("Space on the menu container activates the highlighted item", async () => {
    const { wrapper, menu } = await openMenu(itemsWithDivider);

    press(menu, "ArrowDown");
    await nextTick();
    press(menu, " ");
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("select")![0][0]).toEqual(expect.objectContaining({ key: "a" }));
  });

  test("Enter without a highlighted item does nothing", async () => {
    const { wrapper, menu } = await openMenu(itemsWithDivider);

    press(menu, "Enter");
    await nextTick();
    expect(wrapper.emitted("select")).toBeFalsy();
  });

  test("replacing items clears a still-in-range cursor", async () => {
    const { wrapper, menu } = await openMenu(itemsWithDivider);

    press(menu, "ArrowDown");
    await nextTick();
    press(menu, "ArrowDown");
    await nextTick();
    expect(highlightedText()).toContain("Beta");

    await wrapper.setProps({
      items: [
        { key: "x", label: "Xray" },
        { key: "y", label: "Yankee" },
      ],
    });
    await nextTick();
    // 旧下标 1 仍在新列表范围内，但它指向的是用户从未选中的条目
    expect(highlightedText()).toBeNull();
  });

  test("replacing items clears an out-of-range cursor", async () => {
    const { wrapper, menu } = await openMenu(itemsWithDivider);

    press(menu, "End");
    await nextTick();
    expect(highlightedText()).toContain("Gamma");

    await wrapper.setProps({ items: [{ key: "only", label: "Only" }] });
    await nextTick();
    expect(highlightedText()).toBeNull();

    // 复位后方向键仍然可用（越界游标会让每个动作分支静默失效）
    press(menu, "ArrowDown");
    await nextTick();
    expect(highlightedText()).toContain("Only");
  });

  test("Home / End skip disabled items instead of parking on an invisible row", async () => {
    const list: DropdownItem[] = [
      { key: "a", label: "Alpha", disabled: true },
      { key: "b", label: "Beta" },
      { key: "c", label: "Gamma", disabled: true },
    ];
    const { menu } = await openMenu(list);

    press(menu, "Home");
    await nextTick();
    expect(highlightedText()).toContain("Beta");

    press(menu, "End");
    await nextTick();
    expect(highlightedText()).toContain("Beta");
  });
});
