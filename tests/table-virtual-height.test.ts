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
    expect(wrapperEl.attributes("style")).toContain("height: 400px");
    expect(wrapperEl.attributes("style")).not.toContain("max-height");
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
    expect(wrapperEl.attributes("style")).toContain("max-height: 400px");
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
    expect(skeletonWrapper.attributes("style")).toContain("max-height: 400px");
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
    expect(virtualContainer.attributes("style")).toContain("height: 2400px");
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
    expect(wrapperEl.attributes("style")).toContain("height: 400px");
    expect(wrapperEl.attributes("style")).not.toContain("max-height");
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
    expect(wrapperEl.attributes("style")).toContain("height: 400px");
    expect(wrapperEl.attributes("style")).not.toContain("max-height");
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
    expect(wrapperEl.attributes("style")).toContain("height: 50vh");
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
    expect(wrapperEl.attributes("style")).toContain("height: 100%");
    expect(wrapperEl.attributes("style")).not.toContain("max-height");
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
    expect(wrapperEl.attributes("style")).toContain("height: 400px");
    expect(wrapperEl.attributes("style")).not.toContain("max-height");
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
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(true);
  });

  it("默认：有 height 但行数未超阈值（=100）→ 不启用", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(100), columns, rowHeight: 48, height: 400 },
    });
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(false);
  });

  it("默认：maxHeight 也算「已配置高度」→ 自动启用", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(101), columns, rowHeight: 48, maxHeight: 400 },
    });
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(true);
  });

  it("默认：行数超阈值但未配置 height/maxHeight → 不启用", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(500), columns, rowHeight: 48 },
    });
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(false);
  });

  it("默认：fillContainer → 不启用", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(500), columns, rowHeight: 48, height: 400, fillContainer: true },
    });
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(false);
  });

  it("默认：expandable → 不启用", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(500), columns, rowHeight: 48, height: 400, expandable: true },
    });
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(false);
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
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(true);
  });

  it("virtualScroll: true 强制开启，绕过全部前提（无 height 也开）", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(3), columns, rowHeight: 48, virtualScroll: true },
    });
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(true);
  });

  it("virtualScroll: false 强制关闭，绕过全部前提（有 height 且行数多也关）", () => {
    const wrapper = mount(YdTable, {
      props: { data: makeData(500), columns, rowHeight: 48, height: 400, virtualScroll: false },
    });
    expect(wrapper.find(".yd-table__virtual-container").exists()).toBe(false);
  });
});
