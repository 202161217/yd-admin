import { expect, test, describe, beforeAll } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import zhCN from "../src/locales/langs/zh-CN.json";
import { getI18nInstance } from "../src/locales";
import YdTablePagination from "../src/components/data-display/table/table-pagination.vue";

beforeAll(() => {
  const i18n = getI18nInstance();
  if (i18n) {
    i18n.global.setLocaleMessage("zh-CN", zhCN);
  }
});

describe("YdTablePagination", () => {
  test("renders nothing when pagination=false", () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: false },
    });
    // 整块不渲染：根 v-if 为假 ⇒ 容器 / 页按钮 / 每页条数选择器 / 文案全无
    expect(wrapper.findAll(".yd-table__pagination").length).toBe(0);
    expect(wrapper.findAll("button").length).toBe(0);
    expect(wrapper.findAll("select").length).toBe(0);
    expect(wrapper.text()).toBe("");
  });

  test("renders pagination controls when pagination=true", () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: true, total: 50, currentPage: 1 },
    });
    expect(wrapper.find(".yd-table__pagination").exists()).toBe(true);
    expect(wrapper.text()).toContain("共 50 条");
  });

  test("displays correct total", () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: true, total: 100, currentPage: 1 },
    });
    expect(wrapper.text()).toContain("共 100 条");
  });

  test("calculates totalPages correctly", () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: true, total: 25, pageSize: 10, currentPage: 1 },
    });
    // 25 / 10 = 3 pages
    const buttons = wrapper.findAll("button");
    // prev(disabled) + 1 + 2 + 3 + next = 5 buttons
    expect(buttons.length).toBe(5);
  });

  test("shows all page buttons when totalPages <= 7", () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: true, total: 30, pageSize: 10, currentPage: 1 },
    });
    // 30/10 = 3 pages, all visible
    expect(wrapper.text()).toContain("1");
    expect(wrapper.text()).toContain("2");
    expect(wrapper.text()).toContain("3");
    expect(wrapper.text()).not.toContain("…");
  });

  test("shows ellipsis for large page counts", () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: true, total: 200, pageSize: 10, currentPage: 5 },
    });
    // 200/10 = 20 pages, current=5 → 1 ... 4 5 6 ... 20
    expect(wrapper.text()).toContain("…");
  });

  test("prev button is disabled on first page", () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: true, total: 50, currentPage: 1 },
    });
    const buttons = wrapper.findAll("button");
    expect(buttons[0].attributes("disabled")).toBeDefined();
  });

  test("next button is disabled on last page", () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: true, total: 50, pageSize: 10, currentPage: 5 },
    });
    const buttons = wrapper.findAll("button");
    // Last button is "next"
    expect(buttons[buttons.length - 1].attributes("disabled")).toBeDefined();
  });

  test("emits update:currentPage when clicking next page", async () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: true, total: 50, pageSize: 10, currentPage: 1 },
    });
    const buttons = wrapper.findAll("button");
    // Button 2 = page "2"
    await buttons[2].trigger("click");
    expect(wrapper.emitted("update:currentPage")).toBeTruthy();
    expect(wrapper.emitted("update:currentPage")![0]).toEqual([2]);
  });

  test("emits update:currentPage when clicking next arrow", async () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: true, total: 50, pageSize: 10, currentPage: 1 },
    });
    const buttons = wrapper.findAll("button");
    // Last button = next arrow (›)
    await buttons[buttons.length - 1].trigger("click");
    expect(wrapper.emitted("update:currentPage")).toBeTruthy();
    expect(wrapper.emitted("update:currentPage")![0]).toEqual([2]);
  });

  test("emits update:currentPage on page change", async () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: true, total: 50, pageSize: 10, currentPage: 1 },
    });
    const buttons = wrapper.findAll("button");
    await buttons[2].trigger("click");
    expect(wrapper.emitted("update:currentPage")).toBeTruthy();
    expect(wrapper.emitted("update:currentPage")![0]).toEqual([2]);
  });

  test("does not emit for invalid page", () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: true, total: 30, pageSize: 10, currentPage: 1 },
    });
    const emitCount = wrapper.emitted("update:currentPage")?.length ?? 0;
    expect(emitCount).toBe(0);
  });

  test("marks current page button as active", () => {
    const wrapper = mount(YdTablePagination, {
      props: { pagination: true, total: 50, pageSize: 10, currentPage: 3 },
    });
    const pageButtons = wrapper.findAll("button");
    // Find the active button
    const activeBtn = pageButtons.find(
      (b) =>
        b.classes().includes("yd-table__page-btn--active") ||
        b.classes().includes("yd-table_page-btn--active"),
    );
    expect(activeBtn?.text()).toBe("3");
  });
});

/**
 * `currentPage` 越界（第一百八十七轮，与 `YdPagination` 同口径）。
 *
 * 总条数变小而父组件尚未回写时，旧实现的高亮条件 `page === currentPage` 一个都
 * 命不中（零高亮、无 `aria-current`），且「上一页」点击被范围检查拒绝 ⇒ 无反应。
 */
describe("YdTablePagination — currentPage 越界", () => {
  const activeTexts = (w: ReturnType<typeof mount>) =>
    w.findAll(".yd-table__page-btn--active").map((n) => n.text());

  test("total 收缩后仍显示唯一高亮与 aria-current", async () => {
    const w = mount(YdTablePagination, {
      props: { pagination: true, total: 100, pageSize: 10, currentPage: 5 },
    });
    expect(activeTexts(w)).toEqual(["5"]);
    await w.setProps({ total: 30 });
    expect(activeTexts(w)).toEqual(["3"]);
    expect(w.findAll("[aria-current='page']").length).toBe(1);
    w.unmount();
  });

  test("NaN / 越界 currentPage 不再零高亮", () => {
    for (const [cp, expected] of [
      [Number.NaN, "1"],
      [0, "1"],
      [99, "10"],
    ] as const) {
      const w = mount(YdTablePagination, {
        props: { pagination: true, total: 100, pageSize: 10, currentPage: cp },
      });
      expect(activeTexts(w)).toEqual([expected]);
      w.unmount();
    }
  });

  test("正向对照：合法 currentPage 正常高亮", () => {
    const w = mount(YdTablePagination, {
      props: { pagination: true, total: 100, pageSize: 10, currentPage: 4 },
    });
    expect(activeTexts(w)).toEqual(["4"]);
    w.unmount();
  });
});
