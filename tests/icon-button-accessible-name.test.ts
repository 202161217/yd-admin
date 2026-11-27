import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTransfer from "../src/components/base/transfer/transfer.vue";
import YdTable from "../src/components/data-display/table/table.vue";
import YdSchemaForm from "../src/components/form/schema-form/schema-form.vue";
import { setLocale } from "../src/locales";

/**
 * 图标按钮必须有一个可访问名称（WCAG 4.1.2 Name, Role, Value）。
 *
 * 判据落在 `aria-label` 的**实际值**上，而不是「属性存在」：`aria-label=""` 与没有
 * 属性对读屏软件是等价的，两者都不构成名字。
 */
function nameOf(el: Element): string {
  return (el.getAttribute("aria-label") ?? "").trim();
}

describe("transfer 迁移按钮与全选复选框的可访问名", () => {
  test("四个迁移按钮都有非空 aria-label，且四个名字互不相同", async () => {
    const wrapper = mount(YdTransfer, {
      props: {
        data: [
          { value: "a", label: "Alpha" },
          { value: "b", label: "Beta" },
        ],
        modelValue: [],
      },
      attachTo: document.body,
    });
    await nextTick();

    const buttons = wrapper.findAll(".yd-transfer__actions button");
    expect(buttons).toHaveLength(4);
    const names = buttons.map((b) => nameOf(b.element));
    for (const [i, n] of names.entries()) {
      expect(n, `按钮 ${i} 缺少 aria-label`).not.toBe("");
    }
    // 四个按钮只有两个方向 × 两种粒度，名字两两不同才分得清「移一个」与「全移」
    expect(new Set(names).size).toBe(4);
    wrapper.unmount();
  });

  test("迁移按钮的 aria-label 随语言切换", async () => {
    await setLocale("en-US");
    const wrapper = mount(YdTransfer, {
      props: { data: [{ value: "a", label: "Alpha" }], modelValue: [] },
      attachTo: document.body,
    });
    await nextTick();
    const en = wrapper.findAll(".yd-transfer__actions button").map((b) => nameOf(b.element));
    expect(en).toEqual(["Move Right", "Move Left", "Move All Right", "Move All Left"]);
    wrapper.unmount();
    await setLocale("zh-CN");
  });

  test("默认 titles 下面板头复选框有可读标签（不是空串）", async () => {
    const wrapper = mount(YdTransfer, {
      props: {
        data: [
          { value: "a", label: "Alpha" },
          { value: "b", label: "Beta" },
        ],
      },
      attachTo: document.body,
    });
    await nextTick();
    const labels = wrapper.findAll(".yd-transfer__panel-header .yd-checkbox__label");
    expect(labels).toHaveLength(2);
    for (const l of labels) expect(l.text().trim()).not.toBe("");
    wrapper.unmount();
  });

  test("正向对照：显式传 titles 时用户文案优先于默认回退", async () => {
    const wrapper = mount(YdTransfer, {
      props: {
        data: [{ value: "a", label: "Alpha" }],
        titles: ["自定义源", "自定义目标"],
      },
      attachTo: document.body,
    });
    await nextTick();
    const texts = wrapper
      .findAll(".yd-transfer__panel-header .yd-checkbox__label")
      .map((l) => l.text().trim());
    expect(texts).toEqual(["自定义源", "自定义目标"]);
    wrapper.unmount();
  });
});

describe("table 筛选 / 缩放按钮的可访问名", () => {
  test("可筛选列的筛选按钮有 aria-label 且带上列标题", async () => {
    const wrapper = mount(YdTable, {
      props: {
        data: [{ id: 1, name: "x" }],
        columns: [
          { key: "id", title: "编号" },
          { key: "name", title: "名称", filterable: true },
        ],
      },
      attachTo: document.body,
    });
    await nextTick();
    const filterBtn = wrapper.find(".yd-table__filter-btn");
    expect(filterBtn.exists()).toBe(true);
    expect(nameOf(filterBtn.element)).toContain("名称");
    wrapper.unmount();
  });

  test("工具栏缩放按钮有 aria-label 与 aria-pressed", async () => {
    const wrapper = mount(YdTable, {
      props: {
        data: [{ id: 1 }],
        columns: [{ key: "id", title: "ID" }],
        toolbarConfig: { zoom: true },
      },
      attachTo: document.body,
    });
    await nextTick();
    const zoomBtn = wrapper.findAll(".yd-table__toolbar-btn").find((b) => nameOf(b.element) !== "");
    expect(zoomBtn, "未找到带 aria-label 的工具栏按钮").toBeTruthy();
    expect(zoomBtn!.attributes("aria-pressed")).toBe("false");
    wrapper.unmount();
  });
});

describe("schema-form 分组折叠按钮的可访问名", () => {
  test("折叠按钮的 aria-label 随展开态切换", async () => {
    const wrapper = mount(YdSchemaForm, {
      props: {
        modelValue: {},
        schema: [
          {
            type: "group",
            title: "分组",
            collapsible: true,
            children: [{ name: "a", type: "input", label: "A" }],
          },
        ],
      },
      attachTo: document.body,
    });
    await nextTick();
    const toggle = wrapper.find(".yd-schema-form__group-toggle");
    expect(toggle.exists()).toBe(true);
    const expandedName = nameOf(toggle.element);
    expect(expandedName).not.toBe("");

    await toggle.trigger("click");
    await nextTick();
    const collapsedName = nameOf(toggle.element);
    expect(collapsedName).not.toBe("");
    // 展开态念「收起」、折叠态念「展开」，两者必须不同
    expect(collapsedName).not.toBe(expandedName);
    wrapper.unmount();
  });
});
