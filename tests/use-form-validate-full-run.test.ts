import { describe, test, expect } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, reactive, ref } from "vue";
import YdForm from "../src/components/form/form/form.vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import { useFormValidate } from "../src/composables/use-form-validate";
import type { FormItemInstance, ValidateError } from "../src/components/form/types";

function makeItem(
  prop: string,
  validate: (value: unknown) => Promise<ValidateError | null>,
): FormItemInstance {
  return {
    prop,
    modelValue: ref(""),
    validate,
    resetField: () => {},
    clearField: () => {},
    clearValidate: () => {},
  };
}

describe("useFormValidate 全量校验的写回与失败方向", () => {
  test("validate() 把结果写入 errors（与 validateField 同口径）", async () => {
    const { validate, errors, registerItem } = useFormValidate({}, {});
    registerItem(
      makeItem("username", async () => ({ message: "请输入用户名", field: "username" })),
    );

    const result = await validate();

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual([{ message: "请输入用户名", field: "username" }]);
    expect(errors.username).toEqual([{ message: "请输入用户名", field: "username" }]);
  });

  test("校验通过的字段会清空上一轮的旧错误", async () => {
    const model = reactive({ username: "" });
    const rules = { username: [{ required: true, message: "请输入用户名" }] };
    const { validate, validateField, errors, registerItem } = useFormValidate(rules, model);
    registerItem(makeItem("username", async () => null));

    await validateField("username");
    expect(errors.username).toHaveLength(1);

    model.username = "ok";
    const result = await validate();

    expect(result.valid).toBe(true);
    expect(errors.username).toEqual([]);
  });

  test("校验器抛错按失败处理，不会 fail-open", async () => {
    const { validate, errors, registerItem } = useFormValidate({}, {});
    registerItem(
      makeItem("boom", async () => {
        throw new Error("校验器炸了");
      }),
    );

    const result = await validate();

    expect(result.valid).toBe(false);
    expect(result.errors[0]).toEqual({ message: "校验器炸了", field: "boom" });
    expect(errors.boom).toEqual([{ message: "校验器炸了", field: "boom" }]);
  });

  test("部分字段抛错不影响其余字段的结果收集", async () => {
    const { validate, registerItem } = useFormValidate({}, {});
    registerItem(makeItem("a", async () => ({ message: "A 错了", field: "a" })));
    registerItem(
      makeItem("b", async () => {
        throw new Error("B 炸了");
      }),
    );
    registerItem(makeItem("c", async () => null));

    const result = await validate();

    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(2);
    expect(result.errors.map((e) => e.field).sort()).toEqual(["a", "b"]);
  });

  test("YdForm 内部路径：校验失败时错误文案渲染到表单项", async () => {
    const rules = { username: [{ required: true, message: "请输入用户名" }] };
    const formData = reactive({ username: "" });
    let result: unknown = null;

    const Comp = defineComponent({
      components: { YdForm, YdFormItem },
      setup() {
        const formRef = ref();
        const run = async () => {
          result = await formRef.value.validate();
        };
        return { rules, formData, formRef, run };
      },
      render() {
        return h("div", null, [
          h(
            YdForm,
            { ref: "formRef", rules: this.rules, modelValue: this.formData },
            {
              default: () =>
                h(
                  YdFormItem,
                  { label: "用户名", prop: "username" },
                  { default: () => h("input", { value: this.formData.username }) },
                ),
            },
          ),
          h("button", { class: "run", onClick: this.run }, "run"),
        ]);
      },
    });

    const wrapper = mount(Comp, { attachTo: document.body });
    await nextTick();
    await wrapper.find(".run").trigger("click");
    await new Promise((r) => setTimeout(r, 50));

    expect(result).toMatchObject({ valid: false });
    expect(wrapper.find(".yd-form-item__error").text()).toBe("请输入用户名");

    wrapper.unmount();
  });

  test("空注册表时 validate() 空转通过（独立用法必须先 registerItem）", async () => {
    const rules = { username: [{ required: true, message: "请输入用户名" }] };
    const model = reactive({ username: "" });
    const { validate, items, registerItem, validateField } = useFormValidate(rules, model);

    expect(items.value).toHaveLength(0);
    expect((await validate()).valid).toBe(true);

    registerItem(makeItem("username", () => validateField("username")));
    expect(items.value).toHaveLength(1);
    expect((await validate()).valid).toBe(false);
  });
});
