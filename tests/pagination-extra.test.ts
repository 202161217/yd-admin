/**
 * YdPagination 补充测试 — 覆盖 size changer、quick jumper、simple 模式、
 * 越界 page 不 emit、watch 重置 jumpPage、showTotal 等分支。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdPagination from "../src/components/navigation/pagination/pagination.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdPagination (extra)", () => {
  test("renders total when showTotal is set", () => {
    const wrapper = mount(YdPagination, { props: { total: 100, showTotal: true } });
    expect(wrapper.find(".yd-pagination__total").exists()).toBe(true);
    expect(wrapper.text()).toContain("100");
  });

  test("size changer emits update:pageSize and resets to page 1", async () => {
    const wrapper = mount(YdPagination, {
      props: { total: 200, pageSize: 10, currentPage: 3, showSizeChanger: true },
    });
    const select = wrapper.find("select.yd-pagination__size-changer") as any;
    await select.setValue("50");
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("update:pageSize")![0]).toEqual([50]);
    expect(wrapper.emitted("update:currentPage")![0]).toEqual([1]);
  });

  test("quick jumper navigates to a valid page on Enter", async () => {
    const wrapper = mount(YdPagination, {
      props: { total: 200, pageSize: 10, currentPage: 1, showQuickJumper: true },
    });
    const input = wrapper.find("input.yd-pagination__input") as any;
    await input.setValue("5");
    await input.trigger("keyup", { key: "Enter" });
    expect(wrapper.emitted("update:currentPage")![0]).toEqual([5]);
    expect(wrapper.emitted("update:currentPage")![0]).toEqual([5]);
  });

  test("quick jumper does not emit for out-of-range page", async () => {
    const wrapper = mount(YdPagination, {
      props: { total: 200, pageSize: 10, currentPage: 1, showQuickJumper: true },
    });
    const input = wrapper.find("input.yd-pagination__input") as any;
    await input.setValue("99");
    await input.trigger("keyup", { key: "Enter" });
    expect(wrapper.emitted("update:currentPage")).toBeFalsy();
  });

  test("clicking prev/next out of bounds does not emit", async () => {
    const wrapper = mount(YdPagination, {
      props: { total: 50, pageSize: 10, currentPage: 1 },
    });
    const buttons = wrapper.findAll("button.yd-pagination__btn");
    // first button is prev (disabled on page 1)
    await buttons[0].trigger("click");
    expect(wrapper.emitted("update:currentPage")).toBeFalsy();
  });

  test("simple mode shows only the current page", () => {
    const wrapper = mount(YdPagination, {
      props: { total: 200, pageSize: 10, currentPage: 4, simple: true },
    });
    const text = wrapper.text();
    expect(text).toContain("4");
    expect(text).not.toContain("…");
  });

  test("size prop applies size class", () => {
    const wrapper = mount(YdPagination, { props: { total: 20, size: "small" } });
    expect(wrapper.find(".yd-pagination").classes()).toContain("yd-pagination--small");
  });

  test("changing pageSize resets the jump input value to 1", async () => {
    const wrapper = mount(YdPagination, {
      props: {
        total: 200,
        pageSize: 10,
        currentPage: 5,
        showSizeChanger: true,
        showQuickJumper: true,
      },
    });
    const select = wrapper.find("select.yd-pagination__size-changer") as any;
    await select.setValue("20");
    await wrapper.vm.$nextTick();
    const input = wrapper.find("input.yd-pagination__input") as any;
    // jump input still reflects jumpPage ref (reset to 1 by watch)
    expect(wrapper.emitted("update:currentPage")![0]).toEqual([1]);
    expect(input.element.value).toBe("1");
  });
});
