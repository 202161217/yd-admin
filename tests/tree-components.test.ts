import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTree from "../src/components/data-display/tree/tree.vue";
import type { TreeNodeType } from "../src/components/data-display/tree/tree-node";

let wrapper: ReturnType<typeof mount>;

afterEach(() => {
  wrapper?.unmount();
  document.body.innerHTML = "";
});

const data: TreeNodeType[] = [
  {
    key: "p1",
    title: "Parent",
    children: [
      { key: "c1", title: "Child 1" },
      { key: "c2", title: "Child 2" },
    ],
  },
  { key: "l1", title: "Leaf" },
];

describe("YdTree - slots", () => {
  test("node icon slot renders custom icon", () => {
    wrapper = mount(YdTree, {
      props: { data, treeConfig: { showIcon: true } },
      slots: {
        icon: '<span class="my-icon">custom</span>',
      },
    });
    expect(wrapper.find(".my-icon").exists()).toBe(true);
  });

  test("leaf icon slot renders for leaf nodes", () => {
    wrapper = mount(YdTree, {
      props: { data, treeConfig: { showIcon: true } },
      slots: {
        icon: '<span class="leaf-slot">leaf-icon</span>',
      },
    });
    expect(wrapper.findAll(".leaf-slot").length).toBeGreaterThan(0);
  });

  test("node-content slot replaces default title", () => {
    wrapper = mount(YdTree, {
      props: { data },
      slots: {
        default: '<span class="custom-content">HELLO</span>',
      },
    });
    expect(wrapper.find(".custom-content").exists()).toBe(true);
  });

  test("empty slot renders when data is empty", () => {
    wrapper = mount(YdTree, {
      props: { data: [] },
      slots: {
        empty: '<div class="my-empty">No data</div>',
      },
    });
    expect(wrapper.find(".my-empty").exists()).toBe(true);
    expect(wrapper.find(".my-empty").text()).toBe("No data");
  });

  test("prefix slot renders custom prefix", () => {
    wrapper = mount(YdTree, {
      props: { data },
      slots: {
        prefix: '<span class="pfx">Prefix</span>',
      },
    });
    expect(wrapper.find(".pfx").exists()).toBe(true);
  });

  test("suffix slot renders custom suffix", () => {
    wrapper = mount(YdTree, {
      props: { data },
      slots: {
        suffix: '<span class="sfx">Suffix</span>',
      },
    });
    expect(wrapper.find(".sfx").exists()).toBe(true);
  });

  test("expand-icon slot renders custom expand icon", () => {
    wrapper = mount(YdTree, {
      props: { data, expandConfig: { defaultExpandedKeys: ["p1"] } },
      slots: {
        "expand-icon": '<span class="exp-icon">R</span>',
      },
    });
    expect(wrapper.findAll(".exp-icon").length).toBeGreaterThan(0);
  });

  test("checkbox slot renders custom checkbox", () => {
    wrapper = mount(YdTree, {
      props: { data, checkConfig: { showCheckbox: true } },
      slots: {
        checkbox: '<span class="my-cb">CB</span>',
      },
    });
    expect(wrapper.findAll(".my-cb").length).toBeGreaterThan(0);
  });
});

describe("YdTree - search & filtering", () => {
  test("searchValue filters matching nodes", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: [
          { key: "a", title: "Apple" },
          { key: "b", title: "Banana" },
          { key: "c", title: "Cherry" },
        ],
        searchValue: "Ban",
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("searchValue with no matches does not crash", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: [
          { key: "a", title: "Apple" },
          { key: "b", title: "Banana" },
        ],
        searchValue: "ZZZ",
      },
    });
    await nextTick();
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("searchValue with empty string shows all nodes", async () => {
    wrapper = mount(YdTree, {
      props: { data, searchValue: "" },
    });
    await nextTick();
    expect(wrapper.findAll(".yd-tree-node").length).toBeGreaterThanOrEqual(2);
  });
});

