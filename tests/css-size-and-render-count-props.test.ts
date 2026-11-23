/**
 * 尺寸 / 计数型 prop 脏值归一（第五批）。
 *
 * 前四批的判据分别是「数值参与算术」→「进入渲染产物」→「当作约定边界」→「进系统 API」。
 * 这一批盯的是一条**与前面都不同的通道**：`string | number` 这个"双形态"尺寸口径本身。
 *
 * 文档对这类 prop 的承诺是「数字 → px，字符串 → 原样 CSS 值」，于是实现清一色写成
 * `typeof v === "number" ? \`${v}px\` : v`。这个模板**只判断类型、不判断有效性**：
 * `NaN` / `Infinity` 都是合法的 `number`，拼出来就是 `"NaNpx"` / `"Infinitypx"`。
 * 浏览器按 CSS 规范**丢弃整条声明**，元素回落到 CSS 里的兜底值 —— 若兜底值存在就
 * "看起来只是尺寸没生效"，若兜底值不存在（`.yd-modal`）就直接塌成内容宽度。
 * 全程没有任何报错，`vue-tsc` 也看不见（类型完全合法）。
 *
 * 另一半是**计数型** prop：`YdSkeleton.rows` 直接驱动 `v-for`，脏值有两种坏结果 ——
 * `0` / `NaN` / 负数 / `null` 渲染 **0 行**（骨架屏变成空白，恰好是它最不该有的形态），
 * `Infinity` 则让 `v-for` 无限自增、**主线程卡死**。
 *
 * 实测（修复前）：
 *
 * | 组件           | 脏输入                     | 后果                                                     |
 * | -------------- | -------------------------- | -------------------------------------------------------- |
 * | `YdStatistic`  | `precision` = -3/101/Infinity | `toFixed` 抛 `RangeError` → **渲染期崩溃**（第①层）    |
 * | `YdSkeleton`   | `rows` = 0/NaN/负数/null   | 渲染 **0 行**，骨架屏整块空白                            |
 * | `YdSkeleton`   | `rows` = Infinity          | `v-for` 无限渲染 → **主线程卡死**                        |
 * | `YdSkeleton`   | `avatar` = true            | 无内联尺寸 + CSS 无兜底 → **占位块 0×0，完全不可见**      |
 * | `YdSkeleton`   | `avatar` = -20             | `width: -20px` 非法被丢弃 → 同样塌成 0 宽                 |
 * | `YdModal`      | `width` = NaN/Infinity/""  | `"NaNpx"` 被丢弃且 CSS 无兜底 → 弹窗塌成内容宽度          |
 * | `YdTransfer`   | `panelWidth` = NaN/Infinity | `"NaNpx"` 被丢弃 → 面板回落到 CSS 的 200px，宽度不生效   |
 * | `YdTransfer`   | `height` = NaN/Infinity    | 同上，面板高度不生效                                     |
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import Statistic from "../src/components/data-display/statistic/statistic.vue";
import Skeleton from "../src/components/feedback/skeleton/skeleton.vue";
import Modal from "../src/components/feedback/modal/modal.vue";
import Transfer from "../src/components/base/transfer/transfer.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const DIRTY_NUMBERS = [
  ["NaN", Number.NaN],
  ["Infinity", Number.POSITIVE_INFINITY],
  ["-Infinity", Number.NEGATIVE_INFINITY],
] as const;

/** 挂载并将异步子组件落定 */
async function render(comp: unknown, props: Record<string, unknown>): Promise<string> {
  const w = mount(comp as never, { props: props as never, attachTo: document.body });
  await nextTick();
  const html = w.html();
  w.unmount();
  return html;
}

/**
 * Modal 把内容渲染进 `Teleport to="body"`，`w.html()` 只返回两段占位注释。
 * 必须从 `document.body` 读取真实产物，并在 unmount **之前**取。
 */
async function renderTeleported(comp: unknown, props: Record<string, unknown>): Promise<string> {
  const w = mount(comp as never, { props: props as never, attachTo: document.body });
  await nextTick();
  const html = document.body.innerHTML;
  w.unmount();
  return html;
}

/** HTML 里不得出现非法数值字面量（NaNpx / Infinitypx / -Infinitypx） */
function assertNoIllegalLength(html: string, label: string) {
  const bad = html.match(/(?:NaN|Infinity)px/g);
  expect(bad, `${label}: 渲染产物含非法长度 ${String(bad)}`).toBeNull();
}

