/**
 * YdSplit split component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdSplit from "../src/components/layout/split/split.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdSplit", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders with default props", () => {
    wrapper = mount(YdSplit, {
      slots: { first: "First", second: "Second" },
    });
    expect(wrapper.find(".yd-split").exists()).toBe(true);
    expect(wrapper.text()).toContain("First");
    expect(wrapper.text()).toContain("Second");
  });

  test("horizontal direction class", () => {
    wrapper = mount(YdSplit, {
      props: { direction: "horizontal" },
      slots: { first: "A", second: "B" },
    });
    expect(wrapper.classes()).toContain("yd-split--horizontal");
  });

  test("vertical direction class", () => {
    wrapper = mount(YdSplit, {
      props: { direction: "vertical" },
      slots: { first: "A", second: "B" },
    });
    expect(wrapper.classes()).toContain("yd-split--vertical");
  });

  test("disabled class", () => {
    wrapper = mount(YdSplit, {
      props: { disabled: true },
      slots: { first: "A", second: "B" },
    });
    expect(wrapper.classes()).toContain("yd-split--disabled");
  });

  test("divider renders with separator role", () => {
    wrapper = mount(YdSplit, {
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    expect(divider.exists()).toBe(true);
    expect(divider.attributes("aria-orientation")).toBe("horizontal");
  });

  test("divider double-click resets", async () => {
    wrapper = mount(YdSplit, {
      props: { defaultSplit: 30, modelValue: 60 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("dblclick");
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("keyboard ArrowRight adjusts split", async () => {
    wrapper = mount(YdSplit, {
      props: { direction: "horizontal" },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "ArrowRight" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("keyboard ArrowLeft adjusts split", async () => {
    wrapper = mount(YdSplit, {
      props: { direction: "horizontal" },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "ArrowLeft" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("keyboard Home goes to min", async () => {
    wrapper = mount(YdSplit, {
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "Home" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("keyboard End goes to max", async () => {
    wrapper = mount(YdSplit, {
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "End" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("vertical keyboard ArrowDown adjusts", async () => {
    wrapper = mount(YdSplit, {
      props: { direction: "vertical" },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "ArrowDown" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("vertical keyboard ArrowUp adjusts", async () => {
    wrapper = mount(YdSplit, {
      props: { direction: "vertical" },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    await divider.trigger("keydown", { key: "ArrowUp" });
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("collapsible buttons render", () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    const buttons = wrapper.findAll(".yd-split__collapse-btn");
    expect(buttons.length).toBe(2);
  });

  test("collapse first emits collapse event", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    const firstBtn = wrapper.find(".yd-split__collapse-btn--first");
    await firstBtn.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
    expect(wrapper.emitted("collapse")![0]).toEqual(["first"]);
  });

  test("collapse second emits collapse event", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    const secondBtn = wrapper.find(".yd-split__collapse-btn--second");
    await secondBtn.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
    expect(wrapper.emitted("collapse")![0]).toEqual(["second"]);
  });

  test("double-click collapse toggles expand", async () => {
    wrapper = mount(YdSplit, {
      props: { collapsible: true },
      slots: { first: "A", second: "B" },
    });
    const firstBtn = wrapper.find(".yd-split__collapse-btn--first");
    await firstBtn.trigger("click");
    expect(wrapper.emitted("collapse")).toBeTruthy();
    await firstBtn.trigger("click");
    expect(wrapper.emitted("expand")).toBeTruthy();
  });

  test("aria-valuenow on divider", () => {
    wrapper = mount(YdSplit, {
      props: { defaultSplit: 60 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    expect(divider.attributes("aria-valuenow")).toBeDefined();
  });

  test("divider has correct aria-valuemin/aria-valuemax", () => {
    wrapper = mount(YdSplit, {
      props: { minSize: 20, maxSize: 80 },
      slots: { first: "A", second: "B" },
    });
    const divider = wrapper.find("[role='separator']");
    expect(divider.attributes("aria-valuemin")).toBe("20");
    expect(divider.attributes("aria-valuemax")).toBe("80");
  });

  test("first and second slots render in panes", () => {
    wrapper = mount(YdSplit, {
      slots: { first: "Left content", second: "Right content" },
    });
    expect(wrapper.text()).toContain("Left content");
    expect(wrapper.text()).toContain("Right content");
  });

  test("default divider and trigger slots", () => {
    wrapper = mount(YdSplit, {
      slots: { first: "A", second: "B", divider: "<div class='custom-divider'>||</div>" },
    });
    expect(wrapper.find(".custom-divider").exists()).toBe(true);
  });
});

/**
 * `step` 是 `number`：`NaN` / `Infinity` 都是合法 TS 值，`vue-tsc` 与
 * `check-prop-values`（只认字符串字面量 union）同时放行。
 * `clamp(current + NaN, min, max)` 里 `clamp` 是纯数学工具 —— `Math.min/max` 对 `NaN`
 * **原样返回**，于是键盘调整直接把 `NaN` emit 进消费者的 `v-model`（实测
 * `update:modelValue` 收到 `NaN`、`moving` 载荷 `{ value: NaN }`），全程无报错。
 * 与 `dividerThickness`（同组件内已归一）属同一类输入，故一并归一。
 */
