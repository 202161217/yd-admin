/**
 * YdChatPage 多选模式全选框的半选通道（第 277 轮）：
 * 部分选中时全选框必须呈半选态（:indeterminate），与 transfer / table 同族对齐。
 * 挂载与选择通道参照 tests/base/chat-page.test.ts 既有用法。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { nextTick } from "vue";
import { YdChatPage } from "../src/components/base/chat-page/index";
import type { AiChatMessage } from "../src/composables/use-chat";

const messages: AiChatMessage[] = [
  { id: "m1", role: "user", content: "帮我写一首关于大海的诗" },
  { id: "m2", role: "assistant", content: "海浪轻拍着岸边的礁石。" },
  { id: "m3", role: "user", content: "再写一首关于星空的" },
];

function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function mountPage() {
  return mount(YdChatPage, {
    props: { messages },
    attachTo: document.body,
  }) as VueWrapper;
}

async function enterSelectMode(wrapper: VueWrapper) {
  const selectBtn = wrapper.find(".yd-chat-page__header-btn");
  await selectBtn.trigger("click");
  await nextTick();
}

function selectAllBox(wrapper: VueWrapper) {
  return wrapper.find<HTMLInputElement>(".yd-chat-page__select-all input");
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdChatPage select-all indeterminate", () => {
  test("部分选中时全选框呈半选态，全选时勾满，全不选时两者皆空", async () => {
    const wrapper = mountPage();
    await wait(300);
    await enterSelectMode(wrapper);

    const box = selectAllBox(wrapper);
    expect(box.exists()).toBe(true);

    // 初始：全不选
    expect(box.element.checked).toBe(false);
    expect(box.element.indeterminate).toBe(false);

    // 部分选中 1/3：半选
    const boxes = wrapper.findAll(".yd-chat-page__select-box input");
    expect(boxes.length).toBe(3);
    await boxes[0]!.setValue(true);
    await nextTick();
    expect(box.element.checked).toBe(false);
    expect(box.element.indeterminate).toBe(true);

    // 全选（点全选框）：勾满且半选撤销
    await box.setValue(true);
    await nextTick();
    expect(box.element.checked).toBe(true);
    expect(box.element.indeterminate).toBe(false);
    expect(wrapper.text()).toContain("3");

    // 清空（再点全选框）：两者皆空
    await box.setValue(false);
    await nextTick();
    expect(box.element.checked).toBe(false);
    expect(box.element.indeterminate).toBe(false);
    wrapper.unmount();
  }, 30000);

  test("半选态下点全选框走 toggleSelectAll（全选）", async () => {
    const wrapper = mountPage();
    await wait(300);
    await enterSelectMode(wrapper);

    const boxes = wrapper.findAll(".yd-chat-page__select-box input");
    await boxes[0]!.setValue(true);
    await boxes[2]!.setValue(true);
    await nextTick();

    const box = selectAllBox(wrapper);
    expect(box.element.indeterminate).toBe(true);

    await box.setValue(true);
    await nextTick();
    expect(wrapper.text()).toContain("3");
    wrapper.unmount();
  }, 30000);
});
