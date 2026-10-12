/**
 * 横向虚拟滚动（`virtualXConfig`）测试。
 *
 * 三层：
 * 1. `computeVirtualXSlice` 纯函数 —— 切片范围 / 占位列 / **总宽守恒** / overscan / 固定列；
 * 2. `useTableVirtualX` 组合函数 —— `enabled` 三态、容器宽度未知时的安全降级；
 * 3. `YdTable` 端到端 —— 表头与表体渲染**同一份**切片、占位列落在正确位置、滚动后换列。
 */
import { describe, test, expect, afterEach, vi } from "vite-plus/test";
import { defineComponent, h, nextTick, reactive } from "vue";
import { mount } from "@vue/test-utils";
import {
  computeVirtualXSlice,
  isVirtualXSpacer,
  useTableVirtualX,
  VX_SPACER_LEFT_KEY,
  VX_SPACER_RIGHT_KEY,
} from "../src/composables/use-table-virtual-x";
import type { Column } from "../src/components/data-display/table/types";
import YdTable from "../src/components/data-display/table/table.vue";

// ---------------------------------------------------------------------------
// 工具
// ---------------------------------------------------------------------------

/** n 个等宽列 */
function cols(n: number, width = 100, prefix = "c"): Column[] {
  return Array.from({ length: n }, (_, i) => ({
    key: `${prefix}${i}`,
    title: `${prefix}${i}`.toUpperCase(),
    width,
  }));
}

const W = (col: Column) => Number(col.width);

/** 真实列（滤掉占位列）的 key 序列 */
const realKeys = (slice: ReturnType<typeof computeVirtualXSlice>) =>
  slice.columns.filter((c) => !isVirtualXSpacer(c)).map((c) => c.key);

/** 「占位列 + 真实列」的总宽（= 全量渲染的总宽，守恒判据） */
const totalWidthOf = (slice: ReturnType<typeof computeVirtualXSlice>) =>
  slice.columns.reduce((sum, c) => sum + W(c), 0);

// ---------------------------------------------------------------------------
// 1. 纯函数
// ---------------------------------------------------------------------------

describe("computeVirtualXSlice — 切片范围", () => {
  test("可视区覆盖全部列 → 原样返回（数组引用不变、零占位）", () => {
    const list = cols(10);
    const slice = computeVirtualXSlice(list, W, 0, 1000, 0, 0);
    expect(slice.columns).toBe(list);
    expect(slice.leftSpacer).toBe(0);
    expect(slice.rightSpacer).toBe(0);
  });

  test("可视区只盖住前 5 列 → 右侧插入占位列", () => {
    const slice = computeVirtualXSlice(cols(10), W, 0, 500, 0, 0);
    expect(realKeys(slice)).toEqual(["c0", "c1", "c2", "c3", "c4"]);
    expect(slice.leftSpacer).toBe(0);
    expect(slice.rightSpacer).toBe(500);
    // 占位列在真实列之后，宽度 = 被折叠掉的列宽之和
    const spacer = slice.columns[slice.columns.length - 1]!;
    expect(spacer.key).toBe(VX_SPACER_RIGHT_KEY);
    expect(isVirtualXSpacer(spacer)).toBe(true);
    expect(W(spacer)).toBe(500);
  });

  test("滚动到中部 → 两侧都有占位列", () => {
    const slice = computeVirtualXSlice(cols(10), W, 300, 400, 0, 0);
    expect(realKeys(slice)).toEqual(["c3", "c4", "c5", "c6"]);
    expect(slice.leftSpacer).toBe(300);
    expect(slice.rightSpacer).toBe(300);
    expect(slice.columns[0]!.key).toBe(VX_SPACER_LEFT_KEY);
    expect(slice.columns[slice.columns.length - 1]!.key).toBe(VX_SPACER_RIGHT_KEY);
  });

  test("overscan 向两侧各多留 N 列", () => {
    const noPad = computeVirtualXSlice(cols(10), W, 300, 400, 0, 0);
    const pad1 = computeVirtualXSlice(cols(10), W, 300, 400, 0, 1);
    expect(realKeys(pad1)).toEqual(["c2", "c3", "c4", "c5", "c6", "c7"]);
    expect(realKeys(noPad).length + 2).toBe(realKeys(pad1).length);
    // 占位随之变小，但总宽不变
    expect(pad1.leftSpacer).toBe(200);
    expect(pad1.rightSpacer).toBe(200);
  });

  test("可视区宽度为 0 也不渲染空白：至少保留 1 列", () => {
    const slice = computeVirtualXSlice(cols(10), W, 0, 0, 0, 0);
    expect(realKeys(slice).length).toBeGreaterThanOrEqual(1);
  });

  test("没有可滚动列（全是固定列）→ 原样返回", () => {
    const list: Column[] = [
      { key: "l", title: "L", width: 100, fixed: "left" },
      { key: "r", title: "R", width: 100, fixed: "right" },
    ];
    const slice = computeVirtualXSlice(list, W, 0, 50, 0, 0);
    expect(slice.columns).toBe(list);
    expect(slice.leftSpacer).toBe(0);
    expect(slice.rightSpacer).toBe(0);
  });

  test("空列清单不抛错", () => {
    const slice = computeVirtualXSlice([], W, 0, 100, 0, 0);
    expect(slice.columns).toEqual([]);
    expect(slice.leftSpacer).toBe(0);
    expect(slice.rightSpacer).toBe(0);
  });

  test("占位列的身份只认本模块造的对象（同 key 的用户列不算占位）", () => {
    const fake: Column = { key: VX_SPACER_LEFT_KEY, title: "x", width: 10 };
    expect(isVirtualXSpacer(fake)).toBe(false);
    const slice = computeVirtualXSlice(cols(10), W, 300, 400, 0, 0);
    expect(slice.columns.some((c) => isVirtualXSpacer(c))).toBe(true);
  });
});