describe("YdSplit — step 非有限值", () => {
  // 方向键与 `direction` 绑定（horizontal 只认左右、vertical 只认上下），
  // 用不匹配的键会命中「无事件」分支，断言会假绿。
  const cases: Array<{ key: string; direction: "horizontal" | "vertical" }> = [
    { key: "ArrowRight", direction: "horizontal" },
    { key: "ArrowLeft", direction: "horizontal" },
    { key: "ArrowUp", direction: "vertical" },
    { key: "ArrowDown", direction: "vertical" },
  ];

  test("step=NaN 时键盘调整不再 emit NaN", async () => {
    for (const { key, direction } of cases) {
      const w = mount(YdSplit, {
        props: { modelValue: 50, step: Number.NaN, direction },
      });
      await w.find("[role='separator']").trigger("keydown", { key });
      const emitted = w.emitted("update:modelValue")?.[0]?.[0] as number;
      expect(Number.isNaN(emitted)).toBe(false);
      expect(Number.isFinite(emitted)).toBe(true);
      const moving = w.emitted("moving")?.[0]?.[0] as { value: number };
      expect(Number.isFinite(moving.value)).toBe(true);
      w.unmount();
    }
  });

  test("step=Infinity / 负数 同样回落默认步长", async () => {
    for (const step of [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -5, 0]) {
      const w = mount(YdSplit, { props: { modelValue: 50, step } });
      await w.find("[role='separator']").trigger("keydown", { key: "ArrowRight" });
      // 默认步长 5 ⇒ 50 + 5 = 55（maxPercent 默认 90，不会被夹）
      expect(w.emitted("update:modelValue")?.[0]?.[0]).toBe(55);
      w.unmount();
    }
  });

  test("正向对照：step=5 时 ArrowRight 前进 5、ArrowLeft 后退 5", async () => {
    const w = mount(YdSplit, { props: { modelValue: 50, step: 5 } });
    const handle = w.find("[role='separator']");
    await handle.trigger("keydown", { key: "ArrowRight" });
    expect(w.emitted("update:modelValue")?.[0]?.[0]).toBe(55);
    w.unmount();

    const w2 = mount(YdSplit, { props: { modelValue: 50, step: 5 } });
    await w2.find("[role='separator']").trigger("keydown", { key: "ArrowLeft" });
    expect(w2.emitted("update:modelValue")?.[0]?.[0]).toBe(45);
    w2.unmount();
  });
});

/**
 * `collapsedSize` 是 `number | string`：`NaN` / `Infinity`（合法 `number`）与
 * `"%abc"`（`parseFloat` → `NaN`）都会拼出 `width: "NaN%"`。浏览器丢弃整条声明，
 * 面板**保留上一个有效宽度**，而 `collapsedFirst` 已为 true、折叠按钮已消失 ——
 * 实测折叠后左面板仍是 50% 宽，用户既看不出已折叠也再点不到展开按钮。
 */
