/**
 * YdTree 的配置消费者测试：`loadConfig.loadingText` 与 `selectConfig.selectMode`。
 *
 * 这两个字段此前只有声明、从未被读取（配了等于没配），本文件把它们钉成真实行为。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { flushPromises, mount } from "@vue/test-utils";
import YdTree from "../src/components/data-display/tree/tree.vue";
import type { TreeNodeType } from "../src/components/data-display/tree/tree-node";

const flatData: TreeNodeType[] = [
  { key: "a", title: "A" },
  { key: "b", title: "B" },
  { key: "c", title: "C" },
];

/** 点某个节点的主体区域（触发 select） */
function clickNode(wrapper: ReturnType<typeof mount>, title: string) {
  const node = wrapper
    .findAll(".yd-tree-node__content")
    .find((n) => n.text().includes(title) && !n.text().includes("__loading"));
  if (!node) throw new Error(`未找到标题为 ${title} 的节点`);
  return node.trigger("click");
}

describe("YdTree — loadConfig.loadingText", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
  });

  /**
   * ⚠️ 必须每次新建：`handleLoadComplete` 会把 `children` **写回节点对象**
   * （`node.children = children`），共享 fixture 会让后续用例误判「已有子节点」而不再触发加载。
   */
  const lazyData = (): TreeNodeType[] => [{ key: "root", title: "根节点", isLeaf: false }];

  test("不配置 loadingText 时不渲染文案（行为与历史一致）", async () => {
    let resolveLoad: ((v: TreeNodeType[]) => void) | undefined;
    const loadMethod = () =>
      new Promise<TreeNodeType[]>((res) => {
        resolveLoad = res;
      });

    wrapper = mount(YdTree, { props: { data: lazyData(), loadConfig: { loadMethod } } });
    await wrapper.find(".yd-tree-node__icon--toggle").trigger("click");
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".yd-tree-node__loading-text").exists()).toBe(false);

    resolveLoad?.([{ key: "child", title: "子节点" }]);
    await flushPromises();
  });

  test("加载中渲染 loadingText，加载完成后移除", async () => {
    let resolveLoad: ((v: TreeNodeType[]) => void) | undefined;
    const loadMethod = () =>
      new Promise<TreeNodeType[]>((res) => {
        resolveLoad = res;
      });

    wrapper = mount(YdTree, {
      props: { data: lazyData(), loadConfig: { loadMethod, loadingText: "加载中…" } },
    });

    await wrapper.find(".yd-tree-node__icon--toggle").trigger("click");
    await wrapper.vm.$nextTick();

    const loadingText = wrapper.find(".yd-tree-node__loading-text");
    expect(loadingText.exists()).toBe(true);
    expect(loadingText.text()).toBe("加载中…");

    resolveLoad?.([{ key: "child", title: "子节点" }]);
    await flushPromises();

    expect(wrapper.find(".yd-tree-node__loading-text").exists()).toBe(false);
  });

  test("loadingText 与 spinner 同时存在（文案不替代图标）", async () => {
    const loadMethod = () => new Promise<TreeNodeType[]>(() => {});
    wrapper = mount(YdTree, {
      props: { data: lazyData(), loadConfig: { loadMethod, loadingText: "加载中…" } },
    });

    await wrapper.find(".yd-tree-node__icon--toggle").trigger("click");
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".yd-tree-node__icon--loading").exists()).toBe(true);
    expect(wrapper.find(".yd-tree-node__loading-text").exists()).toBe(true);
  });
});

