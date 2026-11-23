/**
 * useTableCustom — 列变化时的可见性重建（第九十四轮）
 *
 * 缺陷：`watch(columns)` 给新列恒写 `visible: true`，而 `initVisibility` /
 * `resetColumns` 都用 `!defaultHidden.has(key)`。同一份配置在三处口径不一致 ——
 * 列定义被重新赋值（`v-for` 重建列、按权限动态追加列、computed 重算）后，
 * 本该默认隐藏的列会自己冒出来。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref, nextTick } from "vue";
import { useTableCustom } from "../src/composables/use-table-custom";
import type { Column, CustomConfig } from "../src/components/data-display/table/types";

function setup(columns: Column[], config: CustomConfig) {
  const cols = ref(columns);
  const cfg = ref<CustomConfig | undefined>(config);
  const api = useTableCustom(cols, cfg);
  return { cols, cfg, api };
}

describe("useTableCustom — 列变化后的可见性", () => {
  test("初始按 defaultHidden 隐藏", () => {
    const { api } = setup(
      [
        { key: "a", title: "A" },
        { key: "secret", title: "S" },
      ],
      { enabled: true, storageKey: "u1", defaultHidden: ["secret"] },
    );
    expect(api.isColumnVisible("a")).toBe(true);
    expect(api.isColumnVisible("secret")).toBe(false);
  });

  test("列数组重新赋值后，仍处在 defaultHidden 里的新列保持隐藏", async () => {
    const { cols, api } = setup([{ key: "a", title: "A" }], {
      enabled: true,
      storageKey: "u2",
      defaultHidden: ["secret", "createdAt"],
    });

    // 模拟动态追加声明式列（新数组引用触发 watch）
    cols.value = [
      { key: "a", title: "A" },
      { key: "secret", title: "S" },
      { key: "createdAt", title: "C" },
      { key: "normal", title: "N" },
    ];
    await nextTick();

    // 缺陷点：旧实现会把这三个新列全部置为可见
    expect(api.isColumnVisible("secret")).toBe(false);
    expect(api.isColumnVisible("createdAt")).toBe(false);
    expect(api.isColumnVisible("normal")).toBe(true);
  });

  test("用户手动显示过的列在列重建后保持可见（不被打回 defaultHidden）", async () => {
    const { cols, api } = setup(
      [
        { key: "a", title: "A" },
        { key: "secret", title: "S" },
      ],
      { enabled: true, storageKey: "u3", defaultHidden: ["secret"] },
    );
    api.showColumn("secret");
    expect(api.isColumnVisible("secret")).toBe(true);

    cols.value = [
      { key: "a", title: "A" },
      { key: "secret", title: "S" },
    ];
    await nextTick();

    // `key in current` 分支保留用户选择，defaultHidden 不得覆盖
    expect(api.isColumnVisible("secret")).toBe(true);
  });
});
