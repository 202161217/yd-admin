/**
 * YdFormItem form-item component tests.
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick } from "vue";
import YdFormItem from "../src/components/form/form-item/form-item.vue";
import { YD_FORM_KEY } from "../src/constants/injection-keys";

afterEach(() => {
  document.body.innerHTML = "";
});

describe("YdFormItem", () => {
  test("renders label", () => {
    const wrapper = mount(YdFormItem, { props: { label: "Username" } });
    expect(wrapper.find("label").text()).toContain("Username");
  });

  test("no label renders no label element", () => {
    const wrapper = mount(YdFormItem, { props: { label: "" } });
    expect(wrapper.find("label").exists()).toBe(false);
  });

  test("showTitle false hides label", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", showTitle: false },
    });
    expect(wrapper.find("label").exists()).toBe(false);
  });

  test("required shows asterisk", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", required: true },
    });
    expect(wrapper.find(".yd-form-item__required").text()).toBe("*");
  });

  test("requiredMarkPosition default is left — asterisk renders before label text", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", required: true },
    });
    const html = wrapper.find("label").html();
    const requiredIdx = html.indexOf("yd-form-item__required");
    // label 文本在纯文本节点里，紧挨着星号
    expect(requiredIdx).toBeGreaterThan(-1);
    // 默认 left → required span 是 label 内第一个元素
    expect(wrapper.classes()).toContain("yd-form-item--required-left");
  });

  test("requiredMarkPosition=right — asterisk renders after label text", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", required: true, requiredMarkPosition: "right" },
    });
    const html = wrapper.find("label").html();
    const requiredIdx = html.indexOf("yd-form-item__required");
    expect(requiredIdx).toBeGreaterThan(-1);
    expect(wrapper.classes()).toContain("yd-form-item--required-right");
    // right 位置时，required span 出现在 label 文本 "Name" 之后
    const nameIdx = html.indexOf("Name");
    expect(requiredIdx).toBeGreaterThan(nameIdx);
  });

  test("requiredMarkPosition inherits from Form context", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", required: true },
      global: {
        provide: {
          [YD_FORM_KEY]: {
            requiredMarkPosition: { value: "right" },
          },
        },
      },
    });
    expect(wrapper.classes()).toContain("yd-form-item--required-right");
    const html = wrapper.find("label").html();
    const requiredIdx = html.indexOf("yd-form-item__required");
    const nameIdx = html.indexOf("Name");
    expect(requiredIdx).toBeGreaterThan(nameIdx);
  });

  test("item-level requiredMarkPosition overrides Form context", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", required: true, requiredMarkPosition: "left" },
      global: {
        provide: {
          [YD_FORM_KEY]: {
            requiredMarkPosition: { value: "right" },
          },
        },
      },
    });
    expect(wrapper.classes()).toContain("yd-form-item--required-left");
    // left 模式 required 在 Name 之前
    const html = wrapper.find("label").html();
    const requiredIdx = html.indexOf("yd-form-item__required");
    const nameIdx = html.indexOf("Name");
    expect(requiredIdx).toBeLessThan(nameIdx);
  });

  test("labelColon prop", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", labelColon: true },
    });
    expect(wrapper.find(".yd-form-item__label-colon").text()).toBe(":");
  });

  test("extra text renders", () => {
    const wrapper = mount(YdFormItem, {
      props: { extra: "Some hint" },
    });
    expect(wrapper.find(".yd-form-item__extra").text()).toBe("Some hint");
  });

  test("error class applied on validate", async () => {
    let registeredInstance: any = null;
    const wrapper = mount(YdFormItem, {
      props: {
        prop: "name",
        rules: { required: true, message: "Required" },
      },
      global: {
        provide: {
          [YD_FORM_KEY]: {
            model: { value: { name: "" } },
            registerItem: (inst: any) => {
              registeredInstance = inst;
            },
            unregisterItem: () => {},
            validateField: async () => ({
              message: "Required",
              field: "name",
            }),
          },
        },
      },
    });
    await registeredInstance.validate("");
    await nextTick();
    expect(wrapper.classes()).toContain("yd-form-item--error");
  });

  test("span style applied", () => {
    const wrapper = mount(YdFormItem, { props: { span: 12 } });
    expect((wrapper.element as HTMLElement).style.flexBasis).toBe("calc(12 * 100% / 24)");
    expect((wrapper.element as HTMLElement).style.maxWidth).toBe("100%");
  });

  test("vertical layout class", () => {
    const v = mount(YdFormItem, { props: { vertical: true } });
    expect(v.classes()).toContain("yd-form-item--vertical");
    const h = mount(YdFormItem, { props: { vertical: false } });
    expect(h.classes()).toContain("yd-form-item--horizontal");
  });

  test("labelBackground class", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "X", labelBackground: true },
    });
    expect(wrapper.classes()).toContain("yd-form-item--label-bg");
  });

  test("labelBold class", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "X", labelBold: true },
    });
    expect(wrapper.classes()).toContain("yd-form-item--label-bold");
  });

  test("labelOverflow classes", () => {
    for (const o of ["ellipsis", "clip", "wrap"]) {
      const wrapper = mount(YdFormItem, {
        props: { label: "X", labelOverflow: o },
      });
      expect(wrapper.classes()).toContain(`yd-form-item--label-${o}`);
    }
  });

  test("labelPrefix renders", () => {
    const wrapper = mount(YdFormItem, {
      props: {
        label: "Name",
        labelPrefix: { icon: "icon-star", content: "pre" },
      },
    });
    expect(wrapper.find(".yd-form-item__label-prefix").text()).toContain("pre");
  });

  test("labelSuffix renders", () => {
    const wrapper = mount(YdFormItem, {
      props: {
        label: "Name",
        labelSuffix: { content: "suf" },
      },
    });
    expect(wrapper.find(".yd-form-item__label-suffix").text()).toContain("suf");
  });

  test("default slot renders", () => {
    const wrapper = mount(YdFormItem, {
      slots: { default: "<input />" },
    });
    expect(wrapper.find("input").exists()).toBe(true);
  });

  test("resetField clears error", async () => {
    let registeredInstance: any = null;
    const wrapper = mount(YdFormItem, {
      props: {
        prop: "name",
        rules: { required: true, message: "Required" },
      },
      global: {
        provide: {
          [YD_FORM_KEY]: {
            model: { value: { name: "" } },
            registerItem: (inst: any) => {
              registeredInstance = inst;
            },
            unregisterItem: () => {},
            validateField: async () => ({
              message: "Required",
              field: "name",
            }),
          },
        },
      },
    });
    await registeredInstance.validate("");
    await nextTick();
    expect(wrapper.classes()).toContain("yd-form-item--error");
    registeredInstance.resetField();
    await nextTick();
    expect(wrapper.classes()).not.toContain("yd-form-item--error");
  });

  test("clearValidate clears error", async () => {
    let registeredInstance: any = null;
    const wrapper = mount(YdFormItem, {
      props: {
        prop: "name",
        rules: { required: true, message: "Required" },
      },
      global: {
        provide: {
          [YD_FORM_KEY]: {
            model: { value: { name: "" } },
            registerItem: (inst: any) => {
              registeredInstance = inst;
            },
            unregisterItem: () => {},
            validateField: async () => ({
              message: "Required",
              field: "name",
            }),
          },
        },
      },
    });
    await registeredInstance.validate("");
    await nextTick();
    expect(wrapper.classes()).toContain("yd-form-item--error");
    registeredInstance.clearValidate();
    await nextTick();
    expect(wrapper.classes()).not.toContain("yd-form-item--error");
  });

  test("data-prop attribute", () => {
    const wrapper = mount(YdFormItem, { props: { prop: "email" } });
    expect(wrapper.attributes("data-prop")).toBe("email");
  });

  // ——— showRequiredMark 相关 ———

  test("showRequiredMark default true shows asterisk on required item", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", required: true },
    });
    expect(wrapper.find(".yd-form-item__required").exists()).toBe(true);
  });

  test("showRequiredMark=false hides asterisk on required item", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", required: true, showRequiredMark: false },
    });
    expect(wrapper.find(".yd-form-item__required").exists()).toBe(false);
  });

  test("showRequiredMark=false inherits from Form context", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", required: true },
      global: {
        provide: {
          [YD_FORM_KEY]: { requiredMark: { value: false } },
        },
      },
    });
    expect(wrapper.find(".yd-form-item__required").exists()).toBe(false);
  });

  test("item-level showRequiredMark overrides Form context", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Name", required: true, showRequiredMark: true },
      global: {
        provide: {
          [YD_FORM_KEY]: { requiredMark: { value: false } },
        },
      },
    });
    expect(wrapper.find(".yd-form-item__required").exists()).toBe(true);
  });

  // ——— requiredMark optional 模式 ———

  test("requiredMark=asterisk (default) hides optional mark on non-required item", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Nickname" },
    });
    expect(wrapper.find(".yd-form-item__optional").exists()).toBe(false);
  });

  test("requiredMark=optional shows (可选) on non-required item", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Nickname", requiredMark: "optional" },
    });
    expect(wrapper.find(".yd-form-item__optional").exists()).toBe(true);
    expect(wrapper.find(".yd-form-item__optional").text()).toBe("（可选）");
  });

  test("requiredMark=optional still shows asterisk on required item", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Username", required: true, requiredMark: "optional" },
    });
    expect(wrapper.find(".yd-form-item__required").exists()).toBe(true);
    expect(wrapper.find(".yd-form-item__optional").exists()).toBe(false);
  });

  test("requiredMark=false hides both asterisk and optional mark", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Username", required: true, requiredMark: false },
    });
    expect(wrapper.find(".yd-form-item__required").exists()).toBe(false);
  });

  test("requiredMark inherits from Form context", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "Nickname" },
      global: {
        provide: {
          [YD_FORM_KEY]: { requiredMark: { value: "optional" } },
        },
      },
    });
    expect(wrapper.find(".yd-form-item__optional").exists()).toBe(true);
  });

  test("item-level requiredMark overrides Form context", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "X", requiredMark: false, required: true },
      global: {
        provide: {
          [YD_FORM_KEY]: { requiredMark: { value: "optional" } },
        },
      },
    });
    expect(wrapper.find(".yd-form-item__required").exists()).toBe(false);
  });

  test("requiredMark=false via old showRequiredMark compat", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "X", required: true, showRequiredMark: false },
    });
    expect(wrapper.find(".yd-form-item__required").exists()).toBe(false);
  });

  // ——— labelWrap 相关 ———

  test("labelWrap=true applies label-wrap class", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "A very long label", labelWrap: true },
    });
    expect(wrapper.classes()).toContain("yd-form-item--label-wrap");
  });

  test("labelWrap=true inherits from Form context", () => {
    const wrapper = mount(YdFormItem, {
      props: { label: "X" },
      global: {
        provide: {
          [YD_FORM_KEY]: { labelWrap: { value: true } },
        },
      },
    });
    expect(wrapper.classes()).toContain("yd-form-item--label-wrap");
  });

  test("labelOverflow explicit takes priority over labelWrap", () => {
    // item 级显式 labelOverflow=ellipsis 应优先于 item 级 labelWrap
    const wrapper = mount(YdFormItem, {
      props: { label: "X", labelOverflow: "ellipsis", labelWrap: true },
    });
    expect(wrapper.classes()).toContain("yd-form-item--label-ellipsis");
    expect(wrapper.classes()).not.toContain("yd-form-item--label-wrap");
  });

  // ——— label for 关联（无障碍） ———

  test("label has for attribute bound to inputId", () => {
    const wrapper = mount(YdFormItem, { props: { label: "Name" } });
    const inputId = wrapper.attributes("data-input-id");
    expect(inputId).toBeTruthy();
    expect(wrapper.find("label").attributes("for")).toBe(inputId);
  });

  test("inputId is unique even for same-named props (no duplicate DOM ids)", () => {
    // 同页两个表单含同名字段时不得产出重复 id，label for 关联才不错乱。
    //
    // ⚠️ 两个实例必须挂在**同一个 app** 里：`useId()` 的计数器按 app 作用域递增，
    // 两次独立 `mount()` 各建一个 app，都会从 `v-0` 起 —— 那样的对比结论是假的。
    const host = defineComponent({
      render: () => [
        h("div", { class: "a" }, [h(YdFormItem, { label: "Email", prop: "user_email" })]),
        h("div", { class: "b" }, [h(YdFormItem, { label: "Email", prop: "user_email" })]),
      ],
    });
    const w = mount(host);
    const id1 = w.find(".a .yd-form-item").attributes("data-input-id");
    const id2 = w.find(".b .yd-form-item").attributes("data-input-id");
    expect(id1).toMatch(/^yd-form-input-/);
    expect(id2).toMatch(/^yd-form-input-/);
    expect(id1).not.toBe(id2);
    expect(w.find(".a label").attributes("for")).toBe(id1);
    w.unmount();
  });
});
