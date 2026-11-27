/**
 * tree / tree-select 的 WAI-ARIA tree 模式结构守卫（第四十四轮）。
 *
 * `role="tree"` 单独存在毫无意义 —— 读屏按 role 取子结构，要求后代里有
 * `role="treeitem"`，并且展开的子项包在 `role="group"` 里。
 *
 * 修复前实测：`YdTree` 的 `role="tree"` 子树里 **treeitem 数量为 0** ——
 * 读屏会把整棵树读成「空树」，键盘上下键虽然在移动选中项，但没有任何语义承载。
 * `YdTreeSelect` 有 treeitem，却缺 `aria-selected` / `aria-level`。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import YdTreeSelect from "../src/components/base/tree-select/tree-select.vue";

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

const data = [
  {
    key: "1",
    title: "Parent",
    children: [
      { key: "1-1", title: "Child A" },
      { key: "1-2", title: "Child B" },
    ],
  },
  { key: "2", title: "Sibling" },
];

function itemByKey(scope: ParentNode, key: string): HTMLElement {
  const el = scope.querySelector<HTMLElement>(`[role='treeitem'][data-node-key='${key}']`);
  expect(el, `treeitem ${key} should exist`).not.toBeNull();
  return el!;
}

/** tree-select 是拍平渲染，用标题精确定位（其 treeitem 是兄弟关系，不含子文本） */
function itemByTitle(title: string): HTMLElement {
  const el = Array.from(document.body.querySelectorAll<HTMLElement>("[role='treeitem']")).find(
    (i) => i.querySelector(".yd-tree-select__node-title")?.textContent === title,
  );
  expect(el, `treeitem "${title}" should exist`).not.toBeNull();
  return el!;
}

