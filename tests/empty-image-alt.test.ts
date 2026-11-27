/**
 * YdEmpty —— 自定义图片的 alt 与自定义插图语义（第一百九十一轮）。
 *
 * 此前 `<img>` 完全没有 alt 属性：读屏会把 URL 文件名念出来（`/empty.png`），
 * 既不是「有描述」也不是「装饰性」。`alt=""` 才是「装饰性、跳过朗读」的正确写法。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdEmpty from "../src/components/data-display/empty/empty.vue";

describe("YdEmpty — 图片 alt", () => {
  test("默认渲染 alt 空串（装饰性，读屏跳过）", () => {
    const w = mount(YdEmpty, { props: { imageUrl: "/empty.png" } });
    const img = w.find(".yd-empty__image");
    expect(img.exists()).toBe(true);
    expect(img.attributes("alt")).toBe("");
    expect(img.element.hasAttribute("alt")).toBe(true);
  });

  test("imageAlt 有值时透传到 alt", () => {
    const w = mount(YdEmpty, {
      props: { imageUrl: "/empty.png", imageAlt: "暂无订单插图" },
    });
    expect(w.find(".yd-empty__image").attributes("alt")).toBe("暂无订单插图");
  });

  test("无 imageUrl 时不渲染 img（正对照）", () => {
    const w = mount(YdEmpty, { props: { title: "无数据" } });
    expect(w.find(".yd-empty__image").exists()).toBe(false);
  });
});
