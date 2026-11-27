import { beforeEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import YdSegmented from "../src/components/base/segmented/segmented.vue";

/**
 * `role="radiogroup"` 的 roving tabindex 有两半：
 *   ① `tabindex` 随选中项翻转；② **焦点跟着搬过去**。
 *
 * 既有用例（descriptions-segmented.test.ts）只断言 emit 载荷，把 ② 整块留空 ——
 * 于是「新项 tabindex=0、旧项 -1，而 activeElement 仍停在旧项上」这个状态
 * 在测试里完全不可见。真机上它的表现是：读屏同时播报「未选中」与「已选中」，
 * 且焦点所在的元素已经不可 Tab（下一次 Tab 直接跳出整组）。
 */
function mountControlled(
  initial: string,
  options: (string | { label: string; value: string; disabled?: boolean })[],
) {
  const Harness = defineComponent({
    setup() {
      const v = ref(initial);
      return () =>
        h(YdSegmented, {
          modelValue: v.value,
          options,
          "onUpdate:modelValue": (nv: string) => (v.value = nv),
        });
    },
  });
  return mount(Harness, { attachTo: document.body });
}

/** 派发一次方向键并等两拍（受控回写 → tabindex 更新 → focus 搬迁） */
async function pressArrow(
  wrapper: ReturnType<typeof mountControlled>,
  key: "ArrowRight" | "ArrowLeft",
) {
  await wrapper.find('[role="radiogroup"]').trigger("keydown", { key });
  await nextTick();
  await nextTick();
}

const names = (wrapper: ReturnType<typeof mountControlled>) =>
  wrapper.findAll("button").map((b) => b.attributes("aria-checked"));

describe("segmented roving tabindex: focus follows selection", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  test("ArrowRight moves focus onto the newly selected item", async () => {
    const wrapper = mountControlled("a", ["a", "b", "c"]);
    await nextTick();
    const buttons = wrapper.findAll("button");
    buttons[0]!.element.focus();
    expect(document.activeElement).toBe(buttons[0]!.element);

    await pressArrow(wrapper, "ArrowRight");

    expect(names(wrapper)).toEqual(["false", "true", "false"]);
    expect(buttons.map((b) => b.attributes("tabindex"))).toEqual(["-1", "0", "-1"]);
    // 焦点必须落在「现在是 tab stop 的那一项」上
    expect(document.activeElement).toBe(buttons[1]!.element);
    expect((document.activeElement as HTMLElement).getAttribute("tabindex")).toBe("0");

    wrapper.unmount();
  });

  test("反方向 ArrowLeft 同样跟随，且回绕到末项", async () => {
    const wrapper = mountControlled("a", ["a", "b", "c"]);
    await nextTick();
    const buttons = wrapper.findAll("button");
    buttons[0]!.element.focus();

    await pressArrow(wrapper, "ArrowLeft");

    expect(names(wrapper)).toEqual(["false", "false", "true"]);
    expect(document.activeElement).toBe(buttons[2]!.element);

    wrapper.unmount();
  });

  test("跳过禁用项时焦点落在实际选中的那一个（而不是被跳过的）", async () => {
    const wrapper = mountControlled("a", [
      { label: "A", value: "a" },
      { label: "B", value: "b", disabled: true },
      { label: "C", value: "c" },
    ]);
    await nextTick();
    const buttons = wrapper.findAll("button");
    buttons[0]!.element.focus();

    await pressArrow(wrapper, "ArrowRight");

    // b 被跳过 → 选中 c，焦点也必须在 c
    expect(names(wrapper)).toEqual(["false", "false", "true"]);
    expect(document.activeElement).toBe(buttons[2]!.element);

    wrapper.unmount();
  });

  test("无选中时方向键选中首个可用项并把焦点带过去", async () => {
    const wrapper = mountControlled("", ["a", "b", "c"]);
    await nextTick();
    const buttons = wrapper.findAll("button");
    // 无选中时 roving 落点是首个可用项，先手动聚焦它
    buttons[0]!.element.focus();

    await pressArrow(wrapper, "ArrowRight");

    expect(names(wrapper)).toEqual(["true", "false", "false"]);
    expect(document.activeElement).toBe(buttons[0]!.element);

    wrapper.unmount();
  });

  test("整组禁用时不搬焦点，也不选中", async () => {
    const Harness = defineComponent({
      setup() {
        const v = ref("a");
        return () =>
          h(YdSegmented, {
            modelValue: v.value,
            options: ["a", "b"],
            disabled: true,
            "onUpdate:modelValue": (nv: string) => (v.value = nv),
          });
      },
    });
    const wrapper = mount(Harness, { attachTo: document.body });
    await nextTick();
    const before = names(wrapper);

    await wrapper.find('[role="radiogroup"]').trigger("keydown", { key: "ArrowRight" });
    await nextTick();
    await nextTick();

    expect(names(wrapper)).toEqual(before);
    wrapper.unmount();
  });
});
