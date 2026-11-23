/**
 * YdTree 右键菜单 select 事件 + default*Keys 不覆盖运行期状态。
 *
 * - `context-menu-select`：此前 `handleContextMenuSelect` 是空函数——菜单能弹出、
 *   能交互，但点选后什么都不发生（2026-11-22 修复）。
 * - default*Keys：父组件重渲导致 props 数组引用变化时，曾把用户运行期的
 *   展开/选中状态整体重置；现在用户交互后不再应用 defaults。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdTree from "../src/components/data-display/tree/tree.vue";
import type { TreeNodeType } from "../src/components/data-display/tree/tree-node";

const treeData: TreeNodeType[] = [
  { key: "a", title: "A" },
  { key: "b", title: "B" },
];

function clickNode(wrapper: ReturnType<typeof mount>, title: string) {
  const node = wrapper.findAll(".yd-tree-node__content").find((n) => n.text().includes(title));
  if (!node) throw new Error(`未找到标题为 ${title} 的节点`);
  return node.trigger("click");
}

describe("YdTree — context-menu-select", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
    document.body.innerHTML = "";
  });

  test("点选菜单项时携带菜单项与节点发出 context-menu-select", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        contextMenuItems: [{ key: "rename", label: "重命名" }],
      },
      attachTo: document.body,
    });
    const content = wrapper.find(".yd-tree-node__content");
    await content.trigger("contextmenu");
    await wrapper.vm.$nextTick();

    const menuItem = document.body.querySelector(".yd-context-menu__item") as HTMLElement;
    expect(menuItem).toBeTruthy();
    menuItem.click();
    await wrapper.vm.$nextTick();

    const emitted = wrapper.emitted("context-menu-select");
    expect(emitted).toBeTruthy();
    const [item, node] = emitted!.at(-1) as [unknown, TreeNodeType];
    expect((item as { key: string }).key).toBe("rename");
    expect(node.key).toBe("a");
  });

  test("点选后菜单关闭", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        contextMenuItems: [{ key: "rename", label: "重命名" }],
      },
      attachTo: document.body,
    });
    await wrapper.find(".yd-tree-node__content").trigger("contextmenu");
    await wrapper.vm.$nextTick();
    expect(document.body.querySelector(".yd-context-menu")).toBeTruthy();

    (document.body.querySelector(".yd-context-menu__item") as HTMLElement).click();
    await wrapper.vm.$nextTick();
    expect(document.body.querySelector(".yd-context-menu")).toBeNull();
  });
});

describe("YdTree — default*Keys 不覆盖运行期状态", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
  });

  test("用户选中后，父组件重渲（defaultSelectedKeys 引用变化）不重置选中", async () => {
    const parentSelected = () => ["a"];
    wrapper = mount(YdTree, {
      props: {
        data: treeData,
        selectConfig: { defaultSelectedKeys: parentSelected() },
      },
    });
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.getSelectedKeys()).toEqual(["a"]);

    await clickNode(wrapper, "B");
    expect(wrapper.vm.getSelectedKeys()).toEqual(["b"]);

    // 模拟父组件重渲：defaultSelectedKeys 换新数组引用（内容仍是 ["a"]）
    await wrapper.setProps({
      selectConfig: { defaultSelectedKeys: parentSelected() },
    });
    await wrapper.vm.$nextTick();

    expect(wrapper.vm.getSelectedKeys()).toEqual(["b"]);
  });

  test("用户展开/折叠后，defaultExpandedKeys 引用变化不重置展开", async () => {
    const parentExpanded = () => ["a"];
    wrapper = mount(YdTree, {
      props: {
        data: [
          {
            key: "a",
            title: "A",
            children: [{ key: "a1", title: "A1" }],
          },
          { key: "b", title: "B" },
        ],
        expandConfig: { defaultExpandedKeys: parentExpanded() },
      },
    });
    await wrapper.vm.$nextTick();

    // 用户折叠 a
    const node = wrapper.findAll(".yd-tree-node").find((n) => n.text().includes("A"));
    await node!.find(".yd-tree-node__icon--toggle").trigger("click");
    expect(wrapper.vm.getExpandedKeys()).toEqual([]);

    await wrapper.setProps({
      expandConfig: { defaultExpandedKeys: parentExpanded() },
    });
    await wrapper.vm.$nextTick();

    expect(wrapper.vm.getExpandedKeys()).toEqual([]);
  });
});
