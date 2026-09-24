/**
 * useDynamicForm 测试 — 响应式模型、默认值、校验与重置。
 */
import { describe, test, expect } from "vite-plus/test";
import { useDynamicForm } from "../src/components/form/useDynamicForm";

function baseFields() {
  return [
    { name: "keyword", label: "关键词", defaultValue: "" },
    { name: "status", label: "状态", defaultValue: 1 },
    { name: "tags", type: "checkbox" as const, defaultValue: [] },
    { name: "count", type: "number" as const },
    {
      name: "secret",
      label: "隐藏",
      hidden: true,
      rules: [{ required: true, message: "secret required" }],
    },
  ];
}

describe("useDynamicForm — model & values", () => {
  test("builds defaults per field type", () => {
    const api = useDynamicForm(baseFields());
    expect(api.model.keyword).toBe("");
    expect(api.model.status).toBe(1);
    expect(api.model.tags).toEqual([]);
    expect(api.model.count).toBeNull();
    expect(api.model.secret).toBe("");
  });

  test("initialValues override defaults only for known keys", () => {
    const api = useDynamicForm(baseFields(), { keyword: "hello", unknown: 42 });
    expect(api.model.keyword).toBe("hello");
    expect("unknown" in api.model).toBe(false);
  });

  test("setValue, patchValues and getValues", () => {
    const api = useDynamicForm(baseFields());
    api.setValue("status", 2);
    expect(api.model.status).toBe(2);

    api.patchValues({ keyword: "patched", unknown: 99 });
    expect(api.model.keyword).toBe("patched");
    expect("unknown" in api.model).toBe(false);

    expect(api.getValues()).toEqual({
      keyword: "patched",
      status: 2,
      tags: [],
      count: null,
      secret: "",
    });
    // getValues is a shallow copy
    expect(api.getValues()).not.toBe(api.model);
  });

  test("getDefaultValue resolves per type", () => {
    const api = useDynamicForm(baseFields());
    expect(api.getDefaultValue({ name: "x" })).toBe("");
    expect(api.getDefaultValue({ name: "x", type: "checkbox" })).toEqual([]);
    expect(api.getDefaultValue({ name: "x", type: "number" })).toBeNull();
    expect(api.getDefaultValue({ name: "x", defaultValue: "d" })).toBe("d");
  });

  test("visibleFields excludes hidden fields", () => {
    const api = useDynamicForm(baseFields());
    expect(api.visibleFields.value.map((f) => f.name)).toEqual([
      "keyword",
      "status",
      "tags",
      "count",
    ]);
    expect(api.fields).toHaveLength(5);
  });

  test("reset restores defaults and clears errors", async () => {
    const api = useDynamicForm([
      { name: "keyword", rules: [{ required: true, message: "kw required" }] },
      { name: "status", defaultValue: 1 },
    ]);
    api.setValue("status", 9);
    await api.validate();
    expect(api.hasErrors.value).toBe(true);
    api.reset();
    expect(api.model.status).toBe(1);
    expect(api.model.keyword).toBe("");
    expect(api.hasErrors.value).toBe(false);
  });
});

describe("useDynamicForm — validation", () => {
  test("validate passes when rules are satisfied", async () => {
    const api = useDynamicForm([
      { name: "keyword", rules: [{ required: true }] },
      { name: "plain" },
    ]);
    api.setValue("keyword", "hello");
    expect(await api.validate()).toBe(true);
    expect(api.hasErrors.value).toBe(false);
  });

  test("validate fails and records error messages", async () => {
    const api = useDynamicForm([
      { name: "keyword", rules: [{ required: true, message: "kw required" }] },
    ]);
    expect(await api.validate()).toBe(false);
    expect(api.errors.keyword).toEqual(["kw required"]);
    expect(api.hasErrors.value).toBe(true);
  });

  test("validate skips hidden fields", async () => {
    const api = useDynamicForm(baseFields());
    api.setValue("secret", "");
    expect(await api.validate()).toBe(true);
    expect(api.errors.secret).toBeUndefined();
  });

  test("pattern rules report custom messages", async () => {
    const api = useDynamicForm([
      { name: "code", rules: [{ pattern: /^\d{3}$/, message: "3 digits" }] },
    ]);
    api.setValue("code", "abc");
    expect(await api.validate()).toBe(false);
    expect(api.errors.code).toContain("3 digits");
  });

  test("type number rules reject non-numbers", async () => {
    const api = useDynamicForm([
      { name: "count", rules: [{ type: "number", message: "must be number" }] },
    ]);
    api.setValue("count", "NaN");
    expect(await api.validate()).toBe(false);
    expect(api.errors.count).toContain("must be number");
  });

  test("custom validator errors and passes", async () => {
    const api = useDynamicForm([
      {
        name: "agree",
        rules: [{ validator: (v: unknown) => (v === "ok" ? null : "must be ok") }],
      },
    ]);
    api.setValue("agree", "no");
    expect(await api.validate()).toBe(false);
    expect(api.errors.agree).toContain("must be ok");

    api.setValue("agree", "ok");
    expect(await api.validate()).toBe(true);
    expect(api.errors.agree).toBeUndefined();
  });

  test("validateField validates a single field", async () => {
    const api = useDynamicForm([
      { name: "keyword", rules: [{ required: true, message: "kw required" }] },
      { name: "plain" },
    ]);
    api.setValue("keyword", "");
    expect(await api.validateField("keyword")).toBe(false);
    expect(api.errors.keyword).toBeDefined();

    api.setValue("keyword", "x");
    expect(await api.validateField("keyword")).toBe(true);
    expect(api.errors.keyword).toBeUndefined();

    expect(await api.validateField("unknown")).toBe(true);
    expect(await api.validateField("plain")).toBe(true);
  });

  test("clearErrors empties the error map", async () => {
    const api = useDynamicForm([{ name: "keyword", rules: [{ required: true }] }]);
    await api.validate();
    expect(api.hasErrors.value).toBe(true);
    api.clearErrors();
    expect(api.hasErrors.value).toBe(false);
    expect(Object.keys(api.errors)).toHaveLength(0);
  });

  test("min/max length rules", async () => {
    const api = useDynamicForm([{ name: "name", rules: [{ min: 3, max: 5, message: "len 3-5" }] }]);
    api.setValue("name", "ab");
    expect(await api.validate()).toBe(false);
    expect(api.errors.name).toBeDefined();

    api.setValue("name", "abcd");
    expect(await api.validate()).toBe(true);
  });
});
