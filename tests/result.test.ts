/**
 * YdResult 测试（T2.1 第二批：此前仅 1 处顺带引用）
 * 状态映射（图标/颜色/类名）、插槽覆盖、extra 槽条件渲染。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdResult from "../src/components/feedback/result/result.vue";

describe("YdResult", () => {
  test("渲染 title / subTitle / 默认内容插槽", () => {
    const w = mount(YdResult, {
      props: { title: "操作成功", subTitle: "数据已保存" },
      slots: { default: "<p>附加说明</p>" },
    });
    expect(w.find(".yd-result__title").text()).toBe("操作成功");
    expect(w.find(".yd-result__subtitle").text()).toBe("数据已保存");
    expect(w.find(".yd-result__content").text()).toContain("附加说明");
  });

  test("status 决定类名、状态色变量与图标渲染（success / error / 404）", () => {
    for (const [status, colorVar] of [
      ["success", "var(--yd-color-success)"],
      ["error", "var(--yd-color-error)"],
      ["404", "var(--yd-color-muted-fg)"],
    ] as const) {
      const w = mount(YdResult, { props: { status } });
      expect(w.classes()).toContain(`yd-result--${status}`);
      // 图标为内联 SVG（名称不出现在 DOM），可观测契约 = 状态色变量 + svg 存在
      expect(w.find(".yd-result__icon").attributes("style")).toContain(colorVar);
      expect(w.find(".yd-result__icon svg").exists()).toBe(true);
      w.unmount();
    }
  });

  test("icon 插槽覆盖默认图标", () => {
    const w = mount(YdResult, {
      props: { status: "success" },
      slots: { icon: "<span class='my-icon'>★</span>" },
    });
    expect(w.find(".yd-result__icon .my-icon").exists()).toBe(true);
    expect(w.find(".yd-result__icon svg").exists()).toBe(false);
  });

  test("extra 插槽仅在提供时渲染", () => {
    const w1 = mount(YdResult, { slots: { extra: "<button>返回</button>" } });
    expect(w1.find(".yd-result__extra").exists()).toBe(true);
    w1.unmount();
    const w2 = mount(YdResult, {});
    expect(w2.find(".yd-result__extra").exists()).toBe(false);
  });
});
