/**
 * YdTable 编辑写回 / 数据同步集成测试
 *
 * 覆盖点（每条都对应一个曾经的真实缺陷或新增契约）：
 * 1. 树形模式可挂载（曾因 displayData ⇄ flatData 循环依赖直接抛错）
 * 2. 树形子节点编辑能真正写回，且不把 `_tree*` 内部字段写进数据/事件载荷
 * 3. rowKey 字段缺失时编辑写到**正确的那一行**（曾恒写到第 0 行）
 * 4. `autoClear` 切换单元格时先提交未落库的输入（曾静默丢弃）
 * 5. `select` 数值型选项回传保持 number（曾是字符串）
 * 6. `number` 清空回传 null（曾因 Number("") === 0 而永远清不空）
 * 7. 整行编辑时每格显示各自的值（曾共用同一个 ref，整行全空）
 * 8. 绑定 `update:data` → 双向同步（回抛恰好一次、不形成回环）；未绑定则不回抛
 * 9. `getData` / `getDisplayData` / `setData` / `getModifiedRecords` / `getInsertedRows`
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";
import type { Column } from "../src/components/data-display/table/types";

const NAME_COL: Column[] = [{ key: "name", title: "Name", editor: "input" }];

async function mountTable(props: Record<string, unknown>) {
  const wrapper = mount(YdTable, { props: props as never });
  await nextTick();
  return wrapper;
}

function cellTexts(wrapper: ReturnType<typeof mount>): string[] {
  return wrapper.findAll("tbody td").map((cell) => cell.text());
}

/** 双击进入编辑 → 改值 → Enter 提交 */
async function editCell(
  wrapper: ReturnType<typeof mount>,
  cellIndex: number,
  value: string,
  commit: "enter" | "blur" | "click-away" = "enter",
) {
  await wrapper.findAll("tbody td")[cellIndex]!.trigger("dblclick");
  await nextTick();
  const input = wrapper.find("tbody input");
  await input.setValue(value);
  if (commit === "enter") {
    await input.trigger("keydown", { key: "Enter" });
  } else if (commit === "blur") {
    await input.trigger("blur");
  } else {
    // 点走另一个单元格：happy-dom 不会因此触发 blur，正是「草稿未提交」的场景
    const other = cellIndex === 0 ? 1 : 0;
    await wrapper.findAll("tbody td")[other]!.trigger("click");
  }
  await nextTick();
}

describe("YdTable 树形模式", () => {
  const treeData = () => [{ id: 1, name: "root", children: [{ id: 2, name: "child" }] }];

  test("treeConfig 可以正常挂载并按展开状态扁平渲染", async () => {
    const wrapper = await mountTable({
      columns: NAME_COL,
      data: treeData(),
      rowKey: "id",
      treeConfig: { childrenField: "children", rowField: "id", defaultExpandAll: true },
    });
    expect(wrapper.find("table").exists()).toBe(true);
    expect(wrapper.findAll("tbody tr").length).toBe(2);
    expect(cellTexts(wrapper)).toEqual(["root", "child"]);
  });

  test("树形子节点编辑能写回，且载荷不含 _tree* 内部字段", async () => {
    const data = treeData();
    const wrapper = await mountTable({
      columns: NAME_COL,
      data,
      rowKey: "id",
      treeConfig: { childrenField: "children", rowField: "id", defaultExpandAll: true },
      editConfig: { trigger: "dblclick" },
    });

    // 第 2 行 = 子节点
    await editCell(wrapper, 1, "child-edited");

    // 关键断言：编辑真的落到了表格自己的数据上（修复前子节点写不进 internalData）
    expect(cellTexts(wrapper)).toEqual(["root", "child-edited"]);

    const emitted = wrapper.emitted("edit") as unknown[][];
    expect(emitted).toHaveLength(1);
    const payloadRow = emitted[0]![0] as Record<string, unknown>;
    expect(payloadRow).toEqual({ id: 2, name: "child-edited" });
    // 扁平化时挂上的内部字段不得泄漏进事件载荷
    expect(Object.keys(payloadRow).some((k) => k.startsWith("_tree"))).toBe(false);

    // 单向数据流：父组件的原数组不被就地改写
    expect(data).toEqual(treeData());
  });
});