describe("computeVirtualXSlice — 固定列始终渲染", () => {
  const fixedList: Column[] = [
    { key: "L", title: "L", width: 100, fixed: "left" },
    ...cols(5, 100, "m"),
    { key: "R", title: "R", width: 100, fixed: "right" },
  ];

  test("固定列不被切片，只折叠中间段", () => {
    // 中间段 500px；固定列各 100 → 可视中间区 = 300 - 200 = 100px → 只容得下 m0
    const slice = computeVirtualXSlice(fixedList, W, 0, 300, 0, 0);
    expect(realKeys(slice)).toEqual(["L", "m0", "R"]);
    expect(slice.leftSpacer).toBe(0);
    expect(slice.rightSpacer).toBe(500 - 100);
  });

  test("滚动后左侧出现占位列（固定列宽在左界里相消，不出现在公式中）", () => {
    // 中间段 500；可视中间区 = 400 - 200 = 200px；scrollLeft 100 → m1 / m2
    const slice = computeVirtualXSlice(fixedList, W, 100, 400, 0, 0);
    expect(realKeys(slice)).toEqual(["L", "m1", "m2", "R"]);
    expect(slice.leftSpacer).toBe(100);
    expect(slice.rightSpacer).toBe(500 - 300);
    // 占位列夹在固定左列与 m1 之间；右占位列夹在 m2 与固定右列之间
    expect(slice.columns.map((c) => c.key)).toEqual([
      "L",
      VX_SPACER_LEFT_KEY,
      "m1",
      "m2",
      VX_SPACER_RIGHT_KEY,
      "R",
    ]);
  });

  test("前置特殊列把非固定列顶在右侧 → 左界保持 0", () => {
    const leading = 110; // 例如 seq(60) + checkbox(50)
    // 若左界错算成 `scrollLeft + 固定左宽`，这里会跳过 m0 → 左侧留白
    const slice = computeVirtualXSlice(fixedList, W, 0, 400, leading, 0);
    expect(realKeys(slice)).toEqual(["L", "m0", "m1", "R"]);
    expect(slice.leftSpacer).toBe(0);
  });
});

describe("computeVirtualXSlice — 总宽守恒（占位列必须补回被折叠的列宽）", () => {
  const list = cols(12, 100);

  test("任意滚动位置下，渲染出的总宽恒等于全量宽度", () => {
    const total = 1200;
    for (let scrollLeft = 0; scrollLeft <= total; scrollLeft += 137) {
      for (const overscan of [0, 1, 3]) {
        const slice = computeVirtualXSlice(list, W, scrollLeft, 400, 0, overscan);
        expect(totalWidthOf(slice)).toBe(total);
      }
    }
  });

  test("固定列场景同样守恒", () => {
    const fixedList: Column[] = [
      { key: "L", title: "L", width: 100, fixed: "left" },
      ...cols(8, 100, "m"),
      { key: "R", title: "R", width: 100, fixed: "right" },
    ];
    const total = 1000;
    for (let scrollLeft = 0; scrollLeft <= 800; scrollLeft += 91) {
      const slice = computeVirtualXSlice(fixedList, W, scrollLeft, 400, 0, 1);
      expect(totalWidthOf(slice)).toBe(total);
    }
  });

  test("占位列宽度 = 左右占位量（不是额外的宽度）", () => {
    const slice = computeVirtualXSlice(list, W, 300, 400, 0, 0);
    const spacers = slice.columns.filter((c) => isVirtualXSpacer(c));
    expect(spacers.map((c) => W(c))).toEqual([slice.leftSpacer, slice.rightSpacer]);
  });
});

