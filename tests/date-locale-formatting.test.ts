/**
 * 日期显示必须跟随组件库 i18n 语言（`dt()`），而不是浏览器默认语言。
 *
 * `toLocaleDateString()` / `toLocaleTimeString([])` 在不传 locale 时按**运行环境
 * 默认语言**格式化 —— 组件库切成英文后，这两处仍输出中文/系统格式，与同族的
 * `calendar` / `date-picker`（都走 `safeIntlLocale`）不一致。
 */
import { describe, expect, test, afterEach } from "vite-plus/test";
import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import YdConversationSidebar from "../src/components/base/conversation-sidebar/conversation-sidebar.vue";
import YdChatBubble from "../src/components/base/chat-bubble/chat-bubble.vue";
import { changeLocale, dt } from "../src/locales/index.js";

function mountSidebar(updatedAt: number | string) {
  return mount(YdConversationSidebar, {
    props: {
      conversations: [{ id: "c1", title: "T", updatedAt }],
      modelValue: "c1",
      showTimestamp: true,
    },
  });
}

afterEach(async () => {
  await changeLocale("zh-CN");
});

describe("日期显示跟随 i18n 语言", () => {
  test("conversation-sidebar 的时间列在 zh / en 下产出不同文本", async () => {
    const fiveDaysAgo = Date.now() - 5 * 86400000;

    await changeLocale("zh-CN");
    const wZh = mountSidebar(fiveDaysAgo);
    await nextTick();
    await nextTick();
    const zh = wZh.find(".yd-conversation-sidebar__time").text();
    wZh.unmount();

    await changeLocale("en-US");
    const wEn = mountSidebar(fiveDaysAgo);
    await nextTick();
    await nextTick();
    const en = wEn.find(".yd-conversation-sidebar__time").text();
    wEn.unmount();

    // 反向下限：两种语言都必须真的产出了日期，否则「两边都是空串」也会通过
    expect(zh.length).toBeGreaterThan(0);
    expect(en.length).toBeGreaterThan(0);
    // 旧实现（toLocaleDateString 无参）两种语言输出完全相同 —— 正是缺陷本身
    expect(zh).not.toBe(en);
    expect(en).toMatch(/[A-Za-z]{3}/);
  });

  test("conversation-sidebar 相对时间分支不受影响（< 1 天走 i18n 文案）", async () => {
    const w = mountSidebar(Date.now() - 5 * 60000);
    await nextTick();
    await nextTick();
    const text = w.find(".yd-conversation-sidebar__time").text();
    expect(text).not.toMatch(/\d{4}/);
    w.unmount();
  });

  test("chat-bubble 的时分在 zh / en 下格式不同（en 为 12 小时制）", async () => {
    const ts = new Date(2024, 0, 15, 13, 5).getTime();
    const mk = () => mount(YdChatBubble, { props: { timestamp: ts, showTimestamp: true } });

    await changeLocale("zh-CN");
    const wZh = mk();
    await nextTick();
    const zh = wZh.text();
    wZh.unmount();

    await changeLocale("en-US");
    const wEn = mk();
    await nextTick();
    const en = wEn.text();
    wEn.unmount();

    // 旧实现 `toLocaleTimeString([])` 两种语言完全一致（都走浏览器默认）
    expect(zh).not.toBe(en);
    expect(zh).toMatch(/13:05/);
    expect(en).toMatch(/01:05\s*PM/i);
  });

  test("chat-bubble 脏时间戳不吐 Invalid Date", async () => {
    const w = mount(YdChatBubble, {
      props: { timestamp: "not-a-date", showTimestamp: true },
    });
    await nextTick();
    const invalid = w.text();
    expect(invalid).not.toContain("Invalid");
    expect(invalid).not.toMatch(/\d{1,2}:\d{2}/);
    w.unmount();

    const w2 = mount(YdChatBubble, { props: { timestamp: Date.now(), showTimestamp: true } });
    await nextTick();
    const normal = w2.text();
    expect(normal).toMatch(/\d{1,2}:\d{2}/);
    w2.unmount();
  });

  test("dt() 在非法日期上返回空串（调用点无需自己判 Invalid）", () => {
    expect(dt("not-a-date", { dateStyle: "medium" })).toBe("");
    expect(dt(Number.NaN, { dateStyle: "medium" })).toBe("");
  });
});