describe("YdTree tree semantics", () => {
  test("the tree exposes an accessible name", async () => {
    // ARIA 1.2 对 role=tree 的 Accessible Name 要求是「必须」；缺名时读屏只念「树」
    wrapper = mount(YdTree, { props: { data }, attachTo: document.body });
    await nextTick();
    const tree = wrapper.find("[role='tree']");
    expect(tree.attributes("aria-label")).toBeTruthy();

    // 调用方可覆盖
    wrapper.unmount();
    wrapper = mount(YdTree, { props: { data, ariaLabel: "部门结构" }, attachTo: document.body });
    await nextTick();
    expect(wrapper.find("[role='tree']").attributes("aria-label")).toBe("部门结构");
  });

  test("multiple select mode advertises aria-multiselectable", async () => {
    wrapper = mount(YdTree, {
      props: { data, selectConfig: { selectMode: "multiple" } },
      attachTo: document.body,
    });
    await nextTick();
    expect(wrapper.find("[role='tree']").attributes("aria-multiselectable")).toBe("true");

    wrapper.unmount();
    wrapper = mount(YdTree, {
      props: { data, selectConfig: { selectMode: "single" } },
      attachTo: document.body,
    });
    await nextTick();
    // 单选不写该属性（不是 "false" —— 缺省即单选语义）
    expect(wrapper.find("[role='tree']").attributes("aria-multiselectable")).toBeUndefined();
  });

  test("every visible node is a treeitem inside the tree", async () => {
    wrapper = mount(YdTree, {
      props: { data, treeConfig: { defaultExpandAll: true } },
      attachTo: document.body,
    });
    await nextTick();

    const tree = wrapper.find("[role='tree']");
    expect(tree.exists()).toBe(true);
    const items = tree.element.querySelectorAll("[role='treeitem']");
    expect(items.length).toBe(4);

    // 展开态的子项必须包在 role="group" 里（treeitem 不允许直接嵌套 treeitem）
    const group = tree.element.querySelector("[role='group']");
    expect(group).not.toBeNull();
    expect(group!.querySelectorAll("[role='treeitem']").length).toBe(2);
  });

  test("expanded state and level are exposed per item", async () => {
    wrapper = mount(YdTree, {
      props: { data, treeConfig: { defaultExpandAll: true } },
      attachTo: document.body,
    });
    await nextTick();

    const parent = itemByKey(wrapper.element, "1");
    const child = itemByKey(wrapper.element, "1-1");
    const leaf = itemByKey(wrapper.element, "2");

    expect(parent.getAttribute("aria-expanded")).toBe("true");
    expect(parent.getAttribute("aria-level")).toBe("1");
    expect(child.getAttribute("aria-level")).toBe("2");
    // 叶子不写 aria-expanded（ARIA 规定 leaf 不带该属性）
    expect(leaf.getAttribute("aria-expanded")).toBeNull();
    expect(leaf.getAttribute("aria-level")).toBe("1");
  });

  test("collapsing flips aria-expanded and drops the child items", async () => {
    wrapper = mount(YdTree, {
      props: { data, treeConfig: { defaultExpandAll: true } },
      attachTo: document.body,
    });
    await nextTick();

    const toggle = itemByKey(wrapper.element, "1").querySelector<HTMLElement>(
      ".yd-tree-node__icon--toggle",
    );
    expect(toggle, "parent should render an expand toggle").not.toBeNull();
    await toggle!.dispatchEvent(new Event("click", { bubbles: true }));
    await nextTick();

    const items = wrapper.findAll("[role='treeitem']");
    expect(items.length).toBe(2);
    expect(itemByKey(wrapper.element, "1").getAttribute("aria-expanded")).toBe("false");
  });

  test("selection is reflected in aria-selected", async () => {
    wrapper = mount(YdTree, {
      props: { data, selectConfig: { defaultSelectedKeys: ["2"] } },
      attachTo: document.body,
    });
    await nextTick();
    expect(itemByKey(wrapper.element, "2").getAttribute("aria-selected")).toBe("true");
    expect(itemByKey(wrapper.element, "1").getAttribute("aria-selected")).toBe("false");
  });

  // 方向键移动的是键盘游标（aria-activedescendant），选中的仍是 defaultSelectedKeys。
  // 旧用例名「keyboard navigation moves aria-selected to the next item」描述的正是被移除的
  // 旧语义（导航即选中），且只断言数量 = 1、不看落在哪一项 —— 缺陷实现下也能通过。
  test("keyboard navigation moves aria-activedescendant but keeps the selection", async () => {
    wrapper = mount(YdTree, {
      props: { data, selectConfig: { defaultSelectedKeys: ["2"] } },
      attachTo: document.body,
    });
    await nextTick();
    const root = wrapper.find("[role='tree']");
    // 起点是选中项「2」（扁平列表最后一项），向下无可去之处 —— 用 ArrowUp 回到「1」
    await root.trigger("keydown", { key: "ArrowUp" });
    await nextTick();

    const active = root.attributes("aria-activedescendant");
    expect(active, "键盘游标必须对读屏可见").toBeTruthy();
    const activeEl = document.getElementById(active!);
    expect(activeEl, "aria-activedescendant 必须指向真实节点").not.toBeNull();
    expect(activeEl!.getAttribute("data-node-key")).toBe("1");

    const selected = wrapper
      .findAll("[role='treeitem']")
      .filter((i) => i.attributes("aria-selected") === "true");
    expect(selected.length).toBe(1);
    expect(selected[0]!.attributes("data-node-key")).toBe("2");
  });
});

