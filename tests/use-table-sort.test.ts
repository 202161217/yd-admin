/**
 * useTableSort composable 测试
 */
import { expect, test, describe, vi } from "vite-plus/test";
import { nextTick, ref } from "vue";
import { useTableSort } from "../src/composables/use-table-sort";
import type { SortConfig } from "../src/components/data-display/table/types";

function createMockEmit() {
  return vi.fn();
}

describe("useTableSort", () => {
  const data = [
    { name: "Charlie", age: 30 },
    { name: "Alice", age: 25 },
    { name: "Bob", age: 35 },
  ];

  function setup(overrides?: { data?: typeof data; remote?: boolean }) {
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const getData = () => overrides?.data ?? data;
    const isRemote = () => overrides?.remote ?? false;

    const sort = useTableSort(getData, isRemote, emit);
    return { sort, emitFn };
  }

  test("returns empty sortStates initially", () => {
    const { sort } = setup();
    expect(sort.sortStates.value).toEqual([]);
  });

  test("handleSort sets asc on first click", () => {
    const { sort } = setup();
    sort.handleSort("name");
    expect(sort.sortStates.value).toEqual([{ key: "name", order: "asc", priority: 1 }]);
  });

  test("handleSort cycles to desc on second click", () => {
    const { sort } = setup();
    sort.handleSort("name");
    sort.handleSort("name");
    expect(sort.sortStates.value).toEqual([{ key: "name", order: "desc", priority: 1 }]);
  });

  test("handleSort removes state on third click", () => {
    const { sort } = setup();
    sort.handleSort("name");
    sort.handleSort("name");
    sort.handleSort("name");
    expect(sort.sortStates.value).toEqual([]);
  });

  test("sortedData sorts ascending by name", () => {
    const { sort } = setup();
    sort.handleSort("name");
    const names = sort.sortedData.value.map((r) => r.name);
    expect(names).toEqual(["Alice", "Bob", "Charlie"]);
  });

  test("sortedData sorts descending by name", () => {
    const { sort } = setup();
    sort.handleSort("name");
    sort.handleSort("name");
    const names = sort.sortedData.value.map((r) => r.name);
    expect(names).toEqual(["Charlie", "Bob", "Alice"]);
  });

  test("sortedData returns original data when no sort is active", () => {
    const { sort } = setup();
    const names = sort.sortedData.value.map((r) => r.name);
    expect(names).toEqual(["Charlie", "Alice", "Bob"]);
  });

  test("sortBy sets a specific sort order", () => {
    const { sort } = setup();
    sort.sortBy("age", "desc");
    expect(sort.sortStates.value).toEqual([{ key: "age", order: "desc", priority: 1 }]);
    const ages = sort.sortedData.value.map((r) => r.age);
    expect(ages).toEqual([35, 30, 25]);
  });

  test("clearSort resets sort states", () => {
    const { sort } = setup();
    sort.handleSort("name");
    sort.clearSort();
    expect(sort.sortStates.value).toEqual([]);
  });

  test("clearSort emits sort-change with empty array", () => {
    const { sort, emitFn } = setup();
    sort.clearSort();
    expect(emitFn).toHaveBeenCalledWith("sort-change", []);
  });

  test("isColumnSorted returns true for sorted column", () => {
    const { sort } = setup();
    sort.handleSort("name");
    expect(sort.isColumnSorted("name")).toBe(true);
    expect(sort.isColumnSorted("age")).toBe(false);
  });

  test("getSortOrder returns current order", () => {
    const { sort } = setup();
    sort.handleSort("age");
    expect(sort.getSortOrder("age")).toBe("asc");
  });

  test("getSortOrder returns null for unsorted column", () => {
    const { sort } = setup();
    expect(sort.getSortOrder("name")).toBeNull();
  });

  test("handleSort emits sort and sort-change events", () => {
    const { sort, emitFn } = setup();
    sort.handleSort("name");
    expect(emitFn).toHaveBeenCalledWith("sort", "name", "asc");
    expect(emitFn).toHaveBeenCalledWith("sort-change", sort.sortStates.value);
  });

  test("multi-sort via shift key adds column", () => {
    const { sort } = setup();
    sort.handleSort("name");
    sort.handleSort("age", { shiftKey: true } as MouseEvent);
    expect(sort.sortStates.value.length).toBe(2);
    expect(sort.sortStates.value[0].key).toBe("name");
    expect(sort.sortStates.value[1].key).toBe("age");
  });

  test("sortedData uses custom sortMethod when provided", () => {
    const customData = [{ id: "10" }, { id: "2" }, { id: "100" }];
    const customSort = (a: Record<string, unknown>, b: Record<string, unknown>) =>
      Number(a.id) - Number(b.id);

    const columns = [{ key: "id", title: "ID", sortMethod: customSort }];
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);

    const sort = useTableSort(
      () => customData,
      () => false,
      emit,
      () => columns,
    );
    sort.handleSort("id");
    const ids = sort.sortedData.value.map((r) => r.id);
    expect(ids).toEqual(["2", "10", "100"]);
  });

  // ── 表级 `sortMethod`（列级兜底，A5）──────────────────────────────────────
  // 统一用「字符串数字 id」的数据：内置比较是 localeCompare(numeric) → 数值序，
  // 而下面给的比较器是**逆数值序**，两者结果不同 → 用例有判别力。
  const NUMERIC_ROWS = [{ id: "10" }, { id: "2" }, { id: "100" }];
  const ascNumeric = (a: Record<string, unknown>, b: Record<string, unknown>) =>
    Number(a.id) - Number(b.id);
  const descNumeric = (a: Record<string, unknown>, b: Record<string, unknown>) =>
    Number(b.id) - Number(a.id);

  function makeEmit() {
    const emitFn = createMockEmit();
    return { emitFn, emit: ((e: string, ...args: unknown[]) => emitFn(e, ...args)) as any };
  }

  test("表级 sortMethod 生效（列级未声明）", () => {
    const { emit } = makeEmit();
    const sort = useTableSort(
      () => NUMERIC_ROWS,
      () => false,
      emit,
      () => [{ key: "id", title: "ID" }],
      undefined,
      () => descNumeric,
    );
    sort.handleSort("id");
    // 逆数值序 = 表级生效；若回落内置会得到 ["2","10","100"]
    expect(sort.sortedData.value.map((r) => r.id)).toEqual(["100", "10", "2"]);
  });

  test("列级 sortMethod 优先于表级", () => {
    const { emit } = makeEmit();
    const sort = useTableSort(
      () => NUMERIC_ROWS,
      () => false,
      emit,
      () => [{ key: "id", title: "ID", sortMethod: ascNumeric }],
      undefined,
      () => descNumeric,
    );
    sort.handleSort("id");
    expect(sort.sortedData.value.map((r) => r.id)).toEqual(["2", "10", "100"]);
  });

  test("正对照：列级 / 表级都没有时用内置比较", () => {
    const { emit } = makeEmit();
    const sort = useTableSort(
      () => NUMERIC_ROWS,
      () => false,
      emit,
      () => [{ key: "id", title: "ID" }],
      undefined,
      () => undefined,
    );
    sort.handleSort("id");
    expect(sort.sortedData.value.map((r) => r.id)).toEqual(["2", "10", "100"]);
  });

  test("表级 sortMethod 是升序语义：降序由组件对结果取反", () => {
    const { emit } = makeEmit();
    const sort = useTableSort(
      () => NUMERIC_ROWS,
      () => false,
      emit,
      () => [{ key: "id", title: "ID" }],
      undefined,
      // ⚠️ 必须用**逆数值序**（与内置比较不同），否则「去掉表级兜底后回落到内置」
      //    会得到相同结果 → 用例不具判别力（证伪时实测会假绿）。
      () => descNumeric,
    );
    sort.handleSort("id");
    expect(sort.sortedData.value.map((r) => r.id)).toEqual(["100", "10", "2"]);
    sort.handleSort("id"); // → desc：对上面结果取反
    expect(sort.sortedData.value.map((r) => r.id)).toEqual(["2", "10", "100"]);
  });

  test("表级 sortMethod 每个排序列只解析一次（不随比较次数重算）", () => {
    // 用大一点的数据集：若在比较器内解析，getter 会被调 ~n·log n 次；
    // 预解析路径只调 1 次。两者差距足够大，断言精确等于 1。
    const rows = Array.from({ length: 40 }, (_, i) => ({ id: String(40 - i) }));
    const { emit } = makeEmit();
    const getGlobal = vi.fn(() => ascNumeric);
    const sort = useTableSort(
      () => rows,
      () => false,
      emit,
      () => [{ key: "id", title: "ID" }],
      undefined,
      getGlobal,
    );
    sort.handleSort("id");
    expect(sort.sortedData.value.map((r) => r.id)[0]).toBe("1");
    expect(getGlobal.mock.calls.length).toBe(1);
  });

  test("sortedKeys computed reflects current sort keys", () => {
    const { sort } = setup();
    expect(sort.sortedKeys.value).toEqual([]);
    sort.handleSort("name");
    expect(sort.sortedKeys.value).toEqual(["name"]);
  });

  test("sortOrders computed reflects current orders", () => {
    const { sort } = setup();
    sort.handleSort("name");
    expect(sort.sortOrders.value).toEqual({ name: "asc" });
  });

  test("does not sort data in remote mode", () => {
    const { sort } = setup({ remote: true });
    sort.handleSort("name");
    const names = sort.sortedData.value.map((r) => r.name);
    expect(names).toEqual(["Charlie", "Alice", "Bob"]);
  });

  test("handles null values in default comparison", () => {
    const nullData = [{ name: "Alice" }, { name: null }, { name: "Bob" }];
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const sort = useTableSort(
      () => nullData,
      () => false,
      emit,
    );
    sort.handleSort("name");
    const names = sort.sortedData.value.map((r) => r.name);
    expect(names).toEqual([null, "Alice", "Bob"]);
  });
});

