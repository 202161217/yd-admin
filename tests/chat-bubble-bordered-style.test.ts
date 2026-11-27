/**
 * `bordered` prop 的样式必须真的存在（第九十八轮）。
 *
 * `YdChatBubble` 的 `bordered` 在文档里写着「是否显示描边」，源码也如实把
 * `yd-chat-bubble--bordered` 挂到根节点 —— 但 CSS 里**从来没有这条规则**，
 * 传 `:bordered="true"` 什么都不会发生。同类问题的根因是：`check-prop-drift`
 * 比名字、`check-prop-values` 比字面量 union，两者都不看「这个类名 CSS 里
 * 有没有定义」。
 *
 * 这类缺陷只能靠「类名绑定 ↔ CSS 规则」的一致性断言来抓，而纯静态扫描
 * 会被 `ns.e/ns.m/ns.b` 的参数传递、Transition 自动类名、动态拼接大量误报，
 * 所以这里直接断言**渲染出的类名确实有对应样式**这一契约的源头：
 * 组件在 prop 为真时必须挂出该类，且该类的规则必须存在于其样式表中。
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { mount } from "@vue/test-utils";
import { describe, expect, test } from "vite-plus/test";
import YdChatBubble from "../src/components/base/chat-bubble/chat-bubble.vue";

const ROOT = resolve(import.meta.dirname, "..");
const CSS = readFileSync(join(ROOT, "src/components/base/chat-bubble/chat-bubble.css"), "utf-8");

describe("YdChatBubble bordered 样式契约", () => {
  test("bordered 为真时挂出 yd-chat-bubble--bordered", () => {
    const w = mount(YdChatBubble, { props: { role: "assistant", bordered: true } });
    expect(w.classes()).toContain("yd-chat-bubble--bordered");
  });

  test("CSS 里存在 .yd-chat-bubble--bordered 的规则（否则 prop 静默失效）", () => {
    expect(CSS).toMatch(/\.yd-chat-bubble--bordered/);
  });

  test("assistant 默认 transparent 描边，bordered 覆盖为实色", () => {
    // 默认态刻意留 transparent —— 这就是 bordered 存在的理由，两者必须同源
    expect(CSS).toMatch(
      /\.yd-chat-bubble--assistant \.yd-chat-bubble__bubble\s*\{[^}]*border:\s*1px solid transparent/,
    );
    expect(CSS).toMatch(
      /\.yd-chat-bubble--bordered\.yd-chat-bubble--assistant \.yd-chat-bubble__bubble/,
    );
  });

  test("bordered 为假时不挂该类", () => {
    const w = mount(YdChatBubble, { props: { role: "assistant", bordered: false } });
    expect(w.classes()).not.toContain("yd-chat-bubble--bordered");
  });
});
