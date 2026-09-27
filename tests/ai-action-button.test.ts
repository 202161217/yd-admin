/**
 * YdAiActionButton 基件测试（R11-2）
 *
 * 库内部共享基件，但作为两个公开组件的共同底座，其契约值得直接锁定：
 * 尤其 `aria-pressed` 的「不传即不输出」语义（一次性动作按钮不应被
 * 渲染成切换按钮）。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdAiActionButton from "../src/components/base/ai-action-button/ai-action-button.vue";

const stubs = {
  YdIcon: {
    props: ["name", "size"],
    template: "<span class='icon-stub' :data-name='name' :data-size='size' />",
  },
};

function mountButton(props: Record<string, unknown> = {}) {
  return mount(YdAiActionButton, {
    props: { icon: "copy", label: "复制", ...props },
    global: { stubs },
  });
}

describe("YdAiActionButton", () => {
  test("渲染 button 并输出 aria-label / title", () => {
    const wrapper = mountButton();
    const btn = wrapper.find("button");
    expect(btn.exists()).toBe(true);
    expect(btn.attributes("type")).toBe("button");
    expect(btn.attributes("aria-label")).toBe("复制");
    expect(btn.attributes("title")).toBe("复制");
  });

  test("未传 pressed 时不输出 aria-pressed（一次性动作按钮）", () => {
    expect(mountButton().find("button").attributes("aria-pressed")).toBeUndefined();
  });

  test("显式传 pressed=false 时输出 aria-pressed=false", () => {
    expect(mountButton({ pressed: false }).find("button").attributes("aria-pressed")).toBe("false");
  });

  test("active 时附加 --active 修饰类", () => {
    expect(mountButton({ active: true }).find("button").classes()).toContain(
      "yd-ai-action-button--active",
    );
    expect(mountButton().find("button").classes()).not.toContain("yd-ai-action-button--active");
  });

  test("boxSize / radius 通过内联 CSS 变量注入", () => {
    const btn = mountButton({ boxSize: "32px", radius: "var(--yd-ai-radius-sm)" }).find("button");
    const style = btn.attributes("style") ?? "";
    expect(style).toContain("--yd-ai-action-button-size: 32px");
    expect(style).toContain("--yd-ai-action-button-radius: var(--yd-ai-radius-sm)");
  });

  test("boxSize 默认为尺寸令牌（CSS 长度值，而非 px 数字）", () => {
    const style = mountButton().find("button").attributes("style") ?? "";
    // P1-1：几何取值是 token，主题 / 密度切换时才有得改
    expect(style).toContain("--yd-ai-action-button-size: var(--yd-ai-control-sm)");
  });

  test("未传 radius 时不注入圆角变量（回落基件默认 token）", () => {
    const style = mountButton().find("button").attributes("style") ?? "";
    expect(style).not.toContain("--yd-ai-action-button-radius");
  });

  test("iconSize / icon 透传给图标", () => {
    const icon = mountButton({ iconSize: "16px" }).find(".icon-stub");
    expect(icon.attributes("data-size")).toBe("16px");
    expect(icon.attributes("data-name")).toBe("copy");
    // 默认图标尺寸 = --yd-ai-icon-sm 令牌
    expect(mountButton().find(".icon-stub").attributes("data-size")).toBe("var(--yd-ai-icon-sm)");
  });

  test("click 事件向上抛出", async () => {
    const wrapper = mountButton();
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("click")).toHaveLength(1);
  });

  test("controls / expanded 仅在传入时输出", () => {
    const withAttrs = mountButton({ controls: "p1", expanded: true }).find("button");
    expect(withAttrs.attributes("aria-controls")).toBe("p1");
    expect(withAttrs.attributes("aria-expanded")).toBe("true");

    const without = mountButton().find("button");
    expect(without.attributes("aria-controls")).toBeUndefined();
    expect(without.attributes("aria-expanded")).toBeUndefined();
  });

  test("disabled 透传到 button", () => {
    const btn = mountButton({ disabled: true }).find("button");
    expect(btn.attributes("disabled")).toBeDefined();
    expect(mountButton().find("button").attributes("disabled")).toBeUndefined();
  });
});
