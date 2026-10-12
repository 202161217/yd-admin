/**
 * `YdTable.getTreeExpandedKeys()` 实例方法（只读展开集）行为测试。
 *
 * 背景：`docs/components/table.md` 一直承诺「只想**读**当前展开集、不想接管，
 * 用非受控 + 实例方法 `getTreeExpandedKeys()`」，但 `YdTable` 实例上**从来没有这个方法**
 * —— 文档在撒谎（第五类静默缺陷）。本文件把「文档承诺」钉成真实行为。
 *
 * ⚠️ 必须用**父组件模板 ref** 取实例：`@vue/test-utils` 的 `wrapper.vm` 直接暴露
 *    `<script setup>` 的 setup 状态，**即使组件没 `defineExpose` 也读得到** ——
 *    用它验实例 API 是假绿（本仓既有硬规则）。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import type { TableInstance } from "../src/components/types";

type Row = Record<string, unknown>;

const COLUMNS = [{ key: "name", title: "Name" }];

/** 行 1 有子节点、行 2 没有 → `expandAll()` 只应收集到 `[1]` */
const TREE_DATA: Row[] = [
  { id: 1, name: "root-1", children: [{ id: 11, name: "child-1" }] },
  { id: 2, name: "root-2" },
];

const TREE_CONFIG = { rowField: "id", childrenField: "children" };

let wrapper: ReturnType<typeof mount> | undefined;

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
});

/** 挂一个宿主组件、用它的模板 ref 拿到 YdTable 的**实例代理**。 */
async function mountTable(
  props: Record<string, unknown>,
): Promise<ReturnType<typeof ref<TableInstance | null>>> {
  const tableRef = ref<TableInstance | null>(null);
  const Host = defineComponent({
    setup() {
      return () => h(YdTable, { ref: tableRef, ...props } as never);
    },
  });
  wrapper = mount(Host);
  await nextTick();
  return tableRef;
}

describe("YdTable.getTreeExpandedKeys()", () => {
  test("初始（无 defaultExpandAll）为空数组", async () => {
    const tableRef = await mountTable({
      columns: COLUMNS,
      data: TREE_DATA,
      treeConfig: TREE_CONFIG,
    });
    expect(tableRef.value!.getTreeExpandedKeys()).toEqual([]);
  });

  test("expandAll 后返回含子节点的行 key；collapseAll 后清空", async () => {
    const tableRef = await mountTable({
      columns: COLUMNS,
      data: TREE_DATA,
      treeConfig: TREE_CONFIG,
    });
    tableRef.value!.expandAll();
    await nextTick();
    // 只有行 1 有 children → 行 2 不该出现
    expect(tableRef.value!.getTreeExpandedKeys()).toEqual([1]);

    tableRef.value!.collapseAll();
    await nextTick();
    expect(tableRef.value!.getTreeExpandedKeys()).toEqual([]);
  });

  test("toggleExpandRow 后能读到该行 key", async () => {
    const tableRef = await mountTable({
      columns: COLUMNS,
      data: TREE_DATA,
      treeConfig: TREE_CONFIG,
    });
    tableRef.value!.toggleExpandRow(TREE_DATA[0]!);
    await nextTick();
    expect(tableRef.value!.getTreeExpandedKeys()).toEqual([1]);
  });

  test("返回的是副本：外部改动不影响内部展开集", async () => {
    const tableRef = await mountTable({
      columns: COLUMNS,
      data: TREE_DATA,
      treeConfig: TREE_CONFIG,
    });
    tableRef.value!.toggleExpandRow(TREE_DATA[0]!);
    await nextTick();

    const snapshot = tableRef.value!.getTreeExpandedKeys();
    snapshot.push(999);
    expect(tableRef.value!.getTreeExpandedKeys()).toEqual([1]);
  });

  test("受控模式返回 expandRowKeys 的快照", async () => {
    const tableRef = await mountTable({
      columns: COLUMNS,
      data: TREE_DATA,
      treeConfig: { ...TREE_CONFIG, expandRowKeys: [1] },
    });
    expect(tableRef.value!.getTreeExpandedKeys()).toEqual([1]);
  });

  test("非树形表格返回空数组（不抛错）", async () => {
    const tableRef = await mountTable({ columns: COLUMNS, data: TREE_DATA });
    expect(tableRef.value!.getTreeExpandedKeys()).toEqual([]);
  });

  test("分组入口 tree.getExpandedKeys 与扁平方法同源", async () => {
    const tableRef = await mountTable({
      columns: COLUMNS,
      data: TREE_DATA,
      treeConfig: TREE_CONFIG,
    });
    expect(tableRef.value!.tree.getExpandedKeys).toBe(tableRef.value!.getTreeExpandedKeys);
  });
});
