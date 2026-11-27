/**
 * `YdPromptInput` 自动高度的 `maxRows` 归一。
 *
 * `maxRows?: number` 允许 `NaN` / `±Infinity` / 负数，`vue-tsc` 与 prop 门禁全放行。
 * 旧实现直接 `lineHeight * props.maxRows + 8`：
 *
 * ```
 * maxRows: NaN  →  height: auto      Math.min(x, NaN) 原样返回 NaN ⇒ 声明被丢弃 ⇒ 上限消失
 * maxRows: -1   →  height: -12px     负高度同样被丢弃 ⇒ 上限消失
 * maxRows: 0    →  height: 8px       只剩那 8px 内边距，内容全被裁掉
 * ```
 *
 * 三者的共同后果：**行数上限静默失效（或反过来裁死内容）**。
 * ⚠️ `Infinity` 在旧实现下 `Math.min` 已经把它兜住、输出与无上限一致，
 * 因此它只是**归一后的同义契约**，不是本轮的检出项 —— 用例仍保留它，
 * 用来锁定「归一不改变 `Infinity` 的原语义」。
 * 同族 `textarea.vue` 早已按 `Number.isFinite(v) && v > 0` 归一（见
 * `tests/textarea-autosize-rows.test.ts`），本组件是遗漏的那一处。
 *
 * ⚠️ happy-dom 不做布局：`scrollHeight` 恒 0、`getComputedStyle` 的 `line-height`
 *    为空串。必须显式打桩，且 `adjustHeight` 只挂在 `input` 事件上
 *    （`setProps` 不会触发），所以断言前要真的派发一次 input。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdPromptInput from "../src/components/base/prompt-input/prompt-input.vue";

const LINE_HEIGHT = 20;
const EXTRA = 8;
const SCROLL_HEIGHT = 400;

function getComputedStyleMock(el: HTMLTextAreaElement) {
  const original = window.getComputedStyle;
  return vi.spyOn(window, "getComputedStyle").mockImplementation((node: Element) => {
    if (node === el) return { lineHeight: `${LINE_HEIGHT}px` } as CSSStyleDeclaration;
    return original(node);
  });
}

async function heightAfterInput(maxRows: number): Promise<string> {
  const wrapper = mount(YdPromptInput, {
    props: { modelValue: "", autoResize: true, maxRows },
    attachTo: document.body,
  });
  const el = wrapper.find("textarea").element as HTMLTextAreaElement;
  Object.defineProperty(el, "scrollHeight", { value: SCROLL_HEIGHT, configurable: true });
  const spy = getComputedStyleMock(el);
  await el.dispatchEvent(new Event("input"));
  await nextTick();
  await nextTick();
  spy.mockRestore();
  const height = el.style.height;
  wrapper.unmount();
  return height;
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("YdPromptInput maxRows — 坏值不得让行数上限静默失效", () => {
  test("正向对照：正常 maxRows 仍然钳制高度", async () => {
    // 6 行 × 20 + 8 = 128，小于 scrollHeight 400 ⇒ 被钳到 128
    expect(await heightAfterInput(6)).toBe(`${6 * LINE_HEIGHT + EXTRA}px`);
  });

  test("maxRows: NaN 不得写出非法高度", async () => {
    const height = await heightAfterInput(NaN);
    expect(height).not.toBe("auto");
    expect(height).not.toContain("NaN");
    // 归一为「无上限」，回落到真实内容高度，且是合法 px 值
    expect(height).toBe(`${SCROLL_HEIGHT}px`);
  });

  test("maxRows: -1 不得写出负高度", async () => {
    const height = await heightAfterInput(-1);
    expect(height).not.toContain("-");
    expect(height).toBe(`${SCROLL_HEIGHT}px`);
  });

  test("maxRows: Infinity 归一后不写出非有限值（旧实现已被 Math.min 兜住）", async () => {
    const height = await heightAfterInput(Infinity);
    expect(height).not.toContain("Infinity");
    expect(height).toBe(`${SCROLL_HEIGHT}px`);
  });

  test("maxRows: 0 不得把高度压成仅剩内边距", async () => {
    expect(await heightAfterInput(0)).toBe(`${SCROLL_HEIGHT}px`);
  });
});