// ── P1-b：sortConfig（orders / multiple / remote）─────────────────────
// 契约：默认行为完全不变（orders 默认 ["asc","desc",null]，多列需按 Shift）。
describe("useTableSort — sortConfig", () => {
  const data = [
    { name: "Charlie", age: 30 },
    { name: "Alice", age: 25 },
    { name: "Bob", age: 35 },
  ];

  function setupCfg(sortConfig?: SortConfig) {
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const sort = useTableSort(
      () => data,
      () => false,
      emit,
      undefined,
      () => sortConfig,
    );
    return { sort, emitFn };
  }

  test("multiple:true 时不按 Shift 也能叠加多列排序", () => {
    const { sort } = setupCfg({ multiple: true });
    sort.handleSort("name");
    sort.handleSort("age");
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["name", "age"]);
    expect(sort.sortStates.value.map((s) => s.priority)).toEqual([1, 2]);
  });

  test("负对照：未配置 multiple 时第二列替换第一列（既有行为不变）", () => {
    const { sort } = setupCfg();
    sort.handleSort("name");
    sort.handleSort("age");
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["age"]);
  });

  test("multiple:true 时点击已排序列仍按 orders 循环（不追加重复列）", () => {
    const { sort } = setupCfg({ multiple: true });
    sort.handleSort("name");
    sort.handleSort("age");
    sort.handleSort("name");
    expect(sort.sortStates.value.map((s) => `${s.key}:${s.order}`)).toEqual([
      "name:desc",
      "age:asc",
    ]);
  });

  test("orders 不含 null 时循环回第一项，永不进入未排序", () => {
    const { sort } = setupCfg({ orders: ["desc", "asc"] });
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("desc");
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("asc");
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("desc");
    expect(sort.sortStates.value).toHaveLength(1);
  });

  test("orders 显式含 null 时与默认一致（asc→desc→取消）", () => {
    const { sort } = setupCfg({ orders: ["asc", "desc", null] });
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("asc");
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("desc");
    sort.handleSort("name");
    expect(sort.sortStates.value).toEqual([]);
  });

  test("orders 以 null 开头时首点落到第一个非 null 顺序", () => {
    const { sort } = setupCfg({ orders: [null, "desc"] });
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("desc");
  });

  test("orders 为空数组时回落到默认顺序", () => {
    const { sort } = setupCfg({ orders: [] });
    sort.handleSort("name");
    expect(sort.getSortOrder("name")).toBe("asc");
    sort.handleSort("name");
    sort.handleSort("name");
    expect(sort.sortStates.value).toEqual([]);
  });

  test("remote:true 只派发事件，不做本地排序", () => {
    const { sort, emitFn } = setupCfg({ remote: true });
    sort.handleSort("name");
    expect(sort.sortedData.value.map((r) => r.name)).toEqual(["Charlie", "Alice", "Bob"]);
    expect(emitFn).toHaveBeenCalledWith("sort", "name", "asc");
    expect(emitFn).toHaveBeenCalledWith("sort-change", sort.sortStates.value);
  });

  test("负对照：未配置 remote 时仍做本地排序", () => {
    const { sort } = setupCfg();
    sort.handleSort("name");
    expect(sort.sortedData.value.map((r) => r.name)).toEqual(["Alice", "Bob", "Charlie"]);
  });
});

