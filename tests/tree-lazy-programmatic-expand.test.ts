/**
 * YdTree 懒加载必须对所有「展开」入口生效，而不只是点击展开图标。
 *
 * 修复前 `loadMethod` 只在 `tree-node` 的图标点击回调里被调用；键盘 Enter /
 * ArrowRight、`setExpandedKeys`、`defaultExpandedKeys` 全都只改 `expandedKeys`，
 * 懒节点展开后永远是空的（探针实测四种入口调用次数均为 0）。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import type { TreeNodeType } from "../src/components/data-display/tree/tree-node";
import YdTree from "../src/components/data-display/tree/tree.vue";

const lazyData = (): TreeNodeType[] => [{ key: "root", title: "Root", isLeaf: false }];

const children: TreeNodeType[] = [{ key: "c1", title: "C1", isLeaf: true }];

function mountLazy(loadMethod: (n: TreeNodeType) => Promise<TreeNodeType[]>, extra = {}) {
  return mount(YdTree, {
    props: { data: lazyData(), loadConfig: { loadMethod }, ...extra },
    attachTo: document.body,
  });
}

async function settle() {
  await flushPromises();
  await nextTick();
  await flushPromises();
}

describe("YdTree 懒加载 — 程序化展开入口", () => {
  test("键盘 Enter 展开懒节点会调用 loadMethod 并渲染子节点", async () => {
    const loadMethod = vi.fn().mockResolvedValue(children);
    const w = mountLazy(loadMethod);
    await nextTick();

    await w.find(".yd-tree").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await w.find(".yd-tree").trigger("keydown", { key: "Enter" });
    await settle();

    expect(loadMethod).toHaveBeenCalledTimes(1);
    expect(loadMethod).toHaveBeenCalledWith(expect.objectContaining({ key: "root" }));
    expect(w.text()).toContain("C1");
    expect((w.vm as unknown as { getExpandedKeys(): string[] }).getExpandedKeys()).toEqual([
      "root",
    ]);
    w.unmount();
  });

  test("键盘 ArrowRight 展开懒节点会调用 loadMethod", async () => {
    const loadMethod = vi.fn().mockResolvedValue(children);
    const w = mountLazy(loadMethod);
    await nextTick();

    await w.find(".yd-tree").trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await w.find(".yd-tree").trigger("keydown", { key: "ArrowRight" });
    await settle();

    // 懒节点没有 children：判断「可展开」不能只看 node.children
    expect(loadMethod).toHaveBeenCalledTimes(1);
    expect(w.text()).toContain("C1");
    w.unmount();
  });

  test("expose 的 setExpandedKeys 展开懒节点会调用 loadMethod", async () => {
    const loadMethod = vi.fn().mockResolvedValue(children);
    const w = mountLazy(loadMethod);
    await nextTick();

    (w.vm as unknown as { setExpandedKeys(keys: string[]): void }).setExpandedKeys(["root"]);
    await settle();

    expect(loadMethod).toHaveBeenCalledTimes(1);
    expect(w.text()).toContain("C1");
    w.unmount();
  });

  test("defaultExpandedKeys 点名懒节点时，数据就绪后自动加载", async () => {
    const loadMethod = vi.fn().mockResolvedValue(children);
    const w = mountLazy(loadMethod, { expandConfig: { defaultExpandedKeys: ["root"] } });
    await settle();

    expect(loadMethod).toHaveBeenCalledTimes(1);
    expect(w.text()).toContain("C1");
    w.unmount();
  });

  test("异步数据到达后 defaultExpandedKeys 仍会触发加载", async () => {
    const loadMethod = vi.fn().mockResolvedValue(children);
    const w = mount(YdTree, {
      props: {
        data: [] as TreeNodeType[],
        loadConfig: { loadMethod },
        expandConfig: { defaultExpandedKeys: ["root"] },
      },
    });
    await settle();
    expect(loadMethod).not.toHaveBeenCalled();

    await w.setProps({ data: lazyData() });
    await settle();
    expect(loadMethod).toHaveBeenCalledTimes(1);
    w.unmount();
  });
});

describe("YdTree 懒加载 — 去重与竞态", () => {
  test("请求在途时先折叠再展开，不重复调用 loadMethod", async () => {
    let resolve!: (v: TreeNodeType[]) => void;
    const loadMethod = vi.fn().mockImplementation(
      () =>
        new Promise<TreeNodeType[]>((r) => {
          resolve = r;
        }),
    );
    const w = mountLazy(loadMethod);
    await nextTick();

    const tree = w.find(".yd-tree");
    await tree.trigger("keydown", { key: "ArrowDown" });
    await nextTick();
    await tree.trigger("keydown", { key: "Enter" }); // 展开，开始加载
    await nextTick();
    await tree.trigger("keydown", { key: "Enter" }); // 折叠，请求仍在途
    await nextTick();
    await tree.trigger("keydown", { key: "Enter" }); // 再次展开

    expect(loadMethod).toHaveBeenCalledTimes(1);
    resolve(children);
    await settle();
    expect(w.text()).toContain("C1");
    w.unmount();
  });

  test("加载中整棵树被替换后，迟到的结果不得挂进新树", async () => {
    let resolveOld!: (v: TreeNodeType[]) => void;
    const loadMethod = vi.fn().mockImplementation(
      () =>
        new Promise<TreeNodeType[]>((r) => {
          resolveOld = r;
        }),
    );
    const w = mountLazy(loadMethod);
    await nextTick();

    await w.find(".yd-tree-node__icon--toggle").trigger("click");
    await nextTick();
    expect(w.find(".yd-tree-node__icon--loading").exists()).toBe(true);

    await w.setProps({ data: [{ key: "root", title: "Fresh Root", isLeaf: false }] });
    await nextTick();
    resolveOld([{ key: "old", title: "STALE CHILD" }]);
    await settle();

    expect(w.text()).toContain("Fresh Root");
    expect(w.text()).not.toContain("STALE CHILD");
    w.unmount();
  });

  test("加载失败派发 load-error，且加载态复位", async () => {
    const failure = new Error("boom");
    const loadMethod = vi.fn().mockRejectedValue(failure);
    const w = mountLazy(loadMethod);
    await nextTick();

    await w.find(".yd-tree-node__icon--toggle").trigger("click");
    await settle();

    const events = w.emitted("load-error");
    expect(events).toHaveLength(1);
    expect(events?.[0]?.[0]).toBe("root");
    expect(w.find(".yd-tree-node__icon--loading").exists()).toBe(false);
    w.unmount();
  });
});

describe("YdTree 懒加载 — 多级（≥2 层）级联", () => {
  /** root → c1（懒）→ c1-1（懒）→ c1-1-1（叶） */
  function nestedLoader(calls: string[]) {
    return (node: TreeNodeType) => {
      calls.push(node.key);
      if (node.key === "root") return Promise.resolve([{ key: "c1", title: "C1", isLeaf: false }]);
      if (node.key === "c1")
        return Promise.resolve([{ key: "c1-1", title: "C1-1", isLeaf: false }]);
      return Promise.resolve([{ key: "c1-1-1", title: "C1-1-1", isLeaf: true }]);
    };
  }

  function toggleFor(w: ReturnType<typeof mount>, key: string): HTMLElement | undefined {
    const row = Array.from(w.element.querySelectorAll("[data-node-key]")).find(
      (el) => (el as HTMLElement).dataset.nodeKey === key,
    );
    return row?.querySelector(".yd-tree-node__icon--toggle") as HTMLElement | undefined;
  }

  test("逐层展开：每一层加载结果都渲染出来（第二层不得丢失）", async () => {
    const calls: string[] = [];
    const w = mount(YdTree, {
      props: { data: lazyData(), loadConfig: { loadMethod: nestedLoader(calls) } },
      attachTo: document.body,
    });
    await nextTick();

    toggleFor(w, "root")!.click();
    await settle();
    expect(w.text()).toContain("C1");

    // ⚠️ 这里才是关键：第一层命中缓存后若不继续下探，第二层的加载结果永远挂不上
    toggleFor(w, "c1")!.click();
    await settle();
    expect(calls).toEqual(["root", "c1"]);
    expect(w.text()).toContain("C1-1");

    toggleFor(w, "c1-1")!.click();
    await settle();
    expect(calls).toEqual(["root", "c1", "c1-1"]);
    expect(w.text()).toContain("C1-1-1");
    w.unmount();
  });

  test("已加载但折叠的父节点被展开时不再重复请求", async () => {
    const calls: string[] = [];
    const w = mount(YdTree, {
      props: { data: lazyData(), loadConfig: { loadMethod: nestedLoader(calls) } },
      attachTo: document.body,
    });
    await nextTick();

    toggleFor(w, "root")!.click();
    await settle();
    toggleFor(w, "c1")!.click();
    await settle();
    expect(calls).toEqual(["root", "c1"]);

    toggleFor(w, "c1")!.click(); // 折叠
    await settle();
    toggleFor(w, "c1")!.click(); // 再展开
    await settle();

    expect(calls).toEqual(["root", "c1"]);
    expect(w.text()).toContain("C1-1");
    w.unmount();
  });
});

