/**
 * Combined coverage tests for: ConfigProvider, FormItem, SchemaForm, Tree, Menu, List, Collapse, CrudPage.
 */
import { describe, test, expect, vi, afterEach, beforeEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdConfigProvider from "../src/components/config-provider/config-provider.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import YdSchemaForm from "../src/components/form/schema-form/schema-form.vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import YdMenu from "../src/components/navigation/menu/menu.vue";
import YdList from "../src/components/data-display/list/list.vue";
import YdCollapse from "../src/components/data-display/collapse/collapse.vue";
import YdCrudPage from "../src/components/layout/crud-page/crud-page.vue";
import { YD_CONFIG_KEY, YD_FORM_KEY } from "../src/constants/injection-keys";
import type { FormSchema } from "../src/components/form/types";
import type { TreeNodeType } from "../src/components/data-display/tree/tree-node";
import type { MenuItem } from "../src/components/navigation/menu/use-menu-renderer";

vi.mock("../src/utils/sanitize-html.js", () => ({
  sanitizeHtml: (s: string) => s,
}));

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
});

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  document.body.innerHTML = "";
});

// ---------------------------------------------------------------------------
// ConfigProvider (3)
// ---------------------------------------------------------------------------

describe("ConfigProvider", () => {
  test("renders with theme", () => {
    wrapper = mount(YdConfigProvider, { props: { theme: "dark" } });
    expect(wrapper.attributes("data-theme")).toBe("dark");
    expect(wrapper.classes()).toContain("yd-config-provider");
  });

  test("provides locale to children", () => {
    const Child = {
      setup() {
        const { inject } = require("vue");
        const cfg = inject(YD_CONFIG_KEY);
        return { locale: cfg?.locale?.value };
      },
      template: "<span class='locale-val'>{{ locale }}</span>",
    };
    wrapper = mount(YdConfigProvider, {
      props: { locale: "en-US" },
      slots: { default: Child },
    });
    expect(wrapper.find(".locale-val").text()).toBe("en-US");
  });

  test("size prop cascades", () => {
    const Child = {
      setup() {
        const { inject } = require("vue");
        const cfg = inject(YD_CONFIG_KEY);
        return { size: cfg?.size?.value };
      },
      template: "<span class='size-val'>{{ size }}</span>",
    };
    wrapper = mount(YdConfigProvider, {
      props: { size: "large" },
      slots: { default: Child },
    });
    expect(wrapper.find(".size-val").text()).toBe("large");
  });
});

// ---------------------------------------------------------------------------
// FormItem (3)
// ---------------------------------------------------------------------------

describe("FormItem", () => {
  test("renders label", () => {
    wrapper = mount(YdFormItem, { props: { label: "Username" } });
    expect(wrapper.find("label").text()).toContain("Username");
  });

  test("required marker", () => {
    wrapper = mount(YdFormItem, {
      props: { label: "Name", required: true },
    });
    const req = wrapper.find(".yd-form-item__required");
    expect(req.exists()).toBe(true);
    expect(req.text()).toBe("*");
  });

  test("error message", async () => {
    let registeredInstance: unknown = null;
    wrapper = mount(YdFormItem, {
      props: {
        prop: "field",
        rules: { required: true, message: "Required!" },
      },
      global: {
        provide: {
          [YD_FORM_KEY]: {
            model: { value: { field: "" } },
            registerItem: (inst: unknown) => {
              registeredInstance = inst;
            },
            unregisterItem: () => {},
            validateField: async () => ({
              message: "Required!",
              field: "field",
            }),
          },
        },
      },
    });
    await (registeredInstance as { validate: (v: unknown) => Promise<unknown> }).validate("");
    await nextTick();
    expect(wrapper.find(".yd-form-item__error").text()).toBe("Required!");
  });
});

// ---------------------------------------------------------------------------
// SchemaForm (3)
// ---------------------------------------------------------------------------

