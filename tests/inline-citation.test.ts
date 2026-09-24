/**
 * YdInlineCitation 组件测试 — 覆盖渲染、链接安全、点击事件
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdInlineCitation from "../src/components/base/inline-citation/inline-citation.vue";

describe("YdInlineCitation", () => {
  test("renders [index] marker", () => {
    const wrapper = mount(YdInlineCitation, { props: { index: 3 } });
    expect(wrapper.find(".yd-inline-citation__text").text()).toBe("[3]");
  });

  test("renders as button without url and emits select on click", async () => {
    const wrapper = mount(YdInlineCitation, { props: { index: 1, title: "Vue Docs" } });
    const button = wrapper.find(".yd-inline-citation__button");
    expect(button.exists()).toBe(true);
    expect(button.attributes("aria-label")).toContain("Vue Docs");
    await button.trigger("click");
    expect(wrapper.emitted("select")).toBeTruthy();
    expect(wrapper.emitted("select")![0]).toEqual([1]);
  });

  test("renders as link with safe url", () => {
    const wrapper = mount(YdInlineCitation, {
      props: { index: 2, url: "https://example.com", external: true },
    });
    const link = wrapper.find(".yd-inline-citation__link");
    expect(link.exists()).toBe(true);
    expect(link.attributes("href")).toBe("https://example.com");
    expect(link.attributes("target")).toBe("_blank");
  });

  test("blocks unsafe url", () => {
    const wrapper = mount(YdInlineCitation, {
      props: { index: 1, url: "javascript:alert(1)" },
    });
    expect(wrapper.find(".yd-inline-citation__link").exists()).toBe(false);
    expect(wrapper.find(".yd-inline-citation__button").exists()).toBe(true);
  });

  test("applies filled variant class", () => {
    const wrapper = mount(YdInlineCitation, { props: { index: 1, variant: "filled" } });
    expect(wrapper.find(".yd-inline-citation--filled").exists()).toBe(true);
  });
});