describe("YdTree 懒加载 — 并发请求互不作废", () => {
  test("两个节点的请求同时进行，先发起的那个结果也必须落地", async () => {
    const resolvers = new Map<string, (v: TreeNodeType[]) => void>();
    const loadMethod = vi.fn(
      (node: TreeNodeType) =>
        new Promise<TreeNodeType[]>((r) => {
          resolvers.set(node.key, r);
        }),
    );
    const w = mount(YdTree, {
      props: {
        data: [
          { key: "a", title: "A", isLeaf: false },
          { key: "b", title: "B", isLeaf: false },
        ],
        loadConfig: { loadMethod },
      },
      attachTo: document.body,
    });
    await nextTick();

    (
      Array.from(w.element.querySelectorAll("[data-node-key]"))
        .find((el) => (el as HTMLElement).dataset.nodeKey === "a")
        ?.querySelector(".yd-tree-node__icon--toggle") as HTMLElement
    ).click();
    await nextTick();
    (
      Array.from(w.element.querySelectorAll("[data-node-key]"))
        .find((el) => (el as HTMLElement).dataset.nodeKey === "b")
        ?.querySelector(".yd-tree-node__icon--toggle") as HTMLElement
    ).click();
    await nextTick();

    expect(loadMethod).toHaveBeenCalledTimes(2);

    // 后发起的先完成、先发起的后完成：两者都必须落地
    resolvers.get("b")!([{ key: "b1", title: "B1", isLeaf: true }]);
    await settle();
    resolvers.get("a")!([{ key: "a1", title: "A1", isLeaf: true }]);
    await settle();

    expect(w.text()).toContain("A1");
    expect(w.text()).toContain("B1");
    w.unmount();
  });

  test("过期结果被丢弃后，节点不能永久卡在加载态", async () => {
    let resolveOld!: (v: TreeNodeType[]) => void;
    const loadMethod = vi.fn(
      () =>
        new Promise<TreeNodeType[]>((r) => {
          resolveOld = r;
        }),
    );
    const w = mount(YdTree, {
      props: { data: lazyData(), loadConfig: { loadMethod } },
      attachTo: document.body,
    });
    await nextTick();

    (
      Array.from(w.element.querySelectorAll("[data-node-key]"))
        .find((el) => (el as HTMLElement).dataset.nodeKey === "root")
        ?.querySelector(".yd-tree-node__icon--toggle") as HTMLElement
    ).click();
    await nextTick();
    expect(w.find(".yd-tree-node__icon--loading").exists()).toBe(true);

    await w.setProps({ data: [{ key: "root", title: "Fresh", isLeaf: false }] });
    await nextTick();
    resolveOld([{ key: "stale", title: "STALE", isLeaf: true }]);
    await settle();

    expect(w.text()).not.toContain("STALE");
    // 过期结果虽然被丢弃，加载态也必须释放 —— 否则节点永久转圈、无法再次展开
    expect(w.find(".yd-tree-node__icon--loading").exists()).toBe(false);
    w.unmount();
  });
});

