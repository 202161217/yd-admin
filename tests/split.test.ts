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
    // 默认 direction="horizontal"（左右两栏）→ 分隔条是一条竖线，aria-orientation 描述分隔条自身朝向
    expect(divider.attributes("aria-orientation")).toBe("vertical");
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

// ────────────────────────────────────────────────────────────────────────
// 拖拽期写入 body 的全局样式必须在「所有退出路径」清理
// ────────────────────────────────────────────────────────────────────────
describe("YdSplit — body 拖拽样式清理", () => {
  /** 起始拖拽（mouse 路径会同时写 userSelect 与 cursor） */
  async function startDrag(w: ReturnType<typeof mount>) {
    await w.find("[role='separator']").trigger("mousedown", { clientX: 100, clientY: 100 });
    await nextTick();
  }

  test("正常 mouseup 后 body 样式被清空", async () => {
    const w = mount(YdSplit, { attachTo: document.body });
    await startDrag(w);
    expect(document.body.style.userSelect).toBe("none");

    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    await nextTick();

    expect(document.body.style.userSelect).toBe("");
    expect(document.body.style.cursor).toBe("");
    w.unmount();
  });

  /**
   * 用户正拖拽时组件被卸载（路由切换 / 条件渲染 / 父弹层关闭）—— 走不到 mouseup，
   * 若 onBeforeUnmount 不清理，`body { user-select: none }` 会永久留在页面上，
   * 卸载后整页无法选中文本，且无任何视觉线索指向分栏组件。
   */
  test("拖拽中卸载：body 样式不得残留", async () => {
    const w = mount(YdSplit, { attachTo: document.body });
    await startDrag(w);
    expect(document.body.style.userSelect).toBe("none");

    w.unmount();
    await nextTick();

    expect(document.body.style.userSelect).toBe("");
    expect(document.body.style.cursor).toBe("");
  });

  test("touchcancel 后 body 样式被清空（系统手势中断）", async () => {
    const w = mount(YdSplit, { attachTo: document.body });
    await w.find("[role='separator']").trigger("touchstart", {
      touches: [{ clientX: 100, clientY: 100 }],
    });
    await nextTick();
    expect(document.body.style.userSelect).toBe("none");

    document.dispatchEvent(new Event("touchcancel", { bubbles: true }));
    await nextTick();

    expect(document.body.style.userSelect).toBe("");
    w.unmount();
  });

  /**
   * `clearDragBodyStyle` 也会在 `onBeforeUnmount` 里跑，而嵌套布局中
   * **从未拖拽过**的分栏被卸载是很常见的（外层拖拽中，内层条件渲染收起）。
   * 无条件清空会把另一个正在拖拽的实例写在 `body` 上的样式一起抹掉 ——
   * 表现为「拖动中外层分栏突然又能选中文本、光标也变了」，且没有任何线索。
   */
  test("卸载未拖拽的实例不得清掉另一实例的拖拽样式", async () => {
    const dragging = mount(YdSplit, { attachTo: document.body });
    await startDrag(dragging);
    expect(document.body.style.userSelect).toBe("none");
    expect(document.body.style.cursor).toBe("col-resize");

    const idle = mount(YdSplit, { attachTo: document.body });
    await nextTick();
    idle.unmount();
    await nextTick();

    expect(document.body.style.userSelect).toBe("none");
    expect(document.body.style.cursor).toBe("col-resize");

    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    await nextTick();
    expect(document.body.style.userSelect).toBe("");
    dragging.unmount();
  });

  /**
   * 与上一条互补：触摸路径只写 `userSelect`、不写 `cursor`，
   * 因此它结束/卸载时也不能去清 `cursor`（那可能是别人的）。
   */
  test("触摸拖拽不写 cursor，结束时也不清掉别人的 cursor", async () => {
    document.body.style.cursor = "progress";
    const w = mount(YdSplit, { attachTo: document.body });
    await w.find("[role='separator']").trigger("touchstart", {
      touches: [{ clientX: 100, clientY: 100 }],
    });
    await nextTick();
    expect(document.body.style.userSelect).toBe("none");
    expect(document.body.style.cursor).toBe("progress");

    document.dispatchEvent(new Event("touchend", { bubbles: true }));
    await nextTick();

    expect(document.body.style.userSelect).toBe("");
    expect(document.body.style.cursor).toBe("progress");
    document.body.style.cursor = "";
    w.unmount();
  });
});

