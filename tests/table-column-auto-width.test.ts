/**
 * 列宽 `auto` 自适应（B7）测试。
 *
 * 三层：
 * 1. **纯函数**（`table-column-auto-width.ts`）—— 「实测 → 钳制 → 剩余均分」的语义；
 * 2. **composable**（`use-table-auto-width.ts`）—— 测量、取各列最大、重测时机、卸载清理；
 * 3. **端到端**（真实 `YdTable`）—— 实测宽度经 `effectiveColumns` 落到 th/td 的完整链路。
 *
 * ⚠️ jsdom **没有布局引擎**：所有 `getBoundingClientRect()` 恒为 0。本文件把
 * 「内容 → 宽度」的换算**桩掉**（`text.length × 10`），于是测的是**接线与算术**，
 * 不是真实排版。「内容真的决定列宽」必须靠真机核验
 * （`scripts/browser-verify-auto-width.mjs`）。
 *
 * ⚠️ 因此本文件**必须**配对照用例：「非虚拟模式仍是 `width: auto`（交给浏览器）」，
 * 否则「把 auto 在普通模式也写成像素」这种破坏性改动照样能全绿。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, h, nextTick } from "vue";
import type { Ref } from "vue";
import { mount } from "@vue/test-utils";
import {
  autoWidthClamps,
  distributeAutoWidths,
  isAutoColumnWidth,
} from "../src/composables/table-column-auto-width";
import { useTableAutoWidth } from "../src/composables/use-table-auto-width";
import { parseOptionalColumnWidthToPx } from "../src/composables/table-column-width";
import YdTable from "../src/components/data-display/table/table.vue";
import type { Column } from "../src/components/data-display/table/types";

afterEach(() => {
  vi.restoreAllMocks();
});

// ══════════════════════════════════════════════════════════════════════════
// 1. 纯函数
// ══════════════════════════════════════════════════════════════════════════

describe("isAutoColumnWidth — `auto` 判据", () => {
  test("`auto` 及其大小写 / 空白变体都算", () => {
    for (const value of ["auto", "AUTO", "Auto", " auto ", "\tauto\n"]) {
      expect(isAutoColumnWidth(value)).toBe(true);
    }
  });

  test("像素 / 百分比 / 其它关键字都不算", () => {
    for (const value of [100, "100", "100px", "50%", "max-content", "min-content", "", " autos "]) {
      expect(isAutoColumnWidth(value)).toBe(false);
    }
    expect(isAutoColumnWidth(undefined)).toBe(false);
  });
});

describe("autoWidthClamps — 可解析的上下限", () => {
  test("数字与 px 字符串都能解析", () => {
    expect(
      autoWidthClamps({ title: "", key: "a", minWidth: 120 }, parseOptionalColumnWidthToPx),
    ).toEqual({ min: 120 });
    expect(
      autoWidthClamps({ title: "", key: "a", maxWidth: "300px" }, parseOptionalColumnWidthToPx),
    ).toEqual({ max: 300 });
  });

  test("`%` / `auto` / 未声明 → 不钳制（`undefined`，交给 CSS）", () => {
    expect(
      autoWidthClamps({ title: "", key: "a", minWidth: "30%" }, parseOptionalColumnWidthToPx),
    ).toEqual({});
    expect(autoWidthClamps({ title: "", key: "a" }, parseOptionalColumnWidthToPx)).toEqual({});
  });
});

describe("distributeAutoWidths — 实测 + 均值分配", () => {
  test("没有 auto 列 → 空 Map", () => {
    expect(distributeAutoWidths({ entries: [], available: 500 }).size).toBe(0);
  });

  test("内容已吃满可用宽 → 保持实测，不均分", () => {
    const result = distributeAutoWidths({
      entries: [
        { key: "a", measured: 300 },
        { key: "b", measured: 250 },
      ],
      available: 400,
    });
    expect([...result]).toEqual([
      ["a", 300],
      ["b", 250],
    ]);
  });

  test("可用宽未知（<= 0）→ 只实测，不均分", () => {
    const result = distributeAutoWidths({
      entries: [{ key: "a", measured: 80 }],
      available: 0,
    });
    expect(result.get("a")).toBe(80);
  });

  test("有剩余 → **均分**，且总和恰好等于可用宽（撑满容器）", () => {
    const result = distributeAutoWidths({
      entries: [
        { key: "a", measured: 40 },
        { key: "b", measured: 60 },
      ],
      available: 300,
    });
    expect(result.get("a")).toBe(140);
    expect(result.get("b")).toBe(160);
    expect((result.get("a") ?? 0) + (result.get("b") ?? 0)).toBe(300);
  });

  test("总和恰好等于可用宽 → 不分配（边界，避免 +0 抖动）", () => {
    const result = distributeAutoWidths({
      entries: [
        { key: "a", measured: 100 },
        { key: "b", measured: 200 },
      ],
      available: 300,
    });
    expect([...result]).toEqual([
      ["a", 100],
      ["b", 200],
    ]);
  });

  test("`maxWidth` 封顶后，余量**继续分给未封顶的列**（否则整行短于容器）", () => {
    const result = distributeAutoWidths({
      entries: [
        { key: "a", measured: 40, max: 50 },
        { key: "b", measured: 60 },
      ],
      available: 300,
    });
    // a 只能到 50，剩下 250 全给 b
    expect(result.get("a")).toBe(50);
    expect(result.get("b")).toBe(250);
    expect((result.get("a") ?? 0) + (result.get("b") ?? 0)).toBe(300);
  });

  test("全部封顶 → 余量留着不分，且**不死循环**", () => {
    const result = distributeAutoWidths({
      entries: [
        { key: "a", measured: 40, max: 50 },
        { key: "b", measured: 60, max: 70 },
      ],
      available: 300,
    });
    expect(result.get("a")).toBe(50);
    expect(result.get("b")).toBe(70);
  });

  test("`minWidth` 抬高过小的实测值（下界优先）", () => {
    const result = distributeAutoWidths({
      entries: [{ key: "a", measured: 20, min: 120 }],
      available: 0,
    });
    expect(result.get("a")).toBe(120);
  });

  test("`minWidth > maxWidth`（用户写错）→ 以 `maxWidth` 为准，不自相矛盾", () => {
    const result = distributeAutoWidths({
      entries: [{ key: "a", measured: 200, min: 300, max: 150 }],
      available: 0,
    });
    expect(result.get("a")).toBe(150);
  });

  test("实测不可用（0 / 负数 / NaN）→ 该列**不产出宽度**（调用方回落 `auto`）", () => {
    const result = distributeAutoWidths({
      entries: [
        { key: "a", measured: 0 },
        { key: "b", measured: -5 },
        { key: "c", measured: Number.NaN },
        { key: "d", measured: 90 },
      ],
      available: 200,
    });
    expect(result.has("a")).toBe(false);
    expect(result.has("b")).toBe(false);
    expect(result.has("c")).toBe(false);
    // ⚠️ 不可测的列**不参与**均分的分母：d 独得全部 200
    expect(result.get("d")).toBe(200);
  });

  test("结果保留两位小数（避免行内样式里出现长小数）", () => {
    const result = distributeAutoWidths({
      entries: [
        { key: "a", measured: 10 },
        { key: "b", measured: 10 },
        { key: "c", measured: 10 },
      ],
      available: 100,
    });
    for (const value of result.values()) {
      expect(String(value)).toMatch(/^\d+(\.\d{1,2})?$/);
    }
    const total = [...result.values()].reduce((acc, v) => acc + v, 0);
    expect(Math.abs(total - 100)).toBeLessThan(0.05);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// 2. composable（测量 + 重测时机）
// ══════════════════════════════════════════════════════════════════════════

const ZERO_RECT = {
  x: 0,
  y: 0,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  width: 0,
  height: 0,
  toJSON: () => ({}),
};

/**
 * 桩：**只对测量容器里的克隆体**给出宽度（`text.length × 10`），其余元素恒 0 矩形。
 *
 * ⚠️ 判据是「父元素带 `data-yd-auto-width-probe`」而不是「带某个 class」：
 * 克隆体是**深克隆**，它的 class 与真实单元格完全一样 —— 按 class 判会把
 * 真实单元格也一起桩掉，测出来的就是「桩自己的返回值」，什么都验不到。
 */
