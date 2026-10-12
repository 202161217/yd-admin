/**
 * YdTable 分组暴露契约测试
 *
 * 背景：`defineExpose` 在 49 个扁平方法之外追加了 12 个分组对象，用于按域发现 API。
 * 分组是**纯追加**的，但如果只是「加了就算」，很容易出现三类静默缺陷：
 *
 *   1. 分组里写错函数（复制粘贴串行）→ 调用后行为完全不对，类型也拦不住（签名可能兼容）
 *   2. 分组里漏掉成员 → 文档写了、实现没有
 *   3. 新增扁平方法却忘了进分组 → 「分组覆盖全部方法」这个承诺静默失效
 *
 * 本文件用**函数引用相等**（`t.selection.clear === t.clearSelection`）把前两类钉死，
 * 用「覆盖集合」把第三类钉死。引用相等是这里唯一可靠的量：
 * 只断言「调用了」或「是函数」都区分不出「指向另一个同签名的函数」。
 *
 * 配套的编译期契约在 `src/types/table-instance-contract.ts`（手写 `TableInstance` vs 组件实际 expose）。
 */
import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

/**
 * 分组名 → 成员名 → 对应的扁平方法名。
 *
 * ⚠️ 分组名不得与任何 prop 同名。`data` / `columns` 已被 prop 占用 ——
 * 同名会让实例类型变成 `TableRow[] & {...}` 这种交集，消费者写 `t.data.map()` 能编译、运行时报错。
 * 所以数据域叫 `rows`、列域叫 `cols`。
 */
const GROUPS = {
  selection: {
    clear: "clearSelection",
    getRows: "getSelectedRows",
    set: "setSelection",
    clearRadio: "clearRadio",
    setRadioValue: "setRadioValue",
  },
  edit: {
    getRecords: "getEditRecords",
    getModified: "getModifiedRecords",
    getInserted: "getInsertedRows",
    clearModified: "clearModifiedCells",
    startRow: "startRowEdit",
    cancelRow: "cancelRowEdit",
    saveRow: "saveRowEdit",
    markInserted: "markInserted",
  },
  rows: { get: "getData", getDisplay: "getDisplayData", set: "setData", reload: "loadData" },
  cols: {
    toggle: "toggleColumn",
    showAll: "showAllColumns",
    reset: "resetColumns",
    isVisible: "isColumnVisible",
  },
  sort: { by: "sortBy", clear: "clearSort" },
  filters: {
    clear: "clearAllFilters",
    reset: "resetFilter",
    recover: "recoverFilter",
    activeCount: "getActiveFilterCount",
    getStates: "getFilterStates",
  },
  tree: {
    expandAll: "expandAll",
    collapseAll: "collapseAll",
    toggle: "toggleExpandRow",
    getExpandedKeys: "getTreeExpandedKeys",
  },
  validation: {
    all: "validateAll",
    row: "validateRow",
    cell: "validateCell",
    getErrors: "getCellErrors",
    hasError: "hasCellError",
    clear: "clearErrors",
  },
  keyboard: { focusCell: "focusCell", startEdit: "startEdit", clearFocus: "clearFocus" },
  export: { csv: "exportToCSV", excel: "exportToExcel", json: "exportToJSON" },
  import: { pick: "pickAndImport", fromString: "importFromString" },
  view: { scrollToRow: "scrollToRow", toggleZoom: "toggleZoom" },
} as const;

/**
 * 唯一不参与分组的方法。
 *
 * `isZoomed` 是**状态**不是方法（组件里是 `ref<boolean>`），而分组内只放方法 ——
 * 否则会出现「同一个状态在扁平处是值、在分组处是 `Ref`」的不一致。
 */
const UNGROUPED = ["isZoomed"];

const GROUP_NAMES = Object.keys(GROUPS);
const COVERED = new Set(Object.values(GROUPS).flatMap((members) => Object.values(members)));

async function mountVm(): Promise<Record<string, unknown>> {
  const wrapper = mount(YdTable, { props: { data: [] } as never });
  await nextTick();
  return wrapper.vm as unknown as Record<string, unknown>;
}

describe("YdTable 分组暴露契约", () => {
  test("12 个分组都存在且是对象", async () => {
    const vm = await mountVm();
    const bad = GROUP_NAMES.filter((name) => {
      const group = vm[name];
      return typeof group !== "object" || group === null;
    });
    expect(bad).toEqual([]);
    expect(GROUP_NAMES).toHaveLength(12);
  });

  test("每个分组成员都与对应扁平方法是同一函数引用（引用不等 = 不是同一实现）", async () => {
    const vm = await mountVm();
    const mismatches: string[] = [];

    for (const [groupName, members] of Object.entries(GROUPS)) {
      const group = vm[groupName] as Record<string, unknown> | undefined;
      if (!group) {
        mismatches.push(`${groupName}: 分组缺失`);
        continue;
      }
      for (const [member, flat] of Object.entries(members)) {
        if (typeof group[member] !== "function") {
          mismatches.push(`${groupName}.${member}: 不是函数（${typeof group[member]}）`);
        } else if (group[member] !== vm[flat]) {
          mismatches.push(`${groupName}.${member} !== ${flat}: 引用不等，指向了别的函数`);
        }
      }
    }

    expect(mismatches).toEqual([]);
  });

  test("分组覆盖全部扁平方法（未覆盖者必须显式登记在 UNGROUPED）", async () => {
    const vm = await mountVm();
    const flatKeys = Object.keys(vm).filter((k) => !k.startsWith("$") && !GROUP_NAMES.includes(k));

    // 前向：每个扁平方法都要能被某个分组找到
    const missing = flatKeys.filter((k) => !COVERED.has(k) && !UNGROUPED.includes(k));
    expect(missing).toEqual([]);

    // 反向：分组里声明的扁平方法必须真实存在（防「文档写了、实现没有」）
    const phantom = [...COVERED].filter((k) => !(k in vm));
    expect(phantom).toEqual([]);

    // 总数自洽：扁平方法数 = 已覆盖 + 未分组
    expect(flatKeys.length).toBe(COVERED.size + UNGROUPED.length);
  });
});
