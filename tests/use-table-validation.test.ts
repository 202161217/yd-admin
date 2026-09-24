/**
 * useTableValidation 测试 — 单元格/行/全表校验、规则分发、错误计数与清理。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useTableValidation } from "../src/composables/use-table-validation";
import type { EditRules } from "../src/components/data-display/table/types";

const DATA: Array<Record<string, unknown>> = [
  { id: 1, name: "ok", age: 25 },
  { id: 2, name: "", age: 200 },
];

function setup(rules?: EditRules) {
  const data = ref(DATA);
  const editRules = ref<EditRules | undefined>(rules);
  const api = useTableValidation(data as never, editRules);
  return { api, data, editRules };
}

const RULES: EditRules = {
  name: [
    { required: true, message: "name required" },
    { min: 2, message: "too short" },
    { pattern: /^[a-z]+$/, message: "bad pattern" },
  ],
  age: [{ max: 100, message: "too old" }],
};

describe("useTableValidation — validateCell", () => {
  test("required empty value produces an error", () => {
    const { api } = setup(RULES);
    const errors = api.validateCell(1, "name", "", DATA[1]!);
    expect(errors).toHaveLength(1);
    expect(errors[0]!.message).toBe("name required");
    expect(errors[0]!.rowIndex).toBe(1);
  });

  test("valid value produces no errors and clears the map entry", () => {
    const { api } = setup(RULES);
    api.validateCell(0, "name", "abc", DATA[0]!);
    expect(api.getCellErrors(0, "name")).toHaveLength(0);
    expect(api.hasCellError(0, "name")).toBe(false);
  });

  test("string length min/max and number bounds", () => {
    const { api } = setup(RULES);
    const tooShort = api.validateCell(0, "name", "x", DATA[0]!);
    expect(tooShort[0]!.message).toBe("too short");
    const tooOld = api.validateCell(0, "age", 200, DATA[0]!);
    expect(tooOld[0]!.message).toBe("too old");
  });

  test("pattern rule rejects mismatches", () => {
    const { api } = setup(RULES);
    const errors = api.validateCell(0, "name", "ABC1", DATA[0]!);
    expect(errors.map((e) => e.message)).toContain("bad pattern");
  });

  test("custom validator controls pass/fail", () => {
    const { api } = setup({
      name: [{ validator: (value) => value === "pass", message: "validator failed" }],
    });
    const ok = api.validateCell(0, "name", "pass", DATA[0]!);
    expect(ok).toHaveLength(0);
    const bad = api.validateCell(0, "name", "no", DATA[0]!);
    expect(bad[0]!.message).toBe("validator failed");
  });

  test("no rules for a column means no validation", () => {
    const { api } = setup(RULES);
    const errors = api.validateCell(0, "id", "", DATA[0]!);
    expect(errors).toHaveLength(0);
  });
});

describe("useTableValidation — row & full validation", () => {
  test("validateRow checks every rule column", () => {
    const { api } = setup(RULES);
    const errors = api.validateRow(1, DATA[1]!);
    expect(errors.map((e) => e.key)).toEqual(["name", "age"]);
  });

  test("validateAll scans every row", () => {
    const { api } = setup(RULES);
    const errors = api.validateAll();
    expect(errors.map((e) => e.key)).toEqual(["name", "age"]);
  });

  test("row error count and flags", () => {
    const { api } = setup(RULES);
    api.validateRow(1, DATA[1]!);
    expect(api.hasRowError(1)).toBe(true);
    expect(api.getRowErrorCount(1)).toBe(2);
    expect(api.hasRowError(0)).toBe(false);
    expect(api.getRowErrorCount(0)).toBe(0);
  });

  test("getCellErrorMessage returns first message or empty string", () => {
    const { api } = setup(RULES);
    expect(api.getCellErrorMessage(1, "name")).toBe("");
    api.validateCell(1, "name", "", DATA[1]!);
    expect(api.getCellErrorMessage(1, "name")).toBe("name required");
  });
});

describe("useTableValidation — clearing", () => {
  test("clearCellErrors removes a single cell error and updates count", () => {
    const { api } = setup(RULES);
    api.validateRow(1, DATA[1]!);
    api.clearCellErrors(1, "name");
    expect(api.hasCellError(1, "name")).toBe(false);
    expect(api.getRowErrorCount(1)).toBe(1);
  });

  test("clearRowErrors removes all errors for a row", () => {
    const { api } = setup(RULES);
    api.validateRow(1, DATA[1]!);
    api.clearRowErrors(1);
    expect(api.hasRowError(1)).toBe(false);
    expect(api.getRowErrorCount(1)).toBe(0);
  });

  test("clearErrors empties everything", () => {
    const { api } = setup(RULES);
    api.validateAll();
    expect(api.errors.size).toBe(2);
    api.clearErrors();
    expect(api.errors.size).toBe(0);
    expect(api.hasRowError(0)).toBe(false);
    expect(api.hasRowError(1)).toBe(false);
  });
});
