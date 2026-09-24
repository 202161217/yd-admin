/**
 * R19 — 模型参数（schema 驱动）纯函数 + `YdModelSelector` 参数编辑区
 *
 * 这层要钉死两类「静默出错」：
 *
 * 1. **合法值被当成缺省**：`temperature: 0` / `stream: false` 必须原样保留，
 *    不能被 schema 默认值覆盖（与 `count: 0` 同一类坑）；
 * 2. **schema 之外的键被抹掉**：调用方挂的厂商专有参数（`seed` / `stop` …）
 *    不能因为「用户动了一下温度」就消失 —— 那会表现为「保存后行为变了」但零报错。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdModelSelector from "../src/components/base/model-selector/model-selector.vue";
import YdInputNumber from "../src/components/base/input-number/input-number.vue";
import YdSwitch from "../src/components/base/switch/switch.vue";
import {
  DEFAULT_PARAM_STEP,
  clampParamNumber,
  coerceParamValue,
  defaultParamValue,
  isParamDefault,
  isSameParams,
  precisionFromStep,
  resetParams,
  resolveParams,
  type ModelParamSchema,
} from "../src/utils/model-params";

const YdSelectStub = {
  props: ["modelValue", "options", "placeholder"],
  emits: ["update:modelValue", "change"],
  template: "<div class='yd-select-stub'></div>",
};

const SCHEMA: ModelParamSchema[] = [
  { key: "temperature", label: "温度", type: "number", min: 0, max: 2, step: 0.1, default: 0.7 },
  { key: "stream", label: "流式输出", type: "boolean", default: true },
  {
    key: "response_format",
    label: "返回格式",
    type: "enum",
    options: [
      { label: "文本", value: "text" },
      { label: "JSON", value: "json_object" },
    ],
    default: "text",
  },
];

function mountSelector(props: Record<string, unknown> = {}) {
  return mount(YdModelSelector, {
    props: { options: [{ label: "gpt-4o", value: "gpt-4o" }], ...props },
    global: { stubs: { YdSelect: YdSelectStub, YdIcon: true } },
  });
}

describe("precisionFromStep — 步长 ⇒ 小数位数", () => {
  test("按 step 的字符串形态取小数位（Math.log10 会有浮点误差）", () => {
    expect(precisionFromStep(0.1)).toBe(1);
    expect(precisionFromStep(0.01)).toBe(2);
    expect(precisionFromStep(0.001)).toBe(3);
    expect(precisionFromStep(1)).toBe(0);
    expect(precisionFromStep(2)).toBe(0);
  });

  test("缺省 / 非法 step 回落到默认步长的精度", () => {
    expect(DEFAULT_PARAM_STEP).toBe(0.1);
    expect(precisionFromStep(undefined)).toBe(1);
    expect(precisionFromStep(0)).toBe(1);
    expect(precisionFromStep(-1)).toBe(1);
    expect(precisionFromStep(Number.NaN)).toBe(1);
  });
});

describe("defaultParamValue", () => {
  test("显式 default 优先（含 false 与 0）", () => {
    expect(defaultParamValue({ key: "a", type: "boolean", default: false })).toBe(false);
    expect(defaultParamValue({ key: "a", type: "number", default: 0, min: 1 })).toBe(0);
    expect(defaultParamValue({ key: "a", type: "enum", default: "x" })).toBe("x");
  });

  test("未给 default：boolean → false，number → min（无 min 则 0），enum → 首个选项", () => {
    expect(defaultParamValue({ key: "a", type: "boolean" })).toBe(false);
    expect(defaultParamValue({ key: "a", type: "number" })).toBe(0);
    expect(defaultParamValue({ key: "a", type: "number", min: 1 })).toBe(1);
    expect(
      defaultParamValue({
        key: "a",
        type: "enum",
        options: [
          { label: "A", value: "a" },
          { label: "B", value: "b" },
        ],
      }),
    ).toBe("a");
    expect(defaultParamValue({ key: "a", type: "enum" })).toBe("");
  });
});

describe("resolveParams — 与 schema 对齐", () => {
  test("schema 里有、params 里没有的键填默认值（不是 0 / false）", () => {
    expect(resolveParams(undefined, SCHEMA)).toEqual({
      temperature: 0.7,
      stream: true,
      response_format: "text",
    });
  });

  test("⚠️ 已给的 0 / false / '' 是合法值，不得被默认值覆盖", () => {
    expect(resolveParams({ temperature: 0 }, SCHEMA).temperature).toBe(0);
    expect(resolveParams({ stream: false }, SCHEMA).stream).toBe(false);
    expect(resolveParams({ response_format: "" }, SCHEMA).response_format).toBe("");
  });

  test("⚠️ schema 之外的键原样保留（厂商专有参数不能被编辑一次就抹掉）", () => {
    const result = resolveParams({ temperature: 0.2, seed: 42, stop: ["\n"] }, SCHEMA);
    expect(result).toEqual({
      temperature: 0.2,
      stream: true,
      response_format: "text",
      seed: 42,
      stop: ["\n"],
    });
  });

  test("schema 缺省时只做浅拷贝语义（不改原对象）", () => {
    const input = { a: 1 };
    const result = resolveParams(input, undefined);
    expect(result).toEqual({ a: 1 });
    expect(result).not.toBe(input);
  });
});

describe("clampParamNumber", () => {
  test("夹紧到 schema 区间", () => {
    const schema: ModelParamSchema = { key: "t", type: "number", min: 0, max: 2 };
    expect(clampParamNumber(schema, -1)).toBe(0);
    expect(clampParamNumber(schema, 0.9)).toBe(0.9);
    expect(clampParamNumber(schema, 99)).toBe(2);
  });

  test("无 min / max 时不夹紧", () => {
    expect(clampParamNumber({ key: "t", type: "number" }, 1e9)).toBe(1e9);
    expect(clampParamNumber({ key: "t", type: "number" }, -1e9)).toBe(-1e9);
  });

  test("非有限值回落到默认值，而不是把 NaN 写回调用方", () => {
    const schema: ModelParamSchema = { key: "t", type: "number", min: 0, max: 2, default: 0.7 };
    expect(clampParamNumber(schema, Number.NaN)).toBe(0.7);
    expect(clampParamNumber(schema, Number.POSITIVE_INFINITY)).toBe(0.7);
  });
});

describe("coerceParamValue — 控件回传值收敛", () => {
  const num: ModelParamSchema = { key: "t", type: "number", min: 0, max: 2 };
  const bool: ModelParamSchema = { key: "s", type: "boolean" };
  const en: ModelParamSchema = { key: "f", type: "enum" };

  test("number 接受数字与数字字符串，并夹紧", () => {
    expect(coerceParamValue(num, 1.5)).toBe(1.5);
    expect(coerceParamValue(num, "1.5")).toBe(1.5);
    expect(coerceParamValue(num, 9)).toBe(2);
  });

  test("number 拒绝空串 / 非数字 / NaN / 对象（返回 undefined = 不改状态）", () => {
    expect(coerceParamValue(num, "")).toBeUndefined();
    expect(coerceParamValue(num, "   ")).toBeUndefined();
    expect(coerceParamValue(num, "abc")).toBeUndefined();
    expect(coerceParamValue(num, Number.NaN)).toBeUndefined();
    expect(coerceParamValue(num, {})).toBeUndefined();
    expect(coerceParamValue(num, undefined)).toBeUndefined();
  });

  test("boolean 只接受真正的布尔值（不接受 'false' 这类字符串）", () => {
    expect(coerceParamValue(bool, true)).toBe(true);
    expect(coerceParamValue(bool, false)).toBe(false);
    expect(coerceParamValue(bool, "false")).toBeUndefined();
    expect(coerceParamValue(bool, 0)).toBeUndefined();
  });

  test("enum 接受字符串与数字，其余拒绝", () => {
    expect(coerceParamValue(en, "json_object")).toBe("json_object");
    expect(coerceParamValue(en, 1)).toBe(1);
    expect(coerceParamValue(en, true)).toBeUndefined();
    expect(coerceParamValue(en, null)).toBeUndefined();
  });
});

describe("isSameParams / resetParams / isParamDefault", () => {
  test("isSameParams 与键顺序无关，长度或取值不同即为 false", () => {
    expect(isSameParams({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
    expect(isSameParams({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(isSameParams({ a: 1 }, { a: 2 })).toBe(false);
    expect(isSameParams({ a: 1 }, { b: 1 })).toBe(false);
    expect(isSameParams({ a: false }, { a: 0 })).toBe(false);
  });

  test("resetParams 只重置 schema 键，保留其它键", () => {
    expect(resetParams({ temperature: 1.8, seed: 7 }, SCHEMA)).toEqual({
      temperature: 0.7,
      stream: true,
      response_format: "text",
      seed: 7,
    });
  });

  test("isParamDefault", () => {
    const schema: ModelParamSchema = { key: "t", type: "number", default: 0.7 };
    expect(isParamDefault(schema, 0.7)).toBe(true);
    expect(isParamDefault(schema, 0.71)).toBe(false);
    expect(isParamDefault(schema, undefined)).toBe(true);
  });
});

describe("YdModelSelector — 参数编辑区（R19）", () => {
  test("不传 paramSchema 时整块不渲染", () => {
    const wrapper = mountSelector();
    expect(wrapper.find(".yd-model-selector__params").exists()).toBe(false);
    wrapper.unmount();
  });

  test("paramSchema 为空数组时同样不渲染", () => {
    const wrapper = mountSelector({ paramSchema: [] });
    expect(wrapper.find(".yd-model-selector__params").exists()).toBe(false);
    wrapper.unmount();
  });

  test("渲染标题、重置按钮与每种类型的控件", () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA });
    expect(wrapper.find(".yd-model-selector__params").exists()).toBe(true);
    expect(wrapper.find(".yd-model-selector__params-title").text()).toBe("参数");
    expect(wrapper.find(".yd-model-selector__params-reset").exists()).toBe(true);
    expect(wrapper.findAll(".yd-model-selector__param")).toHaveLength(3);
    expect(wrapper.findComponent(YdInputNumber).exists()).toBe(true);
    expect(wrapper.findComponent(YdSwitch).exists()).toBe(true);
    expect(wrapper.findComponent(YdSelectStub).exists()).toBe(true);
    wrapper.unmount();
  });

  test("参数区是可访问名分组的 group", () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA });
    const group = wrapper.find(".yd-model-selector__params");
    expect(group.attributes("role")).toBe("group");
    expect(group.attributes("aria-label")).toBe("参数");
    wrapper.unmount();
  });

  test("number 控件拿到 schema 的 min / max / step / precision", () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA });
    const input = wrapper.findComponent(YdInputNumber);
    expect(input.props("min")).toBe(0);
    expect(input.props("max")).toBe(2);
    expect(input.props("step")).toBe(0.1);
    expect(input.props("precision")).toBe(1);
    expect(input.props("modelValue")).toBe(0.7);
    wrapper.unmount();
  });

  test("boolean 控件用 aria-label 拿到可访问名（不是空按钮）", () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA });
    expect(wrapper.findComponent(YdSwitch).props("ariaLabel")).toBe("流式输出");
    wrapper.unmount();
  });

  test("enum 控件的 options 与默认值透传", () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA });
    // 触发器的下拉也是 YdSelect，参数区那个是树里的最后一个
    const select = wrapper.findAllComponents(YdSelectStub).at(-1)!;
    expect(select.props("modelValue")).toBe("text");
    expect(select.props("options")).toEqual([
      { label: "文本", value: "text" },
      { label: "JSON", value: "json_object" },
    ]);
    wrapper.unmount();
  });

  test("改一个参数：两个事件都带完整对象（含未改动的键）", async () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA });
    wrapper.findComponent(YdInputNumber).vm.$emit("change", 1.4);
    await wrapper.vm.$nextTick();

    const expected = { temperature: 1.4, stream: true, response_format: "text" };
    expect(wrapper.emitted("update:params")![0]).toEqual([expected]);
    expect(wrapper.emitted("params-change")![0]).toEqual([expected]);
    wrapper.unmount();
  });

  test("⚠️ 改一个参数不会丢掉 schema 之外的既有键", async () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA, params: { seed: 42 } });
    wrapper.findComponent(YdSwitch).vm.$emit("change", false);
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("params-change")![0]![0]).toEqual({
      seed: 42,
      temperature: 0.7,
      stream: false,
      response_format: "text",
    });
    wrapper.unmount();
  });

  test("非法输入不写状态、不 emit（避免把 NaN 塞进请求参数）", async () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA });
    wrapper.findComponent(YdInputNumber).vm.$emit("change", Number.NaN);
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("params-change")).toBeUndefined();
    wrapper.unmount();
  });

  test("超界值被夹紧后才写回", async () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA });
    wrapper.findComponent(YdInputNumber).vm.$emit("change", 99);
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("params-change")![0]![0]).toMatchObject({ temperature: 2 });
    wrapper.unmount();
  });

  test("值没变就不 emit（避免事件风暴）", async () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA });
    wrapper.findComponent(YdInputNumber).vm.$emit("change", 0.7);
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("params-change")).toBeUndefined();
    wrapper.unmount();
  });

  test("重置回到 schema 默认值，且保留其它键", async () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA, params: { seed: 42 } });
    wrapper.findComponent(YdInputNumber).vm.$emit("change", 1.9);
    wrapper.findComponent(YdSwitch).vm.$emit("change", false);
    await wrapper.vm.$nextTick();
    expect(wrapper.emitted("params-change")!.length).toBe(2);

    await wrapper.find(".yd-model-selector__params-reset").trigger("click");
    expect(wrapper.emitted("params-change")!.at(-1)![0]).toEqual({
      seed: 42,
      temperature: 0.7,
      stream: true,
      response_format: "text",
    });
    wrapper.unmount();
  });

  test("外部 params 变化同步到控件", async () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA, params: { temperature: 0.2 } });
    expect(wrapper.findComponent(YdInputNumber).props("modelValue")).toBe(0.2);

    await wrapper.setProps({ params: { temperature: 1.6 } });
    expect(wrapper.findComponent(YdInputNumber).props("modelValue")).toBe(1.6);
    wrapper.unmount();
  });

  test("paramSchema 变化时重新对齐默认值", async () => {
    const wrapper = mountSelector({ paramSchema: SCHEMA });
    expect(wrapper.findAll(".yd-model-selector__param")).toHaveLength(3);

    await wrapper.setProps({ paramSchema: [{ key: "top_p", type: "number", default: 0.9 }] });
    expect(wrapper.findAll(".yd-model-selector__param")).toHaveLength(1);
    expect(wrapper.findComponent(YdInputNumber).props("modelValue")).toBe(0.9);
    wrapper.unmount();
  });

  test("description 渲染为参数行的说明文案", () => {
    const wrapper = mountSelector({
      paramSchema: [{ key: "top_p", type: "number", description: "核采样阈值" }],
    });
    expect(wrapper.find(".yd-model-selector__param-desc").text()).toBe("核采样阈值");
    wrapper.unmount();
  });

  test("label 缺省时用 key 作为展示名与可访问名", () => {
    const wrapper = mountSelector({ paramSchema: [{ key: "stream", type: "boolean" }] });
    expect(wrapper.find(".yd-model-selector__param-label").text()).toBe("stream");
    expect(wrapper.findComponent(YdSwitch).props("ariaLabel")).toBe("stream");
    wrapper.unmount();
  });
});
