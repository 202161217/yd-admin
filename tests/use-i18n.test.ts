/**
 * use-i18n 测试 — 安全降级翻译、嵌套 key 解析与参数插值。
 */
import { describe, test, expect } from "vite-plus/test";
import { useI18nSafe } from "../src/composables/use-i18n";
import { resolveNestedKey } from "../src/locales";

describe("useI18nSafe", () => {
  test("returns a working t function outside a component setup", () => {
    const { t } = useI18nSafe();
    expect(typeof t).toBe("function");
    const result = t("schemaForm.required", { label: "姓名" });
    expect(result).toContain("姓名");
    expect(result).toContain("必填");
  });

  test("resolves nested message keys", () => {
    const { t } = useI18nSafe();
    expect(t("schemaForm.minValue", { label: "年龄", min: 18 })).toContain("18");
    expect(t("schemaForm.minValue", { label: "年龄", min: 18 })).toContain("最小");
  });

  test("falls back to the raw key for unknown keys", () => {
    const { t } = useI18nSafe();
    expect(t("no.such.key")).toBe("no.such.key");
  });

  test("interpolates params and leaves unknown placeholders intact", () => {
    const { t } = useI18nSafe();
    const result = t("schemaForm.required", { label: "名称", extra: "ignored" });
    expect(result).toBe("名称为必填项");
  });

  test("interpolates the raw key when message is missing", () => {
    const { t } = useI18nSafe();
    expect(t("missing.{name}", { name: "X" })).toBe("missing.X");
    expect(t("missing.{name}")).toBe("missing.{name}");
  });
});

describe("resolveNestedKey", () => {
  test("returns a deep string value", () => {
    const obj = { a: { b: { c: "deep" } } };
    expect(resolveNestedKey(obj, "a.b.c")).toBe("deep");
  });

  test("returns non-string values as-is", () => {
    const obj = { a: { n: 42 } };
    expect(resolveNestedKey(obj, "a.n")).toBe(42);
  });

  test("returns undefined for missing paths", () => {
    expect(resolveNestedKey({ a: 1 }, "b.c")).toBeUndefined();
  });

  test("always treats dots as nesting separators", () => {
    expect(resolveNestedKey({ "flat.key": "F" }, "flat.key")).toBeUndefined();
  });
});
