/**
 * P0-3：`YdConfigProvider` 的 `table` 全局默认配置域。
 *
 * 语义 = **默认值**：仅在 `YdTable` 对应 prop **未被显式传入**时生效；
 * 显式传入（**包括显式传 `false`**）一律优先。
 *
 * ⚠️ 最后一类是本文件的核心：`withDefaults` 之后 `props.stripe` 恒为 `false`，
 * 若实现用 `props.stripe ?? 全局` 判定，「显式传 false」会被全局 `stripe: true`
 * 覆盖 —— 用户将无法关掉全局开关。`table.vue` 因此改用
 * `instance.vnode.props` 的 `hasOwnProperty` 区分「传了」与「没传」。
 */
import { describe, it, expect, beforeAll } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h } from "vue";
import zhCN from "../src/locales/langs/zh-CN.json";
import { getI18nInstance } from "../src/locales";
import YdTable from "../src/components/data-display/table/table.vue";
import YdConfigProvider from "../src/components/config-provider/config-provider.vue";

beforeAll(() => {
  const i18n = getI18nInstance();
  if (i18n) {
    i18n.global.setLocaleMessage("zh-CN", zhCN);
  }
});

const columns = [
  { field: "id", title: "ID", width: 100 },
  { field: "name", title: "Name", width: 200 },
];

const makeData = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i, name: `Item ${i}` }));

/** 在带 `table` 域的 YdConfigProvider 里挂一个 YdTable */
function mountWithConfig(
  tableConfig: Record<string, unknown>,
  tableProps: Record<string, unknown>,
) {
  return mount(YdConfigProvider, {
    props: { table: tableConfig },
    slots: { default: () => h(YdTable, tableProps) },
  });
}

const wrapperEl = (w: ReturnType<typeof mount>) => w.find(".yd-table-wrapper");

/** 按属性名全等读内联样式（避免 toContain 被同值不同名属性假命中） */
function styleProp(style: string | undefined, prop: string): string {
  const m = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`).exec(style ?? "");
  return m ? m[1]!.trim() : "";
}

describe("YdConfigProvider — table 全局默认配置（P0-3）", () => {
  it("无 ConfigProvider 时行为不变：默认 medium、无斑马纹", () => {
    const wrapper = mount(YdTable, { props: { data: makeData(3), columns } });
    expect(wrapperEl(wrapper).classes()).toContain("yd-table-wrapper--medium");
    expect(wrapper.findAll(".yd-table__tr--stripe")).toHaveLength(0);
  });

  it("全局 size 生效（table 未传 size 时）", () => {
    const wrapper = mountWithConfig({ size: "large" }, { data: makeData(3), columns });
    expect(wrapperEl(wrapper).classes()).toContain("yd-table-wrapper--large");
  });

  it("显式 size 覆盖全局 size", () => {
    const wrapper = mountWithConfig(
      { size: "large" },
      { data: makeData(3), columns, size: "small" },
    );
    const cls = wrapperEl(wrapper).classes();
    expect(cls).toContain("yd-table-wrapper--small");
    expect(cls).not.toContain("yd-table-wrapper--large");
  });

  it("全局 bordered 生效", () => {
    const wrapper = mountWithConfig({ bordered: true }, { data: makeData(3), columns });
    expect(wrapperEl(wrapper).classes()).toContain("yd-table-wrapper--bordered");
  });

  it("全局 stripe 生效（斑马纹行被渲染）", () => {
    const wrapper = mountWithConfig({ stripe: true }, { data: makeData(3), columns });
    expect(wrapper.findAll(".yd-table__tr--stripe").length).toBeGreaterThan(0);
  });

  it('显式 :stripe="false" 能覆盖全局 stripe: true', () => {
    const wrapper = mountWithConfig(
      { stripe: true },
      { data: makeData(3), columns, stripe: false },
    );
    expect(wrapper.findAll(".yd-table__tr--stripe")).toHaveLength(0);
  });

  it("全局 emptyText 生效（空数据时）", () => {
    const wrapper = mountWithConfig({ emptyText: "全局空文案" }, { data: [], columns });
    expect(wrapper.text()).toContain("全局空文案");
  });

  it("显式 emptyText 覆盖全局 emptyText", () => {
    const wrapper = mountWithConfig(
      { emptyText: "全局空文案" },
      { data: [], columns, emptyText: "局部空文案" },
    );
    expect(wrapper.text()).toContain("局部空文案");
    expect(wrapper.text()).not.toContain("全局空文案");
  });

  it("全局 rowHeight 生效（虚拟容器总高 = 行数 × 全局行高）", () => {
    const wrapper = mountWithConfig(
      { rowHeight: 30 },
      { data: makeData(10), columns, height: 300, virtualScroll: true },
    );
    // 10 × 30 = 300；按属性名全等读 height（toContain 会被任意属性假命中）
    const vc = wrapper.findAll(".yd-table__virtual-container");
    expect(vc.length).toBe(2);
    expect(styleProp(vc[0]!.attributes("style"), "height")).toBe("300px");
  });

  it("全局 virtualScrollThreshold 生效（降低阈值即启用虚拟滚动）", () => {
    const wrapper = mountWithConfig(
      { virtualScrollThreshold: 2 },
      { data: makeData(3), columns, height: 200 },
    );
    // 3 行 > 全局阈值 2 ⇒ 启用虚拟滚动：容器恰 2 个 + 总高 3 × 48（默认行高）= 144px
    const vc = wrapper.findAll(".yd-table__virtual-container");
    expect(vc.length).toBe(2);
    expect(styleProp(vc[0]!.attributes("style"), "height")).toBe("144px");
    // 虚拟路径不渲染真实 tr
    expect(wrapper.findAll("tbody tr").length).toBe(0);
  });

  it("全局 virtualScrollThreshold 不覆盖显式传入的阈值", () => {
    const wrapper = mountWithConfig(
      { virtualScrollThreshold: 2 },
      { data: makeData(3), columns, height: 200, virtualScrollThreshold: 100 },
    );
    // 显式阈值 100 优先 ⇒ 3 行 ≤ 100 不启用 ⇒ 容器 0 + 回落真实 tr（3 行）
    expect(wrapper.findAll(".yd-table__virtual-container").length).toBe(0);
    expect(wrapper.findAll("tbody tr").length).toBe(3);
  });

  it("全局 showOverflowTooltip 生效（单元格带省略类）", () => {
    // `shouldShowTooltip(col)` 直接决定单元格是否带 `td--ellipsis` 类 —— 静态可观察
    const withGlobal = mountWithConfig(
      { showOverflowTooltip: true },
      { data: makeData(2), columns },
    );
    expect(withGlobal.findAll(".yd-table__td--ellipsis").length).toBeGreaterThan(0);

    const withoutGlobal = mount(YdTable, { props: { data: makeData(2), columns } });
    expect(withoutGlobal.findAll(".yd-table__td--ellipsis")).toHaveLength(0);
  });
});
