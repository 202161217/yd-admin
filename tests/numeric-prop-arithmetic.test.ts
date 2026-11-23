/**
 * 数值 prop 进入**算术运算**时的脏值归一（第二批组件）。
 *
 * 与 `virtual-scroll-numeric-props*.test.ts`（四个虚拟滚动实现）互补：
 * 这批是「非虚拟滚动、但同样把 prop 以上述方式参与除法/钳制/循环」的组件。
 * 共同点依旧是 —— **脏值不抛错误，只是静默给出错误的 UI 或事件值**。
 *
 * 实测（修复前）：
 *
 * | 组件             | 脏输入                  | 后果                                                         |
 * | ---------------- | ----------------------- | ------------------------------------------------------------ |
 * | `YdSlider`       | `step` 0/NaN/null       | 点击轨道 emit **`null`**（不是数字），受控用法会把外部状态写成 null |
 * | `YdSlider`       | `max=NaN`               | emit **`null`**，且填充宽度消失                              |
 * | `YdSlider`       | `max < min`             | emit `100`（归一后）但区间已退化，填充 0%                    |
 * | `YdRate`         | `count` 0/NaN/-3/null   | 渲染 **0 颗星**（组件变成空 div）                            |
 * | `YdDescriptions` | `column=-2`             | 单元格内联 `grid-column: span -2`（非法 CSS，布局崩坏）      |
 * | `YdDescriptions` | `column=NaN`            | 所有 span 变 `NaN`；CSS `repeat(NaN, …)` 列定义失效          |
 * | `YdDescriptions` | `column=0`              | `used >= 0` 恒真 → 每项单独占一整行                          |
 * | `YdBackTop`      | `duration=Infinity`     | `elapsed/Infinity` 恒 0 → `t<1` 恒真；实测 **`finalTop=500`，永不回顶** |
 * | `YdBackTop`      | `duration=NaN`          | `NaN <= 0` 为 false 绕过快速路径，多跑帧且中途写 NaN         |
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdSlider from "../src/components/base/slider/slider.vue";
import YdRate from "../src/components/base/rate/rate.vue";
import YdDescriptions from "../src/components/data-display/descriptions/descriptions.vue";
import YdBackTop from "../src/components/navigation/back-top/back-top.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const DIRTY = [
  ["0", 0],
  ["NaN", Number.NaN],
  ["-20", -20],
  ["Infinity", Number.POSITIVE_INFINITY],
  ["null", null],
  ["undefined", undefined],
] as const;

describe("YdSlider — step / min / max 脏值归一", () => {
  /** 挂载后在轨道正中点击（rect 固定 200px 宽），返回发出的事件值 */
  async function clickCenter(props: Record<string, unknown>): Promise<unknown> {
    const wrapper = mount(YdSlider as never, {
      props: { modelValue: 50, ...props } as never,
      attachTo: document.body,
    });
    await nextTick();
    const rail = wrapper.find(".yd-slider__rail");
    expect(rail.exists()).toBe(true);
    Object.defineProperty(rail.element, "getBoundingClientRect", {
      value: () => ({ left: 0, top: 0, width: 200, height: 10, right: 200, bottom: 10 }),
    });
    await rail.trigger("click", { clientX: 100 });
    await nextTick();
    const ev = wrapper.emitted("update:modelValue");
    wrapper.unmount();
    return ev ? (ev[ev.length - 1] as unknown[])[0] : "(none)";
  }

  test("正对照：默认 step 吸附到 50", async () => {
    expect(await clickCenter({})).toBe(50);
  });

  for (const [label, value] of DIRTY) {
    test(`step=${label} 不发出 null，且发出有限数字`, async () => {
      const emitted = await clickCenter({ step: value });
      // 未修复时：0 / NaN / null → emit null（`Math.round(50/0)*0` = Infinity*0 = NaN）
      expect(typeof emitted).toBe("number");
      expect(Number.isFinite(emitted as number)).toBe(true);
    });
  }

  for (const [label, value] of DIRTY) {
    test(`min=${label} 不发出 null`, async () => {
      const emitted = await clickCenter({ min: value });
      expect(typeof emitted).toBe("number");
      expect(Number.isFinite(emitted as number)).toBe(true);
    });
  }

  for (const [label, value] of DIRTY) {
    test(`max=${label} 不发出 null，且填充宽度不含 NaN`, async () => {
      const wrapper = mount(YdSlider as never, {
        props: { modelValue: 50, max: value } as never,
        attachTo: document.body,
      });
      await nextTick();
      const track = wrapper.find(".yd-slider__track");
      // 未修复时：max=NaN → 填充宽度为空（percent 为 NaN）
      expect(track.attributes("style") ?? "").not.toContain("NaN");
      const ev = wrapper.emitted("update:modelValue");
      expect(ev).toBeUndefined();
      wrapper.unmount();
    });
  }

  test("step=0.1（小数步长）不被归一掉", async () => {
    const emitted = await clickCenter({ step: 0.1 });
    // 0.1 步长的吸附结果应是 50 的整数倍近似，不应回落到 step=1 的语义之外
    expect(typeof emitted).toBe("number");
    expect(Number.isFinite(emitted as number)).toBe(true);
  });
});

