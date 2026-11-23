/**
 * useFormSchema 测试 — schema 条件过滤、初始值构建、校验规则与操作。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { filterFields, useFormSchema } from "../src/components/form/useFormSchema";
import type { FormSchema } from "../src/components/form/types";

function field(name: string, extra: Record<string, unknown> = {}): FormSchema {
  return { name, ...extra } as FormSchema;
}

describe("filterFields — conditions", () => {
  test("keeps fields without if condition", () => {
    const schema = [field("a"), field("b")];
    expect(filterFields(schema, {}).length).toBe(2);
  });

  test("literal true / false", () => {
    expect(filterFields([field("a", { if: "true" })], {}).length).toBe(1);
    expect(filterFields([field("a", { if: "false" })], {}).length).toBe(0);
  });

  test("simple property name uses truthiness", () => {
    expect(filterFields([field("a", { if: "enabled" })], { enabled: true }).length).toBe(1);
    expect(filterFields([field("a", { if: "enabled" })], { enabled: 0 }).length).toBe(0);
  });

  test("negation with !", () => {
    const schema = [field("a", { if: "!hidden" })];
    expect(filterFields(schema, { hidden: false }).length).toBe(1);
    expect(filterFields(schema, { hidden: true }).length).toBe(0);
  });

  test("comparison operators", () => {
    expect(filterFields([field("a", { if: "count > 2" })], { count: 5 }).length).toBe(1);
    expect(filterFields([field("a", { if: "count > 2" })], { count: 1 }).length).toBe(0);
    expect(filterFields([field("a", { if: "kind === 'yes'" })], { kind: "yes" }).length).toBe(1);
    expect(filterFields([field("a", { if: "kind === 'yes'" })], { kind: "no" }).length).toBe(0);
    expect(filterFields([field("a", { if: "n >= 3" })], { n: 3 }).length).toBe(1);
    expect(filterFields([field("a", { if: "n !== 1" })], { n: 2 }).length).toBe(1);
  });

  test("logical && / || with parens and unary", () => {
    const schema = [field("a", { if: "a > 0 && b === 'on'" })];
    expect(filterFields(schema, { a: 1, b: "on" }).length).toBe(1);
    expect(filterFields(schema, { a: 1, b: "off" }).length).toBe(0);
    const schema2 = [field("a", { if: "(x === 'on' || x === 'auto') && !disabled" })];
    expect(filterFields(schema2, { x: "auto", disabled: false }).length).toBe(1);
    expect(filterFields(schema2, { x: "off", disabled: false }).length).toBe(0);
    expect(filterFields(schema2, { x: "auto", disabled: true }).length).toBe(0);
  });

  test("function condition receives values", () => {
    const fn = vi.fn((v: Record<string, unknown>) => v.mode === "advanced");
    const result = filterFields([field("a", { if: fn })], { mode: "advanced" });
    expect(result.length).toBe(1);
    expect(fn).toHaveBeenCalledWith({ mode: "advanced" });
  });

  test("dependencies: field is kept when a dependency is missing", () => {
    const schema = [field("a", { if: "showIt", dependencies: ["dep"] })];
    expect(filterFields(schema, {}).length).toBe(1);
    expect(filterFields(schema, { dep: true, showIt: true }).length).toBe(1);
    expect(filterFields(schema, { dep: true, showIt: false }).length).toBe(0);
  });

  test("invalid expression characters fall back to true", () => {
    const result = filterFields([field("a", { if: "alert(1);" })], {});
    expect(result.length).toBe(1);
  });
});

describe("filterFields — container recursion", () => {
  test("recurses into group and row, keeping slots", () => {
    const schema: FormSchema[] = [
      {
        type: "group",
        title: "G",
        children: [field("in", { if: "flag" })],
      },
      { type: "row", children: [field("rowField")] },
      { type: "slot", name: "custom" },
    ];
    const result = filterFields(schema, { flag: false });
    expect(result).toHaveLength(3);
    expect((result[0] as { children: FormSchema[] }).children).toHaveLength(0);
    expect((result[1] as { children: FormSchema[] }).children).toHaveLength(1);
  });
});

describe("useFormSchema — initial values", () => {
  test("applies default values and lets initialValues win", () => {
    const schema: FormSchema[] = [
      field("a", { defaultValue: "defaultA" }),
      field("b", { defaultValue: 0 }),
      field("c"),
    ];
    const { modelValue } = useFormSchema(schema, { a: "override" });
    expect(modelValue.a).toBe("override");
    expect(modelValue.b).toBe(0);
    expect("c" in modelValue).toBe(false);
  });

  test("builds defaults recursively through group/row, skipping slots", () => {
    const schema: FormSchema[] = [
      { type: "group", children: [field("g1", { defaultValue: 1 })] },
      { type: "row", children: [field("r1", { defaultValue: 2 })] },
      { type: "slot", name: "x" },
      field("plain", { defaultValue: 3 }),
    ];
    const { modelValue } = useFormSchema(schema);
    expect(modelValue).toEqual({ g1: 1, r1: 2, plain: 3 });
  });
});

describe("useFormSchema — schema ref", () => {
  test("schema ref contains filtered fields", () => {
    const schema: FormSchema[] = [field("keep"), field("drop", { if: "false" })];
    const { schema: filtered } = useFormSchema(schema);
    expect(filtered.value.map((s) => (s as { name: string }).name)).toEqual(["keep"]);
  });
});

describe("useFormSchema — actions", () => {
  test("getValues returns a copy", () => {
    const { modelValue, actions } = useFormSchema([field("a", { defaultValue: 1 })]);
    const values = actions.getValues();
    expect(values).toEqual({ a: 1 });
    values.a = 999;
    expect(modelValue.a).toBe(1);
  });

  test("setFieldValue updates the model", () => {
    const { modelValue, actions } = useFormSchema([]);
    actions.setFieldValue("x", 42);
    expect(modelValue.x).toBe(42);
  });

  test("resetFields restores defaults and drops unknown keys", () => {
    const schema: FormSchema[] = [field("a", { defaultValue: "orig" })];
    const { modelValue, actions } = useFormSchema(schema);
    modelValue.a = "changed";
    modelValue.stray = true;
    actions.resetFields();
    expect(modelValue.a).toBe("orig");
    expect("stray" in modelValue).toBe(false);
  });
});

describe("useFormSchema — validate", () => {
  test("required fails for undefined, null and empty string", async () => {
    const schema: FormSchema[] = [
      field("a", { rules: [{ required: true }] }),
      field("b", { rules: [{ required: true, message: "必填" }] }),
    ];
    const { actions } = useFormSchema(schema);
    const { valid, errors } = await actions.validate();
    expect(valid).toBe(false);
    expect(errors.map((e) => e.field)).toEqual(["a", "b"]);
    expect(errors[0].message.length).toBeGreaterThan(0);
    expect(errors[1].message).toBe("必填");
  });

  test("required passes with a value", async () => {
    const { actions, modelValue } = useFormSchema([field("a", { rules: [{ required: true }] })]);
    modelValue.a = "ok";
    const result = await actions.validate();
    expect(result.valid).toBe(true);
  });

  test("type number/string/array", async () => {
    const schema: FormSchema[] = [
      field("n", { rules: [{ type: "number" }] }),
      field("s", { rules: [{ type: "string" }] }),
      field("arr", { rules: [{ type: "array" }] }),
    ];
    const { modelValue, actions } = useFormSchema(schema);
    modelValue.n = "NaN";
    modelValue.s = 1;
    modelValue.arr = "no";
    const { errors } = await actions.validate();
    expect(errors.map((e) => e.field).sort()).toEqual(["arr", "n", "s"]);
  });

  test("min/max on string, number and array", async () => {
    const schema: FormSchema[] = [
      field("s", { rules: [{ min: 3 }] }),
      field("n", { rules: [{ max: 5 }] }),
      field("arr", { rules: [{ min: 2 }] }),
    ];
    const { modelValue, actions } = useFormSchema(schema);
    modelValue.s = "ab";
    modelValue.n = 6;
    modelValue.arr = [1];
    const { errors } = await actions.validate();
    expect(errors.map((e) => e.field).sort()).toEqual(["arr", "n", "s"]);
  });

  test("pattern matched against string or number", async () => {
    const schema: FormSchema[] = [
      field("code", { rules: [{ pattern: /^\d{4}$/ }] }),
      field("ok", { rules: [{ pattern: /^\d+$/ }] }),
    ];
    const { modelValue, actions } = useFormSchema(schema);
    modelValue.code = "abc";
    modelValue.ok = 1234;
    const { errors } = await actions.validate();
    expect(errors.map((e) => e.field)).toEqual(["code"]);
  });

  test("custom validator error via callback", async () => {
    const validator = vi.fn((_rule, _value, callback) => {
      callback("custom fail");
    });
    const { actions, modelValue } = useFormSchema([field("v", { rules: [{ validator }] })]);
    modelValue.v = 1;
    const { errors } = await actions.validate();
    expect(errors).toEqual([{ field: "v", message: "custom fail" }]);
  });

  test("custom validator without error passes", async () => {
    const validator = vi.fn((_rule, _value, callback) => {
      callback(undefined);
    });
    const { actions, modelValue } = useFormSchema([field("v", { rules: [{ validator }] })]);
    modelValue.v = 1;
    const result = await actions.validate();
    expect(result.valid).toBe(true);
  });

  test("synchronously throwing validator resolves as a validation error, not a hang", async () => {
    const validator = vi.fn(() => {
      throw new Error("boom");
    });
    const { actions, modelValue } = useFormSchema([field("v", { rules: [{ validator }] })]);
    modelValue.v = 1;
    // 修复前 validator throw 会让外层 Promise 永不 resolve —— 用超时把挂起变成失败
    const result = await Promise.race([
      actions.validate(),
      new Promise<"timeout">((r) => setTimeout(() => r("timeout"), 500)),
    ]);
    expect(result).not.toBe("timeout");
    if (result === "timeout") return; // 窄化用；不会到达
    expect(result.valid).toBe(false);
    expect(result.errors[0]?.field).toBe("v");
    expect(result.errors[0]?.message).toContain("boom");
  });

  test("rejecting async validator resolves as a validation error", async () => {
    const validator = vi.fn(async () => {
      throw new Error("async boom");
    });
    const { actions, modelValue } = useFormSchema([field("v", { rules: [{ validator }] })]);
    modelValue.v = 1;
    const result = await actions.validate();
    expect(result.valid).toBe(false);
    expect(result.errors[0]?.message).toContain("async boom");
  });

  test("validates fields inside groups and rows", async () => {
    const schema: FormSchema[] = [
      { type: "group", children: [field("g", { rules: [{ required: true }] })] },
      { type: "row", children: [field("r", { rules: [{ required: true }] })] },
    ];
    const { actions } = useFormSchema(schema);
    const { errors } = await actions.validate();
    expect(errors.map((e) => e.field).sort()).toEqual(["g", "r"]);
  });

  test("skips empty-rule fields and validates others", async () => {
    const { actions, modelValue } = useFormSchema([field("noRules"), field("r", { rules: [] })]);
    modelValue.noRules = "";
    modelValue.r = "";
    const result = await actions.validate();
    expect(result.valid).toBe(true);
  });

  test("getter schema: validate/resetFields see fields added after creation", async () => {
    // 动态 schema 场景：调用方传 getter，创建后往数组里加一个带 required 的新字段。
    // 修复前 actions 闭包捕获创建时数组，新字段不参与校验/重置。
    const schema: FormSchema[] = [field("a")];
    const { actions, modelValue } = useFormSchema(() => schema);
    schema.push(field("dynamic", { rules: [{ required: true }] }));
    const { errors } = await actions.validate();
    expect(errors.map((e) => e.field)).toContain("dynamic");
    // resetFields 同样读到新 schema：动态字段的 defaultValue 落进 model
    schema[1] = field("dynamic", { defaultValue: "reset-me", rules: [{ required: true }] });
    actions.resetFields();
    expect(modelValue.dynamic).toBe("reset-me");
  });
});

describe("useFormSchema — submit & scroll", () => {
  test("submit returns values when valid", async () => {
    const { actions, modelValue } = useFormSchema([field("a", { defaultValue: 1 })]);
    modelValue.a = 2;
    const result = await actions.submit();
    expect(result).toEqual({ a: 2 });
  });

  test("submit returns errors when invalid", async () => {
    const { actions } = useFormSchema([field("a", { rules: [{ required: true }] })]);
    const result = await actions.submit();
    expect(result).toEqual(expect.objectContaining({ valid: false }));
    expect((result as { errors: unknown[] }).errors).toHaveLength(1);
  });

  test("scrollToField scrolls matched element into view", () => {
    const container = document.createElement("div");
    const el = document.createElement("div");
    const scrollIntoView = vi.fn();
    el.scrollIntoView = scrollIntoView as never;
    container.appendChild(el);
    container.querySelector = vi.fn(() => el) as never;
    const { actions } = useFormSchema([]);
    actions.scrollToField("target", container);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "center" });
  });

  test("scrollToField does nothing without container", () => {
    const { actions } = useFormSchema([]);
    expect(() => actions.scrollToField("x")).not.toThrow();
  });
});