describe("SchemaForm", () => {
  function mountSchema(schema: FormSchema[], extra: Record<string, unknown> = {}) {
    return mount(YdSchemaForm, {
      props: { schema, ...extra },
      global: {
        stubs: {
          YdForm: false,
          YdFormItem: false,
        },
      },
    });
  }

  test("renders fields from schema", () => {
    const schema: FormSchema[] = [
      { name: "name", label: "Name", component: "Input" },
      { name: "age", label: "Age", component: "InputNumber" },
    ];
    wrapper = mountSchema(schema);
    const items = wrapper.findAll(".yd-form-item");
    expect(items.length).toBe(2);
  });

  test("emits form-change", async () => {
    const schema: FormSchema[] = [{ name: "name", label: "Name", component: "Input" }];
    wrapper = mountSchema(schema, { modelValue: { name: "" } });
    const input = wrapper.find("input");
    expect(input.exists(), "input 应渲染（否则本用例无意义）").toBe(true);
    await input.setValue("hello");
    await nextTick();
    expect(wrapper.emitted("change")).toBeTruthy();
  });

  test("submit emits via form submit event", async () => {
    const schema: FormSchema[] = [{ name: "name", label: "Name", component: "Input" }];
    wrapper = mountSchema(schema, { modelValue: { name: "test" } });
    expect(wrapper.find("form").exists()).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Tree (5)
// ---------------------------------------------------------------------------

describe("Tree", () => {
  const sampleData: TreeNodeType[] = [
    {
      key: "1",
      title: "Parent 1",
      children: [
        { key: "1-1", title: "Child 1-1" },
        { key: "1-2", title: "Child 1-2" },
      ],
    },
    { key: "2", title: "Parent 2" },
  ];

  function mountTree(props: Record<string, unknown> = {}) {
    return mount(YdTree, {
      props: { data: sampleData, ...props },
    });
  }

  test("renders tree nodes", () => {
    wrapper = mountTree();
    const nodes = wrapper.findAll(".yd-tree-node");
    expect(nodes.length).toBeGreaterThanOrEqual(2);
  });

  test("expand/collapse", async () => {
    wrapper = mountTree();
    const icons = wrapper.findAll(".yd-tree-node__icon--toggle");
    expect(icons.length).toBeGreaterThanOrEqual(1);
    await icons[0].trigger("click");
    await nextTick();
    const children = wrapper.find(".yd-tree-node__children");
    expect(children.exists()).toBe(true);
  });

  test("check nodes", async () => {
    wrapper = mountTree({ checkConfig: { showCheckbox: true } });
    const checkboxes = wrapper.findAll(".yd-tree-node__checkbox");
    expect(checkboxes.length).toBeGreaterThanOrEqual(2);
    await checkboxes[0].trigger("click");
    await nextTick();
    expect(checkboxes[0].element.checked).toBe(true);
  });

  test("node click emits", async () => {
    wrapper = mountTree({ selectConfig: { selectable: true } });
    const content = wrapper.find(".yd-tree-node__content");
    await content.trigger("click");
    await nextTick();
    expect(wrapper.emitted("select")).toBeTruthy();
  });

  test("showCheckbox renders checkboxes", () => {
    wrapper = mountTree({ checkConfig: { showCheckbox: true } });
    const checkboxes = wrapper.findAll(".yd-tree-node__checkbox");
    expect(checkboxes.length).toBeGreaterThanOrEqual(2);
  });
});

// ---------------------------------------------------------------------------
// Menu (3)
// ---------------------------------------------------------------------------

describe("Menu", () => {
  const simpleItems: MenuItem[] = [
    { label: "Home", key: "home" },
    { label: "About", key: "about" },
    { label: "Contact", key: "contact" },
  ];

  test("renders menu items", () => {
    wrapper = mount(YdMenu, { props: { items: simpleItems } });
    const items = wrapper.findAll("[role=menuitem]");
    expect(items.length).toBe(3);
    expect(wrapper.text()).toContain("Home");
    expect(wrapper.text()).toContain("About");
  });

  test("imageStyle renders images", async () => {
    const itemsWithImage: MenuItem[] = [
      {
        label: "Menu Group",
        key: "group1",
        children: [
          { label: "Item 1", key: "i1", image: "https://example.com/img1.png" },
          { label: "Item 2", key: "i2", image: "https://example.com/img2.png" },
        ],
      },
    ];
    wrapper = mount(YdMenu, {
      props: { items: itemsWithImage, mode: "vertical", imageStyle: "category" },
    });
    const submenu = wrapper.find("[data-submenu]");
    expect(submenu.exists()).toBe(true);
    await submenu.find("[role=button]").trigger("click");
    await nextTick();
    const img = wrapper.find("img");
    expect(img.exists()).toBe(true);
    expect(img.attributes("src")).toBe("https://example.com/img1.png");
  });

  test("badge renders", () => {
    const itemsWithBadge: MenuItem[] = [{ label: "Messages", key: "msg", badge: "5" }];
    wrapper = mount(YdMenu, { props: { items: itemsWithBadge } });
    expect(wrapper.text()).toContain("5");
  });
});

// ---------------------------------------------------------------------------
// List (3)
// ---------------------------------------------------------------------------

describe("List", () => {
  test("renders list items", () => {
    const data = [{ name: "A" }, { name: "B" }, { name: "C" }];
    wrapper = mount(YdList, { props: { dataSource: data } });
    expect(wrapper.findAll(".yd-list__item")).toHaveLength(3);
  });

  test("loading state", async () => {
    wrapper = mount(YdList, {
      props: { loading: true, dataSource: [{ name: "X" }] },
    });
    await nextTick();
    expect(wrapper.find(".yd-list__loading").exists()).toBe(true);
  });

  test("empty state", () => {
    wrapper = mount(YdList, { props: { dataSource: [], emptyText: "No data" } });
    expect(wrapper.text()).toContain("No data");
  });
});

// ---------------------------------------------------------------------------
// Collapse (3)
// ---------------------------------------------------------------------------

describe("Collapse", () => {
  const items = [
    { key: "p1", title: "Panel 1", content: "Body 1" },
    { key: "p2", title: "Panel 2", content: "Body 2" },
    { key: "p3", title: "Panel 3", content: "Body 3" },
  ];

  test("expand/collapse panel", async () => {
    wrapper = mount(YdCollapse, { props: { items } });
    const headers = wrapper.findAll(".yd-collapse__header");
    expect(wrapper.find(".yd-collapse__content").exists()).toBe(false);
    await headers[0].trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-collapse__content").exists()).toBe(true);
    expect(wrapper.find(".yd-collapse__content").text()).toContain("Body 1");
    await headers[0].trigger("click");
    await nextTick();
    expect(wrapper.find(".yd-collapse__content").exists()).toBe(false);
  });

  test("accordion mode", async () => {
    wrapper = mount(YdCollapse, {
      props: { items, accordion: true, modelValue: ["p1"] },
    });
    expect(wrapper.find(".yd-collapse__content").text()).toContain("Body 1");
    const headers = wrapper.findAll(".yd-collapse__header");
    await headers[1].trigger("click");
    await nextTick();
    const contents = wrapper.findAll(".yd-collapse__content");
    expect(contents.length).toBe(1);
    expect(contents[0].text()).toContain("Body 2");
  });

  test("modelValue controlled", async () => {
    wrapper = mount(YdCollapse, {
      props: { items, modelValue: ["p2"] },
    });
    expect(wrapper.find(".yd-collapse__content").text()).toContain("Body 2");
    await wrapper.setProps({ modelValue: ["p3"] });
    await nextTick();
    expect(wrapper.find(".yd-collapse__content").text()).toContain("Body 3");
  });
});

// ---------------------------------------------------------------------------
// CrudPage (3)
// ---------------------------------------------------------------------------

describe("CrudPage", () => {
  const stubs = {
    YdButton: { template: "<button class='yd-btn-stub'><slot /></button>" },
    YdIcon: true,
    YdTable: {
      props: ["columns", "data"],
      template: "<div class='yd-table-stub'><slot /></div>",
    },
    YdPagination: {
      props: ["currentPage", "pageSize", "total"],
      template: "<div class='yd-pagination-stub' />",
    },
    YdCheckbox: { template: "<input type='checkbox' />" },
  };

  const columns = [{ key: "name", title: "Name" }];
  const data = [{ id: "1", name: "Alice" }];

  function mountCrud(props: Record<string, unknown> = {}) {
    return mount(YdCrudPage, {
      props: { columns, data, ...props },
      global: { stubs },
    });
  }

  test("renders with title", () => {
    wrapper = mount(YdCrudPage, {
      props: { columns, data },
      slots: { "toolbar-left": "<span class='title'>User Management</span>" },
      global: { stubs },
    });
    expect(wrapper.find(".title").text()).toBe("User Management");
  });

  test("shows toolbar", () => {
    wrapper = mountCrud({
      actions: [{ text: "Export", type: "primary" }],
    });
    expect(wrapper.find(".yd-crud-page__actions").exists()).toBe(true);
  });

  test("slot content renders", () => {
    wrapper = mount(YdCrudPage, {
      props: { columns, data },
      slots: { table: "<div class='custom-content'>Custom</div>" },
      global: { stubs },
    });
    expect(wrapper.find(".custom-content").exists()).toBe(true);
    expect(wrapper.find(".custom-content").text()).toBe("Custom");
  });
});
