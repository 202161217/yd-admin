/**
 * YdTable 配置字段接线测试 —— 每个断言都配「正对照」。
 *
 * 背景（2026-10-09 核实）：这些配置项在 `types.ts` 里声明、在 `docs/components/table.md`
 * 里被当作可用功能描述，但**整条链路没有任何读取点**（或读到了恒为 `undefined` 的输入）：
 *   - `CheckboxConfig.showAll` / `disabled` / `beforeCheck`：`table.vue` 给
 *     `useTableSelection` 传的是**字面 `undefined`**（注释写着 "Will be passed via
 *     column config"，那个 TODO 从未实现）→ 三项全失效，连带「禁用行选择」这个
 *     文档功能根本不存在。
 *   - `RadioConfig.disabled`：同上。
 *   - `EditConfig.showInsertStatus`：`td--inserted` 恒渲染，缺的是「关掉」的开关。
 *
 * ⚠️ 本文件存在的理由：静态守卫 `scripts/check-config-consumers.js` **抓不到这一类**
 *    —— 它的判据是「有没有人读」，而 `use-table-selection.ts` 确实在读这些字段。
 *    缺陷在上游（传了常量 `undefined`），只有行为测试能钉住。
 *
 * ⚠️ 写法要求：每个「配置关掉后不生效」的断言，都必须先断言**默认情况下它生效**，
 *    否则「断言恒真」——例如 `showAll: false` 时断言「找不到全选复选框」在
 *    「整列都没渲染」的情况下也会通过。
 *
 * ⚠️ 关于事件条数：0.4.9 之前 `selection-change` / `radio-change` / `select-all`
 *    存在**重复发射**（`use-table-selection.ts` 与 `use-table-selection-handlers.ts`
 *    各发一次），且被 `disabled` / `beforeCheck` 拦下的点击**仍会发射一条「未变化」的事件**。
 *    0.4.10 已修（发射点收敛到 `useTableSelection` 一处）→ 本文件现在**可以**断言
 *    「恰好 1 条」，这也正是该修复的回归防线。
 */
