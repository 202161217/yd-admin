import { describe, it, expect, beforeAll } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import zhCN from "../src/locales/langs/zh-CN.json";
import { getI18nInstance } from "../src/locales";
import YdTable from "../src/components/data-display/table/table.vue";

beforeAll(() => {
  const i18n = getI18nInstance();
  if (i18n) {
    i18n.global.setLocaleMessage("zh-CN", zhCN);
  }
});

/**
 * 读内联 style 里的某个属性值。
 * happy-dom 不做布局，只能读声明；用属性名全等匹配，避免 `toContain` 被
 * 同后缀属性假命中（`height` vs `max-height`）。
 */
function styleProp(style: string | undefined, prop: string): string {
  const m = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`).exec(style ?? "");
  return m ? m[1]!.trim() : "";
}

describe("YdTable virtual scroll height", () => {
  const columns = [
    { field: "id", title: "ID", width: 100 },
    { field: "name", title: "Name", width: 200 },
  ];

  it("uses height (not maxHeight) on wrapper when virtualScroll is enabled with height prop", () => {
    const data = Array.from({ length: 100 }, (_, i) => ({ id: i, name: `Item ${i}` }));
    const wrapper = mount(YdTable, {
      props: {
        data,
        columns,
        virtualScroll: true,
        rowHeight: 48,
        height: 400,
      },
    });
    const wrapperEl = wrapper.find(".yd-table__wrapper");
    // Virtual scroll needs a fixed height container, not maxHeight
    expect(styleProp(wrapperEl.attributes("style"), "height")).toBe("400px");
    expect(styleProp(wrapperEl.attributes("style"), "max-height")).toBe("");
  });

  it("uses maxHeight on wrapper when virtualScroll is disabled (non-virtual with height)", () => {
    const data = Array.from({ length: 5 }, (_, i) => ({ id: i, name: `Item ${i}` }));
    const wrapper = mount(YdTable, {
      props: {
        data,
        columns,
        virtualScroll: false,
        height: 400,
      },
    });
    const wrapperEl = wrapper.find(".yd-table__wrapper");
    // Non-virtual: maxHeight is fine, content can be shorter
    expect(styleProp(wrapperEl.attributes("style"), "max-height")).toBe("400px");
    expect(styleProp(wrapperEl.attributes("style"), "height")).toBe("");
  });

  it("uses maxHeight on skeleton wrapper regardless of virtualScroll", () => {
    const wrapper = mount(YdTable, {
      props: {
        columns,
        skeleton: true,
        virtualScroll: true,
        height: 400,
      },
    });
    const skeletonWrapper = wrapper.find(".yd-table__skeleton-wrapper");
    // Skeleton wrapper always uses maxHeight (no virtual scroll needed)
    expect(styleProp(skeletonWrapper.attributes("style"), "max-height")).toBe("400px");
  });

  it("renders virtual container with correct total height", () => {
    const data = Array.from({ length: 50 }, (_, i) => ({ id: i, name: `Item ${i}` }));
    const wrapper = mount(YdTable, {
      props: {
        data,
        columns,
        virtualScroll: true,
        rowHeight: 48,
        height: 400,
      },
    });
    const virtualContainer = wrapper.find(".yd-table__virtual-container");
    // 50 items * 48px = 2400px
    expect(styleProp(virtualContainer.attributes("style"), "height")).toBe("2400px");
  });

  it("uses maxHeight as fallback for virtual scroll when height is not set", () => {
    const data = Array.from({ length: 100 }, (_, i) => ({ id: i, name: `Item ${i}` }));
    const wrapper = mount(YdTable, {
      props: {
        data,
        columns,
        virtualScroll: true,
        rowHeight: 48,
        maxHeight: 400,
      },
    });
    const wrapperEl = wrapper.find(".yd-table__wrapper");
    // Virtual scroll: maxHeight should be used as height fallback
    expect(styleProp(wrapperEl.attributes("style"), "height")).toBe("400px");
    expect(styleProp(wrapperEl.attributes("style"), "max-height")).toBe("");
  });

  it("prefers height over maxHeight in virtual scroll mode", () => {
    const data = Array.from({ length: 100 }, (_, i) => ({ id: i, name: `Item ${i}` }));
    const wrapper = mount(YdTable, {
      props: {
        data,
        columns,
        virtualScroll: true,
        rowHeight: 48,
        height: 400,
        maxHeight: 500,
      },
    });
    const wrapperEl = wrapper.find(".yd-table__wrapper");
    // Virtual scroll: height takes precedence
    expect(styleProp(wrapperEl.attributes("style"), "height")).toBe("400px");
    expect(styleProp(wrapperEl.attributes("style"), "max-height")).toBe("");
  });

  it("supports CSS string format for maxHeight in virtual scroll fallback", () => {
    const data = Array.from({ length: 100 }, (_, i) => ({ id: i, name: `Item ${i}` }));
    const wrapper = mount(YdTable, {
      props: {
        data,
        columns,
        virtualScroll: true,
        rowHeight: 48,
        maxHeight: "50vh",
      },
    });
    const wrapperEl = wrapper.find(".yd-table__wrapper");
    // Virtual scroll: CSS string maxHeight should be used as height
    expect(styleProp(wrapperEl.attributes("style"), "height")).toBe("50vh");
    expect(styleProp(wrapperEl.attributes("style"), "max-height")).toBe("");
  });

  it("uses height: 100% when fillContainer is enabled (non-virtual)", () => {
    const data = Array.from({ length: 5 }, (_, i) => ({ id: i, name: `Item ${i}` }));
    const wrapper = mount(YdTable, {
      props: {
        data,
        columns,
        virtualScroll: false,
        fillContainer: true,
      },
    });
    const wrapperEl = wrapper.find(".yd-table__wrapper");
    // fillContainer: forces height: 100% to fill parent
    expect(styleProp(wrapperEl.attributes("style"), "height")).toBe("100%");
    expect(styleProp(wrapperEl.attributes("style"), "max-height")).toBe("");
  });

  it("fillContainer is ignored in virtual scroll mode (uses height/maxHeight)", () => {
    const data = Array.from({ length: 100 }, (_, i) => ({ id: i, name: `Item ${i}` }));
    const wrapper = mount(YdTable, {
      props: {
        data,
        columns,
        virtualScroll: true,
        rowHeight: 48,
        height: 400,
        fillContainer: true,
      },
    });
    const wrapperEl = wrapper.find(".yd-table__wrapper");
    // Virtual scroll: fillContainer is ignored, uses height
    expect(styleProp(wrapperEl.attributes("style"), "height")).toBe("400px");
    expect(styleProp(wrapperEl.attributes("style"), "max-height")).toBe("");
  });
});

// ── P0-2：虚拟滚动阈值与自动启用 ──────────────────────────────────────────────
// `virtualScroll` 三态：`true` 强制开 / `false` 强制关 / `null`（默认）自动。
// 自动的四个前提：行数 > 阈值、已配置 height|maxHeight、非 fillContainer、非 expandable。
// 断言量 = 「虚拟容器是否渲染」—— 这是该行为唯一直接可观察的产物
// （`table-body.vue` 的 `v-if="virtualScroll"` 决定渲染绝对定位行还是 tbody）。
describe("YdTable virtual scroll — 阈值与自动启用（P0-2）", () => {
  const columns = [
    { field: "id", title: "ID", width: 100 },
    { field: "name", title: "Name", width: 200 },
  ];
  const makeData = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ id: i, name: `Item ${i}` }));

  it("默认（不传 virtualScroll）：有 height 且行数超阈值 → 自动启用", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(101), columns, rowHeight: 48, height: 400 },
    });
    // 虚拟容器在 table.vue（外层）与 table-body.vue（内层）各渲染一个
    const vcs = wrapper.findAll(".yd-table__virtual-container");
    expect(vcs.length).toBe(2);
    // 总高 = 行数 × rowHeight（101 × 48 = 4848）——「真的启用了虚拟」的值证据
    expect(styleProp(vcs[0]!.attributes("style"), "height")).toBe("4848px");
    // 虚拟路径用 div[role=row]，不渲染真实 tbody/tr
    expect(wrapper.findAll("tbody tr").length).toBe(0);
    // wrapper 用固定 height（不是 max-height）
    const wrapperEl = wrapper.find(".yd-table__wrapper");
    expect(styleProp(wrapperEl.attributes("style"), "height")).toBe("400px");
    expect(styleProp(wrapperEl.attributes("style"), "max-height")).toBe("");
  });

  it("默认：有 height 但行数未超阈值（=100）→ 不启用", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(100), columns, rowHeight: 48, height: 400 },
    });
    expect(wrapper.findAll(".yd-table__virtual-container").length).toBe(0);
    // 非虚拟回退：全部行渲染为真实 <tr>（100 行全部落地）
    expect(wrapper.findAll("tbody tr").length).toBe(100);
    expect(wrapper.findAll("thead tr").length).toBe(1);
  });

  it("默认：maxHeight 也算「已配置高度」→ 自动启用", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(101), columns, rowHeight: 48, maxHeight: 400 },
    });
    const vcs = wrapper.findAll(".yd-table__virtual-container");
    expect(vcs.length).toBe(2);
    expect(styleProp(vcs[0]!.attributes("style"), "height")).toBe("4848px");
    expect(wrapper.findAll("tbody tr").length).toBe(0);
    // maxHeight 被当作虚拟模式的固定 height 用（不是 max-height）
    const wrapperEl = wrapper.find(".yd-table__wrapper");
    expect(styleProp(wrapperEl.attributes("style"), "height")).toBe("400px");
    expect(styleProp(wrapperEl.attributes("style"), "max-height")).toBe("");
  });

  it("默认：行数超阈值但未配置 height/maxHeight → 不启用", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(500), columns, rowHeight: 48 },
    });
    expect(wrapper.findAll(".yd-table__virtual-container").length).toBe(0);
    expect(wrapper.findAll("tbody tr").length).toBe(500);
  });

  it("默认：fillContainer → 不启用", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(500), columns, rowHeight: 48, height: 400, fillContainer: true },
    });
    expect(wrapper.findAll(".yd-table__virtual-container").length).toBe(0);
    expect(wrapper.findAll("tbody tr").length).toBe(500);
    // fillContainer 用 height: 100% 撑满父容器（而非 max-height）
    const wrapperEl = wrapper.find(".yd-table__wrapper");
    expect(styleProp(wrapperEl.attributes("style"), "height")).toBe("100%");
    expect(styleProp(wrapperEl.attributes("style"), "max-height")).toBe("");
  });

  it("默认：expandable → 不启用", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(500), columns, rowHeight: 48, height: 400, expandable: true },
    });
    expect(wrapper.findAll(".yd-table__virtual-container").length).toBe(0);
    expect(wrapper.findAll("tbody tr").length).toBe(500);
    // 非虚拟 + 有 height ⇒ 回落 max-height（内容可短）
    expect(styleProp(wrapper.find(".yd-table__wrapper").attributes("style"), "max-height")).toBe(
      "400px",
    );
  });

  it("virtualScrollThreshold 生效：行数超过自定义阈值即启用", () => {
    const wrapper = mount(YdTable, {
      props: {
        data: makeData(11),
        columns,
        rowHeight: 48,
        height: 400,
        virtualScrollThreshold: 10,
      },
    });
    const vcs = wrapper.findAll(".yd-table__virtual-container");
    expect(vcs.length).toBe(2);
    // 11 × 48 = 528（阈值若未生效则不会渲染虚拟容器，此值也取不到）
    expect(styleProp(vcs[0]!.attributes("style"), "height")).toBe("528px");
    expect(wrapper.findAll("tbody tr").length).toBe(0);
  });

  it("virtualScroll: true 强制开启，绕过全部前提（无 height 也开）", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(3), columns, rowHeight: 48, virtualScroll: true },
    });
    const vcs = wrapper.findAll(".yd-table__virtual-container");
    expect(vcs.length).toBe(2);
    // 3 × 48 = 144（无 height 也照样按行数算总高）
    expect(styleProp(vcs[0]!.attributes("style"), "height")).toBe("144px");
    expect(wrapper.findAll("tbody tr").length).toBe(0);
  });

  it("virtualScroll: false 强制关闭，绕过全部前提（有 height 且行数多也关）", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(500), columns, rowHeight: 48, height: 400, virtualScroll: false },
    });
    expect(wrapper.findAll(".yd-table__virtual-container").length).toBe(0);
    expect(wrapper.findAll("tbody tr").length).toBe(500);
    expect(styleProp(wrapper.find(".yd-table__wrapper").attributes("style"), "max-height")).toBe(
      "400px",
    );
  });
});