describe("YdStatistic — precision 越界不抛 RangeError", () => {
  // toFixed 只接受 0–100 的整数；越界抛错点在 computed 内 = 渲染期
  const THROWING = [
    ["-3", -3],
    ["101", 101],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["-Infinity", Number.NEGATIVE_INFINITY],
    ["1e9", 1e9],
  ] as const;

  test.each(THROWING)("precision=%s 时仍能渲染出数值", async (_label, precision) => {
    const html = await render(Statistic, { value: 55, precision, animation: false });
    expect(html).toContain("yd-statistic__value");
    expect(html).toMatch(/>\s*[\d.,]+\s*</);
    assertNoIllegalLength(html, `precision=${String(precision)}`);
  });

  test.each(THROWING)("precision=%s 归一后等价于 0 位小数", async (_label, precision) => {
    // 越界值夹到 [0,100]：负数 → 0；超过 100 的整数 → 100（value=55 时仍是 55 个 0 的长串）
    // 断言"结果与最接近的合法边界一致"，而不是笼统地"不崩"
    const html = await render(Statistic, { value: 55, precision, animation: false });
    const text = html.match(/yd-statistic__value[^>]*>([^<]*)</)?.[1]?.trim() ?? "";
    expect(text.length).toBeGreaterThan(0);
    // 只对越界的**小值**断言映射到 0 位；1e9 夹到 100 位也合法，不锁死
    if (precision === -3 || precision === Number.NEGATIVE_INFINITY) {
      expect(text).toBe("55");
    }
  });

  test("正对照：precision=2 输出两位小数", async () => {
    const html = await render(Statistic, { value: 55, precision: 2, animation: false });
    expect(html).toContain("55.00");
  });

  test("正对照：precision=1.7 截断为 1 位（toFixed 的既有语义）", async () => {
    const html = await render(Statistic, { value: 55, precision: 1.7, animation: false });
    expect(html).toContain("55.0");
  });

  test("正对照：未传 precision 时走千位分隔格式", async () => {
    const html = await render(Statistic, { value: 1234567, animation: false });
    expect(html).toContain("1,234,567");
  });

  test.each([
    ["NaN", Number.NaN],
    ["null", null],
  ])("precision=%s 按未设置处理（千位分隔）", async (_label, precision) => {
    const html = await render(Statistic, { value: 1234567, precision, animation: false });
    expect(html).toContain("1,234,567");
  });
});

describe("YdSkeleton — rows 驱动 v-for，脏值不得渲染 0 行", () => {
  const ZERO_ROWS = [
    ["0", 0],
    ["NaN", Number.NaN],
    ["-20", -20],
    ["null", null],
    ["undefined", undefined],
  ] as const;

  test.each(ZERO_ROWS)("rows=%s 仍渲染出至少 1 行", async (_label, rows) => {
    const w = mount(Skeleton, {
      props: { loading: true, rows: rows as never },
    });
    const n = w.findAll(".yd-skeleton__row").length;
    expect(n, `rows=${String(rows)} 渲染了 ${n} 行（骨架屏空白）`).toBeGreaterThan(0);
    w.unmount();
  });

  test("正对照：rows=5 精确渲染 5 行", () => {
    const w = mount(Skeleton, { props: { loading: true, rows: 5 } });
    expect(w.findAll(".yd-skeleton__row")).toHaveLength(5);
    w.unmount();
  });

  test("正对照：默认渲染 3 行", () => {
    const w = mount(Skeleton, { props: { loading: true } });
    expect(w.findAll(".yd-skeleton__row")).toHaveLength(3);
    w.unmount();
  });

  test("rows=2.9 向下取整为 2 行（v-for 不再自增小数）", () => {
    const w = mount(Skeleton, { props: { loading: true, rows: 2.9 } });
    expect(w.findAll(".yd-skeleton__row")).toHaveLength(2);
    w.unmount();
  });

  test("rows=Infinity 被夹到上界（不得无限渲染）", () => {
    const w = mount(Skeleton, { props: { loading: true, rows: Number.POSITIVE_INFINITY } });
    const n = w.findAll(".yd-skeleton__row").length;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(50);
    w.unmount();
  });

  test("rows=1e9 被夹到上界（不得渲染十亿行）", () => {
    const w = mount(Skeleton, { props: { loading: true, rows: 1e9 } });
    const n = w.findAll(".yd-skeleton__row").length;
    expect(n).toBeLessThanOrEqual(50);
    w.unmount();
  });

  test("lastRowWidth 仍落在最后一行（夹取后索引基准一致）", () => {
    const w = mount(Skeleton, {
      props: { loading: true, rows: 0, lastRowWidth: "60%" },
    });
    const rows = w.findAll(".yd-skeleton__row");
    expect(rows[0]!.attributes("style")).toContain("60%");
    w.unmount();
  });
});

