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
  },
): UseTableValidationReturn {
  /** Map of "rowIndex:columnKey" → ValidationError[] */
  const errors = reactive<Map<string, ValidationError[]>>(new Map());

  /** Error count per row (rowIndex → count) */
  const rowErrorCounts = reactive<Map<number, number>>(new Map());

  function makeKey(rowIndex: number, columnKey: string): string {
    return `${rowIndex}:${columnKey}`;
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

    const key = makeKey(rowIndex, columnKey);
    if (cellErrors.length > 0) {
      errors.set(key, cellErrors);
    } else {
      errors.delete(key);
    }

    // Update row error count
    updateRowErrorCount(rowIndex);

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
    if (rule.pattern && !rule.pattern.test(strValue)) {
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
    return (rowErrorCounts.get(rowIndex) || 0) > 0;
  }

  /** Get error count for a row */
  function getRowErrorCount(rowIndex: number): number {
    return rowErrorCounts.get(rowIndex) || 0;
  }

  /** Update row error count — incremental via columnKey tracking */
  function updateRowErrorCount(rowIndex: number) {
    let count = 0;
    const prefix = `${rowIndex}:`;
    for (const [key] of errors) {
      if (key.startsWith(prefix)) count++;
    }
    if (count > 0) {
      rowErrorCounts.set(rowIndex, count);
    } else {
      rowErrorCounts.delete(rowIndex);
    }
  }

  /** Clear all errors */
  function clearErrors() {
    errors.clear();
    rowErrorCounts.clear();
  }

  /** Clear errors for a specific row */
  function clearRowErrors(rowIndex: number) {
    const prefix = `${rowIndex}:`;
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
