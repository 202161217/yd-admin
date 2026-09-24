/**
 * YdFilterCriteria filter-criteria component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdFilterCriteria from "../src/components/form/filter-criteria/filter-criteria.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdFilterCriteria", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("renders with no filters", () => {
    wrapper = mount(YdFilterCriteria);
    expect(wrapper.find(".yd-filter-criteria").exists()).toBe(true);
  });

  test("shows query and reset buttons by default", () => {
    wrapper = mount(YdFilterCriteria);
    const buttons = wrapper.findAll("button");
    expect(buttons.length).toBeGreaterThanOrEqual(2);
  });

  test("hideToolbar hides buttons", () => {
    wrapper = mount(YdFilterCriteria, { props: { hideToolbar: true } });
    expect(wrapper.find(".yd-filter-criteria__toolbar").exists()).toBe(false);
  });

  test("showQuery false and showReset false hides entire toolbar", () => {
    wrapper = mount(YdFilterCriteria, { props: { showQuery: false, showReset: false } });
    expect(wrapper.find(".yd-filter-criteria__toolbar").exists()).toBe(false);
  });

  test("showReset false hides reset button", () => {
    wrapper = mount(YdFilterCriteria, { props: { showReset: false } });
    const buttons = wrapper.findAll("button");
    expect(buttons.length).toBe(1);
  });

  test("input filter renders", () => {
    wrapper = mount(YdFilterCriteria, {
      props: {
        filters: [{ type: "input", field: "name", label: "Name" }],
      },
    });
    expect(wrapper.find(".yd-filter-criteria__filter-item").exists()).toBe(true);
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("select filter renders", () => {
    wrapper = mount(YdFilterCriteria, {
      props: {
        filters: [
          {
            type: "select",
            field: "status",
            label: "Status",
            options: [
              { label: "Active", value: 1 },
              { label: "Inactive", value: 0 },
            ],
          },
        ],
      },
    });
    expect(wrapper.find(".yd-filter-criteria__filter-item").exists()).toBe(true);
  });

  test("query emits query event with current values", async () => {
    wrapper = mount(YdFilterCriteria, {
      props: {
        filters: [{ type: "input", field: "name", label: "Name" }],
        modelValue: { name: "test" },
      },
    });
    const queryBtn = wrapper.findAll("button").find((b) => b.text().includes("查询"));
    await queryBtn!.trigger("click");
    expect(wrapper.emitted("query")).toBeTruthy();
    expect(wrapper.emitted("query")![0][0]).toEqual({ name: "test" });
  });

  test("reset clears values and emits reset", async () => {
    wrapper = mount(YdFilterCriteria, {
      props: {
        filters: [{ type: "input", field: "name", label: "Name" }],
        modelValue: { name: "test" },
      },
    });
    const resetBtn = wrapper.findAll("button").find((b) => b.text().includes("重置"));
    await resetBtn!.trigger("click");
    expect(wrapper.emitted("reset")).toBeTruthy();
    expect(wrapper.emitted("update:modelValue")).toBeTruthy();
  });

  test("loading prop sets loading state", () => {
    wrapper = mount(YdFilterCriteria, {
      props: {
        loading: true,
        filters: [{ type: "input", field: "name", label: "Name" }],
      },
    });
    expect(wrapper.find(".yd-filter-criteria").exists()).toBe(true);
    const buttons = wrapper.findAll("button");
    expect(buttons.length).toBeGreaterThanOrEqual(1);
  });

  test("custom button config", () => {
    wrapper = mount(YdFilterCriteria, {
      props: {
        queryButton: { text: "Search", variant: "success" },
        resetButton: { text: "Clear" },
      },
    });
    const buttons = wrapper.findAll("button");
    const search = buttons.find((b) => b.text() === "Search");
    const clear = buttons.find((b) => b.text() === "Clear");
    expect(search).toBeDefined();
    expect(clear).toBeDefined();
    // 变体必须真正落到 YdButton 的 class 上
    expect(search!.classes()).toContain("yd-button--success");
    expect(clear!.classes()).toContain("yd-button--outline");
  });

  test("default button variants reach the rendered button", () => {
    wrapper = mount(YdFilterCriteria, { props: {} });
    const buttons = wrapper.findAll("button");
    expect(buttons.some((b) => b.classes().includes("yd-button--primary"))).toBe(true);
    expect(buttons.some((b) => b.classes().includes("yd-button--outline"))).toBe(true);
  });

  test("custom filter slot", () => {
    wrapper = mount(YdFilterCriteria, {
      props: {
        filters: [{ type: "custom", field: "custom" }],
      },
      slots: {
        "filter-custom": "<div class='custom-filter'>Custom</div>",
      },
    });
    expect(wrapper.find(".custom-filter").exists()).toBe(true);
  });

  test("toolbar-left slot", () => {
    wrapper = mount(YdFilterCriteria, {
      slots: {
        "toolbar-left": "<span>Left content</span>",
      },
    });
    expect(wrapper.text()).toContain("Left content");
  });

  test("toolbar-actions slot overrides buttons", () => {
    wrapper = mount(YdFilterCriteria, {
      slots: {
        "toolbar-actions": "<button>Custom Action</button>",
      },
    });
    expect(wrapper.findAll("button").length).toBe(1);
    expect(wrapper.find("button").text()).toBe("Custom Action");
  });

  test("checkbox filter renders", () => {
    wrapper = mount(YdFilterCriteria, {
      props: {
        filters: [
          {
            type: "checkbox",
            field: "tags",
            label: "Tags",
            options: [{ label: "A", value: "a" }],
          },
        ],
      },
    });
    expect(wrapper.find(".yd-filter-criteria__filter-item").exists()).toBe(true);
  });

  test("radio filter renders", () => {
    wrapper = mount(YdFilterCriteria, {
      props: {
        filters: [
          {
            type: "radio",
            field: "gender",
            label: "Gender",
            options: [{ label: "Male", value: "m" }],
          },
        ],
      },
    });
    expect(wrapper.find(".yd-filter-criteria__filter-item").exists()).toBe(true);
  });
});
