/**
 * 变高行（`autoRowHeight`）测试。
 *
 * 三层：
 * 1. **纯函数**（`table-row-height.ts`）—— 前缀和与二分查找的语义；
 * 2. **composable**（`useTableVirtual` 第 9 个参数）—— 实测缓存、失效、二分区间、滚动锚定；
 * 3. **端到端**（真实 `YdTable`）—— 行元素实测 → 偏移表 → 行 `top` 的完整链路。
 *
 * ⚠️ 本文件的核心不变式是「**非自适应模式逐像素不变**」：自适应断言都要配对照组
 * （`autoRowHeight: false`）在同一套夹具下的旧行为，否则「变高行生效了」与
 * 「把固定行高改坏了」区分不开。
 *
 * ⚠️ 两个夹具层面的坑（都踩过）：
 * - `table.vue` 是 **default export**，写 `import { YdTable }` 会拿到 `undefined`，
 *   VTU 报的却是 `TypeError: Invalid value used as weak map key`（完全指不到病根）；
 * - `scrollContainer` 的赋值触发的是**异步 watcher** → 容器尺寸要 `await nextTick()` 才读得到，
 *   否则 `clientHeight` 恒为 0、`visibleCount` 静默回落到 400 的兜底值（断言照样"通过"，但是假绿）。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { defineComponent, h, nextTick, reactive } from "vue";
import { mount } from "@vue/test-utils";
import { useTableVirtual } from "../src/composables/use-table-virtual";
import { buildRowOffsets, findRowAtOffset } from "../src/composables/table-row-height";
import YdTable from "../src/components/data-display/table/table.vue";
import type { Column } from "../src/components/data-display/table/types";

afterEach(() => {
  vi.restoreAllMocks();
});

// ══════════════════════════════════════════════════════════════════════════
// 1. 纯函数
// ══════════════════════════════════════════════════════════════════════════

describe("buildRowOffsets — 行位置前缀和", () => {
  test("空列表 → 只有哨兵 [0]", () => {
    expect(buildRowOffsets(new Map(), 0, 40)).toEqual([0]);
  });

  test("全部未实测 → 等差数列（等价于固定行高）", () => {
    expect(buildRowOffsets(new Map(), 4, 40)).toEqual([0, 40, 80, 120, 160]);
  });

  test("混合实测 / 未实测", () => {
    const offsets = buildRowOffsets(new Map([[1, 90]]), 4, 40);
    expect(offsets).toEqual([0, 40, 130, 170, 210]);
  });

  test("长度恒为 count + 1，且 offsets[0] === 0", () => {
    for (const count of [0, 1, 7, 33]) {
      const offsets = buildRowOffsets(new Map([[0, 12]]), count, 40);
      expect(offsets).toHaveLength(count + 1);
      expect(offsets[0]).toBe(0);
    }
  });

  test("实测值为 0 / 负数 → 回落，不参与累加（否则偏移表会塌陷）", () => {
    const offsets = buildRowOffsets(
      new Map([
        [0, 0],
        [1, -5],
      ]),
      3,
      40,
    );
    expect(offsets).toEqual([0, 40, 80, 120]);
  });

  test("偏移表单调不减（行高恒 > 0 是二分查找的前提）", () => {
    const offsets = buildRowOffsets(
      new Map([
        [0, 10],
        [2, 300],
        [4, 25],
      ]),
      6,
      40,
    );
    for (let i = 1; i < offsets.length; i++) {
      expect(offsets[i]!).toBeGreaterThanOrEqual(offsets[i - 1]!);
    }
  });
});

describe("findRowAtOffset — 二分查找", () => {
  const OFFSETS = buildRowOffsets(new Map(), 5, 40); // [0,40,80,120,160,200]

  test("offset = 0 → 第 0 行", () => {
    expect(findRowAtOffset(OFFSETS, 0)).toBe(0);
  });

  test("offset 落在行中间 → 该行", () => {
    expect(findRowAtOffset(OFFSETS, 1)).toBe(0);
    expect(findRowAtOffset(OFFSETS, 39)).toBe(0);
    expect(findRowAtOffset(OFFSETS, 41)).toBe(1);
    expect(findRowAtOffset(OFFSETS, 99)).toBe(2);
  });

  test("offset 恰好压在行边界 → 取**下一行**（`offsets[i] <= offset` 的最大 i）", () => {
    expect(findRowAtOffset(OFFSETS, 40)).toBe(1);
    expect(findRowAtOffset(OFFSETS, 160)).toBe(4);
  });

  test("offset 超出总高 → 最后一个下标（= 行数）", () => {
    expect(findRowAtOffset(OFFSETS, 200)).toBe(5);
    expect(findRowAtOffset(OFFSETS, 99999)).toBe(5);
  });

  test("offset 为负 → 0（不返回负下标）", () => {
    expect(findRowAtOffset(OFFSETS, -1)).toBe(0);
    expect(findRowAtOffset(OFFSETS, -99999)).toBe(0);
  });

  test("变高行下也正确（不能只对等差数列成立）", () => {
    const offsets = buildRowOffsets(
      new Map([
        [0, 10],
        [1, 200],
      ]),
      4,
      40,
    ); // [0,10,210,250,290]
    expect(findRowAtOffset(offsets, 0)).toBe(0);
    expect(findRowAtOffset(offsets, 9)).toBe(0);
    expect(findRowAtOffset(offsets, 10)).toBe(1);
    expect(findRowAtOffset(offsets, 209)).toBe(1);
    expect(findRowAtOffset(offsets, 210)).toBe(2);
    expect(findRowAtOffset(offsets, 249)).toBe(2);
  });

  test("存在零高行（偏移量相等）→ 跳过整段零高行，不与之重叠", () => {
    const offsets = buildRowOffsets(new Map([[0, 50]]), 3, 0); // [0,50,50,50]
    expect(findRowAtOffset(offsets, 49)).toBe(0);
    // 50 处有 3 个相等项，应返回最后一个（下标 3）
    expect(findRowAtOffset(offsets, 50)).toBe(3);
  });
});

// ══════════════════════════════════════════════════════════════════════════
// 2. composable
// ══════════════════════════════════════════════════════════════════════════

const ROWS = Array.from({ length: 20 }, (_, i) => ({ key: `r${i}` }));

async function setup(
  overrides: Partial<{
    virtual: boolean;
    rowHeight: number;
    overscan: number;
    rows: Array<Record<string, unknown>>;
    containerHeight: number;
    autoRowHeight: boolean;
  }> = {},
) {
  const emit = vi.fn();
  const slot = {} as Record<string, unknown>;
  // ⚠️ 必须 `reactive`：`rowHeight` / `rows` 会被运行期改写，普通对象上的属性写入
  //    **不会**让依赖它们的 computed 失效（表现为「改了但没反应」）。
  const state = reactive({
    virtual: overrides.virtual ?? true,
    rowHeight: overrides.rowHeight ?? 40,
    overscan: overrides.overscan ?? 1,
    rows: overrides.rows ?? ROWS,
    autoRowHeight: overrides.autoRowHeight ?? false,
  });
  const containerHeight = overrides.containerHeight ?? 400;
  const Comp = defineComponent({
    setup() {
      const api = useTableVirtual(
        () => state.virtual,
        () => state.rowHeight,
        () => state.overscan,
        () => state.rows,
        () => false,
        () => false,
        emit as never,
        undefined,
        () => state.autoRowHeight,
      );
      slot.api = api;
      return () => h("div");
    },
  });
  const wrapper = mount(Comp);
  const el = wrapper.element as HTMLElement;
  Object.defineProperty(el, "clientHeight", { value: containerHeight, configurable: true });
  Object.defineProperty(el, "clientWidth", { value: 600, configurable: true });
  Object.defineProperty(el, "scrollTop", { value: 0, configurable: true, writable: true });
  const api = slot.api as ReturnType<typeof useTableVirtual>;
  api.scrollContainer.value = el;
  // ⚠️ 容器赋值触发的是异步 watcher —— 不等这一拍，`containerHeightRef` 仍是 0，
  //    `visibleCount` 会静默回落到 400 的兜底值。
  await nextTick();
  return { wrapper, api, emit, el, state };
}

describe("useTableVirtual — 变高行：对照组（autoRowHeight: false）", () => {
  test("总高仍是 行数 × rowHeight", async () => {
    const { wrapper, api } = await setup();
    expect(api.autoRowHeight.value).toBe(false);
    expect(api.totalHeight.value).toBe(800); // 20 × 40
    wrapper.unmount();
  });

  test("每行的 __virtualTop / __virtualHeight 就是乘法结果", async () => {
    const { wrapper, api } = await setup();
    const rows = api.visibleRows.value;
    expect(rows[0]!.__virtualTop).toBe(0);
    expect(rows[1]!.__virtualTop).toBe(40);
    expect(rows.every((r) => r.__virtualHeight === 40)).toBe(true);
    wrapper.unmount();
  });

  test("measureRow 在未开启时是**无操作**（不能悄悄改变布局）", async () => {
    const { wrapper, api } = await setup();
    const before = api.totalHeight.value;
    api.measureRow(1, 500);
    expect(api.totalHeight.value).toBe(before);
    expect(api.visibleRows.value[1]!.__virtualHeight).toBe(40);
    wrapper.unmount();
  });

  test("虚拟滚动关闭时 autoRowHeight 恒为 false（该能力无意义）", async () => {
    const { wrapper, api } = await setup({ virtual: false, autoRowHeight: true });
    expect(api.autoRowHeight.value).toBe(false);
    expect(api.startIndex.value).toBe(0);
    expect(api.visibleCount.value).toBe(20);
    wrapper.unmount();
  });
});

describe("useTableVirtual — 变高行：自适应", () => {
  test("开启后总高 = 实测值之和（未实测部分按 rowHeight 估）", async () => {
    const { wrapper, api } = await setup({ autoRowHeight: true });
    expect(api.autoRowHeight.value).toBe(true);
    expect(api.totalHeight.value).toBe(800);
    api.measureRow(0, 100);
    expect(api.totalHeight.value).toBe(860); // 100 + 19 × 40
    api.measureRow(1, 90);
    expect(api.totalHeight.value).toBe(100 + 90 + 18 * 40);
    wrapper.unmount();
  });

  test("实测后**后续行**的 top 整体下移，被改行自身 top 不变", async () => {
    const { wrapper, api } = await setup({ autoRowHeight: true, overscan: 0 });
    expect(api.visibleRows.value[2]!.__virtualTop).toBe(80);
    api.measureRow(0, 100);
    const rows = api.visibleRows.value;
    expect(rows[0]!.__virtualTop).toBe(0);
    expect(rows[0]!.__virtualHeight).toBe(100);
    expect(rows[1]!.__virtualTop).toBe(100);
    expect(rows[2]!.__virtualTop).toBe(140);
    wrapper.unmount();
  });

  test("幂等：同高度重复上报不触发重算（否则会 测量→重算→重渲染 死循环）", async () => {
    const { wrapper, api } = await setup({ autoRowHeight: true });
    api.measureRow(0, 100);
    const rows = api.visibleRows.value;
    api.measureRow(0, 100); // 再来一次
    api.measureRow(0, 100.2); // 亚像素抖动，仍在容差内
    expect(api.visibleRows.value).toBe(rows); // 同一引用 = 没有重算
    expect(api.totalHeight.value).toBe(860);
    wrapper.unmount();
  });

  test("忽略非法输入：0 / 负数 / 越界下标", async () => {
    const { wrapper, api } = await setup({ autoRowHeight: true });
    const before = api.totalHeight.value;
    api.measureRow(0, 0);
    api.measureRow(0, -10);
    api.measureRow(-1, 999);
    api.measureRow(999, 999);
    expect(api.totalHeight.value).toBe(before);
    wrapper.unmount();
  });

  test("startIndex / visibleCount 由二分求出（不再是除法）", async () => {
    const { wrapper, api, el } = await setup({
      autoRowHeight: true,
      overscan: 0,
      containerHeight: 100,
    });
    // 行 0 变高到 500：视口 [0,100) 仍只覆盖行 0
    api.measureRow(0, 500);
    expect(api.startIndex.value).toBe(0);
    expect(api.visibleCount.value).toBe(1);
    // 滚到 500 → 落在行 1（行 1 起点 500）
    el.scrollTop = 500;
    api.scrollTop.value = 500;
    expect(api.startIndex.value).toBe(1);
    expect(api.visibleRows.value[0]!.__virtualIndex).toBe(1);
    wrapper.unmount();
  });

  test("overscan 在二分区间上照常外扩", async () => {
    const { wrapper, api, el } = await setup({
      autoRowHeight: true,
      overscan: 2,
      containerHeight: 100,
    });
    el.scrollTop = 400; // 行 10 起点
    api.scrollTop.value = 400;
    // 视口 [400,500) 覆盖行 10..12，外扩 2 → 行 8..14（7 行）
    expect(api.startIndex.value).toBe(8);
    expect(api.visibleCount.value).toBe(7);
    wrapper.unmount();
  });

  test("getRowOffset：自适应下取前缀和，非自适应下退化为乘法", async () => {
    const fixed = await setup();
    expect(fixed.api.getRowOffset(3)).toBe(120);
    fixed.wrapper.unmount();

    const adaptive = await setup({ autoRowHeight: true });
    adaptive.api.measureRow(0, 100);
    expect(adaptive.api.getRowOffset(0)).toBe(0);
    expect(adaptive.api.getRowOffset(1)).toBe(100);
    expect(adaptive.api.getRowOffset(2)).toBe(140);
    // 越界钳到总数（用于「滚到底」）
    expect(adaptive.api.getRowOffset(999)).toBe(860);
    expect(adaptive.api.getRowOffset(-5)).toBe(0);
    adaptive.wrapper.unmount();
  });

  test("换数据（引用变化）→ 实测缓存作废（排序后不能沿用旧行高）", async () => {
    const { wrapper, api, state } = await setup({ autoRowHeight: true });
    api.measureRow(0, 200);
    expect(api.totalHeight.value).toBe(200 + 19 * 40);
    // 换一份数据引用（模拟排序 / 筛选 / 翻页）
    state.rows = ROWS.map((r) => ({ ...r }));
    await nextTick();
    expect(api.totalHeight.value).toBe(800);
    wrapper.unmount();
  });

  test("rowHeight 变化 → 未实测部分跟着变，已实测部分保持", async () => {
    const { wrapper, api, state } = await setup({ autoRowHeight: true });
    api.measureRow(0, 100);
    expect(api.totalHeight.value).toBe(100 + 19 * 40);
    state.rowHeight = 50;
    await nextTick();
    expect(api.totalHeight.value).toBe(100 + 19 * 50);
    wrapper.unmount();
  });

  test("滚动锚定：测量发生在视口上方时，scrollTop 被补正使视口内容不动", async () => {
    const { wrapper, api, el } = await setup({
      autoRowHeight: true,
      overscan: 0,
      containerHeight: 80,
    });
    // 滚到行 10（top = 400），此时行 10 在视口顶部
    el.scrollTop = 400;
    api.scrollTop.value = 400;
    // 测量「视口上方」的行 0：把它变高 140 → 行 10 的 top 由 400 变 500
    api.measureRow(0, 140);
    // 锚定后 scrollTop 必须补到 500，行 10 仍在视口顶部
    expect(el.scrollTop).toBe(500);
    expect(api.scrollTop.value).toBe(500);
    expect(api.startIndex.value).toBe(10);
    wrapper.unmount();
  });
});

// ══════════════════════════════════════════════════════════════════════════
// 3. 端到端：真实 YdTable
// ══════════════════════════════════════════════════════════════════════════

const E2E_COLUMNS: Column[] = [
  { key: "id", title: "ID", width: 100 },
  { key: "h", title: "H", width: 100 },
];

/** 数据：第 2 列直接写「这一行应该有高度」，供下面的 getBoundingClientRect 桩读取 */
const E2E_DATA = [
  { id: "r0", h: "40" },
  { id: "r1", h: "90" },
  { id: "r2", h: "60" },
  { id: "r3", h: "40" },
];

