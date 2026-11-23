/**
 * 虚拟滚动数值 prop 的边界归一。
 *
 * 覆盖面（都是实测出的真实静默失效，不是理论推演）：
 *
 * - `YdList.rowHeight` / `overscan` 直接参与**除法与切片**，没有 `YdTable` 那层
 *   `safeRowHeight()` 兜底 —— `rowHeight=0` / `NaN` / `null` 与 `overscan=NaN`
 *   让 `visibleCount` 变 0：**表体整片空白、滚动区高度却正常**，HTML 里留下
 *   `translateY(NaNpx)`。`rowHeight=-20` 反过来渲染 190/200 行（≈失去窗口化），
 *   `overscan=-5` 让 `count` 为负 → 同样 0 行。
 * - `YdTable.rowHeight` 虽有内部钳制（行高按 1px 继续算，不会崩），但表体会把
 *   **未归一**的原值写进行内联样式：`height: 0px` / `height: -20px` /
 *   `height: NaNpx` 全部非法或塌陷，而行的 `top` 却按 1px 递增 → 行重叠、
 *   200 行被压进 200px 滚动区、**放弃窗口化满屏渲染 200 行**。
 * - `YdTable.overscan=NaN` 最隐蔽：`slice(NaN, NaN)` 恒为空 → 表体全空白、
 *   滚动条长度正确、不抛任何错误（看起来像「加载成功但没有数据」）。
 *
 * 归一规则：非 number 或非有限数或低于下界 → 回退默认值。
 * ⚠️ 必须先判 `typeof` —— `Number(null) === 0`，否则「显式 null」会被读成合法的 0。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdList from "../src/components/data-display/list/list.vue";
import YdTable from "../src/components/data-display/table/table.vue";

const DIRTY = [
  ["0", 0],
  ["NaN", Number.NaN],
  ["-20", -20],
  ["Infinity", Number.POSITIVE_INFINITY],
  ["null", null],
  ["undefined", undefined],
] as const;

const rows200 = Array.from({ length: 200 }, (_, i) => ({ id: i, title: `t${i}` }));
const columns = [
  { key: "id", title: "ID" },
  { key: "title", title: "Title" },
];

async function mountList(props: Record<string, unknown>) {
  const wrapper = mount(YdList as never, {
    props: { dataSource: rows200, virtual: true, height: 400, ...props } as never,
    attachTo: document.body,
  });
  await nextTick();
  await nextTick();
  return wrapper;
}

async function mountTable(props: Record<string, unknown>) {
  const wrapper = mount(YdTable as never, {
    props: { data: rows200, columns, height: 400, virtualScroll: true, ...props } as never,
    attachTo: document.body,
  });
  await nextTick();
  await nextTick();
  return wrapper;
}

describe("YdList — 虚拟滚动数值 prop 脏值归一", () => {
  test("默认配置是正对照：窗口化生效（远少于 200 行）", async () => {
    const wrapper = await mountList({});
    const count = wrapper.findAll(".yd-list__item").length;
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(50);
    wrapper.unmount();
  });

  for (const [label, value] of DIRTY) {
    test(`rowHeight=${label} 仍渲染可见行且不含 NaN`, async () => {
      const wrapper = await mountList({ rowHeight: value });
      const count = wrapper.findAll(".yd-list__item").length;
      const transform = (wrapper.find(".yd-list__virtual-content").element as HTMLElement).style
        .transform;
      // 未修复时：count === 0（rowHeight=0/NaN/null）或 190（-20）
      expect(count).toBeGreaterThan(0);
      expect(count).toBeLessThan(50);
      expect(transform).not.toContain("NaN");
      wrapper.unmount();
    });
  }

  for (const [label, value] of DIRTY) {
    test(`overscan=${label} 可见行数落在默认值口径`, async () => {
      const wrapper = await mountList({ overscan: value });
      const count = wrapper.findAll(".yd-list__item").length;
      // 未修复时：overscan=NaN → 0、overscan=-5 → 0
      expect(count).toBeGreaterThan(0);
      expect(count).toBeLessThan(50);
      wrapper.unmount();
    });
  }

  test("overscan=0 是合法值（关闭预渲染），不能被归一成默认 5", async () => {
    const withZero = await mountList({ overscan: 0 });
    const zeroCount = withZero.findAll(".yd-list__item").length;
    withZero.unmount();
    const withDefault = await mountList({});
    const defaultCount = withDefault.findAll(".yd-list__item").length;
    withDefault.unmount();

    expect(zeroCount).toBeGreaterThan(0);
    expect(zeroCount).toBeLessThan(defaultCount);
  });
});

describe("YdTable — rowHeight 脏值归一（行 CSS 与虚拟偏移必须同源）", () => {
  test("默认配置是正对照：行高 48px、容器 200×48", async () => {
    const wrapper = await mountTable({});
    const rows = wrapper.findAll(".yd-table__tr");
    expect(rows.length).toBeGreaterThan(0);
    expect((rows[0]!.element as HTMLElement).style.height).toBe("48px");
    expect(wrapper.find(".yd-table__virtual-container").attributes("style")).toContain("9600px");
    wrapper.unmount();
  });

  for (const [label, value] of DIRTY) {
    test(`rowHeight=${label} 回退默认 48px 且保持窗口化`, async () => {
      const wrapper = await mountTable({ rowHeight: value });
      const rows = wrapper.findAll(".yd-table__tr");
      const first = rows[0]!.element as HTMLElement;
      const second = rows[1]!.element as HTMLElement;

      // 未修复时：height 是 0px / -20px / 空（NaN 被浏览器丢弃），
      // 且容器塌成 200px、200 行全部渲染。
      expect(first.style.height).toBe("48px");
      expect(first.style.top).toBe("0px");
      expect(second.style.top).toBe("48px");
      expect(rows.length).toBeLessThan(50);
      expect(wrapper.find(".yd-table__virtual-container").attributes("style")).toContain("9600px");
      wrapper.unmount();
    });
  }

  for (const [label, value] of DIRTY) {
    test(`overscan=${label} 表体不空白（NaN 时 slice 恒空）`, async () => {
      const wrapper = await mountTable({ overscan: value });
      const rows = wrapper.findAll(".yd-table__tr");
      // 未修复时：overscan=NaN → 0 行，overscan=-5 → 0 行
      expect(rows.length).toBeGreaterThan(0);
      expect(wrapper.html()).not.toContain("NaN");
      wrapper.unmount();
    });
  }

  test("overscan=0 是合法值（关闭预渲染）", async () => {
    const withZero = await mountTable({ overscan: 0 });
    const zeroCount = withZero.findAll(".yd-table__tr").length;
    withZero.unmount();
    const withDefault = await mountTable({});
    const defaultCount = withDefault.findAll(".yd-table__tr").length;
    withDefault.unmount();

    expect(zeroCount).toBeGreaterThan(0);
    expect(zeroCount).toBeLessThan(defaultCount);
  });
});

describe("YdTable — autoRowHeight 下脏值同样归一", () => {
  for (const [label, value] of DIRTY) {
    test(`autoRowHeight + rowHeight=${label} 用 min-height 兜住默认 48px`, async () => {
      const wrapper = await mountTable({ rowHeight: value, autoRowHeight: true });
      const rows = wrapper.findAll(".yd-table__tr");
      const first = rows[0]!.element as HTMLElement;
      // 未修复时 min-height 是 0px / -20px / 空
      expect(first.style.minHeight).toBe("48px");
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.length).toBeLessThan(50);
      wrapper.unmount();
    });
  }
});