function stubProbeWidth() {
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "getBoundingClientRect");
  const calls: number[] = [];
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value(this: HTMLElement) {
      if (!this.parentElement?.hasAttribute("data-yd-auto-width-probe")) return ZERO_RECT;
      const width = (this.textContent ?? "").length * 10;
      calls.push(width);
      return { ...ZERO_RECT, width };
    },
  });
  const restore = () => {
    if (original) Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", original);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>).getBoundingClientRect;
  };
  return { restore, calls };
}

/** 造一个「滚动容器」，内含若干带 `data-col-key` 的单元格 */
function makeContainer(spec: Record<string, string[]>): HTMLElement {
  const container = document.createElement("div");
  for (const [key, texts] of Object.entries(spec)) {
    for (const text of texts) {
      const cell = document.createElement("div");
      cell.setAttribute("data-col-key", key);
      cell.textContent = text;
      container.appendChild(cell);
    }
  }
  document.body.appendChild(container);
  return container;
}

interface HarnessOptions {
  container: HTMLElement;
  columns: Column[];
  available: number;
  enabled?: boolean;
  dataRef?: object;
}

/** 本文件挂载过的组件（`afterEach` 兜底卸载，避免用例失败时泄漏 DOM / 探针） */
let mounted: Array<{ unmount: () => void }> = [];

