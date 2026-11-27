/**
 * YdStepper / YdSteps 测试（T2.1 第二批：此前各仅 1~2 处顺带引用）
 * 步骤状态渲染（active/finish/error）、clickable 交互边界（readonly/disabled/越界）。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdStepper from "../src/components/navigation/stepper/stepper.vue";
import YdSteps from "../src/components/navigation/steps/steps.vue";

const items = [
  { title: "基本信息" },
  { title: "确认订单" },
  { title: "支付", status: "error" as const },
  { title: "完成" },
];

describe("YdStepper", () => {
  test("渲染全部步骤：已过步骤显示对勾图标，未来步骤显示序号", () => {
    const w = mount(YdStepper, { props: { items, current: 1 } });
    const nodes = w.findAll(".yd-stepper__item");
    expect(nodes).toHaveLength(4);
    expect(nodes[0]!.find(".yd-stepper__icon svg").exists()).toBe(true); // finish → check
    expect(nodes[1]!.classes()).toContain("yd-stepper__item--active");
    expect(nodes[2]!.find(".yd-stepper__icon svg").exists()).toBe(true); // error 步骤显示告警图标
    expect(nodes[3]!.find(".yd-stepper__icon").text()).toContain("4"); // 未来普通步骤显示序号
    expect(nodes[1]!.attributes("aria-current")).toBe("step");
    expect(nodes[0]!.attributes("aria-current")).toBeUndefined();
  });

  test("status=error 显示告警图标与 error 类名", () => {
    const w = mount(YdStepper, { props: { items, current: 2 } });
    const errNode = w.findAll(".yd-stepper__item")[2]!;
    expect(errNode.classes()).toContain("yd-stepper__item--error");
    // 告警图标 = 内联 SVG（circle + line 结构），非序号文本
    expect(errNode.find(".yd-stepper__icon svg").exists()).toBe(true);
    expect(errNode.find(".yd-stepper__icon").text()).not.toContain("3");
  });

  test("非 clickable：点击不产生任何事件", async () => {
    const w = mount(YdStepper, { props: { items, current: 1 } });
    await w.findAll(".yd-stepper__item")[0]!.trigger("click");
    expect(w.emitted("click")).toBeUndefined();
    expect(w.emitted("change")).toBeUndefined();
  });

  test("clickable：已过/当前步可点击；点击当前步只发 click 不发 change", async () => {
    const w = mount(YdStepper, { props: { items, current: 1, clickable: true } });
    const nodes = w.findAll(".yd-stepper__item");
    await nodes[0]!.trigger("click");
    expect(w.emitted("click")!.at(-1)).toEqual([0]);
    expect(w.emitted("change")!.at(-1)).toEqual([0]);

    await nodes[1]!.trigger("click");
    expect(w.emitted("click")!.at(-1)).toEqual([1]);
    expect(w.emitted("change")!.at(-1)).toEqual([0]); // change 仍是上一次的
    expect(w.emitted("change")).toHaveLength(1); // 当前步重复点击不发 change
  });

  test("clickable：未来步骤不可点（无事件、无 clickable 类）", async () => {
    const w = mount(YdStepper, { props: { items, current: 1, clickable: true } });
    const nodes = w.findAll(".yd-stepper__item");
    expect(nodes[3]!.classes()).not.toContain("yd-stepper__item--clickable");
    expect(nodes[3]!.attributes("tabindex")).toBe("-1");
    await nodes[3]!.trigger("click");
    expect(w.emitted("click")).toBeUndefined();
  });

  test("readonly 阻断一切点击（即便 clickable）", async () => {
    const w = mount(YdStepper, {
      props: { items, current: 1, clickable: true, readonly: true },
    });
    await w.findAll(".yd-stepper__item")[0]!.trigger("click");
    expect(w.emitted("click")).toBeUndefined();
  });

  test("clickable：范围内 disabled 步骤不可点", async () => {
    const itemsWithDisabled = [{ title: "A" }, { title: "B", disabled: true }, { title: "C" }];
    const w = mount(YdStepper, {
      props: { items: itemsWithDisabled, current: 2, clickable: true },
    });
    await w.findAll(".yd-stepper__item")[1]!.trigger("click");
    expect(w.emitted("click")).toBeUndefined();
  });
});

describe("YdStepper — current 值域归一", () => {
  const counts = (w: ReturnType<typeof mount>) => {
    const nodes = w.findAll(".yd-stepper__item");
    const has = (n: (typeof nodes)[number], cls: string) => n.classes().includes(cls);
    return {
      active: nodes.filter((n) => has(n, "yd-stepper__item--active")).length,
      finish: nodes.filter((n) => has(n, "yd-stepper__item--finish")).length,
      aria: nodes.filter((n) => n.attributes("aria-current") === "step").length,
      tabbable: nodes.filter((n) => n.attributes("tabindex") === "0").length,
    };
  };

  test("current=-1 / NaN / ±Infinity 回落到第一步，clickable 仍可用", async () => {
    for (const current of [-1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      const w = mount(YdStepper, { props: { items, current, clickable: true } });
      expect(counts(w)).toEqual({ active: 1, finish: 0, aria: 1, tabbable: 1 });
      expect(w.findAll(".yd-stepper__item")[0]!.attributes("aria-current")).toBe("step");

      await w.findAll(".yd-stepper__item")[0]!.trigger("click");
      expect(w.emitted("click")!.at(-1)).toEqual([0]);
    }
  });

  test("current > 总步数：夹紧到「全部完成」，不凭空产生当前步", () => {
    const w = mount(YdStepper, { props: { items, current: 9, clickable: true } });
    expect(counts(w)).toEqual({ active: 0, finish: 4, aria: 0, tabbable: 4 });
  });

  test("current === items.length（全部完成、无当前步）是合法语义", () => {
    const w = mount(YdStepper, { props: { items, current: 4 } });
    expect(counts(w)).toEqual({ active: 0, finish: 4, aria: 0, tabbable: 0 });
  });

  test("小数按向下取整，且与等价整数渲染一致", () => {
    const frac = mount(YdStepper, { props: { items, current: 1.7, clickable: true } });
    const whole = mount(YdStepper, { props: { items, current: 1, clickable: true } });
    expect(counts(frac)).toEqual(counts(whole));
    expect(counts(frac)).toEqual({ active: 1, finish: 1, aria: 1, tabbable: 2 });
  });

  test("正对照：未越界的 current=2 点击范围限定在前三步", async () => {
    const w = mount(YdStepper, { props: { items, current: 2, clickable: true } });
    expect(counts(w)).toEqual({ active: 1, finish: 2, aria: 1, tabbable: 3 });
    await w.findAll(".yd-stepper__item")[3]!.trigger("click");
    expect(w.emitted("click")).toBeUndefined();
  });
});

describe("YdSteps（YdStepper 的薄包装）", () => {
  test("透传 items 与 current：渲染与 Stepper 一致", () => {
    const w = mount(YdSteps, { props: { items, current: 1 } });
    const nodes = w.findAll(".yd-stepper__item");
    expect(nodes).toHaveLength(4);
    expect(nodes[1]!.classes()).toContain("yd-stepper__item--active");
    expect(nodes[0]!.find("svg").exists()).toBe(true);
  });
});