describe("YdTreeSelect treeitem semantics", () => {
  test("treeitem exposes selected / level / expanded", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData: data, modelValue: "1-1", defaultExpandedKeys: ["1"] },
      attachTo: document.body,
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();

    // 下拉 Teleport 到 body，必须从 document 查询
    const items = document.body.querySelectorAll("[role='treeitem']");
    expect(items.length).toBe(4);

    const parent = itemByKey(document.body, "1");
    expect(parent.getAttribute("aria-level")).toBe("1");
    expect(parent.getAttribute("aria-expanded")).toBe("true");
    expect(parent.getAttribute("aria-selected")).toBe("false");

    const child = itemByKey(document.body, "1-1");
    expect(child.getAttribute("aria-level")).toBe("2");
    // 单选模式下 aria-selected 必须真的标出当前项（旧实现 selectedKeySet 为 null，读屏永远读不到）
    expect(child.getAttribute("aria-selected")).toBe("true");
  });

  test("multiple mode marks every selected node", async () => {
    wrapper = mount(YdTreeSelect, {
      props: {
        treeData: data,
        multiple: true,
        modelValue: ["1-1", "2"],
        defaultExpandedKeys: ["1"],
      },
      attachTo: document.body,
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();

    const selectedKeys = Array.from(document.body.querySelectorAll("[role='treeitem']"))
      .filter((i) => i.getAttribute("aria-selected") === "true")
      .map((i) => i.getAttribute("data-node-key"));
    expect(selectedKeys.sort()).toEqual(["1-1", "2"]);
  });

  test("number keys still match string node keys", async () => {
    // modelValue 允许 string | number，节点 key 是 string；直接 Set.has 会漏标
    wrapper = mount(YdTreeSelect, {
      props: { treeData: data, multiple: true, modelValue: [11, 2] },
      attachTo: document.body,
    });
    await wrapper.find(".yd-tree-select__display").trigger("click");
    await nextTick();
    // 11 不在树里，不应标任何项；2 必须命中
    const selected = Array.from(document.body.querySelectorAll("[role='treeitem']"))
      .filter((i) => i.getAttribute("aria-selected") === "true")
      .map((i) => i.getAttribute("data-node-key"));
    expect(selected).toEqual(["2"]);
  });

  test("combobox points at the tree and announces the highlighted item", async () => {
    wrapper = mount(YdTreeSelect, {
      props: { treeData: data, defaultExpandedKeys: ["1"] },
      attachTo: document.body,
    });
    const display = wrapper.find(".yd-tree-select__display");
    // 名字必填：role=combobox 没有可访问名时读屏只念「组合框」
    expect(display.attributes("aria-label")).toBeTruthy();
    await display.trigger("click");
    await nextTick();

    const controls = display.attributes("aria-controls");
    expect(controls, "open combobox must reference its tree").toBeTruthy();
    const tree = document.getElementById(controls!);
    expect(tree, "aria-controls must resolve to a real node").not.toBeNull();
    expect(tree!.getAttribute("role")).toBe("tree");
    expect(tree!.getAttribute("aria-label")).toBeTruthy();

    // 键盘高亮只有 CSS 类名，读屏完全看不见 —— 必须靠 aria-activedescendant
    await display.trigger("keydown", { key: "ArrowDown" });
    await display.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const active = display.attributes("aria-activedescendant");
    expect(active, "keyboard highlight must be announced").toBeTruthy();
    const optionEl = document.getElementById(active!);
    expect(optionEl, "aria-activedescendant must resolve").not.toBeNull();
    expect(optionEl!.classList.contains("yd-tree-select__node--focused")).toBe(true);
  });

  test("closed combobox drops the dangling references", async () => {
    wrapper = mount(YdTreeSelect, { props: { treeData: data }, attachTo: document.body });
    const display = wrapper.find(".yd-tree-select__display");
    await display.trigger("click");
    await nextTick();
    await display.trigger("click");
    await nextTick();
    expect(display.attributes("aria-controls")).toBeUndefined();
    expect(display.attributes("aria-activedescendant")).toBeUndefined();
  });

  test("non-filterable mode responds to arrow keys", async () => {
    // 修复前：无 filterable 时触发器不是 input，键盘处理只挂在 input 上 ⇒ 方向键完全无响应
    wrapper = mount(YdTreeSelect, {
      props: { treeData: data, defaultExpandedKeys: ["1"] },
      attachTo: document.body,
    });
    const display = wrapper.find(".yd-tree-select__display");
    await display.trigger("click");
    await nextTick();
    await display.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const focused = document.body.querySelectorAll(".yd-tree-select__node--focused");
    expect(focused.length, "ArrowDown must move the highlight").toBe(1);
  });

  test("virtual scroll highlights the item the index points at", async () => {
    // 修复前：nodeClasses 拿切片内的相对 index 比全局 focusedIndex，滚动后高亮消失
    const many = Array.from({ length: 200 }, (_, i) => ({ key: `k${i}`, title: `Node ${i}` }));
    wrapper = mount(YdTreeSelect, {
      props: {
        treeData: many,
        virtualScroll: true,
        dropdownHeight: 96,
        rowHeight: 32,
        overscan: 1,
      },
      attachTo: document.body,
    });
    const display = wrapper.find(".yd-tree-select__display");
    await display.trigger("click");
    await nextTick();
    for (let i = 0; i < 5; i++) await display.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    const focused = document.body.querySelector(".yd-tree-select__node--focused");
    expect(focused, "highlight must stay visible after virtual slicing").not.toBeNull();
    expect(focused!.textContent).toContain("Node 4");
  });
});