/**
 * 边界的**值域**与**区间方向**（第一百八十六轮）。
 *
 * 既有用例只覆盖非有限值（NaN / ±Infinity），而 `-20` / `150` / 倒置的
 * `min > max` 全是合法 `number` —— 前三道门禁（vue-tsc 只看类型、
 * check-prop-drift 只看名字、check-prop-values 只认字符串字面量 union）全部放行。
 * 实测后果（未受控模式）：
 *
 * | 输入                | ARIA                          | 面板宽度                     |
 * | ------------------- | ----------------------------- | ---------------------------- |
 * | 默认 10/90          | now 10/90、min 10、max 90     | `calc(10% - 3px)` / `90%`    |
 * | `min=-20 max=150`   | min 为 `-20`                  | Home 后 `calc(-20% - 3px)`（负宽度，整条声明被丢弃） |
 * | `min=80 max=20`     | **now 20 < min 80**           | 恒为 20%，键盘完全失效       |
 */
describe("YdSplit — minSize / maxSize 值域与区间方向", () => {
  const sep = (w: ReturnType<typeof mount>) => w.find("[role='separator']");
  const paneStyle = (w: ReturnType<typeof mount>) =>
    w.findAll(".yd-split__pane")[0]!.attributes("style") ?? "";

  test("倒置的 minSize > maxSize：Home/End 不再被夹到同一端，ARIA 组合合法", async () => {
    const w = mount(YdSplit, { props: { defaultSplit: 50, minSize: 80, maxSize: 20 } });
    // max 回落到 100：区间 [80, 100]
    expect(sep(w).attributes("aria-valuemin")).toBe("80");
    expect(sep(w).attributes("aria-valuemax")).toBe("100");
    expect(Number(sep(w).attributes("aria-valuenow"))).toBeGreaterThanOrEqual(80);

    await sep(w).trigger("keydown", { key: "Home" });
    expect(w.emitted("update:modelValue")?.at(-1)?.[0]).toBe(80);
    await sep(w).trigger("keydown", { key: "End" });
    expect(w.emitted("update:modelValue")?.at(-1)?.[0]).toBe(100);
    w.unmount();
  });

  test("越界的 minSize=-20：Home 不再产出负宽度，ARIA 下限不为负", async () => {
    const w = mount(YdSplit, { props: { defaultSplit: 50, minSize: -20, maxSize: 150 } });
    expect(sep(w).attributes("aria-valuemin")).toBe("0");
    expect(sep(w).attributes("aria-valuemax")).toBe("100");

    await sep(w).trigger("keydown", { key: "Home" });
    expect(w.emitted("update:modelValue")?.at(-1)?.[0]).toBe(0);
    expect(paneStyle(w)).toContain("calc(0% - 3px)");
    expect(paneStyle(w)).not.toContain("-20%");

    await sep(w).trigger("keydown", { key: "End" });
    expect(w.emitted("update:modelValue")?.at(-1)?.[0]).toBe(100);
    // 面板宽度取自 flex 基准而非 End 后的 100%，只断言不溢出
    expect(paneStyle(w)).not.toContain("150%");
    w.unmount();
  });

  test("正向对照：minSize=30 / maxSize=70 原样保留（合法值不受值域夹紧影响）", () => {
    const w = mount(YdSplit, { props: { modelValue: 50, minSize: 30, maxSize: 70 } });
    expect(sep(w).attributes("aria-valuemin")).toBe("30");
    expect(sep(w).attributes("aria-valuemax")).toBe("70");
    w.unmount();
  });

  test("正向对照：minSize === maxSize 的固定分栏写法仍然合法", () => {
    const w = mount(YdSplit, { props: { modelValue: 40, minSize: 40, maxSize: 40 } });
    expect(sep(w).attributes("aria-valuemin")).toBe("40");
    expect(sep(w).attributes("aria-valuemax")).toBe("40");
    expect(sep(w).attributes("aria-valuenow")).toBe("40");
    expect(paneStyle(w)).toContain("calc(40% - 3px)");
    w.unmount();
  });
});
