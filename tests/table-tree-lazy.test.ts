/**
 * 树形**懒加载**（A19 · `treeConfig.lazy` + `treeConfig.loadMethod`）测试。
 *
 * 语义：开启 `lazy` 后，`childrenField` 为 `undefined` 的节点**不算叶子** ——
 * 展开它时组件调用 `loadMethod(row)` 取子节点，再通过 `onLoadChildren` 写回（组件内为
 * `injectTreeChildren`），写回后子节点自然出现。关闭 `lazy`（历史默认）时
 * `undefined` 的子节点仍按叶子处理 —— 这是开关两态的唯一行为差异，下方正对照组钉死。
 *
 * 关键不变式：
 *  - 已加载（`childrenField` 是数组，含 `[]`）的节点**不再**触发 `loadMethod`；
 *  - 同一节点并发点击只发一次请求（`loadingKeys` 去重）；
 *  - `loadMethod` 失败 / 返回非数组 → 只警告一次、清 loading、不抛、可重试。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import { useTableTree } from "../src/composables/use-table-tree";
import type { TreeConfig } from "../src/components/data-display/table/types";
import YdTable from "../src/components/data-display/table/table.vue";

type Row = Record<string, unknown>;

/** 把 `Promise.resolve().then(...)` 链 + Vue nextTick 一并冲刷干净 */
async function flushAll() {
  for (let i = 0; i < 12; i++) await Promise.resolve();
  await flushPromises();
  await nextTick();
}

function setup(rows: Row[], config?: TreeConfig, onLoadChildren?: (p: Row, c: Row[]) => void) {
  const emit = vi.fn();
  const data = ref<Row[]>(rows);
  const treeConfig = ref<TreeConfig | undefined>(config);
  const api = useTableTree(data as never, treeConfig, emit, onLoadChildren as never);
  return { api, data, treeConfig, emit };
}

const COLUMNS = [{ key: "name", title: "Name" }];
const rowCount = (w: ReturnType<typeof mount>) => w.findAll("tbody tr").length;

let wrapper: ReturnType<typeof mount> | undefined;
afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

// ===========================================================================
// 叶子判定：lazy 开关的唯一行为差异（核心判别）
// ===========================================================================

describe("useTableTree — lazy 叶子判定", () => {
  test("正对照：lazy 关闭时，childrenField 缺失的节点 = 叶子（无展开能力，无 _treeLoading 字段）", () => {
    const { api } = setup([{ id: 1, name: "p" }]);
    const row = api.flatData.value[0]!;
    expect(row._treeIsLeaf).toBe(true);
    expect((row as Row)._treeLoading).toBeUndefined();
  });

  test("lazy 开启时，childrenField 缺失的节点 ≠ 叶子（保留展开图标，_treeLoading 挂为 false）", () => {
    const { api } = setup([{ id: 1, name: "p" }], { lazy: true });
    const row = api.flatData.value[0]!;
    expect(row._treeIsLeaf).toBe(false);
    expect((row as Row)._treeLoading).toBe(false);
  });
});

// ===========================================================================
// 懒加载取数流程
// ===========================================================================