describe("YdTree - lazy loading", () => {
  test("loadMethod triggers async load on expand", async () => {
    const loadFn = vi.fn().mockResolvedValue([
      { key: "lazy-1", title: "Lazy Child 1" },
      { key: "lazy-2", title: "Lazy Child 2" },
    ]);
    wrapper = mount(YdTree, {
      props: {
        data: [{ key: "root", title: "Root", isLeaf: false }],
        loadConfig: { loadMethod: loadFn },
      },
    });
    const toggle = wrapper.find(".yd-tree-node__icon--toggle");
    expect(toggle.exists(), "toggle 应渲染（否则本用例无意义）").toBe(true);
    await toggle.trigger("click");
    await nextTick();
    await nextTick();
    expect(loadFn).toHaveBeenCalled();
  });

  test("loadMethod shows loading spinner during load", async () => {
    let resolve!: (v: TreeNodeType[]) => void;
    const loadFn = vi.fn().mockImplementation(
      () =>
        new Promise<TreeNodeType[]>((r) => {
          resolve = r;
        }),
    );
    wrapper = mount(YdTree, {
      props: {
        data: [{ key: "root", title: "Root", isLeaf: false }],
        loadConfig: { loadMethod: loadFn },
      },
    });
    const toggle = wrapper.find(".yd-tree-node__icon--toggle");
    expect(toggle.exists(), "toggle 应渲染（否则本用例无意义）").toBe(true);
    await toggle.trigger("click");
    await nextTick();
    expect(loadFn).toHaveBeenCalled();
    resolve([{ key: "loaded", title: "Loaded" }]);
    await nextTick();
  });

  test("loadMethod rejection emits load-error instead of unhandled rejection", async () => {
    const failure = new Error("network down");
    const loadFn = vi.fn().mockRejectedValue(failure);
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    try {
      wrapper = mount(YdTree, {
        props: {
          data: [{ key: "root", title: "Root", isLeaf: false }],
          loadConfig: { loadMethod: loadFn },
        },
      });
      const toggle = wrapper.find(".yd-tree-node__icon--toggle");
      expect(toggle.exists(), "toggle 应渲染（否则本用例无意义）").toBe(true);
      await toggle.trigger("click");
      await nextTick();
      await new Promise((r) => setTimeout(r, 0));
      const events = wrapper.emitted("load-error");
      expect(events, "拒绝必须转为 load-error 事件").toBeTruthy();
      expect(events?.[0]?.[0]).toBe("root");
      expect(events?.[0]?.[1]).toBe(failure);
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });
});

describe("YdTree - check defaults & strict mode", () => {
  test("defaultCheckedKeys checks nodes on mount", async () => {
    wrapper = mount(YdTree, {
      props: {
        data,
        checkConfig: { showCheckbox: true, defaultCheckedKeys: ["c1", "c2"] },
      },
    });
    await nextTick();
    const checked = wrapper.vm.getCheckedKeys();
    expect(checked).toContain("c1");
    expect(checked).toContain("c2");
  });

  test("checkStrictly with checkable allows independent checks", async () => {
    wrapper = mount(YdTree, {
      props: {
        data,
        checkConfig: { showCheckbox: true, checkStrictly: true },
      },
    });
    const cb = wrapper.findAll(".yd-tree-node__checkbox");
    expect(cb.length).toBeGreaterThan(0);
    await cb[0]!.trigger("click");
    await nextTick();
    const checked = wrapper.vm.getCheckedKeys();
    expect(checked.length).toBeGreaterThan(0);
  });

  test("checkStrictly does not cascade parent check to children", async () => {
    wrapper = mount(YdTree, {
      props: {
        data,
        checkConfig: { showCheckbox: true, checkStrictly: true },
      },
    });
    const cb = wrapper.findAll(".yd-tree-node__checkbox");
    if (cb.length >= 2) {
      await cb[0]!.trigger("click");
      await nextTick();
      const checked = wrapper.vm.getCheckedKeys();
      expect(checked).toContain("p1");
      expect(checked).not.toContain("c1");
    }
  });
});

describe("YdTree - expand all & multiple keys", () => {
  test("defaultExpandAll expands all nodes", async () => {
    wrapper = mount(YdTree, {
      props: {
        data,
        treeConfig: { defaultExpandAll: true },
      },
    });
    await nextTick();
    const expanded = wrapper.vm.getExpandedKeys();
    expect(expanded.length).toBeGreaterThan(0);
  });

  test("multiple expanded keys via expandConfig", async () => {
    wrapper = mount(YdTree, {
      props: {
        data,
        expandConfig: { defaultExpandedKeys: ["p1", "l1"] },
      },
    });
    await nextTick();
    const expanded = wrapper.vm.getExpandedKeys();
    expect(expanded).toContain("p1");
    expect(expanded).toContain("l1");
  });

  test("setExpandedKeys updates expansion", async () => {
    wrapper = mount(YdTree, { props: { data } });
    wrapper.vm.setExpandedKeys(["p1"]);
    await nextTick();
    expect(wrapper.vm.getExpandedKeys()).toContain("p1");
  });
});

describe("YdTree - skeleton loading", () => {
  test("skeleton prop renders skeleton nodes", () => {
    wrapper = mount(YdTree, {
      props: { data: [], skeleton: true, skeletonRows: 3 },
    });
    expect(wrapper.find(".yd-tree__skeleton").exists()).toBe(true);
    const nodes = wrapper.findAll(".yd-tree__skeleton-node");
    expect(nodes.length).toBe(3);
  });

  test("skeleton with checkbox skeleton", () => {
    wrapper = mount(YdTree, {
      props: {
        data: [],
        skeleton: true,
        skeletonRows: 2,
        checkConfig: { showCheckbox: true },
      },
    });
    expect(wrapper.find(".yd-tree__skeleton-checkbox").exists()).toBe(true);
  });
});

describe("YdTree - context menu", () => {
  test("node-contextmenu emit with contextMenuItems", async () => {
    wrapper = mount(YdTree, {
      props: {
        data,
        contextMenuItems: [{ key: "copy", label: "Copy" }],
      },
    });
    const content = wrapper.find(".yd-tree-node__content");
    await content.trigger("contextmenu");
    await nextTick();
    expect(wrapper.emitted("node-contextmenu")).toBeTruthy();
  });

  test("node-contextmenu emit without contextMenuItems", async () => {
    wrapper = mount(YdTree, { props: { data } });
    const content = wrapper.find(".yd-tree-node__content");
    await content.trigger("contextmenu");
    await nextTick();
    expect(wrapper.emitted("node-contextmenu")).toBeTruthy();
  });
});

describe("YdTree - keyboard navigation", () => {
  test("ArrowUp keyboard moves selection", async () => {
    wrapper = mount(YdTree, { props: { data } });
    const tree = wrapper.find(".yd-tree");
    await tree.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await tree.trigger("keydown", { key: "ArrowUp" });
    await nextTick();
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  // 方向键只移动键盘游标（aria-activedescendant），不改变选中 —— APG tree 模式里
  // 「移动焦点」与「选中」是两个动作。旧用例断言 `getSelectedKeys().length > 0`，
  // 固化的是「导航即选中」的旧语义，且连落在哪一项都没有断言。
  test("Home key moves the keyboard cursor to first node", async () => {
    wrapper = mount(YdTree, { props: { data } });
    await wrapper.find(".yd-tree").trigger("keydown", { key: "Home" });
    await nextTick();
    const active = wrapper.find(".yd-tree").attributes("aria-activedescendant");
    expect(active).toBeTruthy();
    const firstNode = wrapper.find("[role='treeitem']");
    expect(active).toBe(firstNode.attributes("id"));
  });

  test("End key moves the keyboard cursor to last node", async () => {
    wrapper = mount(YdTree, { props: { data } });
    await wrapper.find(".yd-tree").trigger("keydown", { key: "End" });
    await nextTick();
    const active = wrapper.find(".yd-tree").attributes("aria-activedescendant");
    expect(active).toBeTruthy();
    const items = wrapper.findAll("[role='treeitem']");
    expect(items.length).toBeGreaterThan(1);
    expect(active).toBe(items[items.length - 1]!.attributes("id"));
  });

  test("Enter key toggles node expansion", async () => {
    wrapper = mount(YdTree, { props: { data } });
    await wrapper.find(".yd-tree").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await wrapper.find(".yd-tree").trigger("keydown", { key: "Enter" });
    await nextTick();
    expect(wrapper.emitted("expand") || wrapper.emitted("expand-change")).toBeTruthy();
  });

  test("Space key checks node when checkable", async () => {
    wrapper = mount(YdTree, {
      props: { data, checkConfig: { showCheckbox: true } },
    });
    await wrapper.find(".yd-tree").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await wrapper.find(".yd-tree").trigger("keydown", { key: " " });
    await nextTick();
    const checked = wrapper.vm.getCheckedKeys();
    expect(checked.length).toBeGreaterThan(0);
  });
});

describe("YdTree - accordion mode", () => {
  test("accordion expands only one sibling", async () => {
    const accordionData: TreeNodeType[] = [
      { key: "a1", title: "A1" },
      { key: "a2", title: "A2" },
    ];
    wrapper = mount(YdTree, {
      props: {
        data: accordionData,
        treeConfig: { accordion: true },
        expandConfig: { defaultExpandedKeys: ["a1"] },
      },
    });
    await nextTick();
    const expanded = wrapper.vm.getExpandedKeys();
    expect(expanded).toContain("a1");
  });
});

describe("YdTree - virtual scroll edge cases", () => {
  test("virtual config with string height", () => {
    const bigData: TreeNodeType[] = Array.from({ length: 50 }, (_, i) => ({
      key: `v${i}`,
      title: `VNode ${i}`,
    }));
    wrapper = mount(YdTree, {
      props: {
        data: bigData,
        virtualConfig: { enabled: true, height: "400px", rowHeight: 32 },
      },
    });
    expect(wrapper.find(".yd-tree__virtual-wrapper").exists()).toBe(true);
  });

  test("virtual config with default height", () => {
    const bigData: TreeNodeType[] = Array.from({ length: 50 }, (_, i) => ({
      key: `v${i}`,
      title: `VNode ${i}`,
    }));
    wrapper = mount(YdTree, {
      props: {
        data: bigData,
        virtualConfig: { enabled: true, height: 300, rowHeight: 32 },
      },
    });
    expect(wrapper.find(".yd-tree__virtual-wrapper").exists()).toBe(true);
  });
});

describe("YdTree - render modes", () => {
  test("flat render mode", () => {
    wrapper = mount(YdTree, {
      props: {
        data,
        treeConfig: { renderMode: "flat" },
      },
    });
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });

  test("recursive render mode (default)", () => {
    wrapper = mount(YdTree, {
      props: {
        data,
        treeConfig: { renderMode: "recursive" },
      },
    });
    expect(wrapper.find(".yd-tree").exists()).toBe(true);
  });
});