/**
 * 行元素高度的桩。
 *
 * ⚠️ 只对 `.yd-table__tr` 生效并**从行内容里读高度**：这样每一行的高度都不同，
 * 才能真正验证「按行实测 → 逐行偏移」；若返回常量高度，乘法实现也能通过（假绿）。
 * 其他元素返回全 0 矩形，避免干扰组件里其它几何读取。
 */
function stubRowRect() {
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "getBoundingClientRect");
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value(this: HTMLElement) {
      const zero = {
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
      if (!this.classList?.contains("yd-table__tr")) return zero;
      const cells = this.querySelectorAll?.(".yd-table__td") ?? [];
      const text = cells[1]?.textContent ?? "";
      const height = Number(text.replace(/[^0-9]/g, ""));
      return { ...zero, height: Number.isFinite(height) && height > 0 ? height : 0 };
    },
  });
  return () => {
    if (original) Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", original);
    else delete (HTMLElement.prototype as unknown as Record<string, unknown>).getBoundingClientRect;
  };
}

async function mountE2E(props: Record<string, unknown> = {}) {
  const wrapper = mount(YdTable, {
    props: {
      columns: E2E_COLUMNS,
      data: E2E_DATA,
      virtualScroll: true,
      height: 300,
      rowHeight: 40,
      overscan: 0,
      ...props,
    },
  });
  await nextTick();
  await nextTick();
  return wrapper;
}

