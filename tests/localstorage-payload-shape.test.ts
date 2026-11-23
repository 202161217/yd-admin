/**
 * localStorage 存档形状污染（第六批）。
 *
 * 前五批都在看「prop 传进来的脏值」。这一批换到**持久化存档**这条通道 ——
 * 数据由上一个版本、别的页面、或者用户手工改写产生，开发者完全无法控制。
 *
 * 核心缺陷不是 `JSON.parse` 抛错（那里有 try），而是**它不抛错但类型不是预期的对象**：
 *
 * ```ts
 * savedState = JSON.parse(stored) as ColumnVisibleState;   // 只是类型断言，零运行时校验
 * ...
 * state[key] = key in savedState ? ... : ...;              // 在 try 之外
 * ```
 *
 * `JSON.parse('"str"')` 和 `JSON.parse('123')` 都**合法返回**，`as` 让 TypeScript 闭嘴，
 * 而 `in` 运算符对原始值**抛 TypeError**。于是 local storage 里一个历史遗留的字符串
 * 就能让整个表格组件在挂载阶段崩掉 —— 且清缓存之前一直崩，用户无从恢复。
 *
 * 实测（修复前）：
 *
 * | 存档内容 | `JSON.parse` | `key in savedState`        |
 * | -------- | ------------ | -------------------------- |
 * | `"str"`  | ✅ 返回字符串 | 💥 `TypeError: Cannot use 'in' operator ... in str` |
 * | `123`    | ✅ 返回数字   | 💥 `TypeError: Cannot use 'in' operator ... in 123` |
 * | `null`   | ✅ 返回 null  | ✅ 安全（falsy 走 else 分支）                       |
 * | `[]`     | ✅ 返回数组   | ✅ 不抛错，但语义错误（被当成空存档）                |
 * | `{…}`    | ✅            | ✅ 正常                                             |
 *
 * 同族站点已核查为安全（不是遗漏）：
 * - `config-provider.vue` 用 `persisted?.theme`（可选链，原始值得到 `undefined`）；
 * - `secure-storage/storage.ts` 两处 `stored.expiresAt` 都在外层 try 内；
 * - `ai-session.ts` 的 `coerceToObject` 只做 parse，形状校验在其后的 `validateSessionFile`。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { ref } from "vue";
import { useTableCustom } from "../src/composables/use-table-custom";
import type { Column } from "../src/components/data-display/table/types";

const STORAGE_PREFIX = "yd-table-custom-";

afterEach(() => {
  localStorage.clear();
});

function makeColumns(): Column[] {
  return [
    { key: "name", title: "Name" },
    { key: "age", title: "Age" },
  ];
}

/** 以指定存档内容初始化，返回可见性状态 */
function initWithStored(stored: string, storageKey = "dirty"): Record<string, boolean> {
  localStorage.setItem(STORAGE_PREFIX + storageKey, stored);
  const columns = ref(makeColumns());
  const cfg = ref({ storageKey });
  const { visibility } = useTableCustom(columns, cfg);
  return visibility.value as Record<string, boolean>;
}

describe("useTableCustom — localStorage 存档不是对象时不得崩溃", () => {
  // `JSON.parse` 对这些输入全部成功返回，`as` 断言让类型系统放行 ——
  // 崩溃发生在下游的 `in` 运算符，且不在 try 内。
  const NON_OBJECT_JSON = [
    ['"str"', "字符串"],
    ["123", "数字"],
    ["true", "布尔"],
    ["[]", "数组（不抛错但语义错误）"],
    ["[1,2]", "非空数组"],
  ] as const;

  test.each(NON_OBJECT_JSON)("存档为 %s（%s）时按无存档处理", (stored) => {
    // 断言点是"不抛异常" —— 修复前这里会抛 TypeError，整个组件挂载失败
    let result: Record<string, boolean> | undefined;
    expect(() => {
      result = initWithStored(stored);
    }).not.toThrow();
    // 按无存档初始化：所有列可见
    expect(result).toEqual({ name: true, age: true });
  });

  test("正对照：合法对象存档被正确还原", () => {
    const v = initWithStored(JSON.stringify({ name: false, age: true }));
    expect(v).toEqual({ name: false, age: true });
  });

  test("正对照：存档中缺失的列按可见处理（新增列的兼容路径）", () => {
    const v = initWithStored(JSON.stringify({ name: false }));
    expect(v).toEqual({ name: false, age: true });
  });

  test("存档为 null 时安全回落（falsy 分支）", () => {
    const v = initWithStored("null");
    expect(v).toEqual({ name: true, age: true });
  });

  test("存档为非法 JSON 时安全回落（既有 try 覆盖）", () => {
    const v = initWithStored("{not json");
    expect(v).toEqual({ name: true, age: true });
  });

  test("存档为空字符串时按未设置处理", () => {
    // `if (stored)` 直接跳过，连 parse 都不做
    const v = initWithStored("");
    expect(v).toEqual({ name: true, age: true });
  });

  test("存档为嵌套数组时同样不崩且按无存档处理", () => {
    let result: Record<string, boolean> | undefined;
    expect(() => {
      result = initWithStored("[[1],[2]]");
    }).not.toThrow();
    expect(result).toEqual({ name: true, age: true });
  });
});