describe("useTableTree — 懒加载取数", () => {
  test("展开未加载节点：loading 标记同步立起，loadMethod 在下一微任务被调用", async () => {
    const loadMethod = vi.fn(async () => [{ id: 11, name: "c" }]);
    const { api } = setup([{ id: 1, name: "p" }], { lazy: true, loadMethod }, vi.fn() as never);
    const parent = api.flatData.value[0]!;
    api.toggleExpand(parent);
    // 同步：loadingKeys 同步写入 → _treeLoading 立刻置位
    expect((api.flatData.value[0] as Row)._treeLoading).toBe(true);
    // loadMethod 经微任务调度，下一拍才被调用
    await flushAll();
    expect(loadMethod).toHaveBeenCalledTimes(1);
    expect((loadMethod.mock.calls[0] as Row[][])[0]).toMatchObject({ id: 1 });
  });

  test("loadMethod 返回后：onLoadChildren(parent, children) 被调用一次，子节点进入 flatData", async () => {
    const loadMethod = vi.fn(async () => [{ id: 11, name: "c" }]);
    let injected: { parent: Row; children: Row[] } | undefined;
    const onLoadChildren = (parent: Row, children: Row[]) => {
      injected = { parent, children };
    };
    const { api, data } = setup(
      [{ id: 1, name: "p" }],
      { lazy: true, loadMethod },
      onLoadChildren as never,
    );
    const parent = api.flatData.value[0]!;
    api.toggleExpand(parent);
    await flushAll();
    expect(injected).toBeDefined();
    expect(injected!.children).toEqual([{ id: 11, name: "c" }]);
    expect(injected!.parent).toMatchObject({ id: 1 });
    // 模拟组件写回（真实组件由 injectTreeChildren 完成）
    data.value = data.value.map((r) =>
      (r as Row).id === 1 ? { ...(r as Row), children: injected!.children } : r,
    );
    await nextTick();
    expect(api.flatData.value.map((r) => r.id)).toEqual([1, 11]);
    expect((api.flatData.value[0] as Row)._treeLoading).toBe(false);
  });

  test("已加载节点（childrenField 是数组）不触发 loadMethod，直接展开子节点", async () => {
    const loadMethod = vi.fn();
    const { api } = setup(
      [{ id: 1, name: "p", children: [{ id: 11, name: "c" }] }],
      { lazy: true, loadMethod },
      vi.fn() as never,
    );
    const parent = api.flatData.value[0]!;
    expect(parent._treeIsLeaf).toBe(false);
    api.toggleExpand(parent);
    expect(loadMethod).not.toHaveBeenCalled();
    expect(api.flatData.value.map((r) => r.id)).toEqual([1, 11]);
  });

  test("加载中重复点击不重复发请求（loadingKeys 去重）", async () => {
    let resolveLoad!: (v: Row[]) => void;
    const loadMethod = vi.fn(
      () =>
        new Promise<Row[]>((res) => {
          resolveLoad = res;
        }),
    );
    const onLoadChildren = vi.fn();
    const { api } = setup(
      [{ id: 1, name: "p" }],
      { lazy: true, loadMethod },
      onLoadChildren as never,
    );
    const parent = api.flatData.value[0]!;
    api.toggleExpand(parent); // 第一次：发请求
    api.toggleExpand(parent); // 第二次（仍在加载中）：折叠，但 loadLazyChildren 命中 loadingKeys 早退
    await flushAll(); // 让首次 loadMethod 调用落地
    expect(loadMethod).toHaveBeenCalledTimes(1);
    resolveLoad([{ id: 11 }]);
    await flushAll();
    expect(onLoadChildren).toHaveBeenCalledTimes(1);
  });

  test("loadMethod 失败 / 返回非数组：只警告一次、清 loading、不抛、可重试", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const loadMethod = vi.fn(async () => undefined as unknown as Row[]);
    const onLoadChildren = vi.fn();
    const { api } = setup(
      [{ id: 1, name: "p" }],
      { lazy: true, loadMethod },
      onLoadChildren as never,
    );
    const parent = api.flatData.value[0]!;
    api.toggleExpand(parent);
    await flushAll();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(onLoadChildren).not.toHaveBeenCalled();
    expect((api.flatData.value[0] as Row)._treeLoading).toBe(false);
    // 节点仍是非叶子，可再次尝试
    expect(api.flatData.value[0]!._treeIsLeaf).toBe(false);
    // 二次点击（先折叠再展开）重新发请求 —— 证明 loadingKeys 已清空、可重试
    api.toggleExpand(parent); // 折叠
    api.toggleExpand(parent); // 再次展开 → 重新发请求
    await flushAll();
    expect(loadMethod).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledTimes(1); // 仍只警告一次
    warn.mockRestore();
  });

  test("⚠️ 去重是**实例级**：第二个实例的失败仍要告警（B3-13）", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const loadMethod = vi.fn(async () => undefined as unknown as Row[]);
      // 实例 A（第一张表）先失败一次
      const a = setup([{ id: 1, name: "p" }], { lazy: true, loadMethod }, vi.fn() as never);
      a.api.toggleExpand(a.api.flatData.value[0]!);
      await flushAll();
      expect(warn).toHaveBeenCalledTimes(1);
      // 实例 B 是另一张表：它的失败是独立事件，必须也能看到告警
      // （旧实现用模块级标记，B 永远不再告警）
      const b = setup([{ id: 2, name: "q" }], { lazy: true, loadMethod }, vi.fn() as never);
      b.api.toggleExpand(b.api.flatData.value[0]!);
      await flushAll();
      expect(warn).toHaveBeenCalledTimes(2);
    } finally {
      warn.mockRestore();
    }
  });
});

