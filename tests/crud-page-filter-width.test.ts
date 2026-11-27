/**
 * `YdCrudPage` 筛选控件宽度归一。
 *
 * `CrudPageFilter.width` 的文档写「输入组件宽度（默认 '200px'）」，
 * 实现是 `filter.width ?? 200` 后拼 `${raw}px`。实测修复前：
 *
 * | 输入         | minWidth       | width |
 * | ------------ | -------------- | ----- |
 * | `NaN`        | `"NaNpx"`（丢弃） | `""`  |
 * | `Infinity`   | `"Infinitypx"`（丢弃） | `""`  |
 * | `-100`       | `"-100px"`（丢弃） | `""`  |
 *
 * `??` 只兜 `null` / `undefined`；`NaN` 是合法 `number`，`vue-tsc` 与三道 prop
 * 门禁（prop-drift 只比名字 / prop-values 只认字符串字面量 union）全部放行。
 * 浏览器丢弃非法声明后，控件失去文档承诺的 200px 兜底宽度。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdCrudPage from "../src/components/layout/crud-page/crud-page.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

function mountWithWidth(width: string | number) {
  return mount(YdCrudPage, {
    props: {
      columns: [{ key: "a", title: "A" }],
      dataSource: [],
      filters: [{ key: "a", label: "A", width }],
    },
    attachTo: document.body,
  });
}

function controlStyle() {
  const el = document.querySelector(".yd-crud-page__filter-control") as HTMLElement | null;
  if (!el) throw new Error("filter control not found");
  return { minWidth: el.style.minWidth, width: el.style.width };
}

describe("YdCrudPage — filter.width 归一", () => {
  test("对照：未传 width 时为 200px", async () => {
    const w = mount(YdCrudPage, {
      props: {
        columns: [{ key: "a", title: "A" }],
        dataSource: [],
        filters: [{ key: "a", label: "A" }],
      },
      attachTo: document.body,
    });
    await nextTick();
    expect(controlStyle()).toEqual({ minWidth: "200px", width: "200px" });
    w.unmount();
  });

  test("对照：合法数字与字符串原样生效", async () => {
    const num = mountWithWidth(320);
    await nextTick();
    expect(controlStyle()).toEqual({ minWidth: "320px", width: "320px" });
    num.unmount();

    document.body.innerHTML = "";
    const str = mountWithWidth("12rem");
    await nextTick();
    expect(controlStyle()).toEqual({ minWidth: "12rem", width: "12rem" });
    str.unmount();
  });

  test.each([
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["-Infinity", Number.NEGATIVE_INFINITY],
    ["负数", -100],
    ["0", 0],
  ])("非法数值 %s 回落到 200px（修复前 CSS 声明被丢弃）", async (_label, width) => {
    const w = mountWithWidth(width);
    await nextTick();
    expect(controlStyle()).toEqual({ minWidth: "200px", width: "200px" });
    w.unmount();
  });

  test("空字符串回落到 200px", async () => {
    const w = mountWithWidth("");
    await nextTick();
    expect(controlStyle()).toEqual({ minWidth: "200px", width: "200px" });
    w.unmount();
  });
});