describe("YdTable 写回定位", () => {
  test("rowKey 字段缺失时，编辑的是被点击的那一行", async () => {
    const data = [
      { name: "A", age: 10 },
      { name: "B", age: 20 },
      { name: "C", age: 30 },
    ];
    const wrapper = await mountTable({
      columns: NAME_COL,
      data,
      // 故意不传 rowKey：默认 "__key" 在数据里并不存在
      editConfig: { trigger: "dblclick" },
    });

    await editCell(wrapper, 2, "C-edited");

    // 修复前：所有行 key 都是 undefined → findIndex 恒命中 0 → 第 1 行被改写
    expect(cellTexts(wrapper)).toEqual(["A", "B", "C-edited"]);
  });

  test("显式 rowKey 时按 key 定位（行顺序被打乱也正确）", async () => {
    const wrapper = await mountTable({
      columns: NAME_COL,
      data: [
        { id: 10, name: "A" },
        { id: 20, name: "B" },
      ],
      rowKey: "id",
      editConfig: { trigger: "dblclick" },
    });

    await editCell(wrapper, 1, "B-edited");
    expect(cellTexts(wrapper)).toEqual(["A", "B-edited"]);
    expect((wrapper.emitted("edit") as unknown[][])[0]![0]).toEqual({ id: 20, name: "B-edited" });
  });
});

describe("YdTable 编辑提交时机", () => {
  test("autoClear（默认）在点击其他单元格时先提交未落库的输入", async () => {
    const wrapper = await mountTable({
      columns: NAME_COL,
      data: [
        { id: 1, name: "A" },
        { id: 2, name: "B" },
      ],
      rowKey: "id",
      editConfig: { trigger: "dblclick" },
    });

    await editCell(wrapper, 0, "A-edited", "click-away");

    // 修复前：草稿只存在子组件局部，点走即静默丢失（edit 事件 0 个）
    expect((wrapper.emitted("edit") as unknown[][]) ?? []).toHaveLength(1);
    expect(cellTexts(wrapper)).toEqual(["A-edited", "B"]);
  });

  test("autoClear: 'discard' 明确放弃未提交的输入", async () => {
    const wrapper = await mountTable({
      columns: NAME_COL,
      data: [
        { id: 1, name: "A" },
        { id: 2, name: "B" },
      ],
      rowKey: "id",
      editConfig: { trigger: "dblclick", autoClear: "discard" },
    });

    await editCell(wrapper, 0, "A-edited", "click-away");

    expect(wrapper.emitted("edit")).toBeUndefined();
    expect(cellTexts(wrapper)).toEqual(["A", "B"]);
  });

  test("Escape 放弃输入，不产生 edit 事件", async () => {
    const wrapper = await mountTable({
      columns: NAME_COL,
      data: [{ id: 1, name: "A" }],
      rowKey: "id",
      editConfig: { trigger: "dblclick" },
    });

    await wrapper.findAll("tbody td")[0]!.trigger("dblclick");
    await nextTick();
    const input = wrapper.find("tbody input");
    await input.setValue("A-edited");
    await input.trigger("keydown", { key: "Escape" });
    await nextTick();

    expect(wrapper.emitted("edit")).toBeUndefined();
    expect(cellTexts(wrapper)).toEqual(["A"]);
  });
});