// ===========================================================================
// 端到端接线：真实 YdTable + 懒加载
// ===========================================================================

describe("YdTable lazy — 端到端", () => {
  test("懒加载父节点：点击后出现 spinner，加载完出现子行", async () => {
    let resolveLoad!: (v: Row[]) => void;
    const loadMethod = vi.fn(
      () =>
        new Promise<Row[]>((res) => {
          resolveLoad = res;
        }),
    );
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: [{ id: 1, name: "p" }],
        treeConfig: { lazy: true, loadMethod, childrenField: "children" },
      },
    });
    await nextTick();
    expect(rowCount(wrapper)).toBe(1);
    const toggle = wrapper.find(".yd-table__tree-toggle");
    expect(toggle.exists()).toBe(true);
    expect(toggle.classes()).not.toContain("yd-table__tree-toggle--leaf");

    await toggle.trigger("click");
    await nextTick();
    // 加载中：出现 loading 类与 spinner
    expect(wrapper.find(".yd-table__tree-toggle--loading").exists()).toBe(true);
    expect(wrapper.find(".yd-spin").exists()).toBe(true);

    resolveLoad([{ id: 11, name: "c" }]);
    await flushAll();
    expect(wrapper.find(".yd-table__tree-toggle--loading").exists()).toBe(false);
    expect(rowCount(wrapper)).toBe(2);
  });

  test("正对照（反证）：不开 lazy 时，childrenField 缺失的节点是叶子 —— 渲染 --leaf 且点击无子节点", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: [{ id: 1, name: "p" }],
        treeConfig: { childrenField: "children" },
      },
    });
    await nextTick();
    const toggle = wrapper.find(".yd-table__tree-toggle");
    // 叶子仍渲染（用于占位），但带 --leaf（visibility:hidden）→ 与 lazy 非叶子形成判别
    expect(toggle.exists()).toBe(true);
    expect(toggle.classes()).toContain("yd-table__tree-toggle--leaf");
    await toggle.trigger("click");
    await nextTick();
    expect(rowCount(wrapper)).toBe(1); // 叶子点击不产生子节点
  });

  test("loadMethod 抛错：loading 清除、spinner 不残留、不崩溃（警告去重见组合式用例）", async () => {
    const loadMethod = vi.fn(async () => {
      throw new Error("boom");
    });
    wrapper = mount(YdTable, {
      props: {
        columns: COLUMNS,
        data: [{ id: 1, name: "p" }],
        treeConfig: { lazy: true, loadMethod, childrenField: "children" },
      },
    });
    await nextTick();
    const toggle = wrapper.find(".yd-table__tree-toggle");
    await toggle.trigger("click");
    await flushAll();
    expect(wrapper.find(".yd-table__tree-toggle--loading").exists()).toBe(false);
    expect(wrapper.find(".yd-spin").exists()).toBe(false);
    expect(rowCount(wrapper)).toBe(1);
  });
});
