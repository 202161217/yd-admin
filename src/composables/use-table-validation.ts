import { reactive, type Ref } from "vue";
import type {
  EditRules,
  ValidationRule,
  ValidationError,
} from "../components/data-display/table/types";
import type { TableRow } from "../types";
import { t } from "../locales/index.js";

export interface UseTableValidationReturn {
  errors: Map<string, ValidationError[]>;
  validateCell: (
    rowIndex: number,
    columnKey: string,
    value: unknown,
    row: TableRow,
  ) => ValidationError[];
  validateRow: (rowIndex: number, row: TableRow) => ValidationError[];
  validateAll: () => ValidationError[];
  getCellErrors: (rowIndex: number, columnKey: string) => ValidationError[];
  hasCellError: (rowIndex: number, columnKey: string) => boolean;
  getCellErrorMessage: (rowIndex: number, columnKey: string) => string;
  hasRowError: (rowIndex: number) => boolean;
  getRowErrorCount: (rowIndex: number) => number;
  clearErrors: () => void;
  clearRowErrors: (rowIndex: number) => void;
  clearCellErrors: (rowIndex: number, columnKey: string) => void;
}

export function useTableValidation(
  data: Ref<TableRow[]>,
  editRules: Ref<EditRules | undefined>,
  options?: {
    /** 单元格校验完成回调（valid = 本次校验是否通过） */
    onCellValidated?: (rowIndex: number, columnKey: string, valid: boolean) => void;
    /**
     * 行稳定键解析（table.vue 传 `getRowKey`）。
     *
     * 错误 Map 的内部键由此派生：**错误跟着行走**，排序/筛选后不再错位高亮。
     * 未提供（或解析不出）时回落行索引 —— 与旧行为一致。
     */
    getRowKey?: (row: TableRow) => string | undefined;
  },
): UseTableValidationReturn {
  /** Map of "rowId\u0000columnKey" → ValidationError[] */
  const errors = reactive<Map<string, ValidationError[]>>(new Map());

  /** Error count per row (rowId → count) */
  const rowErrorCounts = reactive<Map<string, number>>(new Map());

  /** 键分隔符：行 id 可能含 `:`（如 `a:b`），用 NUL 保证不会撞键 */
  const SEP = "\u0000";

  /** 解析行的稳定 id；拿不到稳定键时回落行索引 */
  function rowIdOf(rowIndex: number, row?: TableRow): string {
    const target = row ?? data.value[rowIndex];
    if (target) {
      const stable = options?.getRowKey?.(target);
      if (stable !== undefined && stable !== null && stable !== "") return String(stable);
    }
    return String(rowIndex);
  }

  function makeKey(rowIndex: number, columnKey: string, row?: TableRow): string {
    return `${rowIdOf(rowIndex, row)}${SEP}${columnKey}`;
  }

  /**
   * 把单元格值转成 `pattern` 可测的文本。
   *
   * ⚠️ 不能对 `value: unknown` 直接 `String(value)`：
   *    - 对象会得到 `"[object Object]"` —— 任何 pattern 测它都只等于测一个常量；
   *    - 这也正是类型检查拦的 base-to-string 坑（模板字符串把对象偷偷变字符串）。
   * 标量按字面转；对象/数组转 JSON 文本（至少是可读、可测的确定值）；
   * 无法序列化（循环引用）→ 空串。
   */
  function toPatternText(value: unknown): string {
    if (typeof value === "string") return value;
    if (
      typeof value === "number" ||
      typeof value === "boolean" ||
      typeof value === "bigint" ||
      typeof value === "symbol"
    ) {
      return String(value);
    }
    try {
      return JSON.stringify(value) ?? "";
    } catch {
      return "";
    }
  }

  /** Validate a single cell */
  function validateCell(
    rowIndex: number,
    columnKey: string,
    value: unknown,
    row: TableRow,
  ): ValidationError[] {
    const rules = editRules.value?.[columnKey];
    if (!rules || rules.length === 0) return [];

    const cellErrors: ValidationError[] = [];

    for (const rule of rules) {
      const result = validateRule(value, row, rule);
      if (result) {
        cellErrors.push({
          key: columnKey,
          message: result,
          row,
          rowIndex,
        });
      }
    }

    const key = makeKey(rowIndex, columnKey, row);
    if (cellErrors.length > 0) {
      errors.set(key, cellErrors);
    } else {
      errors.delete(key);
    }

    // Update row error count
    updateRowErrorCount(rowIndex, row);

    options?.onCellValidated?.(rowIndex, columnKey, cellErrors.length === 0);

    return cellErrors;
  }

  /** Validate rules on a value, return error message or null */
  function validateRule(value: unknown, row: TableRow, rule: ValidationRule): string | null {
    // Required check
    if (rule.required) {
      const isEmpty =
        value === null ||
        value === undefined ||
        value === "" ||
        (Array.isArray(value) && value.length === 0);
      if (isEmpty) return rule.message || t("validate.required");
    }

    // Skip further validation if value is empty (and not required)
    if (value === null || value === undefined || value === "") return null;

    // String length / numeric range
    const strValue = typeof value === "string" ? value : "";
    const numValue = Number(value);

    if (rule.min !== undefined) {
      if (typeof value === "string" && strValue.length < rule.min) {
        return rule.message || t("validate.minLength", { min: rule.min });
      }
      if (typeof value === "number" && numValue < rule.min) {
        return rule.message || t("form.min", { min: rule.min });
      }
    }

    if (rule.max !== undefined) {
      if (typeof value === "string" && strValue.length > rule.max) {
        return rule.message || t("validate.maxLength", { max: rule.max });
      }
      if (typeof value === "number" && numValue > rule.max) {
        return rule.message || t("form.max", { max: rule.max });
      }
    }

    // Pattern
    // ⚠️ 必须转成"可测文本"再测：数字/布尔值也曾被当成空串去匹配（B2 批次修复）。
    if (rule.pattern && !rule.pattern.test(toPatternText(value))) {
      return rule.message || t("validate.url");
    }

    // Custom validator
    if (rule.validator) {
      if (!rule.validator(value, row)) {
        return rule.message || t("message.error");
      }
    }

    return null;
  }

  /** Validate all cells in a row */
  function validateRow(rowIndex: number, row: TableRow): ValidationError[] {
    const allErrors: ValidationError[] = [];
    const rules = editRules.value;
    if (!rules) return [];

    for (const columnKey of Object.keys(rules)) {
      const value = row[columnKey];
      const cellErrors = validateCell(rowIndex, columnKey, value, row);
      allErrors.push(...cellErrors);
    }

    return allErrors;
  }

  /** Validate all visible rows */
  function validateAll(): ValidationError[] {
    const allErrors: ValidationError[] = [];
    for (let i = 0; i < data.value.length; i++) {
      const rowErrors = validateRow(i, data.value[i]!);
      allErrors.push(...rowErrors);
    }
    return allErrors;
  }

  /** Get errors for a specific cell */
  function getCellErrors(rowIndex: number, columnKey: string): ValidationError[] {
    const key = makeKey(rowIndex, columnKey);
    return errors.get(key) || [];
  }

  /** Check if a cell has errors */
  function hasCellError(rowIndex: number, columnKey: string): boolean {
    return getCellErrors(rowIndex, columnKey).length > 0;
  }

  /** Get first error message for a cell (for display) */
  function getCellErrorMessage(rowIndex: number, columnKey: string): string {
    const cellErrors = getCellErrors(rowIndex, columnKey);
    return cellErrors.length > 0 ? cellErrors[0]!.message : "";
  }

  /** Check if a row has any errors */
  function hasRowError(rowIndex: number): boolean {
    return (rowErrorCounts.get(rowIdOf(rowIndex)) || 0) > 0;
  }

  /** Get error count for a row */
  function getRowErrorCount(rowIndex: number): number {
    return rowErrorCounts.get(rowIdOf(rowIndex)) || 0;
  }

  /** Update row error count — incremental via columnKey tracking */
  function updateRowErrorCount(rowIndex: number, row?: TableRow) {
    let count = 0;
    const prefix = `${rowIdOf(rowIndex, row)}${SEP}`;
    for (const [key] of errors) {
      if (key.startsWith(prefix)) count++;
    }
    const rowId = rowIdOf(rowIndex, row);
    if (count > 0) {
      rowErrorCounts.set(rowId, count);
    } else {
      rowErrorCounts.delete(rowId);
    }
  }

  /** Clear all errors */
  function clearErrors() {
    errors.clear();
    rowErrorCounts.clear();
  }

  /** Clear errors for a specific row */
  function clearRowErrors(rowIndex: number) {
    const prefix = `${rowIdOf(rowIndex)}${SEP}`;
    const keysToDelete: string[] = [];
    for (const [key] of errors) {
      if (key.startsWith(prefix)) keysToDelete.push(key);
    }
    keysToDelete.forEach((k) => errors.delete(k));
    updateRowErrorCount(rowIndex);
  }

  /** Clear errors for a specific cell */
  function clearCellErrors(rowIndex: number, columnKey: string) {
    const key = makeKey(rowIndex, columnKey);
    errors.delete(key);
    updateRowErrorCount(rowIndex);
  }

  return {
    errors,
    validateCell,
    validateRow,
    validateAll,
    getCellErrors,
    hasCellError,
    getCellErrorMessage,
    hasRowError,
    getRowErrorCount,
    clearErrors,
    clearRowErrors,
    clearCellErrors,
  };
}