describe("YdTable 编辑器取值保真", () => {
  test("select 数值型选项回传原始 number 类型", async () => {
    const wrapper = await mountTable({
      columns: [
        {
          key: "status",
          title: "status",
          editor: "select",
          editorOptions: {
            options: [
              { label: "启用", value: 1 },
              { label: "停用", value: 2 },
            ],
          },
        },
      ],
      data: [{ id: 1, status: 1 }],
      rowKey: "id",
      editConfig: { trigger: "dblclick" },
    });

    await wrapper.findAll("tbody td")[0]!.trigger("dblclick");
    await nextTick();
    await wrapper.find("tbody select").setValue("2");
    await nextTick();

    const emitted = wrapper.emitted("edit") as unknown[][];
    expect(emitted).toHaveLength(1);
    // 修复前：DOM 的 option.value 是字符串，回写成 "2"
    expect(emitted[0]![2]).toBe(2);
    expect(typeof emitted[0]![2]).toBe("number");
  });

  test("number 编辑器清空回传 null（而不是 0）", async () => {
    const wrapper = await mountTable({
      columns: [{ key: "qty", title: "qty", editor: "number" }],
      data: [{ id: 1, qty: 5 }],
      rowKey: "id",
      editConfig: { trigger: "dblclick" },
    });

    await wrapper.findAll("tbody td")[0]!.trigger("dblclick");
    await nextTick();
    const input = wrapper.find("tbody input");
    await input.setValue("");
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();

    const emitted = wrapper.emitted("edit") as unknown[][];
    // 修复前：Number("") === 0，数字列永远清不空
    expect(emitted[0]![2]).toBeNull();
  });

  test("number 编辑器输入「1.」中间态不被提前抹平", async () => {
    const wrapper = await mountTable({
      columns: [{ key: "qty", title: "qty", editor: "number" }],
      data: [{ id: 1, qty: 5 }],
      rowKey: "id",
      editConfig: { trigger: "dblclick" },
    });

    await wrapper.findAll("tbody td")[0]!.trigger("dblclick");
    await nextTick();
    const input = wrapper.find("tbody input");
    await input.setValue("1.");
    await nextTick();
    // 草稿按 DOM 原样保存，输入框不应被回写成 "1"
    expect((input.element as HTMLInputElement).value).toBe("1.");
    await input.setValue("1.5");
    await input.trigger("keydown", { key: "Enter" });
    await nextTick();
    expect((wrapper.emitted("edit") as unknown[][])[0]![2]).toBe(1.5);
  });

  test("整行编辑时每格显示各自的值", async () => {
    const wrapper = await mountTable({
      columns: [
        { key: "name", title: "Name", editor: "input" },
        { key: "city", title: "City", editor: "input" },
      ],
      data: [{ id: 1, name: "Alice", city: "Beijing" }],
      rowKey: "id",
      editConfig: { trigger: "dblclick", mode: "row" },
    });

    (wrapper.vm as unknown as { startRowEdit: (i: number) => void }).startRowEdit(0);
    await nextTick();

    const inputs = wrapper.findAll("tbody input");
    expect(inputs).toHaveLength(2);
    // 修复前：整行共用一个 editorValue ref → 两格都是空串
    expect(inputs.map((el) => (el.element as HTMLInputElement).value)).toEqual([
      "Alice",
      "Beijing",
    ]);
  });
});

