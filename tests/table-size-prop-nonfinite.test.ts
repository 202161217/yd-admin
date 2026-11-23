/**
 * 表格行高 / 表头高的非有限值（第九十一轮）。
 *
 * `cellHeight` / `headerHeight` / `sidebarWidth` 这类 `number | string`
 * 尺寸 prop 的共同缺陷：数字分支直接 `${n}px` 拼接。`vue-tsc` 认为
 * `NaN` 完全符合 `number`，`check-prop-values` 只认字符串字面量 union，
 * `check-prop-drift` 只看属性名 —— 三道门禁同时放行。
 *
 * 危害链路（实测）：Vue 渲染 style 走的是 `setAttribute("style", …)`
 * 而不是 CSSOM 的 `style.width = …`（后者会直接拒绝非法值），所以
 * `"width: NaNpx;"` 会**原样进入 DOM**，浏览器解析该条声明失败后丢弃它 ——
 * 约束静默消失（行高回 auto / 侧边栏按内容收缩）。
 *
 * 断言必须落在 style 属性的**字面内容**上：happy-dom 不做布局，
 * `getComputedStyle` 在合法与非法值上可能都返回空串。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import type { Column } from "../src/components/data-display/table/types";

const COLUMNS: Column[] = [{ key: "id", title: "ID", width: 100 }];
const DATA = [{ id: "r0" }, { id: "r1" }];

async function mountTable(props: Record<string, unknown> = {}) {
  const wrapper = mount(YdTable, { props: { columns: COLUMNS, data: DATA, ...props } });
  await nextTick();
  await nextTick();
  return wrapper;
}

const styleOf = (el: { attributes: (n: string) => string | undefined }) =>
  el.attributes("style") ?? "";

describe("YdTable — cellHeight 非有限值", () => {
  test("cellHeight: NaN 不渲染 NaNpx（约束视为未设置）", async () => {
    const wrapper = await mountTable({ cellHeight: Number.NaN });
    const td = wrapper.find(".yd-table__td");
    expect(td.exists()).toBe(true);
    const style = styleOf(td);
    expect(style).not.toContain("NaN");
    expect(style).not.toContain("height");
  });

  test("cellHeight: Infinity 不渲染 Infinitypx", async () => {
    const wrapper = await mountTable({ cellHeight: Number.POSITIVE_INFINITY });
    const style = styleOf(wrapper.find(".yd-table__td"));
    expect(style).not.toContain("Infinity");
    expect(style).not.toContain("height");
  });

  test("正向对照：合法 cellHeight 渲染 48px", async () => {
    const wrapper = await mountTable({ cellHeight: 48 });
    const style = styleOf(wrapper.find(".yd-table__td"));
    expect(style).toContain("48px");
  });

  test("cellHeight: 0 保留 0px（显式压平，不当成非法值）", async () => {
    const wrapper = await mountTable({ cellHeight: 0 });
    expect(styleOf(wrapper.find(".yd-table__td"))).toContain("0px");
  });

  test("字符串 cellHeight 原样透传（CSS 表达式无法在 JS 侧判定）", async () => {
    const wrapper = await mountTable({ cellHeight: "calc(2rem + 4px)" });
    expect(styleOf(wrapper.find(".yd-table__td"))).toContain("calc(2rem + 4px)");
  });
});

describe("YdTable — headerHeight 非有限值", () => {
  test("headerHeight: NaN 不渲染 NaNpx", async () => {
    const wrapper = await mountTable({ headerHeight: Number.NaN });
    const th = wrapper.find(".yd-table__th");
    expect(th.exists()).toBe(true);
    const style = styleOf(th);
    expect(style).not.toContain("NaN");
    expect(style).not.toContain("height");
  });

  test("headerHeight: Infinity 不渲染 Infinitypx", async () => {
    const wrapper = await mountTable({ headerHeight: Number.POSITIVE_INFINITY });
    const style = styleOf(wrapper.find(".yd-table__th"));
    expect(style).not.toContain("Infinity");
    expect(style).not.toContain("height");
  });

  test("正向对照：合法 headerHeight 渲染 56px", async () => {
    const wrapper = await mountTable({ headerHeight: 56 });
    expect(styleOf(wrapper.find(".yd-table__th"))).toContain("56px");
  });

  test("headerHeight 缺失时回落到 cellHeight（原有行为不变）", async () => {
    const wrapper = await mountTable({ cellHeight: 44 });
    expect(styleOf(wrapper.find(".yd-table__th"))).toContain("44px");
  });

  test("headerHeight 非法但 cellHeight 合法 → 回落 cellHeight，而不是整条丢弃", async () => {
    const wrapper = await mountTable({ headerHeight: Number.NaN, cellHeight: 44 });
    const style = styleOf(wrapper.find(".yd-table__th"));
    expect(style).not.toContain("NaN");
    expect(style).toContain("44px");
  });
});
