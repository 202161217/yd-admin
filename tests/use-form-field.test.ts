/**
 * useFormField 测试 — wrapper/element class 生成、variant 归一化与 disabled 合并。
 */
import { describe, test, expect } from "vite-plus/test";
import { ref } from "vue";
import { useFormField } from "../src/composables/use-form-field";
import { useNamespace } from "../src/composables/use-namespace";

function setup(overrides?: {
  size?: string;
  variant?: "outlined" | "default" | "bordered" | "filled" | "underlined";
  disabled?: boolean;
  formDisabled?: boolean;
}) {
  const ns = useNamespace("yd-input");
  const api = useFormField({
    ns,
    size: ref(overrides?.size ?? "medium"),
    variant: ref(overrides?.variant ?? "outlined"),
    disabled: ref(overrides?.disabled ?? false),
    formDisabled: ref(overrides?.formDisabled ?? false),
  });
  return api;
}

describe("useFormField — isDisabled", () => {
  test("is false by default", () => {
    expect(setup().isDisabled.value).toBe(false);
  });

  test("combines disabled and formDisabled", () => {
    expect(setup({ disabled: true }).isDisabled.value).toBe(true);
    expect(setup({ formDisabled: true }).isDisabled.value).toBe(true);
    expect(setup({ disabled: true, formDisabled: true }).isDisabled.value).toBe(true);
  });
});

describe("useFormField — classes", () => {
  test("wrapperClasses include block, size, variant and disabled modifiers", () => {
    const classes = setup({
      size: "small",
      variant: "filled",
      disabled: true,
    }).wrapperClasses.value.split(" ");
    expect(classes).toContain("yd-input-wrapper");
    expect(classes).toContain("yd-input-wrapper--small");
    expect(classes).toContain("yd-input-wrapper--filled");
    expect(classes).toContain("yd-input-wrapper--disabled");
  });

  test("elementClasses include block, size, variant and disabled modifiers", () => {
    const classes = setup({
      size: "large",
      variant: "bordered",
      disabled: true,
    }).elementClasses.value.split(" ");
    expect(classes).toContain("yd-input");
    expect(classes).toContain("yd-input--large");
    expect(classes).toContain("yd-input--bordered");
    expect(classes).toContain("yd-input--disabled");
  });

  test("default variant normalizes to outlined", () => {
    const api = setup({ variant: "default" });
    expect(api.wrapperClasses.value).toContain("yd-input-wrapper--outlined");
    expect(api.elementClasses.value).toContain("yd-input--outlined");
    expect(api.wrapperClasses.value).not.toContain("yd-input-wrapper--default");
  });

  test("disabled class appears only when disabled", () => {
    expect(setup().wrapperClasses.value).not.toContain("yd-input-wrapper--disabled");
    expect(setup({ disabled: true }).elementClasses.value).toContain("yd-input--disabled");
  });
});