describe("YdTree 懒加载 — node.loading 字段", () => {
  test("节点数据自带 loading: true 时渲染加载态（文档已公开该字段）", async () => {
    const w = mount(YdTree, {
      props: {
        data: [{ key: "root", title: "Root", isLeaf: false, loading: true }],
        loadConfig: { loadMethod: vi.fn(), loadingText: "加载中" },
      },
    });
    await nextTick();

    expect(w.find(".yd-tree-node__icon--loading").exists()).toBe(true);
    expect(w.find(".yd-tree-node__loading-text").exists()).toBe(true);
    // 加载中不渲染可点击的展开图标，避免重复触发
    expect(w.find(".yd-tree-node__icon--toggle").exists()).toBe(false);
    w.unmount();
  });

  test("loading: false 时不渲染加载态", async () => {
    const w = mount(YdTree, {
      props: {
        data: [{ key: "root", title: "Root", isLeaf: false, loading: false }],
        loadConfig: { loadMethod: vi.fn() },
      },
    });
    await nextTick();
    expect(w.find(".yd-tree-node__icon--loading").exists()).toBe(false);
    expect(w.find(".yd-tree-node__icon--toggle").exists()).toBe(true);
    w.unmount();
  });
});

describe("YdTreeNode 独立使用 — 自行加载的契约不变", () => {
  test("不传 parentHandlesLoad 时点击图标仍由节点自己调用 loadFunction", async () => {
    const { YdTreeNode } = await import("../src/components/data-display/tree/tree-node");
    const loadFunction = vi.fn().mockResolvedValue(children);
    const node: TreeNodeType = { key: "l1", title: "L1", isLeaf: false };
    const w = mount(YdTreeNode, {
      props: {
        node,
        treeContext: {
          indent: 16,
          showCheckbox: false,
          checkStrictly: false,
          showIcon: false,
          showLine: false,
          animate: false,
          loadFunction,
          loadingText: "",
          draggable: false,
          contextMenuItems: [],
          searchValue: "",
          renderMode: "recursive",
        },
      },
    });

    await w.find(".yd-tree-node__icon--toggle").trigger("click");
    await settle();

    expect(loadFunction).toHaveBeenCalledTimes(1);
    expect(w.emitted("load-complete")?.[0]?.[0]).toBe("l1");
    w.unmount();
  });
});