describe("YdTable 数据读取与同步", () => {
  test("getData / getDisplayData / setData / getModifiedRecords / getInsertedRows", async () => {
    const wrapper = await mountTable({
      columns: NAME_COL,
      data: [
        { id: 1, name: "A" },
        { id: 2, name: "B" },
      ],
      rowKey: "id",
      editConfig: { trigger: "dblclick" },
    });
    const vm = wrapper.vm as unknown as {
      getData: () => Record<string, unknown>[];
      getDisplayData: () => Record<string, unknown>[];
      setData: (rows: Record<string, unknown>[]) => void;
      getModifiedRecords: () => Array<Record<string, unknown>>;
      getInsertedRows: () => (string | number)[];
      getEditRecords: () => {
        editingCell: unknown;
        modified: unknown[];
        inserted: unknown[];
      };
      markInserted: (row: Record<string, unknown>) => void;
      clearModifiedCells: () => void;
    };

    expect(vm.getData().map((r) => r.name)).toEqual(["A", "B"]);
    expect(vm.getDisplayData().map((r) => r.name)).toEqual(["A", "B"]);

    await editCell(wrapper, 1, "B-edited");
    const records = vm.getModifiedRecords();
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      rowKey: 2,
      columnKey: "name",
      oldValue: "B",
      value: "B-edited",
    });
    expect(vm.getEditRecords().modified).toHaveLength(1);

    vm.markInserted({ id: 1, name: "A" });
    expect(vm.getInsertedRows()).toEqual([1]);
    expect(vm.getEditRecords().inserted).toEqual([1]);

    vm.clearModifiedCells();
    expect(vm.getModifiedRecords()).toEqual([]);

    vm.setData([{ id: 9, name: "Z" }]);
    await nextTick();
    expect(vm.getData().map((r) => r.name)).toEqual(["Z"]);
    expect(cellTexts(wrapper)).toEqual(["Z"]);
  });

  test("getData 返回浅拷贝，改返回值不影响表格内部数据", async () => {
    const wrapper = await mountTable({
      columns: NAME_COL,
      data: [{ id: 1, name: "A" }],
      rowKey: "id",
    });
    const vm = wrapper.vm as unknown as { getData: () => Record<string, unknown>[] };

    const snapshot = vm.getData();
    snapshot[0]!.name = "hacked";
    await nextTick();
    expect(cellTexts(wrapper)).toEqual(["A"]);
  });

  test("绑定 update:data 即双向：回抛恰好一次，不形成回环", async () => {
    const data = ref([
      { id: 1, name: "A" },
      { id: 2, name: "B" },
    ]);
    const wrapper = mount(YdTable, {
      props: {
        columns: NAME_COL,
        data: data.value,
        rowKey: "id",
        editConfig: { trigger: "dblclick" },
        "onUpdate:data": (rows: Array<{ id: number; name: string }>) => {
          data.value = rows;
        },
      } as never,
    });
    await nextTick();

    await editCell(wrapper, 1, "B-synced");
    await nextTick();

    // 父组件的绑定变量被自动更新
    expect(data.value).toEqual([
      { id: 1, name: "A" },
      { id: 2, name: "B-synced" },
    ]);
    // 回抛恰好一次：props → internalData 的重建不得再触发回抛（否则会成环）
    expect((wrapper.emitted("update:data") as unknown[][]) ?? []).toHaveLength(1);
    // 回环若存在，这里会因递归更新而抛错 / 行数爆炸
    expect(cellTexts(wrapper)).toEqual(["A", "B-synced"]);
  });

  test("未绑定 update:data 时不回抛（保持单向数据流）", async () => {
    const wrapper = await mountTable({
      columns: NAME_COL,
      data: [{ id: 1, name: "A" }],
      rowKey: "id",
      editConfig: { trigger: "dblclick" },
    });

    await editCell(wrapper, 0, "A-edited");
    expect(wrapper.emitted("update:data")).toBeUndefined();
  });

  test("setData 在绑定 update:data 时同样回抛", async () => {
    const wrapper = mount(YdTable, {
      props: {
        columns: NAME_COL,
        data: [{ id: 1, name: "A" }],
        rowKey: "id",
        "onUpdate:data": () => {},
      } as never,
    });
    await nextTick();
    const vm = wrapper.vm as unknown as { setData: (rows: Record<string, unknown>[]) => void };

    vm.setData([{ id: 2, name: "B" }]);
    await nextTick();

    const emitted = wrapper.emitted("update:data") as unknown[][];
    expect(emitted).toHaveLength(1);
    expect(emitted[0]![0]).toEqual([{ id: 2, name: "B" }]);
  });
});
