import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import type { TabItem } from "../src/types";

/**
 * WAI-ARIA tabs 模式的两条硬性要求：
 *
 * ① **roving tabindex 的两半**：`tabindex` 跟随选中项变了还不够，**焦点也必须跟过去**。
 *    只改 `tabindex` 会让焦点留在已变成 `-1` 的旧 tab 上 —— 读屏同时播报「未选中」
 *    与「已选中」两个矛盾状态。同族 `prompt-library` 的注释原话：「焦点跟着选中走
 *    （roving tabindex 的必要一半）」。
 * ② **禁用项不参与键盘巡检**：方向键必须跳过 `disabled` 的 tab。旧实现直接取
 *    `currentIndex ± 1`，实测 `aria-selected` 会落到 `aria-disabled="true"` 的项上。
 */

const tabs: TabItem[] = [
  { key: "a", label: "A" },
  { key: "b", label: "B" },
  { key: "c", label: "C" },
];

const tabsWithDisabled: TabItem[] = [
  { key: "a", label: "A" },
  { key: "b", label: "B", disabled: true },
  { key: "c", label: "C" },
];

/** 受控壳：方向键只 emit，不真正选中就无法测「焦点跟着选中走」 */
function mountControlled(initial: string, items: TabItem[] = tabs) {
  const Harness = defineComponent({
    setup() {
      const value = ref(initial);
      return () =>
        h(YdTabs, {
          modelValue: value.value,
          items,
          keyboardNavigation: true,
          "onUpdate:modelValue": (key: string) => {
            value.value = key;
          },
        });
    },
  });
  return mount(Harness, { attachTo: document.body });
}

function tabEls(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[role="tab"]'));
}

function press(key: string) {
  const el = document.activeElement as HTMLElement;
  el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

function selectedIds(): string[] {
  return tabEls()
    .filter((el) => el.getAttribute("aria-selected") === "true")
    .map((el) => el.id);
}

function focusedId(): string {
  return (document.activeElement as HTMLElement | null)?.id ?? "";
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdTabs 键盘：roving tabindex 的焦点那一半", () => {
  test("ArrowRight 后焦点跟随选中项移动", async () => {
    const wrapper = mountControlled("a");
    await nextTick();

    const els = tabEls();
    // 反向对照：数量必须等于 tab 数，否则后续断言在空集合上恒真
    expect(els.length).toBe(3);
    els[0]!.focus();
    expect(focusedId()).toBe(els[0]!.id);

    press("ArrowRight");
    await nextTick();
    await nextTick();

    expect(selectedIds()).toEqual([els[1]!.id]);
    // 缺陷核心：焦点必须也在 b 上，且 b 是唯一的 tab stop
    expect(focusedId()).toBe(els[1]!.id);
    const after = tabEls();
    expect(after.map((el) => el.getAttribute("tabindex"))).toEqual(["-1", "0", "-1"]);
    // 焦点所在的元素其 tabindex 必须是 0（而不是旧行为那样停在 -1 的项上）
    expect((document.activeElement as HTMLElement).getAttribute("tabindex")).toBe("0");

    wrapper.unmount();
  });

  test("End 后焦点落在最后一个 tab", async () => {
    const wrapper = mountControlled("a");
    await nextTick();
    tabEls()[0]!.focus();

    press("End");
    await nextTick();
    await nextTick();

    const els = tabEls();
    expect(selectedIds()).toEqual([els[2]!.id]);
    expect(focusedId()).toBe(els[2]!.id);

    wrapper.unmount();
  });

  test("Home 后焦点回到第一个 tab", async () => {
    const wrapper = mountControlled("c");
    await nextTick();
    tabEls()[2]!.focus();

    press("Home");
    await nextTick();
    await nextTick();

    const els = tabEls();
    expect(selectedIds()).toEqual([els[0]!.id]);
    expect(focusedId()).toBe(els[0]!.id);

    wrapper.unmount();
  });
});

describe("YdTabs 键盘：禁用项不参与巡检", () => {
  test("ArrowRight 跳过中间禁用项，直接到 c", async () => {
    const wrapper = mountControlled("a", tabsWithDisabled);
    await nextTick();

    const els = tabEls();
    expect(els.length).toBe(3);
    expect(els[1]!.getAttribute("aria-disabled")).toBe("true");
    els[0]!.focus();

    press("ArrowRight");
    await nextTick();
    await nextTick();

    // 缺陷核心：绝不能选中 aria-disabled 的 b
    expect(selectedIds()).toEqual([els[2]!.id]);
    expect(focusedId()).toBe(els[2]!.id);
    expect(els[2]!.getAttribute("tabindex")).toBe("0");

    wrapper.unmount();
  });

  test("ArrowLeft 反向同样跳过禁用项", async () => {
    const wrapper = mountControlled("c", tabsWithDisabled);
    await nextTick();
    tabEls()[2]!.focus();

    press("ArrowLeft");
    await nextTick();
    await nextTick();

    const els = tabEls();
    expect(selectedIds()).toEqual([els[0]!.id]);
    expect(focusedId()).toBe(els[0]!.id);

    wrapper.unmount();
  });

  test("全部禁用时方向键不选中任何项（早退而不是死循环）", async () => {
    const allDisabled: TabItem[] = [
      { key: "a", label: "A", disabled: true },
      { key: "b", label: "B", disabled: true },
    ];
    const wrapper = mountControlled("a", allDisabled);
    await nextTick();

    const els = tabEls();
    expect(els.length).toBe(2);
    els[0]?.focus();
    // 受控壳的初值就是 "a"（它恰好被禁用），这里只关心「键盘没有把选中挪到 b」
    const before = selectedIds();
    press("ArrowRight");
    await nextTick();
    await nextTick();

    // 没有可用项 ⇒ 选中态保持原样，绝不落到另一个禁用项上
    expect(selectedIds()).toEqual(before);
    expect(selectedIds()).not.toContain(els[1]!.id);

    wrapper.unmount();
  });
});

describe("YdTabs 键盘：open 语义的正对照", () => {
  test("keyboardNavigation=false 时方向键不切换（对照组）", async () => {
    const Harness = defineComponent({
      setup() {
        const value = ref("a");
        return () =>
          h(YdTabs, {
            modelValue: value.value,
            items: tabs,
            keyboardNavigation: false,
            "onUpdate:modelValue": (key: string) => {
              value.value = key;
            },
          });
      },
    });
    const wrapper = mount(Harness, { attachTo: document.body });
    await nextTick();

    const els = tabEls();
    expect(els.length).toBe(3);
    els[0]!.focus();
    press("ArrowRight");
    await nextTick();
    await nextTick();

    expect(selectedIds()).toEqual([els[0]!.id]);
    expect(focusedId()).toBe(els[0]!.id);

    wrapper.unmount();
  });
});
