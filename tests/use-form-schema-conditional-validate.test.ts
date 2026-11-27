import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdSchemaForm from "../src/components/form/schema-form/schema-form.vue";
import { useFormSchema } from "../src/components/form/useFormSchema";

interface ValidateResult {
  valid: boolean;
  errors: Array<{ field: string; message: string }>;
}

function mountForm(schema: unknown[], modelValue: Record<string, unknown> = {}) {
  return mount(YdSchemaForm, {
    props: { schema: schema as never, modelValue },
    attachTo: document.body,
  });
}

async function callValidate(wrapper: ReturnType<typeof mountForm>): Promise<ValidateResult> {
  return (wrapper.vm as unknown as { validate: () => Promise<ValidateResult> }).validate();
}

describe("useFormSchema 条件字段的校验范围", () => {
  test("if 不满足的字段不参与校验（其必填规则不应拦住表单）", async () => {
    const wrapper = mountForm([
      { name: "kind", label: "类型", type: "input", defaultValue: "a" },
      {
        name: "extra",
        label: "额外",
        type: "input",
        if: (v: Record<string, unknown>) => v.kind === "b",
        rules: [{ required: true, message: "extra 必填" }],
      },
    ]);
    await nextTick();

    // 该字段没有渲染，也就无从填写 —— 校验必须放行
    expect(wrapper.text()).not.toContain("额外");
    const result = await callValidate(wrapper);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);

    wrapper.unmount();
  });

  test("条件满足时该字段照常参与校验（正对照）", async () => {
    const wrapper = mountForm([
      { name: "kind", label: "类型", type: "input", defaultValue: "b" },
      {
        name: "extra",
        label: "额外",
        type: "input",
        if: (v: Record<string, unknown>) => v.kind === "b",
        rules: [{ required: true, message: "extra 必填" }],
      },
    ]);
    await nextTick();

    const result = await callValidate(wrapper);
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatchObject({ field: "extra" });

    wrapper.unmount();
  });

  test("切换条件后校验范围随之变化", async () => {
    const wrapper = mountForm([
      { name: "kind", label: "类型", type: "input", defaultValue: "a" },
      {
        name: "extra",
        label: "额外",
        type: "input",
        if: (v: Record<string, unknown>) => v.kind === "b",
        rules: [{ required: true, message: "extra 必填" }],
      },
      { name: "always", label: "始终", type: "input", defaultValue: "" },
    ]);
    await nextTick();

    expect((await callValidate(wrapper)).valid).toBe(true);

    await wrapper.setProps({ modelValue: { kind: "b" } });
    await nextTick();
    const after = await callValidate(wrapper);
    expect(after.valid).toBe(false);
    expect(after.errors.map((e) => e.field)).toEqual(["extra"]);

    wrapper.unmount();
  });

  test("dependencies 未就绪时字段保留参与校验（与渲染口径一致）", async () => {
    const api = useFormSchema([
      { name: "kind", defaultValue: "a" },
      {
        name: "dep",
        if: (v: Record<string, unknown>) => v.kind === "b",
        dependencies: ["kind", "other"],
        rules: [{ required: true, message: "dep 必填" }],
      },
    ]);
    // other 从未声明，dependencies 不满足 ⇒ filterFields 保留该字段 ⇒ 参与校验
    const result = await api.actions.validate();
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toMatchObject({ field: "dep" });
  });

  test("无条件字段的行为不受影响（正对照）", async () => {
    const api = useFormSchema([
      { name: "a", rules: [{ required: true, message: "a 必填" }] },
      { name: "b", defaultValue: "x" },
    ]);
    const result = await api.actions.validate();
    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatchObject({ field: "a" });
  });
});