describe("YdSplit — collapsedSize 非有限值", () => {
  type Exposed = { collapseFirst: () => void };
  const paneWidth = (w: ReturnType<typeof mount>) =>
    w.findAll(".yd-split__pane")[0]?.attributes("style") ?? "";

  test("collapsedSize=NaN 折叠后宽度归 0，不再是上一个有效值", async () => {
    const w = mount(YdSplit, { props: { modelValue: 50, collapsedSize: Number.NaN } });
    await nextTick();
    (w.vm as unknown as Exposed).collapseFirst();
    await nextTick();
    expect(paneWidth(w)).toContain("width: 0%");
    expect(paneWidth(w)).not.toContain("NaN");
    w.unmount();
  });

  test("collapsedSize='%abc'（parseFloat 得 NaN）同样归 0", async () => {
    const w = mount(YdSplit, { props: { modelValue: 50, collapsedSize: "%abc" } });
    await nextTick();
    (w.vm as unknown as Exposed).collapseFirst();
    await nextTick();
    expect(paneWidth(w)).toContain("width: 0%");
    w.unmount();
  });

  test("正向对照：collapsedSize='20%' 折叠后就是 20%", async () => {
    const w = mount(YdSplit, { props: { modelValue: 50, collapsedSize: "20%" } });
    await nextTick();
    (w.vm as unknown as Exposed).collapseFirst();
    await nextTick();
    expect(paneWidth(w)).toContain("width: 20%");
    w.unmount();
  });
});

/**
 * `minSize` / `maxSize` 同为 `number | string`。`clamp()` 是纯数学工具
 * （`Math.min/max` 对 NaN 原样返回），脏值会一路穿透到 emit 与 ARIA：
 *
 *   - `minSize=NaN` / `maxSize=NaN` → 方向键 emit 的 `update:modelValue` **就是 NaN**，
 *     `aria-valuemin` / `aria-valuemax` 渲染成字面量 `NaN`；
 *   - `minSize=Infinity` → 模型被静默夹到上限 90（值被改写但看不出是坏输入）。
 */
describe("YdSplit — minSize / maxSize 非有限值", () => {
  const aria = (w: ReturnType<typeof mount>, name: string) =>
    w.find("[role='separator']").attributes(name) ?? "";

  test("minSize=NaN 时方向键不再 emit NaN，ARIA 也不再渲染 NaN", async () => {
    const w = mount(YdSplit, { props: { modelValue: 50, minSize: Number.NaN } });
    await w.find("[role='separator']").trigger("keydown", { key: "ArrowRight" });
    const emitted = w.emitted("update:modelValue")?.[0]?.[0] as number;
    expect(Number.isFinite(emitted)).toBe(true);
    // 回落出厂默认 10 ⇒ 50 + 5 = 55
    expect(emitted).toBe(55);
    expect(aria(w, "aria-valuemin")).not.toContain("NaN");
    w.unmount();
  });

  test("maxSize=NaN 时方向键不再 emit NaN", async () => {
    const w = mount(YdSplit, { props: { modelValue: 50, maxSize: Number.NaN } });
    await w.find("[role='separator']").trigger("keydown", { key: "ArrowRight" });
    const emitted = w.emitted("update:modelValue")?.[0]?.[0] as number;
    expect(Number.isFinite(emitted)).toBe(true);
    expect(emitted).toBe(55);
    expect(aria(w, "aria-valuemax")).not.toContain("NaN");
    w.unmount();
  });

  test("minSize=Infinity 回落默认 10，模型不再被静默夹到 90", async () => {
    const w = mount(YdSplit, { props: { modelValue: 20, minSize: Number.POSITIVE_INFINITY } });
    await w.find("[role='separator']").trigger("keydown", { key: "ArrowRight" });
    // 回落 10 后 20 + 5 = 25；若未归一会夹到 90
    expect(w.emitted("update:modelValue")?.[0]?.[0]).toBe(25);
    expect(aria(w, "aria-valuemin")).toBe("10");
    w.unmount();
  });

  test("负无穷 minSize 不再让 ARIA 渲染 -Infinity", () => {
    const w = mount(YdSplit, { props: { modelValue: 50, minSize: Number.NEGATIVE_INFINITY } });
    expect(aria(w, "aria-valuemin")).not.toContain("Infinity");
    w.unmount();
  });

  test("正向对照：minSize=30 / maxSize=70 正常生效", async () => {
    const w = mount(YdSplit, { props: { modelValue: 50, minSize: 30, maxSize: 70 } });
    expect(aria(w, "aria-valuemin")).toBe("30");
    expect(aria(w, "aria-valuemax")).toBe("70");
    await w.find("[role='separator']").trigger("keydown", { key: "Home" });
    expect(w.emitted("update:modelValue")?.[0]?.[0]).toBe(30);
    w.unmount();
  });
});