describe("YdTree — selectConfig.selectMode", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
  });

  test("默认（不传 selectMode）为单选：后一次选中覆盖前一次", async () => {
    wrapper = mount(YdTree, { props: { data: flatData } });
    await clickNode(wrapper, "A");
    await clickNode(wrapper, "B");

    expect(wrapper.emitted("select-change")?.at(-1)).toEqual([["b"]]);
  });

  test("selectMode='single' 显式声明同样覆盖", async () => {
    wrapper = mount(YdTree, {
      props: { data: flatData, selectConfig: { selectMode: "single" } },
    });
    await clickNode(wrapper, "A");
    await clickNode(wrapper, "B");

    expect(wrapper.emitted("select-change")?.at(-1)).toEqual([["b"]]);
  });

  test("selectMode='multiple' 时累积选中", async () => {
    wrapper = mount(YdTree, {
      props: { data: flatData, selectConfig: { selectMode: "multiple" } },
    });
    await clickNode(wrapper, "A");
    await clickNode(wrapper, "B");

    expect(wrapper.emitted("select-change")?.at(-1)).toEqual([["a", "b"]]);
    expect(wrapper.vm.getSelectedKeys()).toEqual(["a", "b"]);
  });

  test("selectMode='multiple' 时再次点击已选节点即取消选中", async () => {
    wrapper = mount(YdTree, {
      props: { data: flatData, selectConfig: { selectMode: "multiple" } },
    });
    await clickNode(wrapper, "A");
    await clickNode(wrapper, "B");
    await clickNode(wrapper, "A");

    expect(wrapper.emitted("select-change")?.at(-1)).toEqual([["b"]]);
  });

  test("selectable=false 时两种模式都不派发事件", async () => {
    wrapper = mount(YdTree, {
      props: { data: flatData, selectConfig: { selectable: false, selectMode: "multiple" } },
    });
    await clickNode(wrapper, "A");

    expect(wrapper.emitted("select")).toBeUndefined();
    expect(wrapper.emitted("select-change")).toBeUndefined();
  });

  test("disabled 节点在多选模式下不可被选中", async () => {
    wrapper = mount(YdTree, {
      props: {
        data: [
          { key: "x", title: "X", disabled: true },
          { key: "y", title: "Y" },
        ],
        selectConfig: { selectMode: "multiple" },
      },
    });
    await clickNode(wrapper, "X");
    await clickNode(wrapper, "Y");

    expect(wrapper.emitted("select-change")?.at(-1)).toEqual([["y"]]);
  });
});

describe("YdTree — treeConfig.rowField / childrenField", () => {
  let wrapper: ReturnType<typeof mount>;

  afterEach(() => {
    wrapper?.unmount();
  });

  test("childrenField 指定自定义子节点字段", async () => {
    const data = [
      { key: "p", title: "父", nodes: [{ key: "c", title: "子" }] },
    ] as unknown as TreeNodeType[];

    wrapper = mount(YdTree, {
      props: {
        data,
        treeConfig: { childrenField: "nodes" },
        expandConfig: { defaultExpandedKeys: ["p"] },
      },
    });
    await wrapper.vm.$nextTick();

    expect(wrapper.findAll(".yd-tree-node").length).toBe(2);
    expect(wrapper.text()).toContain("子");
  });

  test("rowField 指定自定义主键字段（data-node-key 取自定义字段）", async () => {
    const data = [{ id: "x1", title: "X" }] as unknown as TreeNodeType[];

    wrapper = mount(YdTree, { props: { data, treeConfig: { rowField: "id" } } });
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".yd-tree-node").attributes("data-node-key")).toBe("x1");
  });

  test("rowField 下选中回传的 key 来自自定义字段", async () => {
    const data = [{ id: "x1", title: "X" }] as unknown as TreeNodeType[];

    wrapper = mount(YdTree, { props: { data, treeConfig: { rowField: "id" } } });
    await clickNode(wrapper, "X");

    expect(wrapper.emitted("select-change")?.at(-1)).toEqual([["x1"]]);
  });

  test("不配置自定义字段时行为不变：key/title 原样、自定义字段保留", async () => {
    const data = [{ key: "a", title: "A", extra: 1 }] as unknown as TreeNodeType[];

    wrapper = mount(YdTree, { props: { data } });
    await clickNode(wrapper, "A");

    const emittedNode = (wrapper.emitted("select")?.at(-1) as [TreeNodeType])[0];
    expect(emittedNode.key).toBe("a");
    expect(emittedNode.title).toBe("A");
    expect(emittedNode.extra).toBe(1);
    expect(wrapper.find(".yd-tree-node").attributes("data-node-key")).toBe("a");
  });

  test("配置 rowField 时回传节点保留自定义字段（不止 key）", async () => {
    const data = [{ id: "x1", title: "X", extra: 7 }] as unknown as TreeNodeType[];

    wrapper = mount(YdTree, { props: { data, treeConfig: { rowField: "id" } } });
    await clickNode(wrapper, "X");

    const emittedNode = (wrapper.emitted("select")?.at(-1) as [TreeNodeType])[0];
    expect(emittedNode.key).toBe("x1");
    expect(emittedNode.title).toBe("X");
    expect(emittedNode.extra).toBe(7);
  });
});