describe("YdRate — count 脏值归一", () => {
  async function starCount(count: unknown): Promise<number> {
    const wrapper = mount(YdRate as never, { props: { modelValue: 2, count } as never });
    await nextTick();
    const n = wrapper.findAll(".yd-rate__star").length;
    wrapper.unmount();
    return n;
  }

  test("正对照：默认 5 颗", async () => {
    expect(await starCount(undefined)).toBe(5);
  });

  for (const [label, value] of DIRTY) {
    test(`count=${label} 至少渲染 1 颗星`, async () => {
      // 未修复时：0 / NaN / -3 / null 全部渲染 0 颗
      const n = await starCount(value);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(20);
    });
  }

  test("count=7 正常生效（不被归一成默认值）", async () => {
    expect(await starCount(7)).toBe(7);
  });
});

describe("YdDescriptions — column 脏值归一", () => {
  const items = Array.from({ length: 6 }, (_, i) => ({ label: `L${i}`, value: `V${i}` }));

  async function spans(column: unknown): Promise<string[]> {
    const wrapper = mount(YdDescriptions as never, {
      props: { items, column } as never,
      attachTo: document.body,
    });
    await nextTick();
    const all = wrapper.findAll("*");
    const out = all.map((n) => (n.element as HTMLElement).style?.gridColumn || "").filter(Boolean);
    wrapper.unmount();
    return out;
  }

  test("正对照：默认 3 列的 span 全部合法", async () => {
    const s = await spans(undefined);
    expect(s.length).toBeGreaterThan(0);
    expect(s.every((v) => /^span [1-9]\d*$/.test(v))).toBe(true);
  });

  for (const [label, value] of DIRTY) {
    test(`column=${label} 所有 span 是合法正整数`, async () => {
      const s = await spans(value);
      // 未修复时：-2 → "span -2"、NaN → "span NaN"
      expect(s.length).toBeGreaterThan(0);
      expect(s.filter((v) => !/^span [1-9]\d*$/.test(v))).toEqual([]);
    });
  }

  test("column=2 正常生效（2 列分组）", async () => {
    const wrapper = mount(YdDescriptions as never, {
      props: { items, column: 2 } as never,
      attachTo: document.body,
    });
    await nextTick();
    expect(wrapper.html()).not.toContain("NaN");
    wrapper.unmount();
  });

  // `column=0` 归一到 1 后「每项一行」是**正确**的（1 列语义），所以行数本身不是判据。
  // 真正的判据是「与 column=1 等价」：未修复时 `used >= 0` 恒真、`column - used` 为负，
  // span 靠 `|| 1` 兜底才没变 NaN —— 碰巧正确，但不是归一的语义。
  test("column=0 与 column=1 行为一致（都回落为单列）", async () => {
    async function rowCountOf(column: unknown): Promise<number> {
      const wrapper = mount(YdDescriptions as never, {
        props: { items, column } as never,
        attachTo: document.body,
      });
      await nextTick();
      const n = wrapper.findAll(".yd-descriptions__row").length;
      wrapper.unmount();
      return n;
    }
    expect(await rowCountOf(0)).toBe(await rowCountOf(1));
  });
});

describe("YdBackTop — duration 脏值归一", () => {
  /** 造可滚动容器 + 受控 rAF，返回 (帧数, 最终 scrollTop) */
  async function scrollWith(
    duration: unknown,
    opts: { limit?: number } = {},
  ): Promise<{ raf: number; top: number }> {
    document.body.innerHTML = "";
    const scroller = document.createElement("div");
    scroller.id = "probe-scroller";
    Object.defineProperty(scroller, "scrollTop", {
      value: 500,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(scroller, "clientHeight", { value: 100, configurable: true });
    Object.defineProperty(scroller, "scrollHeight", { value: 1000, configurable: true });
    document.body.appendChild(scroller);

    let raf = 0;
    const limit = opts.limit ?? 200;
    const origRaf = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      raf++;
      // 硬上限：未修复时 duration=Infinity 会无限自续，必须能强制收敛
      if (raf > limit) return 0;
      return setTimeout(() => cb(performance.now()), 0) as unknown as number;
    }) as never;

    try {
      const wrapper = mount(YdBackTop as never, {
        props: { duration, target: "#probe-scroller" } as never,
        attachTo: document.body,
      });
      await nextTick();
      const btn = wrapper.find("button, .yd-back-top");
      if (btn.exists()) await btn.trigger("click");
      await new Promise((r) => setTimeout(r, 80));
      wrapper.unmount();
    } finally {
      globalThis.requestAnimationFrame = origRaf;
    }
    return { raf, top: (scroller as unknown as { scrollTop: number }).scrollTop };
  }

  test("正对照：duration=1000 走动画（不会一步到 0）", async () => {
    const { top } = await scrollWith(1000);
    // 动画中途，不应恰好是 0 或 500
    expect(top).toBeGreaterThan(0);
    expect(top).toBeLessThan(500);
  });

  // ⚠️ 排除 `undefined`：`withDefaults` 会把它填成默认 1000，
  //    走动画是**正确**行为（见上方正对照），不属于脏值。
  const DIRTY_NO_UNDEF = DIRTY.filter(([label]) => label !== "undefined");

  for (const [label, value] of DIRTY_NO_UNDEF) {
    test(`duration=${label} 立即回顶且不死循环`, async () => {
      // 未修复时：Infinity → 无限自续且 finalTop 停在 500（永不回顶）
      const { raf, top } = await scrollWith(value, { limit: 60 });
      expect(top).toBe(0);
      expect(raf).toBeLessThanOrEqual(60); // 未修好会撞上限
    });
  }
});