type Wrapper = ReturnType<typeof mount>;
const virtualRows = (wrapper: Wrapper) =>
  wrapper.findAll(".yd-table__virtual-container .yd-table__tr");
/** 第 index 行的行内 style */
const rowStyle = (wrapper: Wrapper, index: number) =>
  virtualRows(wrapper)[index]?.attributes("style") ?? "";
/** 虚拟容器的总高（挂在 `height` 上） */
const containerHeightStyle = (wrapper: Wrapper) =>
  wrapper.find(".yd-table__virtual-container").attributes("style") ?? "";

describe("YdTable 变高行 — 端到端", () => {
  let restore: (() => void) | null = null;
  afterEach(() => {
    restore?.();
    restore = null;
    vi.restoreAllMocks();
  });

  test("对照组：autoRowHeight 关闭 → 固定 height、无 min-height", async () => {
    const wrapper = await mountE2E();
    const style = rowStyle(wrapper, 0);
    expect(style).toContain("height: 40px");
    expect(style).not.toContain("min-height");
    // 总高 = 4 × 40
    expect(containerHeightStyle(wrapper)).toContain("160px");
    wrapper.unmount();
  });

  test("开启后：行用 min-height（不再固定 height）", async () => {
    const wrapper = await mountE2E({ autoRowHeight: true });
    const style = rowStyle(wrapper, 0);
    expect(style).toContain("min-height: 40px");
    // ⚠️ 去掉 `min-height` 再判，否则 "min-height: 40px" 里本身就含 "height: 40px"
    expect(style.replace(/min-height/g, "")).not.toContain("height:");
    wrapper.unmount();
  });

  test("实测高度进入偏移表：总高与后续行的 top 同步变化", async () => {
    restore = stubRowRect();
    const wrapper = await mountE2E({ autoRowHeight: true });
    await nextTick();
    // 4 行实测 = 40 / 90 / 60 / 40 → 总高 230
    expect(containerHeightStyle(wrapper)).toContain("230px");
    const rows = virtualRows(wrapper);
    expect(rows).toHaveLength(4);
    expect(rows[0]!.attributes("style")).toContain("top: 0px");
    expect(rows[1]!.attributes("style")).toContain("top: 40px");
    expect(rows[2]!.attributes("style")).toContain("top: 130px");
    expect(rows[3]!.attributes("style")).toContain("top: 190px");
    wrapper.unmount();
  });

  test("行内容变高后**重新实测**（不换数据，靠 patch 后的重测；`onUpdated` 生效）", async () => {
    restore = stubRowRect();
    const wrapper = await mountE2E({ autoRowHeight: true });
    await nextTick();
    expect(containerHeightStyle(wrapper)).toContain("230px");

    // 直接改 DOM 里的「高度声明」（桩从第 2 个单元格的文本读高度）。
    // ⚠️ Vue 不会把它改回去：新旧的 vnode 文本都是 "60"，diff 认为无变化 → 跳过更新。
    const rows = virtualRows(wrapper);
    const cell = rows[2]!.findAll(".yd-table__td")[1]!;
    cell.element.textContent = "160";

    // 制造一次 patch（`overscan` 变化 → 切片区间变化 → 表体重渲染），
    // ⚠️ 关键：**数据引用不变**，所以实测缓存不会被作废 —— 能变的只有「重新测量」这一条路径。
    await wrapper.setProps({ overscan: 1 });
    await nextTick();
    await nextTick();

    // 40 + 90 + 160 + 40
    expect(containerHeightStyle(wrapper)).toContain("330px");
    expect(virtualRows(wrapper)[3]!.attributes("style")).toContain("top: 290px");
    wrapper.unmount();
  });

  test("对照组（同样的行高桩）：关闭时行高恒为 rowHeight、总高不变", async () => {
    restore = stubRowRect();
    const wrapper = await mountE2E({ autoRowHeight: false });
    await nextTick();
    // 未开启 → 实测不生效，仍是 4 × 40
    expect(containerHeightStyle(wrapper)).toContain("160px");
    const rows = virtualRows(wrapper);
    expect(rows[1]!.attributes("style")).toContain("top: 40px");
    expect(rows[2]!.attributes("style")).toContain("top: 80px");
    wrapper.unmount();
  });

  test("非虚拟滚动模式下 autoRowHeight 不生效（行不定位、不测量）", async () => {
    restore = stubRowRect();
    const wrapper = await mountE2E({ autoRowHeight: true, virtualScroll: false });
    await nextTick();
    // 普通 <table> 模式：没有虚拟容器，行也不该带绝对定位
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(false);
    const style = wrapper.find("tbody .yd-table__tr").attributes("style") ?? "";
    expect(style).not.toContain("position: absolute");
    wrapper.unmount();
  });

  test("scrollToRow 用前缀和跳转（变高行下乘法会跳错位置）", async () => {
    restore = stubRowRect();
    const wrapper = await mountE2E({ autoRowHeight: true });
    await nextTick();
    const scroller = wrapper.find(".yd-table__wrapper").element as HTMLElement;
    Object.defineProperty(scroller, "scrollTop", { value: 0, configurable: true, writable: true });
    (wrapper.vm as unknown as { scrollToRow: (v: number) => void }).scrollToRow(3);
    // 行 3 的 top = 40 + 90 + 60 = 190（按乘法算会给 120）
    expect(scroller.scrollTop).toBe(190);
    wrapper.unmount();
  });
});