import { describe, test, expect, afterEach, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdTable from "../src/components/data-display/table/table.vue";

const DATA = [
  { id: 1, name: "Alice", age: 25 },
  { id: 2, name: "Bob", age: 30 },
  { id: 3, name: "Charlie", age: 35 },
];

const COLS = [{ key: "name", title: "Name" }];

const SELECT_ALL = ".yd-table__select-all-checkbox";
const ROW_CHECKBOX = 'tbody input[type="checkbox"]';
const ROW_RADIO = 'tbody input[type="radio"]';
const INSERTED_TD = ".yd-table__td--inserted";

/** 读取「当前选中行」的 id 列表（走公开的 `selection.getRows()`，不碰内部状态） */
function selectedIds(wrapper: ReturnType<typeof mount>): unknown[] {
  const vm = wrapper.vm as unknown as {
    selection: { getRows: () => Array<Record<string, unknown>> };
  };
  return vm.selection.getRows().map((row) => row.id);
}

describe("YdTable checkboxConfig（表级 prop）", () => {
  let wrapper: ReturnType<typeof mount> | undefined;
  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = "";
  });

  test("默认渲染全选复选框 —— showAll 的负例必须有这条正对照", async () => {
    wrapper = mount(YdTable, {
      props: { columns: COLS, data: DATA, rowKey: "id", checkboxColumn: true },
    });
    await nextTick();
    // 正对照：表头恰好一个全选框（checkbox 列专属，不落到 tbody），默认未选中、可用
    const boxes = wrapper.findAll(SELECT_ALL);
    expect(boxes).toHaveLength(1);
    expect(wrapper.findAll("thead " + SELECT_ALL)).toHaveLength(1);
    expect(wrapper.findAll("tbody " + SELECT_ALL)).toHaveLength(0);
    expect(boxes[0]!.element.tagName).toBe("INPUT");
    expect(boxes[0]!.attributes("type")).toBe("checkbox");
    expect(boxes[0]!.element.checked).toBe(false);
    expect(boxes[0]!.attributes("disabled")).toBeUndefined();
  });

  test("showAll: false 只关掉表头全选，行复选框不受影响", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        rowKey: "id",
        checkboxColumn: true,
        checkboxConfig: { showAll: false },
      },
    });
    await nextTick();
    expect(wrapper.find(SELECT_ALL).exists()).toBe(false);
    // ⚠️ 关键区分：关的是「全选」而不是「整列」。少了这条，上面那句在
    //    「复选框列整列没渲染」的实现下也会通过。
    expect(wrapper.findAll(ROW_CHECKBOX)).toHaveLength(DATA.length);
  });

  test("disabled 命中行：复选框置 disabled，且点击不改变选中集合", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        rowKey: "id",
        checkboxColumn: true,
        checkboxConfig: { disabled: (row: Record<string, unknown>) => row.name === "Bob" },
      },
    });
    await nextTick();
    const boxes = wrapper.findAll(ROW_CHECKBOX);
    expect(boxes).toHaveLength(3);
    // 正对照：未命中的行必须是可用的
    expect(boxes[0]!.attributes("disabled")).toBeUndefined();
    expect(boxes[1]!.attributes("disabled")).toBeDefined();
    expect(selectedIds(wrapper)).toEqual([]);

    // 禁用行：点击后选中集合必须**不变**（接线坏掉时这里会变成 [2]）
    await boxes[1]!.trigger("change");
    await nextTick();
    expect(selectedIds(wrapper)).toEqual([]);

    // 正对照：可用行点击必须真的选中
    await boxes[0]!.trigger("change");
    await nextTick();
    expect(selectedIds(wrapper)).toEqual([1]);
  });

  test("beforeCheck 返回 false 拦截勾选，返回 true 放行", async () => {
    let allow = false;
    const beforeCheck = vi.fn(() => allow);
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        rowKey: "id",
        checkboxColumn: true,
        checkboxConfig: { beforeCheck },
      },
    });
    await nextTick();
    const box = wrapper.find(ROW_CHECKBOX);

    await box.trigger("change");
    await nextTick();
    expect(beforeCheck).toHaveBeenCalledTimes(1);
    expect(selectedIds(wrapper)).toEqual([]);

    // 翻成放行 —— 同一个用例里给出正对照，排除「拦截函数压根没被调用」的可能
    allow = true;
    await box.trigger("change");
    await nextTick();
    expect(beforeCheck).toHaveBeenCalledTimes(2);
    expect(selectedIds(wrapper)).toEqual([1]);
  });

  test("挂载后替换 checkboxConfig 立即生效（传的是 getter 而非快照）", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        rowKey: "id",
        checkboxColumn: true,
        checkboxConfig: {},
      },
    });
    await nextTick();
    expect(wrapper.findAll(ROW_CHECKBOX)[0]!.attributes("disabled")).toBeUndefined();

    await wrapper.setProps({ checkboxConfig: { disabled: () => true } });
    await nextTick();
    // ⚠️ 这条钉的是 `useTableSelection` 的 `MaybeRefOrGetter` 决策：若把
    //    `() => props.checkboxConfig` 改回裸值，setup 里解构出的快照永远不含新函数，
    //    这里会红。
    expect(wrapper.findAll(ROW_CHECKBOX)[0]!.attributes("disabled")).toBeDefined();
  });
});

describe("YdTable radioConfig（表级 prop）", () => {
  let wrapper: ReturnType<typeof mount> | undefined;
  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = "";
  });

  test("disabled 命中行：单选置 disabled 且点击不改变单选值", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        rowKey: "id",
        radioColumn: true,
        radioConfig: { disabled: (row: Record<string, unknown>) => row.id === 2 },
      },
    });
    await nextTick();
    const radios = wrapper.findAll(ROW_RADIO);
    expect(radios).toHaveLength(3);
    expect(radios[0]!.attributes("disabled")).toBeUndefined();
    expect(radios[1]!.attributes("disabled")).toBeDefined();

    await radios[1]!.trigger("change");
    await nextTick();
    // 被拦下的点击：连「未变化」的事件都不该发（修复前这里会收到 1 条）
    expect(wrapper.emitted("radio-change")).toBeUndefined();

    await radios[0]!.trigger("change");
    await nextTick();
    const emitted = wrapper.emitted("radio-change")!;
    // 发射点唯一：恰好 1 条（修复前是 2 条 —— composable 与 handlers wrapper 各一次）
    expect(emitted).toHaveLength(1);
    expect(emitted[0]![0]).toBe(1);
  });
});

