/**
 * YdAvatar avatar component tests.
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdAvatar from "../src/components/base/avatar/avatar.vue";

describe("YdAvatar", () => {
  test("renders img when src is provided", () => {
    const wrapper = mount(YdAvatar, {
      props: { src: "https://example.com/a.png", alt: "user" },
    });
    const img = wrapper.find("img");
    expect(img.exists()).toBe(true);
    expect(img.attributes("src")).toBe("https://example.com/a.png");
    expect(img.attributes("alt")).toBe("user");
  });

  test("img error hides the image", async () => {
    const wrapper = mount(YdAvatar, {
      props: { src: "https://example.com/bad.png" },
    });
    await wrapper.find("img").trigger("error");
    expect(wrapper.find("img").exists()).toBe(false);
  });

  test("img error shows fallback text", async () => {
    const wrapper = mount(YdAvatar, {
      props: { src: "https://example.com/bad.png", text: "AB" },
    });
    await wrapper.find("img").trigger("error");
    expect(wrapper.find(".yd-avatar__text").text()).toBe("AB");
  });

  test("img error shows slot content", async () => {
    const wrapper = mount(YdAvatar, {
      props: { src: "https://example.com/bad.png" },
      slots: { default: "<b>X</b>" },
    });
    await wrapper.find("img").trigger("error");
    expect(wrapper.find("b").text()).toBe("X");
  });

  test("text prop renders when no src", () => {
    const wrapper = mount(YdAvatar, { props: { text: "JD" } });
    expect(wrapper.find(".yd-avatar__text").text()).toBe("JD");
  });

  test("slot renders when no src", () => {
    const wrapper = mount(YdAvatar, {
      slots: { default: "<i>icon</i>" },
    });
    expect(wrapper.find("i").text()).toBe("icon");
  });

  test("size classes apply", () => {
    const small = mount(YdAvatar, { props: { size: "small" } });
    expect(small.classes()).toContain("yd-avatar--small");
    const medium = mount(YdAvatar, { props: { size: "medium" } });
    expect(medium.classes()).toContain("yd-avatar--medium");
    const large = mount(YdAvatar, { props: { size: "large" } });
    expect(large.classes()).toContain("yd-avatar--large");
  });

  test("numeric size applies width and height style", () => {
    const wrapper = mount(YdAvatar, { props: { size: 48 } });
    const style = wrapper.attributes("style");
    expect(style).toContain("width: 48px");
    expect(style).toContain("height: 48px");
    expect(wrapper.classes()).not.toContain("yd-avatar--small");
    expect(wrapper.classes()).not.toContain("yd-avatar--medium");
  });

  test("shape square applies class", () => {
    const wrapper = mount(YdAvatar, { props: { shape: "square" } });
    expect(wrapper.classes()).toContain("yd-avatar--square");
  });

  test("color classes apply", () => {
    for (const color of ["primary", "success", "warning", "error", "info"]) {
      const wrapper = mount(YdAvatar, { props: { color } });
      expect(wrapper.classes()).toContain(`yd-avatar--color-${color}`);
    }
  });

  test("watch src resets error state", async () => {
    const wrapper = mount(YdAvatar, {
      props: { src: "https://example.com/bad.png" },
    });
    await wrapper.find("img").trigger("error");
    expect(wrapper.find("img").exists()).toBe(false);
    await wrapper.setProps({ src: "https://example.com/good.png" });
    expect(wrapper.find("img").exists()).toBe(true);
  });

  test("aria-label uses alt then text", () => {
    const withAlt = mount(YdAvatar, { props: { alt: "User" } });
    expect(withAlt.attributes("aria-label")).toBe("User");
    const withText = mount(YdAvatar, { props: { text: "AB" } });
    expect(withText.attributes("aria-label")).toBe("AB");
  });
});
