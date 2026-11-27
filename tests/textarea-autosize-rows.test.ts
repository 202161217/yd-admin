/**
 * `YdTextarea` 自动高度（`autosize`）的行数归一回归。
 *
 * `autosize?: boolean | { minRows?: number; maxRows?: number }` 里两个字段都是
 * 裸 `number` —— `NaN` / `Infinity` / 负数全部合法，`vue-tsc` 与 prop 门禁都放行。
 * 而 `Math.max(x, NaN)` / `Math.min(x, NaN)` 对 NaN **原样返回**，于是：
 *
 * ```
 * minRows: NaN  →  height: NaNpx        浏览器丢弃整条声明 ⇒ 自动高度彻底失效
 * maxRows: NaN  →  height: NaNpx        同上
 * minRows: Inf  →  height: Infinitypx   同上
 * maxRows: -1   →  height: -12px        负高度被丢弃 ⇒ 同上
 * ```
 *
 * 三种坏值的外部表现完全一致：**输入长文本时文本框不再自适应**，且无任何报错。
 * 同族的正确写法在 `skeleton.vue`（`Number.isFinite(v) && v > 0`）与
 * `form.vue`（`Number.isFinite(props.gap)`）。
 *
 * ⚠️ happy-dom 不做布局：`scrollHeight` 恒为 0、`getComputedStyle` 的 `line-height`
 *    为空串（解析成 NaN，被 `|| 20` 兜住）。所以必须显式打桩才有意义。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTextarea from "../src/components/base/textarea/textarea.vue";

const LINE_HEIGHT = 20;
const PADDING = 4;
const SCROLL_HEIGHT = 44;

async function mountWithAutosize(autosize: boolean | { minRows?: number; maxRows?: number }) {
  const wrapper = mount(YdTextarea, {
    props: { modelValue: "hello", autosize },
    attachTo: document.body,
  });
  // 根元素是包裹用的 <div>，真正的 textarea 是它的子节点
  const el = wrapper.find("textarea").element as HTMLTextAreaElement;
  // 打桩：滚动静默高度 + 计算样式。必须在挂载**之后**装 —— 但 `watch(immediate)`
  // 已在挂载瞬间跑过一次（那时 scrollHeight 还是 0），所以下面要再推一次 modelValue
  // 让 watch 重跑，桩才真正参与运算。
  Object.defineProperty(el, "scrollHeight", { value: SCROLL_HEIGHT, configurable: true });
  const original = window.getComputedStyle;
  vi.spyOn(window, "getComputedStyle").mockImplementation((node: Element) => {
    if (node === el) {
      return {
        lineHeight: `${LINE_HEIGHT}px`,
        paddingTop: `${PADDING}px`,
        paddingBottom: `${PADDING}px`,
      } as CSSStyleDeclaration;
    }
    return original(node);
  });
  await wrapper.setProps({ modelValue: "hello world" });
  await nextTick();
  await nextTick();
  return { wrapper, el };
}

function heightAfterAdjust(el: HTMLTextAreaElement): string {
  return el.style.height;
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("autosize row props are normalized before arithmetic", () => {
  test("healthy minRows/maxRows still work (positive contrast)", async () => {
    const { wrapper, el } = await mountWithAutosize({ minRows: 2, maxRows: 5 });
    // minRows=2 → 2*20+4+4 = 48；scrollHeight 44 < 48 ⇒ 48
    expect(heightAfterAdjust(el)).toBe("48px");
    wrapper.unmount();
  });

  test("minRows: NaN does not poison the height", async () => {
    const { wrapper, el } = await mountWithAutosize({ minRows: NaN });
    // 旧实现：'NaNpx' —— 浏览器丢弃该声明，自动高度静默失效
    expect(heightAfterAdjust(el)).not.toContain("NaN");
    expect(heightAfterAdjust(el)).toBe(`${SCROLL_HEIGHT}px`);
    wrapper.unmount();
  });

  test("maxRows: NaN does not poison the height", async () => {
    const { wrapper, el } = await mountWithAutosize({ maxRows: NaN });
    expect(heightAfterAdjust(el)).not.toContain("NaN");
    expect(heightAfterAdjust(el)).toBe(`${SCROLL_HEIGHT}px`);
    wrapper.unmount();
  });

  test("minRows: Infinity does not produce an infinite height", async () => {
    const { wrapper, el } = await mountWithAutosize({ minRows: Infinity });
    // 旧实现：'Infinitypx'
    expect(heightAfterAdjust(el)).not.toContain("Infinity");
    expect(heightAfterAdjust(el)).toBe(`${SCROLL_HEIGHT}px`);
    wrapper.unmount();
  });

  test("maxRows: -1 does not produce a negative height", async () => {
    const { wrapper, el } = await mountWithAutosize({ maxRows: -1 });
    // 旧实现：'-12px' —— 负高度被浏览器丢弃
    expect(heightAfterAdjust(el)).not.toMatch(/^-/);
    expect(heightAfterAdjust(el)).toBe(`${SCROLL_HEIGHT}px`);
    wrapper.unmount();
  });
});
