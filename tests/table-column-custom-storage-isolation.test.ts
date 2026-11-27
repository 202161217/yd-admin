/**
 * 未配置 `storageKey` 时列可见性**不持久化**，且不读任何共享键（第二百轮）。
 *
 * 修复前：`resolvedConfig` 把 `storageKey` 兜底成 `"default"`，于是
 * **所有未配置的表格共用一个 localStorage 键** `yd-table-custom-default`：
 * - 表格 A（开了列自定义）隐藏一列 → 表格 B（可能压根没传 `customConfig`、
 *   也没有工具栏入口）挂载时读回这份存档，把同名 key 的列静默隐藏，用户无从恢复；
 * - `saveToStorage` 里本就写着 `if (!cfg.storageKey) return` —— 兜底值让它成了死代码。
 *
 * 文档 `CustomConfig.storageKey` 的默认值是 `-`，修复后与之一致。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick, ref } from "vue";
import { useTableCustom } from "../src/composables/use-table-custom";
import YdTable from "../src/components/data-display/table/table.vue";
import type { Column } from "../src/components/data-display/table/types";

const SHARED_KEY = "yd-table-custom-default";

afterEach(() => {
  localStorage.clear();
  document.body.innerHTML = "";
});

const columns: Column[] = [
  { key: "name", title: "Name", width: 100 },
  { key: "age", title: "Age", width: 100 },
];
const data = [{ id: 1, name: "a", age: 2 }];

function makeCols() {
  return ref<Column[]>(columns.map((c) => ({ ...c })));
}

describe("useTableCustom — 未配置 storageKey 不持久化", () => {
  test("不写任何 localStorage 键", () => {
    const api = useTableCustom(makeCols(), ref(undefined));
    api.toggleColumn("age");
    expect(localStorage.length, "未配置 storageKey 时不得落盘").toBe(0);
  });

  test("不读遗留的共享键存档", () => {
    localStorage.setItem(SHARED_KEY, JSON.stringify({ name: false, age: true }));
    const api = useTableCustom(makeCols(), ref(undefined));
    // 反向对照：存档确实存在且内容就是「隐藏 name」，读不到才说明被忽略
    expect(localStorage.getItem(SHARED_KEY)).not.toBeNull();
    expect(api.isColumnVisible("name"), "不得继承别的表格的列可见性存档").toBe(true);
  });

  test("占位键 yd-table-custom-undefined 永不产生", () => {
    const api = useTableCustom(makeCols(), ref({ enabled: true, defaultHidden: ["age"] }));
    api.toggleColumn("name");
    expect(localStorage.getItem("yd-table-custom-undefined")).toBeNull();
    expect(api.isColumnVisible("age"), "defaultHidden 仍然生效（与持久化无关）").toBe(false);
  });

  test("显式配置 storageKey 时持久化照常工作（正向对照）", () => {
    const api = useTableCustom(makeCols(), ref({ storageKey: "round200-explicit" }));
    api.toggleColumn("age");
    const saved = JSON.parse(localStorage.getItem("yd-table-custom-round200-explicit") ?? "{}");
    expect(saved.age, "显式 storageKey 必须仍然落盘，否则本修复会把功能一起删掉").toBe(false);

    // 另起实例读回同一份存档 —— 持久化的实际用途
    const restored = useTableCustom(makeCols(), ref({ storageKey: "round200-explicit" }));
    expect(restored.isColumnVisible("age")).toBe(false);
  });
});

describe("YdTable — 跨实例不再互相污染", () => {
  test("表格 A 隐藏列后，未配置的表格 B 不受影响", async () => {
    localStorage.clear();

    const a = mount(YdTable, {
      props: {
        columns,
        data,
        rowKey: "id",
        // 未给 storageKey ⇒ 即便隐藏了列也不落盘
        customConfig: { enabled: true },
      },
    });
    await nextTick();
    (a.vm as unknown as { toggleColumn: (k: string) => void }).toggleColumn("age");
    await nextTick();
    expect(a.findAll("thead th").map((t) => t.text())).toEqual(["Name"]);
    expect(localStorage.getItem(SHARED_KEY), "A 不该写入共享键").toBeNull();
    a.unmount();

    const b = mount(YdTable, { props: { columns, data, rowKey: "id" } });
    await nextTick();
    expect(
      b.findAll("thead th").map((t) => t.text()),
      "B 必须渲染全部列",
    ).toEqual(["Name", "Age"]);
    b.unmount();
  });

  test("显式 storageKey 的两张表按各自键隔离", async () => {
    localStorage.clear();

    const a = mount(YdTable, {
      props: {
        columns,
        data,
        rowKey: "id",
        customConfig: { enabled: true, storageKey: "round200-a" },
      },
    });
    await nextTick();
    (a.vm as unknown as { toggleColumn: (k: string) => void }).toggleColumn("age");
    await nextTick();
    a.unmount();

    const b = mount(YdTable, {
      props: {
        columns,
        data,
        rowKey: "id",
        customConfig: { enabled: true, storageKey: "round200-b" },
      },
    });
    await nextTick();
    expect(
      b.findAll("thead th").map((t) => t.text()),
      "不同 storageKey 互不影响",
    ).toEqual(["Name", "Age"]);
    b.unmount();
  });
});