function mountHarness(options: HarnessOptions) {
  const captured: { ctx?: ReturnType<typeof useTableAutoWidth> } = {};
  const wrapper = mount(
    defineComponent({
      setup() {
        const ctx = useTableAutoWidth({
          getEnabled: () => options.enabled ?? true,
          getContainerEl: () => options.container,
          getAutoColumns: () => options.columns,
          getAvailable: () => options.available,
          getDataRef: () => options.dataRef,
        });
        captured.ctx = ctx;
        return () => h("div");
      },
    }),
  );
  // ⚠️ 登记起来由 `afterEach` 兜底卸载：用例里若在 `unmount()` 之前断言失败，
  //    组件不会卸载 → 测量容器泄漏在 `body` 里 → **下一条**用例的
  //    `document.querySelector` 查到它，出现「级联红」（红得莫名其妙）。
  mounted.push(wrapper);
  return {
    wrapper,
    ctx: captured.ctx!,
    autoWidths: captured.ctx!.autoWidths as Ref<Map<string, number>>,
  };
}

describe("useTableAutoWidth — 测量与重测时机", () => {
  let cleanup: Array<() => void> = [];
  afterEach(() => {
    for (const wrapper of mounted) {
      try {
        wrapper.unmount();
      } catch {
        /* 用例内已卸载 */
      }
    }
    mounted = [];
    for (const fn of cleanup) fn();
    cleanup = [];
    vi.restoreAllMocks();
  });

  test("取**各单元格内容宽的最大值**（不是第一个 / 不是求和）", () => {
    const { restore } = stubProbeWidth();
    cleanup.push(restore);
    const container = makeContainer({ a: ["xxx", "xxxxxxx", "x"] });
    const columns: Column[] = [{ key: "a", title: "A", width: "auto" }];
    const { ctx, wrapper } = mountHarness({ container, columns, available: 0 });

    ctx.scheduleMeasure();
    // 3 / 7 / 1 个字符 → 70
    expect(ctx.autoWidths.value.get("a")).toBe(70);
    wrapper.unmount();
  });

  test("容器宽足够 → 均分剩余（撑满容器）", () => {
    const { restore } = stubProbeWidth();
    cleanup.push(restore);
    const container = makeContainer({ a: ["xxx"], b: ["xxxxx"] });
    const columns: Column[] = [
      { key: "a", title: "A", width: "auto" },
      { key: "b", title: "B", width: "auto" },
    ];
    const { ctx, wrapper } = mountHarness({ container, columns, available: 200 });

    ctx.scheduleMeasure();
    // 实测 30 / 50，余 120 → 各 +60
    expect(ctx.autoWidths.value.get("a")).toBe(90);
    expect(ctx.autoWidths.value.get("b")).toBe(110);
    wrapper.unmount();
  });

  test("**输入未变时不重测**（否则每次组件更新都要克隆一遍全表单元格）", () => {
    const { restore, calls } = stubProbeWidth();
    cleanup.push(restore);
    const container = makeContainer({ a: ["xxx"] });
    const columns: Column[] = [{ key: "a", title: "A", width: "auto" }];
    const { ctx, wrapper } = mountHarness({ container, columns, available: 0 });

    ctx.scheduleMeasure();
    const first = calls.length;
    expect(first).toBeGreaterThan(0);
    ctx.scheduleMeasure();
    ctx.scheduleMeasure();
    expect(calls.length).toBe(first);
    wrapper.unmount();
  });

  test("换数据（引用变化）→ 重测", () => {
    const { restore, calls } = stubProbeWidth();
    cleanup.push(restore);
    const container = makeContainer({ a: ["xxx"] });
    const columns: Column[] = [{ key: "a", title: "A", width: "auto" }];
    const options: HarnessOptions = {
      container,
      columns,
      available: 0,
      dataRef: { id: 1 },
    };
    const { ctx, wrapper } = mountHarness(options);

    ctx.scheduleMeasure();
    const first = calls.length;
    options.dataRef = { id: 2 };
    ctx.scheduleMeasure();
    expect(calls.length).toBeGreaterThan(first);
    wrapper.unmount();
  });

  test("可用宽变化（容器 resize）→ 重测并重新均分", () => {
    const { restore } = stubProbeWidth();
    cleanup.push(restore);
    const container = makeContainer({ a: ["xxx"] });
    const columns: Column[] = [{ key: "a", title: "A", width: "auto" }];
    const options: HarnessOptions = { container, columns, available: 100 };
    const { ctx, wrapper } = mountHarness(options);

    ctx.scheduleMeasure();
    expect(ctx.autoWidths.value.get("a")).toBe(100);
    options.available = 250;
    ctx.scheduleMeasure();
    expect(ctx.autoWidths.value.get("a")).toBe(250);
    wrapper.unmount();
  });

  test("关闭（非虚拟模式）→ 清空结果，调用方回落 CSS 的 `auto`", () => {
    const { restore } = stubProbeWidth();
    cleanup.push(restore);
    const container = makeContainer({ a: ["xxx"] });
    const columns: Column[] = [{ key: "a", title: "A", width: "auto" }];
    const options: HarnessOptions = { container, columns, available: 100, enabled: true };
    const { ctx, wrapper } = mountHarness(options);

    ctx.scheduleMeasure();
    expect(ctx.autoWidths.value.size).toBe(1);
    options.enabled = false;
    ctx.scheduleMeasure();
    expect(ctx.autoWidths.value.size).toBe(0);
    wrapper.unmount();
  });

  test("**还没有任何单元格时不计账**（首帧数据未到 → 数据到位后必须还能测）", () => {
    const { restore } = stubProbeWidth();
    cleanup.push(restore);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const columns: Column[] = [{ key: "a", title: "A", width: "auto" }];
    const { ctx, wrapper } = mountHarness({ container, columns, available: 0 });

    ctx.scheduleMeasure();
    expect(ctx.autoWidths.value.size).toBe(0);
    // 数据到位、单元格出现
    const cell = document.createElement("div");
    cell.setAttribute("data-col-key", "a");
    cell.textContent = "xxx";
    container.appendChild(cell);
    ctx.scheduleMeasure();
    expect(ctx.autoWidths.value.get("a")).toBe(30);
    wrapper.unmount();
  });

  test("没有 auto 列 → 空 Map（普通列零开销）", () => {
    const { restore } = stubProbeWidth();
    cleanup.push(restore);
    const container = makeContainer({ a: ["xxx"] });
    const columns: Column[] = [{ key: "a", title: "A", width: 100 }];
    const { ctx, wrapper } = mountHarness({ container, columns, available: 100 });

    ctx.scheduleMeasure();
    expect(ctx.autoWidths.value.size).toBe(0);
    wrapper.unmount();
  });

  test("卸载 → 测量容器从 body 移除（不泄漏 DOM）", () => {
    const { restore } = stubProbeWidth();
    cleanup.push(restore);
    const container = makeContainer({ a: ["xxx"] });
    const columns: Column[] = [{ key: "a", title: "A", width: "auto" }];
    const { ctx, wrapper } = mountHarness({ container, columns, available: 0 });

    ctx.scheduleMeasure();
    // ⚠️ 断言**本实例**那个探针节点，而不是 `document.querySelector`：
    // 同文件里前一条用例若在 unmount 之前失败，它泄漏的探针会被查到 → 假红。
    const probe = document.querySelector("[data-yd-auto-width-probe]");
    expect(probe).not.toBeNull();
    expect(probe!.isConnected).toBe(true);
    wrapper.unmount();
    expect(probe!.isConnected).toBe(false);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// 3. 端到端：真实 YdTable
// ══════════════════════════════════════════════════════════════════════════

const E2E_CONTAINER_WIDTH = 400;

/**
 * 桩：容器宽 + 测量宽。
 *
 * ⚠️ `clientWidth` 也要桩 —— jsdom 恒为 0，不桩的话「可用宽」永远是 0，
 * 均分分支**一条都跑不到**（而「只实测」的断言照样绿 → 假绿）。
 */
function stubE2e() {
  const rect = stubProbeWidth();
  const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get(this: HTMLElement) {
      return this.classList?.contains("yd-table__wrapper") ? E2E_CONTAINER_WIDTH : 0;
    },
  });
  return () => {
    rect.restore();
    if (originalClientWidth) {
      Object.defineProperty(HTMLElement.prototype, "clientWidth", originalClientWidth);
    } else {
      delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
    }
  };
}

const E2E_DATA = [
  { name: "张三", age: 20 },
  { name: "李四四", age: 31 },
];

async function mountE2E(columns: Column[], data = E2E_DATA, props: Record<string, unknown> = {}) {
  const wrapper = mount(YdTable, {
    props: {
      columns,
      data,
      virtualScroll: true,
      height: 300,
      rowHeight: 40,
      overscan: 5,
      ...props,
    },
  });
  mounted.push(wrapper);
  await nextTick();
  await nextTick();
  await nextTick();
  return wrapper;
}

type Wrapper = ReturnType<typeof mount>;
/** 某个 key 的表头 th / 数据 td 的行内 style */
const headerStyle = (wrapper: Wrapper, key: string) =>
  wrapper.find(`.yd-table__virtual-header [data-col-key="${key}"]`).attributes("style") ?? "";
const bodyStyle = (wrapper: Wrapper, key: string) =>
  wrapper.find(`.yd-table__virtual-container [data-col-key="${key}"]`).attributes("style") ?? "";

/**
 * 从行内 style 串里**按属性名精确取一个值**。
 *
 * ⚠️ 不能写成 `style.toContain("width: 40px")` —— 字符串包含匹配会被
 * **`max-width: 40px` / `min-width: 40px`** 命中（实测：证伪「关掉 auto 实测」时
 * 该断言照样绿 → 假绿）。必须按 `;` 切分后比对**属性名全等**。
 */
function inlineProp(style: string, prop: string): string | undefined {
  for (const declaration of style.split(";")) {
    const index = declaration.indexOf(":");
    if (index < 0) continue;
    if (declaration.slice(0, index).trim() === prop) return declaration.slice(index + 1).trim();
  }
  return undefined;
}

describe("YdTable 列宽 auto — 端到端（虚拟模式）", () => {
  let restore: (() => void) | null = null;
  afterEach(() => {
    for (const wrapper of mounted) {
      try {
        wrapper.unmount();
      } catch {
        /* 用例内已卸载 */
      }
    }
    mounted = [];
    restore?.();
    restore = null;
    vi.restoreAllMocks();
  });

  test("auto 列拿到实测宽度，并**均分**剩余空间撑满容器", async () => {
    restore = stubE2e();
    const wrapper = await mountE2E([
      { key: "name", title: "姓名", width: "auto" },
      { key: "age", title: "年龄", width: 100 },
    ]);
    // 实测 = max(表头 2 字, 单元格 2/3 字) × 10 = 30
    // 可用宽 = 400 − 100 = 300 → 30 + 270 = 300
    expect(inlineProp(headerStyle(wrapper, "name"), "width")).toBe("300px");
    expect(inlineProp(bodyStyle(wrapper, "name"), "width")).toBe("300px");
    // 定宽列不受影响
    expect(inlineProp(headerStyle(wrapper, "age"), "width")).toBe("100px");
    expect(inlineProp(bodyStyle(wrapper, "age"), "width")).toBe("100px");
    wrapper.unmount();
  });

  test("auto 列**跨行同宽**，且是实测像素值（不是 CSS 的 auto）", async () => {
    restore = stubE2e();
    const wrapper = await mountE2E([
      { key: "name", title: "姓名", width: "auto" },
      { key: "age", title: "年龄", width: 100 },
    ]);
    const cells = wrapper.findAll('.yd-table__virtual-container [data-col-key="name"]');
    expect(cells.length).toBeGreaterThan(1);
    const widths = cells.map((cell) => inlineProp(cell.attributes("style") ?? "", "width"));
    // ⚠️ 只断言「各行相同」是不够的：关掉 auto 实测后所有行同样是 `auto`（照样绿）。
    //    必须同时钉住「它确实是个像素值」。
    expect(new Set(widths).size).toBe(1);
    expect(widths[0]).toMatch(/^\d+(\.\d+)?px$/);
    wrapper.unmount();
  });

  test("对照组：**没有 auto 列** → 宽度完全不变（零回归）", async () => {
    restore = stubE2e();
    const wrapper = await mountE2E([
      { key: "name", title: "姓名", width: 120 },
      { key: "age", title: "年龄", width: 100 },
    ]);
    expect(inlineProp(headerStyle(wrapper, "name"), "width")).toBe("120px");
    expect(inlineProp(headerStyle(wrapper, "age"), "width")).toBe("100px");
    wrapper.unmount();
  });

  test("对照组：**非虚拟模式**的 `auto` 原样交给浏览器（不写像素）", async () => {
    restore = stubE2e();
    const wrapper = await mountE2E(
      [
        { key: "name", title: "姓名", width: "auto" },
        { key: "age", title: "年龄", width: 100 },
      ],
      E2E_DATA,
      { virtualScroll: false },
    );
    const th = wrapper.find('.yd-table__th[data-col-key="name"]').attributes("style") ?? "";
    expect(inlineProp(th, "width")).toBe("auto");
    wrapper.unmount();
  });

  test("`maxWidth` 钳制生效（实测被压回上限）", async () => {
    restore = stubE2e();
    const wrapper = await mountE2E([
      { key: "name", title: "姓名", width: "auto", maxWidth: 40 },
      { key: "age", title: "年龄", width: 100 },
    ]);
    expect(inlineProp(headerStyle(wrapper, "name"), "width")).toBe("40px");
    wrapper.unmount();
  });

  test("`minWidth` 抬高（内容比下界窄时按上界）", async () => {
    restore = stubE2e();
    const wrapper = await mountE2E([
      { key: "name", title: "A", width: "auto", minWidth: 150 },
      { key: "age", title: "年龄", width: 100 },
    ]);
    // 实测 10，下界 150，可用 300 → 150 + 150 = 300
    expect(inlineProp(headerStyle(wrapper, "name"), "width")).toBe("300px");
    wrapper.unmount();
  });
});