// ---------------------------------------------------------------------------
// 2. 组合函数
// ---------------------------------------------------------------------------

function setupVirtualX(
  overrides: Partial<{
    columns: Column[];
    virtualScroll: boolean;
    containerWidth: number;
    scrollLeft: number;
    config: { enabled?: boolean; threshold?: number; overscan?: number } | undefined;
    leadingOffset: number;
  }> = {},
) {
  // ⚠️ 必须 `reactive`：getter 读的是这里的字段，普通对象属性变更**不被追踪** →
  //    组合函数的 computed 不会重算（测试会「改了没反应」）。
  const state = reactive({
    columns: overrides.columns ?? cols(30),
    virtualScroll: overrides.virtualScroll ?? true,
    containerWidth: overrides.containerWidth ?? 400,
    scrollLeft: overrides.scrollLeft ?? 0,
    config: overrides.config,
    leadingOffset: overrides.leadingOffset ?? 0,
  });
  const slot = {} as Record<string, unknown>;
  const Comp = defineComponent({
    setup() {
      const api = useTableVirtualX({
        getColumns: () => state.columns,
        getWidth: W,
        getScrollLeft: () => state.scrollLeft,
        getContainerWidth: () => state.containerWidth,
        getVirtualScroll: () => state.virtualScroll,
        getConfig: () => state.config,
        getLeadingOffset: () => state.leadingOffset,
      });
      slot.api = api;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  return { wrapper, state, api: slot.api as ReturnType<typeof useTableVirtualX> };
}

describe("useTableVirtualX — enabled 三态", () => {
  test("默认：虚拟滚动开 + 列数 > 20 → 启用", () => {
    const { wrapper, api } = setupVirtualX({ columns: cols(21) });
    expect(api.enabled.value).toBe(true);
    wrapper.unmount();
  });

  test("默认：列数 = 20（未超阈值）→ 不启用", () => {
    const { wrapper, api } = setupVirtualX({ columns: cols(20) });
    expect(api.enabled.value).toBe(false);
    wrapper.unmount();
  });

  test("enabled: false 强制关闭（列数很多也关）", () => {
    const { wrapper, api } = setupVirtualX({ columns: cols(100), config: { enabled: false } });
    expect(api.enabled.value).toBe(false);
    wrapper.unmount();
  });

  test("enabled: true 强制开启（列数很少也开）", () => {
    const { wrapper, api } = setupVirtualX({ columns: cols(3), config: { enabled: true } });
    expect(api.enabled.value).toBe(true);
    wrapper.unmount();
  });

  test("threshold 自定义", () => {
    const { wrapper, api } = setupVirtualX({ columns: cols(6), config: { threshold: 5 } });
    expect(api.enabled.value).toBe(true);
    wrapper.unmount();
  });

  test("虚拟滚动未开 → 不启用（普通表格模式不虚拟化）", () => {
    const { wrapper, api } = setupVirtualX({
      columns: cols(100),
      virtualScroll: false,
      config: { enabled: true },
    });
    expect(api.enabled.value).toBe(false);
    wrapper.unmount();
  });
});

describe("useTableVirtualX — 切片与降级", () => {
  test("启用后按可视区切片并给出占位列", () => {
    const { wrapper, api } = setupVirtualX({ columns: cols(30), containerWidth: 400 });
    expect(api.enabled.value).toBe(true);
    expect(api.columns.value.filter((c) => !isVirtualXSpacer(c)).map((c) => c.key)).toEqual([
      "c0",
      "c1",
      "c2",
      "c3",
      "c4",
    ]);
    expect(api.leftSpacer.value).toBe(0);
    expect(api.rightSpacer.value).toBe(2500);
    wrapper.unmount();
  });

  test("容器宽度未知（首帧 / SSR）→ 渲染全量、零占位（安全降级）", () => {
    const source = cols(30);
    const { wrapper, api } = setupVirtualX({ columns: source, containerWidth: 0 });
    expect(api.enabled.value).toBe(true); // 配置层仍「启用」
    expect(api.columns.value).toHaveLength(30); // 但渲染不切片
    expect(api.columns.value.some((c) => isVirtualXSpacer(c))).toBe(false);
    expect(api.leftSpacer.value).toBe(0);
    expect(api.rightSpacer.value).toBe(0);
    wrapper.unmount();
  });

  test("容器宽度变化后切片跟随更新（响应式）", async () => {
    const { wrapper, api, state } = setupVirtualX({ columns: cols(30), containerWidth: 400 });
    const realCount = () => api.columns.value.filter((c) => !isVirtualXSpacer(c)).length;
    expect(realCount()).toBe(5);
    state.containerWidth = 1000;
    await nextTick();
    expect(realCount()).toBe(11); // ceil(1000/100) + overscan 1
    wrapper.unmount();
  });

  test("滚动后换列（占位列从左移到右侧）", async () => {
    const { wrapper, api, state } = setupVirtualX({ columns: cols(30), containerWidth: 400 });
    expect(api.columns.value[0]!.key).toBe("c0");
    state.scrollLeft = 2000;
    await nextTick();
    expect(api.columns.value[0]!.key).toBe(VX_SPACER_LEFT_KEY);
    expect(api.leftSpacer.value).toBe(1900);
    wrapper.unmount();
  });
});

// ---------------------------------------------------------------------------
// 3. 端到端
// ---------------------------------------------------------------------------

const E2E_COLUMNS: Column[] = cols(30, 100);

/** 只把 `clientWidth` 打桩成固定值（`scrollContainer` 挂载时会被读一次） */
function stubClientWidth(value: number) {
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");
  Object.defineProperty(HTMLElement.prototype, "clientWidth", {
    configurable: true,
    get: () => value,
  });
  return () => {
    if (original) Object.defineProperty(HTMLElement.prototype, "clientWidth", original);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
  };
}

/**
 * 挂载并等待尺寸镜像就绪。
 *
 * ⚠️ `containerWidth` 由 `watch(scrollContainer, …, { immediate: true })` 在
 * **容器 ref 赋值后的下一个 tick** 才同步 —— 挂载完立刻断言会读到 0（不切片）。
 */
async function mountE2E(props: Record<string, unknown> = {}, columns: Column[] = E2E_COLUMNS) {
  const row: Record<string, unknown> = {};
  for (const c of columns) row[c.key] = c.key.toUpperCase();
  const wrapper = mount(YdTable, {
    props: {
      columns,
      data: [row],
      virtualScroll: true,
      height: 300,
      rowHeight: 40,
      ...props,
    },
  });
  await nextTick();
  await nextTick();
  return wrapper;
}

type Wrapper = ReturnType<typeof mount>;
const headerCells = (wrapper: Wrapper) =>
  wrapper.findAll(".yd-table__virtual-header .yd-table__th");
const rowCells = (wrapper: Wrapper) =>
  wrapper.find(".yd-table__virtual-container .yd-table__tr").findAll(".yd-table__td");
/** 真实列标题（滤掉占位列） */
const headerTitles = (wrapper: Wrapper) =>
  headerCells(wrapper)
    .filter((c) => !c.classes().includes("yd-table__th--vx-spacer"))
    .map((c) => c.text());
/** 表体首行真实单元格文本（滤掉占位列） */
const firstRowTexts = (wrapper: Wrapper) =>
  rowCells(wrapper)
    .filter((c) => !c.classes().includes("yd-table__td--vx-spacer"))
    .map((c) => c.text());

describe("YdTable 横向虚拟滚动 — 端到端", () => {
  let restore: (() => void) | null = null;
  afterEach(() => {
    restore?.();
    restore = null;
    vi.restoreAllMocks();
  });

  test("对照组：enabled: false → 全量渲染、零占位列", async () => {
    restore = stubClientWidth(400);
    const wrapper = await mountE2E({ virtualXConfig: { enabled: false } });
    expect(headerCells(wrapper).length).toBe(30);
    expect(rowCells(wrapper).length).toBe(30);
    expect(wrapper.findAll(".yd-table__th--vx-spacer").length).toBe(0);
    expect(wrapper.findAll(".yd-table__td--vx-spacer").length).toBe(0);
    wrapper.unmount();
  });

  test("对照组：列数未超阈值（10 列）→ 不启用（全量渲染）", async () => {
    restore = stubClientWidth(400);
    const wrapper = await mountE2E({}, cols(10));
    expect(headerCells(wrapper).length).toBe(10);
    wrapper.unmount();
  });

  test("默认（不传 config）：列数 > 20 且虚拟滚动开启 → 自动启用", async () => {
    restore = stubClientWidth(400);
    const wrapper = await mountE2E();
    // 30 列 × 100px，容器 400px，overscan 1 → 5 个真实列 + 1 个右占位列
    expect(headerTitles(wrapper).length).toBe(5);
    expect(wrapper.findAll(".yd-table__th--vx-spacer").length).toBe(1);
    wrapper.unmount();
  });

  test("启用后：表头与表体渲染**同一份**切片，右占位列宽度 = 折叠掉的列宽", async () => {
    restore = stubClientWidth(400);
    const wrapper = await mountE2E({ virtualXConfig: { enabled: true } });
    const titles = headerTitles(wrapper);
    expect(titles).toEqual(["C0", "C1", "C2", "C3", "C4"]);
    // ⚠️ 核心不变式：表头与表体是同一份切片（错列会让整表错位）
    expect(firstRowTexts(wrapper)).toEqual(titles);

    const headerSpacer = wrapper.find(".yd-table__th--vx-spacer");
    const bodySpacer = wrapper.find(".yd-table__td--vx-spacer");
    expect(headerSpacer.exists()).toBe(true);
    expect(bodySpacer.exists()).toBe(true);
    // 2500 = 3000 − 500，占位列是**真实元素**（宽度计入滚动溢出，滚动条长度不变）
    expect(headerSpacer.attributes("style") ?? "").toContain("width: 2500px");
    expect(bodySpacer.attributes("style") ?? "").toContain("width: 2500px");
    // 占位列必须紧跟在最后一个真实列之后（否则列位置会错）
    expect(headerCells(wrapper).at(-1)!.classes()).toContain("yd-table__th--vx-spacer");
    wrapper.unmount();
  });

  test("横向滚动后换列：左侧出现占位列，首列不再是第一列", async () => {
    restore = stubClientWidth(400);
    // rAF 同步执行，便于断言
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    const wrapper = await mountE2E({ virtualXConfig: { enabled: true } });
    expect(headerTitles(wrapper)[0]).toBe("C0");

    const wrapperEl = wrapper.find(".yd-table__wrapper").element as HTMLElement;
    Object.defineProperty(wrapperEl, "scrollLeft", { value: 2000, configurable: true });
    await wrapper.find(".yd-table__wrapper").trigger("scroll");
    await nextTick();

    const titles = headerTitles(wrapper);
    expect(titles[0]).toBe("C19");
    expect(firstRowTexts(wrapper)).toEqual(titles);
    const firstHeaderCell = headerCells(wrapper)[0]!;
    expect(firstHeaderCell.classes()).toContain("yd-table__th--vx-spacer");
    expect(firstHeaderCell.attributes("style") ?? "").toContain("width: 1900px");
    wrapper.unmount();
  });

  test("固定列始终渲染（不参与切片）", async () => {
    restore = stubClientWidth(400);
    const fixedCols: Column[] = [
      { key: "L", title: "L", width: 100, fixed: "left" },
      ...cols(28, 100, "m"),
      { key: "R", title: "R", width: 100, fixed: "right" },
    ];
    const wrapper = await mountE2E({ virtualXConfig: { enabled: true } }, fixedCols);
    const titles = headerTitles(wrapper);
    expect(titles[0]).toBe("L");
    expect(titles.at(-1)).toBe("R");
    expect(titles.length).toBeLessThan(30);
    expect(firstRowTexts(wrapper)).toEqual(titles);
    wrapper.unmount();
  });

  test("未开虚拟滚动时 virtualXConfig 不生效（普通表格模式）", async () => {
    restore = stubClientWidth(400);
    const wrapper = await mountE2E({ virtualScroll: false, virtualXConfig: { enabled: true } });
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(false);
    expect(wrapper.findAll("tbody .yd-table__tr").length).toBe(1);
    expect(wrapper.findAll("tbody .yd-table__tr").at(0)!.findAll(".yd-table__td").length).toBe(30);
    wrapper.unmount();
  });
});
