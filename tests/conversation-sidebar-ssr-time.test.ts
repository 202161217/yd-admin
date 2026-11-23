/**
 * YdConversationSidebar 的相对时间（「刚刚」/「N 分钟前」）是渲染时刻的函数。
 * 服务端与浏览器不可能在同一毫秒渲染，原实现直接在模板里读 `Date.now()`，
 * 会让同一份数据在两端渲染出不同文案，Vue 水合时报
 * `Hydration text content mismatch on <div class="yd-conversation-sidebar__time">`。
 *
 * 契约：首帧（服务端 + 客户端首次渲染）输出空串，挂载后再计算相对时间。
 */
import { describe, test, expect } from "vite-plus/test";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { mount, flushPromises } from "@vue/test-utils";
import YdConversationSidebar from "../src/components/base/conversation-sidebar/conversation-sidebar.vue";

const BASE = 1_700_000_000_000;
const PROPS = {
  showTimestamp: true,
  conversations: [{ id: "1", title: "Chat", updatedAt: BASE }],
};

async function ssrAt(fakeNow: number): Promise<string> {
  const realNow = Date.now;
  Date.now = () => fakeNow;
  try {
    return await renderToString(createSSRApp({ render: () => h(YdConversationSidebar, PROPS) }));
  } finally {
    Date.now = realNow;
  }
}

describe("YdConversationSidebar 相对时间 — SSR 首帧确定性", () => {
  test("服务端输出空时间文案，挂载后才显示相对时间", async () => {
    const html = await ssrAt(BASE + 30_000);
    const serverText = (html.match(/yd-conversation-sidebar__time[^>]*>([^<]*)</) || [])[1];
    expect(serverText).toBe("");

    const w = mount(YdConversationSidebar, { props: PROPS, attachTo: document.body });
    await flushPromises();
    expect(w.find(".yd-conversation-sidebar__time").text()).not.toBe("");
    w.unmount();
  });

  test("真实水合不产生 hydration 警告（服务端与客户端时刻相差 31 秒）", async () => {
    const serverHtml = await ssrAt(BASE + 30_000);

    const container = document.createElement("div");
    container.append(document.createRange().createContextualFragment(serverHtml));
    document.body.appendChild(container);

    const warnings: string[] = [];
    const origWarn = console.warn;
    const origError = console.error;
    console.warn = (...a: unknown[]) => warnings.push(a.map(String).join(" "));
    console.error = (...a: unknown[]) => warnings.push(a.map(String).join(" "));

    const realNow = Date.now;
    Date.now = () => BASE + 61_000;
    try {
      createSSRApp({ render: () => h(YdConversationSidebar, PROPS) }).mount(container);
      await new Promise((resolve) => setTimeout(resolve, 20));
    } finally {
      Date.now = realNow;
      console.warn = origWarn;
      console.error = origError;
    }

    const hydration = warnings.filter((m) => /Hydration|hydrat|mismatch/i.test(m));
    container.remove();
    expect(hydration).toEqual([]);
  });
});