describe("YdTable editConfig.showInsertStatus", () => {
  let wrapper: ReturnType<typeof mount> | undefined;
  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = "";
  });

  test("默认渲染新增高亮 —— showInsertStatus 的负例必须有这条正对照", async () => {
    wrapper = mount(YdTable, {
      props: { columns: COLS, data: DATA, rowKey: "id" },
    });
    await nextTick();
    (wrapper.vm as unknown as { markInserted: (r: unknown) => void }).markInserted(DATA[0]);
    await nextTick();
    expect(wrapper.findAll(INSERTED_TD).length).toBeGreaterThan(0);
  });

  test("showInsertStatus: false 不渲染高亮，但标记仍能被 API 读出（不丢数据）", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        rowKey: "id",
        editConfig: { showInsertStatus: false },
      },
    });
    await nextTick();
    const vm = wrapper.vm as unknown as {
      markInserted: (r: unknown) => void;
      getInsertedRows: () => (string | number)[];
    };
    vm.markInserted(DATA[0]);
    await nextTick();
    expect(wrapper.findAll(INSERTED_TD)).toHaveLength(0);
    // ⚠️ 高亮关掉不等于把「新增行」这个事实也抹掉：`getInsertedRows()` 是公开 API，
    //    必须照常返回。若实现改成在 `markInserted` 里就 return，这条会红。
    expect(vm.getInsertedRows()).toEqual([1]);
  });
});

describe("YdTable 已删除的重复/错位字段", () => {
  test("Column 上不再有 checkboxConfig / radioConfig / defaultSortOrder / _rowSpan", async () => {
    // 运行期只需证明「传了也不会被误当成列属性渲染」；真正的防线是类型层
    // （删字段后 vue-tsc 会对旧写法报错）。这里钉住「不因残留而静默改变渲染」。
    const wrapper = mount(YdTable, {
      props: {
        columns: [
          {
            key: "name",
            title: "Name",
            // 故意塞入已删除的字段：应被忽略，且不影响渲染
            checkboxConfig: { showAll: false },
            defaultSortOrder: "desc",
            _rowSpan: 2,
          } as never,
        ],
        data: DATA,
        rowKey: "id",
      },
    });
    await nextTick();
    expect(wrapper.find("table").exists()).toBe(true);
    expect(wrapper.findAll("tbody tr")).toHaveLength(DATA.length);
    wrapper.unmount();
  });
});

describe("YdTable 选择事件发射点唯一（重复发射回归防线）", () => {
  let wrapper: ReturnType<typeof mount> | undefined;
  afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = "";
  });

  test("勾选一行 → selection-change 恰好 1 条", async () => {
    wrapper = mount(YdTable, {
      props: { columns: COLS, data: DATA, rowKey: "id", checkboxColumn: true },
    });
    await nextTick();
    await wrapper.findAll(ROW_CHECKBOX)[0]!.trigger("change");
    await nextTick();
    // 修复前是 2 条（composable + handlers wrapper 各发一次）
    expect(wrapper.emitted("selection-change")).toHaveLength(1);
  });

  test("全选一次 → select-all 恰好 1 条，payload 是新状态", async () => {
    wrapper = mount(YdTable, {
      props: { columns: COLS, data: DATA, rowKey: "id", checkboxColumn: true },
    });
    await nextTick();
    await wrapper.find(SELECT_ALL).trigger("change");
    await nextTick();
    const all = wrapper.emitted("select-all")!;
    expect(all).toHaveLength(1);
    expect(all[0]![0]).toBe(true);
    expect(wrapper.emitted("selection-change")).toHaveLength(1);
  });

  test("beforeCheck 拦下的勾选 → 一条 selection-change 都不发", async () => {
    wrapper = mount(YdTable, {
      props: {
        columns: COLS,
        data: DATA,
        rowKey: "id",
        checkboxColumn: true,
        checkboxConfig: { beforeCheck: () => false },
      },
    });
    await nextTick();
    await wrapper.findAll(ROW_CHECKBOX)[0]!.trigger("change");
    await nextTick();
    // 修复前：composable 提前 return（不发），但 handlers wrapper 无条件照发 1 条
    expect(wrapper.emitted("selection-change")).toBeUndefined();
  });
});
