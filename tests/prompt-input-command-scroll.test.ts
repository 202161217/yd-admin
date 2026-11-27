/**
 * YdPromptInput —— 斜杠命令面板的键盘游标必须跟随滚动。
 *
 * 面板 `max-height: 240px; overflow-y: auto`，而 `matchPromptCommands` 的 `limit` 是 8 项、
 * 每项 `min-height: 40px` ⇒ 满列表 320px 必然溢出 80px。键盘分支此前只改索引，
 * `scrollTop` 恒 0：走到第 7 项时游标已在可视区外，用户看不到高亮、但 `Enter` 会执行它。
 *
 * 与第二百六十四轮 `YdDropdown` 的非虚拟滚动是同一条缺陷（「游标能移动」≠「用户能看见」）。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdPromptInput from "../src/components/base/prompt-input/prompt-input.vue";

const ROW = 40;
const VIEWPORT = 240;

const commands = Array.from({ length: 15 }, (_, i) => ({
  key: `cmd${i}`,
  label: `Command ${i}`,
  description: `desc ${i}`,
}));

describe("YdPromptInput – command panel scroll follow", () => {
  const wrappers: ReturnType<typeof mount>[] = [];

  afterEach(() => {
    wrappers.splice(0).forEach((w) => w.unmount());
    document.body.innerHTML = "";
  });

  async function openCommandPanel() {
    const wrapper = mount(YdPromptInput, { props: { commands }, attachTo: document.body });
    wrappers.push(wrapper);

    const textarea = wrapper.find("textarea");
    await textarea.trigger("focus");
    await textarea.setValue("/");
    await textarea.trigger("input");
    await nextTick();
    await nextTick();

    const panel = document.body.querySelector('[role="listbox"]') as HTMLElement;
    expect(panel).not.toBeNull();

    let scrollTop = 0;
    Object.defineProperty(panel, "scrollTop", {
      get: () => scrollTop,
      set: (v: number) => {
        scrollTop = v;
      },
      configurable: true,
    });
    Object.defineProperty(panel, "clientHeight", { value: VIEWPORT, configurable: true });
    Array.from(panel.children).forEach((el, i) => {
      Object.defineProperty(el, "offsetTop", { value: i * ROW, configurable: true });
      Object.defineProperty(el, "offsetHeight", { value: ROW, configurable: true });
    });

    return { textarea, panel, scroller: () => scrollTop };
  }

  function press(textarea: { element: Element }, key: string) {
    textarea.element.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
    );
  }

  test("ArrowDown past the viewport scrolls the panel", async () => {
    const { textarea, panel, scroller } = await openCommandPanel();

    // 初始游标为 0（不是 -1），7 次 ArrowDown 走到索引 7（底边 320）必须滚
    for (let i = 0; i < 7; i++) {
      press(textarea, "ArrowDown");
      await nextTick();
    }

    const active = panel.querySelector(".yd-prompt-input__command--active");
    expect(active!.textContent).toContain("Command 7");
    expect(scroller()).toBe(8 * ROW - VIEWPORT);
  });

  test("ArrowUp scrolls back toward the top", async () => {
    const { textarea, scroller } = await openCommandPanel();

    for (let i = 0; i < 7; i++) {
      press(textarea, "ArrowDown");
      await nextTick();
    }
    expect(scroller()).toBeGreaterThan(0);

    for (let i = 0; i < 7; i++) {
      press(textarea, "ArrowUp");
      await nextTick();
    }
    expect(scroller()).toBe(0);
  });

  test("staying within the first viewport does not scroll", async () => {
    const { textarea, scroller } = await openCommandPanel();

    // 前 5 项底边 200 < 240 ⇒ 全程无需滚动
    for (let i = 0; i < 5; i++) {
      press(textarea, "ArrowDown");
      await nextTick();
    }
    expect(scroller()).toBe(0);
  });
});
