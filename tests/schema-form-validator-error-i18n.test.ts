/**
 * validator 抛出的错误若不是 Error 也非 string，会回落到 i18n 文案
 * `schemaForm.validatorError`（`"{label}校验未通过"`）。
 *
 * 修复前两处调用都没传 `label` —— vue-i18n 对缺失的具名参数**原样输出占位符**，
 * 用户看到的是字面的 `{label}校验未通过`。探针实测：
 *   t("schemaForm.validatorError")                       → "{label}校验未通过"
 *   t("schemaForm.validatorError", { label: "用户名" })   → "用户名校验未通过"
 *
 * 判据落在**消息文本**上，不是「有没有调用 t()」—— 后者在缺陷版本下同样成立。
 */
import { describe, test, expect } from "vite-plus/test";
import { useFormSchema } from "../src/components/form/useFormSchema";
import type { FormSchema } from "../src/components/form/types";

function field(name: string, extra: Record<string, unknown> = {}): FormSchema {
  return { name, ...extra } as FormSchema;
}

function expectNoRawPlaceholder(message: string | undefined) {
  expect(message).toBeTruthy();
  expect(message).not.toContain("{label}");
  expect(message).not.toContain("{");
}

describe("schemaForm.validatorError 的 label 插值", () => {
  test("同步 throw 非 Error（数字）→ 回落到 i18n 且 label 已替换", async () => {
    const { actions, modelValue } = useFormSchema([
      field("username", { label: "用户名", rules: [{ validator: () => Promise.reject(42) }] }),
    ]);
    modelValue.username = "x";
    const result = await actions.validate();

    expect(result.valid).toBe(false);
    const message = result.errors[0]?.message;
    expectNoRawPlaceholder(message);
    expect(message).toContain("用户名");
  });

  test("同步 throw 非 Error（undefined）→ 同样替换 label", async () => {
    const { actions, modelValue } = useFormSchema([
      field("v", {
        label: "金额",
        rules: [
          {
            validator: () => {
              // eslint-disable-next-line @typescript-eslint/only-throw-error
              throw 42;
            },
          },
        ],
      }),
    ]);
    modelValue.v = 1;
    const result = await actions.validate();

    expect(result.valid).toBe(false);
    expectNoRawPlaceholder(result.errors[0]?.message);
    expect(result.errors[0]?.message).toContain("金额");
  });

  test("无 label 时回落到字段名，仍不留占位符", async () => {
    const { actions, modelValue } = useFormSchema([
      field("nickname", { rules: [{ validator: () => Promise.reject(null) }] }),
    ]);
    modelValue.nickname = "x";
    const result = await actions.validate();

    expect(result.valid).toBe(false);
    expectNoRawPlaceholder(result.errors[0]?.message);
    expect(result.errors[0]?.message).toContain("nickname");
  });

  test("正对照：Error 实例仍走 err.message，不被 i18n 覆盖", async () => {
    const { actions, modelValue } = useFormSchema([
      field("v", {
        label: "字段",
        rules: [
          {
            validator: () => {
              throw new Error("自定义错误");
            },
          },
        ],
      }),
    ]);
    modelValue.v = 1;
    const result = await actions.validate();

    expect(result.errors[0]?.message).toBe("自定义错误");
    expect(result.errors[0]?.message).not.toContain("字段");
  });
});