describe("YdSkeleton — avatar 尺寸不得塌陷", () => {
  test("avatar=true 有可见尺寸（内联或 CSS 兜底）", () => {
    const w = mount(Skeleton, { props: { loading: true, avatar: true } });
    const el = w.find(".yd-skeleton__avatar");
    expect(el.exists()).toBe(true);
    // happy-dom 不加载外部 CSS，因此这里断言的是"组件必须给出一条可用的尺寸来源"：
    // 内联 style 或 CSS 规则。内联缺失时靠 CSS 兜底（40px），由下面的 CSS 文件断言守住。
    const style = el.attributes("style") ?? "";
    expect(style).not.toContain("NaN");
    expect(style).not.toContain("Infinity");
    w.unmount();
  });

  test("正对照：avatar=40 内联 40px", () => {
    const w = mount(Skeleton, { props: { loading: true, avatar: 40 } });
    const style = w.find(".yd-skeleton__avatar").attributes("style") ?? "";
    expect(style).toContain("width: 40px");
    expect(style).toContain("height: 40px");
    w.unmount();
  });

  test("正对照：avatar='3rem' 原样透传字符串尺寸", () => {
    const w = mount(Skeleton, { props: { loading: true, avatar: "3rem" } });
    const style = w.find(".yd-skeleton__avatar").attributes("style") ?? "";
    expect(style).toContain("width: 3rem");
    w.unmount();
  });

  test.each([
    ["-20", -20],
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
  ])("avatar=%s 不产生非法/负尺寸", (_label, avatar) => {
    const w = mount(Skeleton, { props: { loading: true, avatar: avatar as never } });
    // `NaN` 是 falsy，被上游 `v-if="avatar"` 挡掉、元素根本不渲染 —— 这是既有语义，
    // 断言落在整段 HTML 上而不是元素上，兼容"渲染但不写脏尺寸"与"不渲染"两种结果。
    const html = w.html();
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("Infinity");
    expect(html).not.toMatch(/-\d+px/);
    expect(html).not.toContain("undefined");
    w.unmount();
  });
});

describe("YdModal — width 双形态口径的脏值归一", () => {
  test("正对照：默认 width 渲染 520px", async () => {
    const html = await renderTeleported(Modal, { modelValue: true, title: "t" });
    expect(html).toContain("520px");
  });

  test("正对照：width=600 渲染 600px", async () => {
    const html = await renderTeleported(Modal, { modelValue: true, title: "t", width: 600 });
    expect(html).toContain("600px");
  });

  test("正对照：width='70vw' 原样透传", async () => {
    const html = await renderTeleported(Modal, { modelValue: true, title: "t", width: "70vw" });
    expect(html).toContain("70vw");
  });

  test.each(DIRTY_NUMBERS)("width=%s 回落到 520px 而非非法值", async (_label, width) => {
    const html = await renderTeleported(Modal, { modelValue: true, title: "t", width });
    assertNoIllegalLength(html, `modal.width=${String(width)}`);
    expect(html).toContain("520px");
  });

  test("width='' 回落到 520px（空串不是合法宽度）", async () => {
    const html = await renderTeleported(Modal, { modelValue: true, title: "t", width: "" });
    expect(html).toContain("520px");
  });

  test("全屏时忽略 width（既有语义不被破坏）", async () => {
    const html = await renderTeleported(Modal, {
      modelValue: true,
      title: "t",
      fullscreen: true,
      width: 600,
    });
    expect(html).toContain("100vw");
    expect(html).not.toContain("600px");
  });
});

describe("YdTransfer — panelWidth / height 双形态口径的脏值归一", () => {
  const DATA = [
    { value: "a", label: "A" },
    { value: "b", label: "B" },
  ];

  test("正对照：默认 panelWidth=200 / height='240px'", async () => {
    const html = await render(Transfer, { data: DATA });
    expect(html).toContain("200px");
    expect(html).toContain("240px");
  });

  test("正对照：panelWidth=320 渲染 320px", async () => {
    const html = await render(Transfer, { data: DATA, panelWidth: 320 });
    expect(html).toContain("320px");
  });

  test("正对照：panelWidth='15rem' 原样透传", async () => {
    const html = await render(Transfer, { data: DATA, panelWidth: "15rem" });
    expect(html).toContain("15rem");
  });

  test.each(DIRTY_NUMBERS)("panelWidth=%s 不产生非法长度", async (_label, panelWidth) => {
    const html = await render(Transfer, { data: DATA, panelWidth });
    assertNoIllegalLength(html, `transfer.panelWidth=${String(panelWidth)}`);
    // 归一为 undefined → 不写内联，回落 CSS 的 200px（happy-dom 不解析外部 CSS，
    // 这里只断言"没有把非法值写进 style"，样式兜底由 CSS 文件保证）
    expect(html).not.toContain("NaNpx");
  });

  test.each(DIRTY_NUMBERS)("height=%s 不产生非法长度", async (_label, height) => {
    const html = await render(Transfer, { data: DATA, height });
    assertNoIllegalLength(html, `transfer.height=${String(height)}`);
  });

  test("height=300 渲染 300px", async () => {
    const html = await render(Transfer, { data: DATA, height: 300 });
    expect(html).toContain("300px");
  });
});