// ── Column.multipleSortable：列级「不清理其它列」开关 ────────────────────
// 背景：该字段此前只存在于 docs / demo / README，`Column` 类型里没有、也从未接线
// —— 文档承诺了但功能不存在。此处钉死它现在真的生效。
describe("useTableSort — Column.multipleSortable", () => {
  const data = [{ name: "Charlie" }, { name: "Alice" }, { name: "Bob" }];

  function setupCols(columns: Array<Record<string, unknown>>) {
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const sort = useTableSort(
      () => data,
      () => false,
      emit,
      () => columns as never,
    );
    return { sort, emitFn };
  }

  test("声明 multipleSortable 的列点击时不清理其它列", () => {
    const { sort } = setupCols([{ key: "age", title: "Age", multipleSortable: true }]);
    sort.handleSort("name"); // name 未声明 → 单列模式（替换）
    sort.handleSort("age"); // age 声明了 → 多列模式（追加）
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["name", "age"]);
  });

  test("负对照：未声明的列点击仍替换（默认行为不变）", () => {
    const { sort } = setupCols([{ key: "age", title: "Age" }]);
    sort.handleSort("name");
    sort.handleSort("age");
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["age"]);
  });
});

// ── A4：sortConfig.chronological（多列排序的优先级时序）──────────────────
// 契约：默认（含未配置）= 按**点击先后**（本仓历史行为）；`false` = 按**列左右顺序**。
// 判别力：列顺序是 [name, age]，点击顺序是 age → name，两者**相反** → 两条路径结果不同。
describe("useTableSort — sortConfig.chronological", () => {
  const multiData = [
    { name: "b", age: 1 },
    { name: "b", age: 2 },
    { name: "a", age: 2 },
  ];
  /** 列左右顺序：name 在左、age 在右 */
  const cols = [
    { key: "name", title: "Name" },
    { key: "age", title: "Age" },
  ];

  function setupChrono(initial: SortConfig) {
    const cfg = ref<SortConfig>(initial);
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const sort = useTableSort(
      () => multiData,
      () => false,
      emit,
      () => cols as never,
      () => cfg.value,
    );
    return { sort, cfg, emitFn };
  }

  /** 列定义放在 `ref` 里 —— 模拟父组件**受控重排** `columns`（`column-reorder` 的消费方） */
  function setupChronoRef(
    initial: SortConfig,
    colsRef: { value: Array<{ key: string; title: string }> },
  ) {
    const cfg = ref<SortConfig>(initial);
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const sort = useTableSort(
      () => multiData,
      () => false,
      emit,
      () => colsRef.value as never,
      () => cfg.value,
    );
    return { sort, cfg, emitFn };
  }

  /** 先点右侧的 `age`、再点左侧的 `name` —— 与列左右顺序**相反** */
  function clickAgeThenName(sort: ReturnType<typeof useTableSort>) {
    sort.handleSort("age");
    sort.handleSort("name");
  }

  test("默认（未配置 chronological）按点击先后：age 先点 → age 优先级 1", () => {
    const { sort } = setupChrono({ multiple: true });
    clickAgeThenName(sort);
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["age", "name"]);
    expect(sort.sortStates.value.map((s) => s.priority)).toEqual([1, 2]);
  });

  test("chronological:false 按列左右顺序：name 在左 → name 优先级 1", () => {
    const { sort } = setupChrono({ multiple: true, chronological: false });
    clickAgeThenName(sort);
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["name", "age"]);
    expect(sort.sortStates.value.map((s) => s.priority)).toEqual([1, 2]);
  });

  test("数组顺序即生效顺序：chronological 改变的是**实际排序结果**，不只是角标", () => {
    const chrono = setupChrono({ multiple: true });
    clickAgeThenName(chrono.sort);
    // age 主序 → 1,2,2
    expect(chrono.sort.sortedData.value.map((r) => String(r.age))).toEqual(["1", "2", "2"]);

    const byColumn = setupChrono({ multiple: true, chronological: false });
    clickAgeThenName(byColumn.sort);
    // name 主序 → a2, b1, b2
    expect(byColumn.sort.sortedData.value.map((r) => `${r.name}${r.age}`)).toEqual([
      "a2",
      "b1",
      "b2",
    ]);
  });

  test("运行时把 chronological 翻成 false → 立即重排既有状态（不等下一次点击）", async () => {
    const { sort, cfg } = setupChrono({ multiple: true });
    clickAgeThenName(sort);
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["age", "name"]);

    cfg.value = { multiple: true, chronological: false };
    await nextTick();
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["name", "age"]);
    expect(sort.sortPriorities.value).toEqual({ name: 1, age: 2 });
  });

  test("运行时翻回 true → 恢复点击先后（点击序未被列序覆盖丢失）", async () => {
    const { sort, cfg } = setupChrono({ multiple: true, chronological: false });
    clickAgeThenName(sort);
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["name", "age"]);

    cfg.value = { multiple: true, chronological: true };
    await nextTick();
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["age", "name"]);
  });

  test("已排序列改方向不改变它在点击序里的名次", () => {
    const { sort } = setupChrono({ multiple: true });
    clickAgeThenName(sort); // [age, name]
    sort.handleSort("age"); // age: asc → desc
    expect(sort.sortStates.value.map((s) => `${s.key}:${s.order}`)).toEqual([
      "age:desc",
      "name:asc",
    ]);
    expect(sort.sortPriorities.value).toEqual({ age: 1, name: 2 });
  });

  test("取消某列排序后名次紧凑重排", () => {
    const { sort } = setupChrono({ multiple: true });
    clickAgeThenName(sort);
    sort.handleSort("age"); // desc
    sort.handleSort("age"); // null → 移出
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["name"]);
    expect(sort.sortPriorities.value).toEqual({ name: 1 });
  });

  test("单列模式（无 multiple）直接覆盖点击序，不残留旧 key", () => {
    const { sort } = setupChrono({});
    sort.handleSort("age");
    sort.handleSort("name");
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["name"]);
    expect(sort.sortStates.value.map((s) => s.priority)).toEqual([1]);
  });

  test("取不到列树时 chronological:false 退回原顺序（不抛、不丢列）", () => {
    const emitFn = createMockEmit();
    const emit: any = (e: string, ...args: unknown[]) => emitFn(e, ...args);
    const sort = useTableSort(
      () => multiData,
      () => false,
      emit,
      undefined,
      () => ({ multiple: true, chronological: false }) as SortConfig,
    );
    sort.handleSort("age");
    sort.handleSort("name");
    // 无列信息 → 全部 UNRANKED → 稳定排序保持点击先后
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["age", "name"]);
  });

  test("sortBy / clearSort 同步点击序（不会残留上一次的名次）", () => {
    const { sort } = setupChrono({ multiple: true, chronological: false });
    clickAgeThenName(sort); // 状态已被排成 [name, age]
    sort.sortBy("age", "desc");
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["age"]);
    sort.clearSort();
    expect(sort.sortStates.value).toEqual([]);
    // 清空后再点 name，优先级必须是 1（而非残留的 2）
    sort.handleSort("name");
    expect(sort.sortStates.value.map((s) => s.priority)).toEqual([1]);
  });

  // ── 列序联动：`chronological:false` 的优先级必须跟着「列的左右顺序」走 ──
  // 背景：列拖拽只 emit `column-reorder`，由父组件**受控重排** `columns`。
  // 若不在列序变化时重算，优先级会停在旧列序上 → 要等下一次点击才生效（静默失效）。
  test("chronological:false 下列被重排 → 优先级立即跟随（不等下一次点击）", async () => {
    const colsRef = ref([
      { key: "name", title: "Name" },
      { key: "age", title: "Age" },
    ]);
    const { sort } = setupChronoRef({ multiple: true, chronological: false }, colsRef);
    clickAgeThenName(sort);
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["name", "age"]);

    // 父组件把列拖成 [age, name]
    colsRef.value = [
      { key: "age", title: "Age" },
      { key: "name", title: "Name" },
    ];
    await nextTick();
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["age", "name"]);
    expect(sort.sortPriorities.value).toEqual({ age: 1, name: 2 });
    // 生效顺序也跟着变（不只是角标）
    expect(sort.sortedData.value.map((r) => `${r.name}${r.age}`)).toEqual(["b1", "a2", "b2"]);
  });

  test("正对照：chronological 默认（按点击先后）下列重排**不影响**优先级", async () => {
    const colsRef = ref([
      { key: "name", title: "Name" },
      { key: "age", title: "Age" },
    ]);
    const { sort } = setupChronoRef({ multiple: true }, colsRef);
    clickAgeThenName(sort);
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["age", "name"]);

    colsRef.value = [
      { key: "age", title: "Age" },
      { key: "name", title: "Name" },
    ];
    await nextTick();
    // 按点击先后 → 列怎么排都不该动它
    expect(sort.sortStates.value.map((s) => s.key)).toEqual(["age", "name"]);
  });

  test("列序变化在 chronological:false 下**只重排不增删**（列被换掉也不丢排序列）", async () => {
    const colsRef = ref([
      { key: "name", title: "Name" },
      { key: "age", title: "Age" },
    ]);
    const { sort } = setupChronoRef({ multiple: true, chronological: false }, colsRef);
    clickAgeThenName(sort);

    // 新列定义里既没有 name 也没有 age（例如列被整体替换）
    colsRef.value = [{ key: "other", title: "Other" }];
    await nextTick();
    expect(sort.sortStates.value.map((s) => s.key).sort()).toEqual(["age", "name"]);
    expect(sort.sortStates.value.map((s) => s.priority).sort()).toEqual([1, 2]);
  });
});

