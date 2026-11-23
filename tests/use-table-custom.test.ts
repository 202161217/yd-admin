/**
 * useTableCustom 测试 — 列自定义（显示/隐藏）与 localStorage 持久化，
 * 覆盖 SSR 环境（无 localStorage）降级路径。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { nextTick, ref } from "vue";
import { useTableCustom } from "../src/composables/use-table-custom";
import type { Column } from "../src/components/data-display/table/types";

const STORAGE_PREFIX = "yd-table-custom-";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

function makeColumns(): Column[] {
  return [
    { key: "name", title: "Name" },
    { key: "age", title: "Age" },
  ];
}

describe("useTableCustom — client（有 localStorage）", () => {
  test("initializes all columns visible by default", () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "default" });
    const { isColumnVisible, visibility } = useTableCustom(columns, cfg);
    expect(visibility.value).toEqual({ name: true, age: true });
    expect(isColumnVisible("name")).toBe(true);
  });

  test("restores hidden state from localStorage on init", () => {
    localStorage.setItem(STORAGE_PREFIX + "persist", JSON.stringify({ name: false, age: true }));
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "persist" });
    const { isColumnVisible } = useTableCustom(columns, cfg);
    expect(isColumnVisible("name")).toBe(false);
    expect(isColumnVisible("age")).toBe(true);
  });

  test("toggleColumn persists to localStorage", () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "toggle" });
    const { toggleColumn, isColumnVisible } = useTableCustom(columns, cfg);
    toggleColumn("age");
    expect(isColumnVisible("age")).toBe(false);
    const saved = JSON.parse(localStorage.getItem(STORAGE_PREFIX + "toggle") ?? "{}");
    expect(saved.age).toBe(false);
  });
});

describe("useTableCustom — SSR（无 localStorage）", () => {
  test("does not crash and falls back to all-visible", () => {
    vi.stubGlobal("localStorage", undefined);
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "ssr" });
    const { isColumnVisible, visibility } = useTableCustom(columns, cfg);
    expect(visibility.value).toEqual({ name: true, age: true });
    expect(isColumnVisible("name")).toBe(true);
  });
});

describe("useTableCustom — 扩展行为", () => {
  test("defaultHidden config hides the listed columns on init", () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "dh", defaultHidden: ["age"] });
    const { visibility, isColumnVisible, hiddenCount } = useTableCustom(columns, cfg);
    expect(visibility.value).toEqual({ name: true, age: false });
    expect(isColumnVisible("age")).toBe(false);
    expect(hiddenCount.value).toBe(1);
  });

  test("nested column groups initialize from leaf keys", () => {
    const columns = ref<Column[]>([
      {
        key: "group",
        title: "Group",
        children: [
          { key: "a", title: "A" },
          { key: "b", title: "B" },
        ],
      },
      { key: "c", title: "C" },
    ]);
    const cfg = ref({ storageKey: "nested" });
    const { visibility } = useTableCustom(columns, cfg);
    expect(visibility.value).toEqual({ a: true, b: true, c: true });
  });

  test("restores a partial saved state and defaults new columns to visible", () => {
    localStorage.setItem(STORAGE_PREFIX + "partial", JSON.stringify({ name: false }));
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "partial" });
    const { visibility } = useTableCustom(columns, cfg);
    expect(visibility.value).toEqual({ name: false, age: true });
  });

  test("treats null saved entries as visible", () => {
    localStorage.setItem(STORAGE_PREFIX + "nulls", JSON.stringify({ name: null }));
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "nulls" });
    const { visibility } = useTableCustom(columns, cfg);
    expect(visibility.value).toEqual({ name: true, age: true });
  });

  test("ignores corrupt localStorage JSON and falls back to defaults", () => {
    localStorage.setItem(STORAGE_PREFIX + "bad", "{not json");
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "bad" });
    const { visibility } = useTableCustom(columns, cfg);
    expect(visibility.value).toEqual({ name: true, age: true });
  });

  test("showColumn and hideColumn toggle visibility and persist", () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "sh" });
    const { showColumn, hideColumn, isColumnVisible } = useTableCustom(columns, cfg);
    hideColumn("name");
    expect(isColumnVisible("name")).toBe(false);
    expect(JSON.parse(localStorage.getItem(STORAGE_PREFIX + "sh") ?? "{}").name).toBe(false);
    showColumn("name");
    expect(isColumnVisible("name")).toBe(true);
    expect(JSON.parse(localStorage.getItem(STORAGE_PREFIX + "sh") ?? "{}").name).toBe(true);
  });

  test("showAllColumns makes every column visible and persists", () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "all", defaultHidden: ["age"] });
    const { showAllColumns, isColumnVisible } = useTableCustom(columns, cfg);
    showAllColumns();
    expect(isColumnVisible("age")).toBe(true);
    expect(JSON.parse(localStorage.getItem(STORAGE_PREFIX + "all") ?? "{}").age).toBe(true);
  });

  test("resetColumns restores the defaultHidden state and persists", () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "reset", defaultHidden: ["age"] });
    const { resetColumns, isColumnVisible } = useTableCustom(columns, cfg);
    resetColumns();
    expect(isColumnVisible("age")).toBe(false);
    expect(isColumnVisible("name")).toBe(true);
    expect(JSON.parse(localStorage.getItem(STORAGE_PREFIX + "reset") ?? "{}").age).toBe(false);
  });

  test("getVisibleColumns keeps type columns and drops empty groups", () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "gvc" });
    const { getVisibleColumns, hideColumn } = useTableCustom(columns, cfg);
    const cols: Column[] = [
      { key: "name", title: "Name" },
      { key: "seq", title: "Seq", type: "seq" },
      {
        key: "g",
        title: "G",
        children: [
          { key: "a", title: "A" },
          { key: "b", title: "B" },
        ],
      },
    ];
    hideColumn("a");
    let visible = getVisibleColumns(cols);
    expect(visible.map((c) => c.key)).toEqual(["name", "seq", "g"]);
    hideColumn("b");
    visible = getVisibleColumns(cols);
    expect(visible.map((c) => c.key)).toEqual(["name", "seq"]);
  });

  test("hiddenCount counts hidden leaf columns", () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "hc", defaultHidden: ["name"] });
    const { hiddenCount, toggleColumn } = useTableCustom(columns, cfg);
    expect(hiddenCount.value).toBe(1);
    toggleColumn("age");
    expect(hiddenCount.value).toBe(2);
    toggleColumn("age");
    expect(hiddenCount.value).toBe(1);
  });

  test("saveToStorage is skipped when storageKey is empty", () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "" });
    const { toggleColumn } = useTableCustom(columns, cfg);
    expect(() => toggleColumn("age")).not.toThrow();
    expect(localStorage.getItem(STORAGE_PREFIX + "")).toBeNull();
  });

  test("saveToStorage swallows setItem errors", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "err" });
    const { toggleColumn } = useTableCustom(columns, cfg);
    expect(() => toggleColumn("age")).not.toThrow();
  });

  test("watch adds newly introduced columns and persists", async () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "watch" });
    const { visibility, isColumnVisible } = useTableCustom(columns, cfg);
    columns.value = [...makeColumns(), { key: "email", title: "Email" }];
    await nextTick();
    expect(isColumnVisible("email")).toBe(true);
    expect(visibility.value).toEqual({ name: true, age: true, email: true });
    expect(JSON.parse(localStorage.getItem(STORAGE_PREFIX + "watch") ?? "{}").email).toBe(true);
  });

  test("watch with no new columns leaves the state untouched", async () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "nowatch", defaultHidden: ["age"] });
    const { visibility } = useTableCustom(columns, cfg);
    columns.value = [...makeColumns()];
    await nextTick();
    expect(visibility.value).toEqual({ name: true, age: false });
  });

  test("watch prunes stale entries of removed columns (B3-6)", async () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "prune" });
    const { visibility, hiddenCount, hideColumn } = useTableCustom(columns, cfg);
    hideColumn("age");
    expect(visibility.value).toEqual({ name: true, age: false });
    columns.value = [{ key: "name", title: "Name" }];
    await nextTick();
    // 残留 false 必须被剔除：否则 hiddenCount 虚高、localStorage 无界膨胀
    expect(visibility.value).toEqual({ name: true });
    expect(hiddenCount.value).toBe(0);
    expect(JSON.parse(localStorage.getItem(STORAGE_PREFIX + "prune") ?? "{}")).toEqual({
      name: true,
    });
  });

  test("watch prunes stale nested leaf keys when a group is narrowed (B3-6)", async () => {
    const wide: Column[] = [
      {
        key: "g",
        title: "G",
        children: [
          { key: "a", title: "A" },
          { key: "b", title: "B" },
        ],
      },
      { key: "c", title: "C" },
    ];
    const narrow: Column[] = [{ key: "g", title: "G", children: [{ key: "a", title: "A" }] }];
    const columns = ref<Column[]>(wide);
    const cfg = ref({ storageKey: "prune-nested" });
    const { visibility, hiddenCount, hideColumn } = useTableCustom(columns, cfg);
    hideColumn("b");
    expect(visibility.value).toEqual({ a: true, b: false, c: true });
    columns.value = narrow;
    await nextTick();
    expect(visibility.value).toEqual({ a: true });
    expect(hiddenCount.value).toBe(0);
    expect(JSON.parse(localStorage.getItem(STORAGE_PREFIX + "prune-nested") ?? "{}")).toEqual({
      a: true,
    });
  });

  /**
   * 被移除的列在 state 里会被剪掉（B3-6），所以「重新加回」时已无用户选择的记忆，
   * 语义等同**新列** —— 与 `initVisibility` / `resetColumns` 同一口径：
   * `defaultHidden` 里的隐藏，其余可见。三处口径必须一致，否则同一份配置在
   * 「首屏 / 重置 / 列数组重赋值」三条路径上给出不同的初值。
   */
  test("a column removed then re-added follows defaultHidden like a new column (B3-6)", async () => {
    const columns = ref(makeColumns());
    const cfg = ref({ storageKey: "readd", defaultHidden: ["age"] });
    const { visibility, isColumnVisible, toggleColumn } = useTableCustom(columns, cfg);
    toggleColumn("age"); // age: true（显式翻回可见）
    columns.value = [{ key: "name", title: "Name" }];
    await nextTick();
    expect(visibility.value).toEqual({ name: true });
    columns.value = [...makeColumns()];
    await nextTick();
    expect(visibility.value).toEqual({ name: true, age: false });
    expect(isColumnVisible("age")).toBe(false);
  });

  test("a re-added column outside defaultHidden comes back visible", async () => {
    const columns = ref([{ key: "name", title: "Name" }]);
    const cfg = ref({ storageKey: "readd-visible", defaultHidden: ["age"] });
    const { visibility, isColumnVisible } = useTableCustom(columns, cfg);
    columns.value = [...makeColumns()];
    await nextTick();
    expect(visibility.value).toEqual({ name: true, age: false });
    columns.value = [...makeColumns(), { key: "email", title: "Email" }];
    await nextTick();
    expect(visibility.value).toEqual({ name: true, age: false, email: true });
    expect(isColumnVisible("email")).toBe(true);
  });
});
