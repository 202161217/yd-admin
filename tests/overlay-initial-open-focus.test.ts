/**
 * 覆盖层「首帧即打开」的第二处同族缺陷：焦点移入与 `open` 事件。
 *
 * `use-overlay` 在第九十一轮修过 Modal/Drawer 的同一根因（滚动锁 + `Transition`
 * 无 `appear` 导致 `after-enter` 不来）。但 `YdSourcePanel` 与 `YdCopilot` 的打开态
 * 同样来自 props，焦点移入却只挂在**没有 `immediate`** 的 `watch` 上：
 *
 * - `<YdSourcePanel :visible="true">` 首帧 ⇒ 焦点停在 `BODY`；
 * - `<YdCopilot v-model="true">` 首帧 ⇒ 焦点停在 `BODY`，且 `open` 事件一次都不发。
 *
 * 后者更严重：`source-panel` 的 Esc 监听挂在面板根元素上（面板未聚焦 ⇒ keydown 不来），
 * `copilot` 的 keydown 同样挂在抽屉上 ⇒ **首帧打开的面板 Esc 完全无响应**。
 *
 * 消费者最常见的用法恰恰是「首帧就打开」（路由直达、唤起态恢复），因此这条比
 * 「之后打开」更常被走到。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdSourcePanel from "../src/components/base/source-panel/source-panel.vue";
import YdCopilot from "../src/components/base/copilot/copilot.vue";

const sources = [{ title: "来源A", url: "https://a.example", snippet: "A 的内容" }];

afterEach(() => {
  document.body.innerHTML = "";
});

async function settle() {
  await nextTick();
  await nextTick();
}

describe("YdSourcePanel — 首帧打开的焦点", () => {
  test("visible=false→true 会移入焦点（对照）", async () => {
    const w = mount(YdSourcePanel, {
      props: { visible: false, sources },
      attachTo: document.body,
    });
    await w.setProps({ visible: true });
    await settle();
    expect(document.activeElement).toBe(w.find(".yd-source-panel").element);
    w.unmount();
  });

  test("首帧 visible=true 也必须移入焦点", async () => {
    const w = mount(YdSourcePanel, {
      props: { visible: true, sources },
      attachTo: document.body,
    });
    await settle();
    expect(document.activeElement).toBe(w.find(".yd-source-panel").element);
    w.unmount();
  });

  test("首帧 visible=false 不移入焦点（对照）", async () => {
    const w = mount(YdSourcePanel, {
      props: { visible: false, sources },
      attachTo: document.body,
    });
    await settle();
    expect(document.activeElement).not.toBe(w.find(".yd-source-panel").element);
    w.unmount();
  });
});

describe("YdCopilot — 首帧打开的事件与焦点", () => {
  const panel = () => document.querySelector<HTMLElement>(".yd-copilot__drawer");

  test("modelValue=false→true 会 emit open 并移入焦点（对照）", async () => {
    const w = mount(YdCopilot, {
      props: { modelValue: false, showTrigger: false },
      attachTo: document.body,
      slots: { default: "<button class='x'>x</button>" },
    });
    await w.setProps({ modelValue: true });
    await settle();
    expect(w.emitted("open")).toHaveLength(1);
    expect(panel()?.contains(document.activeElement)).toBe(true);
    w.unmount();
  });

  test("首帧 modelValue=true 也要 emit open 并移入焦点", async () => {
    const w = mount(YdCopilot, {
      props: { modelValue: true, showTrigger: false },
      attachTo: document.body,
      slots: { default: "<button class='x'>x</button>" },
    });
    await settle();
    expect(w.emitted("open")).toHaveLength(1);
    expect(panel()?.contains(document.activeElement)).toBe(true);
    w.unmount();
  });

  test("首帧 modelValue=false 不 emit open / close（对照）", async () => {
    const w = mount(YdCopilot, {
      props: { modelValue: false, showTrigger: false },
      attachTo: document.body,
    });
    await settle();
    expect(w.emitted("open")).toBeUndefined();
    // `immediate` 不能把「本来就没开」误报成一次关闭
    expect(w.emitted("close")).toBeUndefined();
    w.unmount();
  });

  test("首帧打开后关闭仍会 emit close（配对）", async () => {
    const w = mount(YdCopilot, {
      props: { modelValue: true, showTrigger: false },
      attachTo: document.body,
      slots: { default: "<button class='x'>x</button>" },
    });
    await settle();
    await w.setProps({ modelValue: false });
    await settle();
    expect(w.emitted("open")).toHaveLength(1);
    expect(w.emitted("close")).toHaveLength(1);
    w.unmount();
  });
});