/**
 * 排序结果缓存的键必须包含比较器本身（第八十九轮）。
 *
 * 旧实现只比对 `dataSource` 与 `sortStates` 两个引用。父组件运行时替换列的
 * `sortMethod`（或表级 `sortMethod`）时两者都没变 ⇒ 命中快速路径返回**旧顺序**，
 * 表格看起来「换了排序方法却不生效」；更隐蔽的是 computed 在快速路径上从不读取
 * `getColumns()`，列变化连重算都不触发。消费者只会以为自己的比较函数写错了。
 */
describe("useTableSort — sortedData 缓存必须跟随 sortMethod 变化", () => {
  const asc = (a: { n: string }, b: { n: string }) => a.n.localeCompare(b.n);
  const desc = (a: { n: string }, b: { n: string }) => b.n.localeCompare(a.n);

  function setupDynamic() {
    const rows = ref([{ n: "a" }, { n: "c" }, { n: "b" }]);
    const columns = ref([{ key: "n", title: "N", sortMethod: asc }]);
    const globalMethod = ref<typeof asc | undefined>(undefined);
    const sort = useTableSort(
      () => rows.value,
      () => false,
      (() => {}) as never,
      () => columns.value,
      undefined,
      () => globalMethod.value,
    );
    sort.sortBy("n", "asc");
    return { rows, columns, globalMethod, sort };
  }

  test("正向对照：同一份 sortMethod 下重复读取命中缓存且结果稳定", () => {
    const { sort } = setupDynamic();
    const first = sort.sortedData.value;
    expect(first.map((r) => r.n)).toEqual(["a", "b", "c"]);
    expect(sort.sortedData.value).toBe(first);
  });

  test("替换列级 sortMethod 后重新排序（旧实现返回缓存的 a,b,c）", async () => {
    const { columns, sort } = setupDynamic();
    expect(sort.sortedData.value.map((r) => r.n)).toEqual(["a", "b", "c"]);

    columns.value = [{ key: "n", title: "N", sortMethod: desc }];
    await nextTick();
    expect(sort.sortedData.value.map((r) => r.n)).toEqual(["c", "b", "a"]);
  });

  test("列级 sortMethod 被移除后回落到表级 sortMethod（不能沿用旧的列级比较器）", async () => {
    const { columns, globalMethod, sort } = setupDynamic();
    expect(sort.sortedData.value.map((r) => r.n)).toEqual(["a", "b", "c"]);

    // 先移除列级方法 —— 此时解析结果从 asc 变成 undefined，必须重算
    columns.value = [{ key: "n", title: "N" }];
    await nextTick();
    expect(sort.sortedData.value.map((r) => r.n)).toEqual(["a", "b", "c"]);

    globalMethod.value = desc;
    await nextTick();
    expect(sort.sortedData.value.map((r) => r.n)).toEqual(["c", "b", "a"]);

    // 列级重新声明 asc 时又该压过表级
    columns.value = [{ key: "n", title: "N", sortMethod: asc }];
    await nextTick();
    expect(sort.sortedData.value.map((r) => r.n)).toEqual(["a", "b", "c"]);
  });

  test("替换表级 sortMethod 同样触发重排", async () => {
    const rows = ref([{ n: "a" }, { n: "c" }, { n: "b" }]);
    const globalMethod = ref<typeof asc | undefined>(asc);
    const sort = useTableSort(
      () => rows.value,
      () => false,
      (() => {}) as never,
      () => [{ key: "n", title: "N" }],
      undefined,
      () => globalMethod.value,
    );
    sort.sortBy("n", "asc");
    expect(sort.sortedData.value.map((r) => r.n)).toEqual(["a", "b", "c"]);

    globalMethod.value = desc;
    await nextTick();
    expect(sort.sortedData.value.map((r) => r.n)).toEqual(["c", "b", "a"]);
  });

  test("remote 开关切换后不能沿用本地的旧结果", async () => {
    const rows = ref([{ n: "a" }, { n: "c" }, { n: "b" }]);
    const remote = ref(false);
    const sort = useTableSort(
      () => rows.value,
      () => remote.value,
      (() => {}) as never,
      () => [{ key: "n", title: "N" }],
    );
    sort.sortBy("n", "asc");
    expect(sort.sortedData.value.map((r) => r.n)).toEqual(["a", "b", "c"]);

    remote.value = true;
    await nextTick();
    expect(sort.sortedData.value.map((r) => r.n)).toEqual(["a", "c", "b"]);
  });
});
