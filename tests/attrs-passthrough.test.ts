/**
 * `inheritAttrs: false` 的组件必须**显式**把 `$attrs` 绑到根元素。
 *
 * 未绑定时消费者传的 `class` / `style` / `data-*` / `aria-*` 会被**静默丢弃** ——
 * 不报错、不警告、屏幕上只是少了一块。实测修复前：
 *
 * ```
 * <YdCrudPage class="my-cls" data-x="1">  →  <div class="yd-crud-page">
 * ```
 *
 * `class` 丢失意味着布局类（`col-span-2` / `h-full`）与测试选择器（`data-testid`）
 * 全部失效，而 `vue-tsc` 与 27 个守卫都看不见。
 *
 * ⚠️ 无渲染组件（`YdTableColumn`）正确地不绑 —— 它不产出 DOM，`inheritAttrs: false`
 * 是设计意图，不在本测试范围内。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import type { Component } from "vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";
import YdColorPicker from "../src/components/base/color-picker/color-picker.vue";
import YdCrudPage from "../src/components/layout/crud-page/crud-page.vue";
import YdFilterCriteria from "../src/components/form/filter-criteria/filter-criteria.vue";
import YdImage from "../src/components/data-display/image/image.vue";

const ATTRS = { class: "consumer-cls", "data-testid": "probe" };

const CASES: [string, Component, Record<string, unknown>][] = [
  ["YdTreeSelect", YdTreeSelect, { modelValue: "", treeData: [] }],
  ["YdColorPicker", YdColorPicker, { modelValue: "" }],
  ["YdCrudPage", YdCrudPage, { columns: [], data: [] }],
  ["YdFilterCriteria", YdFilterCriteria, { filters: [] }],
  ["YdImage", YdImage, { src: "x.png", alt: "a" }],
];

describe("attrs passthrough on inheritAttrs:false components", () => {
  test.each(CASES)("%s keeps consumer class and data-*", (_name, C, props) => {
    const w = mount(C, { props: props as never, attrs: ATTRS });
    const html = w.html();
    expect(html).toContain("consumer-cls");
    expect(html).toContain('data-testid="probe"');
    w.unmount();
  });

  test("YdColorPicker does not duplicate a consumer-supplied id", () => {
    // id 由 mergedId 消费并落在内部 <input>；若同时透传到根 div，
    // 同一 id 会在文档里出现两次（重复 id → label/aria 找错元素）
    const w = mount(YdColorPicker, {
      props: { modelValue: "", editable: true },
      attrs: { id: "consumer-picker-id" },
    });
    const html = w.html();
    expect((html.match(/consumer-picker-id/g) ?? []).length).toBe(1);
    w.unmount();
  });
});
