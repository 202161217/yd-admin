/**
 * 表格审计 B2 批次复现/回归测试（2026-10-14）
 *
 * 覆盖：
 *   B2-2 导入回调渠道不一致（`importFromString` 直调不发 props.onImported；pick 路径重发）
 *   B2-6 CSV 解析缺陷（引号内换行被当行分隔破坏；"007" 被误转成数字）
 *   B2-3 校验错误按 rowIndex 存储 → 排序/筛选后错位（改为行稳定键 + 列键）
 *   B3-9 validation.pattern 对非字符串值的匹配
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { ref } from "vue";
import { useTableImport } from "../src/composables/use-table-import";
import { useTableValidation } from "../src/composables/use-table-validation";
import type { ImportOptions } from "../src/components/data-display/table/types";
import type { TableRow } from "../src/types";

describe("B2-2 导入回调渠道一致性", () => {
  function setup(importOptions?: Partial<ImportOptions>) {
    const optRef = ref<ImportOptions | undefined>(
      importOptions ? ({ accept: ".csv,.json", ...importOptions } as ImportOptions) : undefined,
    );
    const channelA = vi.fn(); // composable 选项回调（table.vue 里 = emit("import")）
    const api = useTableImport(optRef, { onImported: channelA });
    return { api, channelA, optRef };
  }

  test("importFromString 直调也应触发 props.onImported（与 pick 路径同构）", () => {
    const channelB = vi.fn();
    const { api, channelA } = setup({ onImported: channelB });

    const rows = api.importFromString('[{"a":1}]', "json");

    expect(rows).toEqual([{ a: 1 }]);
    expect(channelA).toHaveBeenCalledTimes(1);
    expect(channelB).toHaveBeenCalledTimes(1); // 曾经的缺口：这里 0 次
  });

  test("pick 路径：两条渠道各只发一次（不重发）", async () => {
    const channelB = vi.fn();
    const { api, channelA } = setup({ onImported: channelB });
    const file = new File(["name\nA\n"], "data.csv", { type: "text/csv" });

    vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
    const promise = api.pickAndImport();
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    input.onchange!({ target: { files: [file] } } as unknown as Event);
    const rows = await promise;

    expect(rows).toEqual([{ name: "A" }]);
    expect(channelA).toHaveBeenCalledTimes(1);
    expect(channelB).toHaveBeenCalledTimes(1);
  });
});

describe("B2-6 CSV 解析", () => {
  function parse(text: string): TableRow[] {
    const api = useTableImport(ref(undefined));
    return api.parseCSV(text);
  }

  test("引号内的换行是数据的一部分，不是行分隔", () => {
    const rows = parse('name,note\nAlice,"line1\nline2"');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({ name: "Alice", note: "line1\nline2" });
  });

  test('引号数字串 "007" 保持字符串（不被转成数字 7）', () => {
    const rows = parse('code\n"007"');
    expect(rows[0]).toEqual({ code: "007" });
  });

  test("无引号的数字仍然正常转数字（正对照）", () => {
    const rows = parse("code\n42");
    expect(rows[0]).toEqual({ code: 42 });
  });

  test("引号内的逗号不拆列（正对照，既有能力不回退）", () => {
    const rows = parse('a,b\n"x,y",2');
    expect(rows[0]).toEqual({ a: "x,y", b: 2 });
  });
});

describe("B2-3 校验错误跟随行（不按 rowIndex 错位）", () => {
  const ROWS = [
    { id: "a", name: "" },
    { id: "b", name: "ok" },
  ];

  function setup(rows: Array<Record<string, unknown>>) {
    const data = ref(rows);
    const api = useTableValidation(data as never, ref({ name: [{ required: true }] }) as never, {
      getRowKey: (row: Record<string, unknown>) => String(row.id),
    });
    return { api, data };
  }

  test("数据重排后，错误仍挂在原来那一行上", () => {
    const { api, data } = setup(ROWS);
    api.validateCell(0, "name", "", ROWS[0]!); // 行 a 的 name 有错
    expect(api.getCellErrors(0, "name")).toHaveLength(1);

    // 重排：行 a 从下标 0 换到下标 1
    data.value = [ROWS[1]!, ROWS[0]!];
    expect(api.getCellErrors(1, "name")).toHaveLength(1); // 错误跟着行走
    expect(api.getCellErrors(0, "name")).toHaveLength(0); // 新下标 0 是行 b，无错
    expect(api.getRowErrorCount(1)).toBe(1);
    expect(api.hasRowError(1)).toBe(true);
    expect(api.hasRowError(0)).toBe(false);
  });

  test("行 id 含冒号也不撞键（键分隔符不是 ':'）", () => {
    const { api, data } = setup([
      { id: "a:b", name: "" },
      { id: "a", name: "" },
    ]);
    api.validateCell(0, "name", "", data.value[0]);
    api.validateCell(1, "name", "", data.value[1]);
    expect(api.errors.size).toBe(2);
    expect(api.getRowErrorCount(0)).toBe(1);
    expect(api.getRowErrorCount(1)).toBe(1);
  });

  test("未提供 getRowKey 时回落行索引（行为不变）", () => {
    const data = ref(ROWS);
    const api = useTableValidation(data as never, ref({ name: [{ required: true }] }) as never);
    api.validateCell(0, "name", "", ROWS[0]!);
    expect(api.getCellErrors(0, "name")).toHaveLength(1);
  });
});

describe("B3-9 validation.pattern 对非字符串值", () => {
  test("数字值走 String() 后再匹配（不再当成空串）", () => {
    const data = ref([{ id: 1, phone: 123 }]);
    const api = useTableValidation(
      data as never,
      ref({
        phone: [{ pattern: /^\d{11}$/, message: "bad phone" }],
      }) as never,
      { getRowKey: (r: Record<string, unknown>) => String(r.id) },
    );
    const errs = api.validateCell(0, "phone", 123, data.value[0]!);
    expect(errs).toHaveLength(1);
    expect(errs[0]!.message).toBe("bad phone");
  });
});

describe("B3-9b pattern 对对象值的可测文本（B3-13 lint 收尾）", () => {
  test("对象按 JSON 文本匹配，循环引用不抛", () => {
    const data = ref([
      { id: 1, meta: { a: 1 } },
      { id: 2, meta: null as unknown },
    ]);
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    const api = useTableValidation(
      data as never,
      ref({ meta: [{ pattern: /^\{"a":1\}$/, message: "meta mismatch" }] }) as never,
      { getRowKey: (r: Record<string, unknown>) => String(r.id) },
    );
    expect(api.validateCell(0, "meta", { a: 1 }, data.value[0]!)).toHaveLength(0);
    expect(api.validateCell(0, "meta", { a: 2 }, data.value[0]!)[0]?.message).toBe("meta mismatch");
    // 循环引用 → 空串 → 该 pattern 不命中 → 报错但不抛
    expect(() => api.validateCell(1, "meta", circular, data.value[1]!)).not.toThrow();
    expect(api.validateCell(1, "meta", circular, data.value[1]!)).toHaveLength(1);
  });

  test("布尔值按字面量匹配（true/false）", () => {
    const data = ref([{ id: 1, flag: true }]);
    const api = useTableValidation(
      data as never,
      ref({ flag: [{ pattern: /^(true|false)$/, message: "not bool" }] }) as never,
      { getRowKey: (r: Record<string, unknown>) => String(r.id) },
    );
    expect(api.validateCell(0, "flag", true, data.value[0]!)).toHaveLength(0);
    expect(api.validateCell(0, "flag", false, data.value[0]!)).toHaveLength(0);
  });
});
