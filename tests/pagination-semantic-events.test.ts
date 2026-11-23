/**
 * YdPagination 语义事件（page-change / size-change）+ YdCrudPage 真实接线测试。
 *
 * 背景：`crud-page.test.ts` 把 YdPagination 整个 stub 掉，导致
 * `@size-change` 这条死接线（监听一个不存在的事件 = 静默 no-op）长期无人发现。
 * 本文件用**真实 YdPagination** 挂载 CrudPage，断言「改每页条数」确实生效。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, ref } from "vue";
import YdPagination from "../src/components/navigation/pagination/pagination.vue";
import YdCrudPage from "../src/components/layout/crud-page/crud-page.vue";
import type { Column } from "../src/components/data-display/table/types";

afterEach(() => {
  document.body.innerHTML = "";
});

// ─────────────────────────── YdPagination 本体 ───────────────────────────

describe("YdPagination 语义事件", () => {
  test("点击页码同时发射 update:currentPage 与 page-change(page, pageSize)", async () => {
    const wrapper = mount(YdPagination, {
      props: { total: 200, pageSize: 20, currentPage: 1 },
    });
    // 第 2 页按钮
    const pageBtn = wrapper.findAll("button.yd-pagination__btn").find((b) => b.text() === "2");
    expect(pageBtn, "应渲染出第 2 页按钮").toBeTruthy();
    await pageBtn!.trigger("click");

    expect(wrapper.emitted("update:currentPage")).toEqual([[2]]);
    expect(wrapper.emitted("page-change")).toEqual([[2, 20]]);
  });

  test("改每页条数同时发射 update:pageSize / update:currentPage / size-change", async () => {
    const wrapper = mount(YdPagination, {
      props: { total: 200, pageSize: 10, currentPage: 3, showSizeChanger: true },
    });
    await wrapper.find("select.yd-pagination__size-changer").setValue("50");

    expect(wrapper.emitted("update:pageSize")).toEqual([[50]]);
    expect(wrapper.emitted("update:currentPage")).toEqual([[1]]);
    // 改条数必然把页码重置为 1，语义事件携带 page=1
    expect(wrapper.emitted("size-change")).toEqual([[50, 1]]);
  });

  test("负例：越界翻页不发射 page-change", async () => {
    const wrapper = mount(YdPagination, {
      props: { total: 50, pageSize: 10, currentPage: 1 },
    });
    // 第 1 页时「上一页」被禁用，点击不应触发任何事件
    await wrapper.findAll("button.yd-pagination__btn")[0].trigger("click");
    expect(wrapper.emitted("page-change")).toBeFalsy();
    expect(wrapper.emitted("update:currentPage")).toBeFalsy();
  });

  test("负例：仅改条数不发射 page-change（避免与 size-change 重复）", async () => {
    const wrapper = mount(YdPagination, {
      props: { total: 200, pageSize: 10, currentPage: 3, showSizeChanger: true },
    });
    await wrapper.find("select.yd-pagination__size-changer").setValue("20");
    expect(wrapper.emitted("page-change")).toBeFalsy();
  });
});

// ─────────────────────────── YdCrudPage 真实接线 ───────────────────────────

const stubs = {
  YdButton: { template: "<button class='yd-btn-stub'><slot /></button>" },
  YdIcon: true,
  YdTable: {
    props: ["columns", "data", "loading"],
    template: "<div class='yd-table-stub'><slot /></div>",
  },
  YdCheckbox: { template: "<input type='checkbox' />" },
  // 注意：**不 stub YdPagination** —— 这正是本文件存在的意义
};

const columns: Column[] = [
  { key: "name", title: "Name" },
  { key: "age", title: "Age" },
];

function mountCrud(props: Record<string, unknown> = {}) {
  return mount(YdCrudPage, {
    props: { columns, data: [], total: 200, page: 1, pageSize: 10, ...props },
    global: { stubs },
  });
}

describe("YdCrudPage 分页真实接线", () => {
  test("改每页条数：change 只发一次且参数正确，并同步 update:pageSize / update:page", async () => {
    const wrapper = mountCrud();
    await wrapper.find("select.yd-pagination__size-changer").setValue("50");

    // 核心：change 必须恰好触发一次（此前这条路径完全不触发）
    const change = wrapper.emitted("change");
    expect(change).toHaveLength(1);
    expect(change![0]).toEqual([{ page: 1, pageSize: 50 }]);
    // 受控 prop 回写通道必须同步，否则分页器会回弹旧值
    expect(wrapper.emitted("update:pageSize")).toEqual([[50]]);
    expect(wrapper.emitted("update:page")).toEqual([[1]]);
  });

  test("翻页：change 携带当前 pageSize", async () => {
    const wrapper = mountCrud({ pageSize: 20 });
    // total=200/pageSize=20 → 10 页；当前第 1 页时可见页码为 [1, 2, …, 10]
    const pageBtn = wrapper.findAll("button.yd-pagination__btn").find((b) => b.text() === "2");
    expect(pageBtn, "应渲染出第 2 页按钮").toBeTruthy();
    await pageBtn!.trigger("click");

    expect(wrapper.emitted("change")).toEqual([[{ page: 2, pageSize: 20 }]]);
    // 翻页不应改 pageSize
    expect(wrapper.emitted("update:pageSize")).toBeFalsy();
  });

  test("翻页必须回写 update:page，否则受控 page 不更新、分页器弹回旧页码", async () => {
    const wrapper = mountCrud({ pageSize: 20 });
    const pageBtn = wrapper.findAll("button.yd-pagination__btn").find((b) => b.text() === "2");
    expect(pageBtn, "应渲染出第 2 页按钮").toBeTruthy();
    await pageBtn!.trigger("click");

    // 与改 pageSize 路径同因：没有这条回写，v-model:page 完全失效
    expect(wrapper.emitted("update:page")).toEqual([[2]]);
  });

  test("受控 v-model:page 下翻到第 2 页后高亮保持在第 2 页", async () => {
    const Host = defineComponent({
      setup() {
        const page = ref(1);
        return () =>
          h(YdCrudPage, {
            columns,
            data: [],
            total: 200,
            pageSize: 20,
            page: page.value,
            "onUpdate:page": (v: number) => (page.value = v),
          });
      },
    });
    const wrapper = mount(Host, { global: { stubs } });
    const pageBtn = wrapper.findAll("button.yd-pagination__btn").find((b) => b.text() === "2");
    expect(pageBtn, "应渲染出第 2 页按钮").toBeTruthy();
    await pageBtn!.trigger("click");
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".yd-pagination__btn--active").text()).toBe("2");
  });
});
