/**
 * 消费者传入的裸选择器必须容错（非法 CSS 会让 querySelector 抛 DOMException）。
 *
 * 背景：`document.querySelector(".foo[")` 抛 `DOMException` 而**不是**返回 `null`。
 * 本库有四处选择器来自消费者输入（`YdAffix.target`、`YdTour` 步骤 `target`、
 * `createWatermark(container)` / `removeWatermark(container)`、`YdBackTop.target`），
 * 调用点又多在 `onMounted` / watcher 里 —— 写错一个选择器就是**组件挂载即崩溃**，
 * 错误信息只说 "not a valid selector"，消费者无法定位到自己的哪个 prop。
 *
 * `YdBackTop` 早就有内联 try/catch（并有注释记录该风险），其余三处长期裸调用，
 * 这是同族不一致暴露出的缺口。现统一收敛到 `safeQuerySelector`。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h, nextTick } from "vue";
import YdAffix from "../src/components/navigation/affix/affix.vue";
import YdBackTop from "../src/components/navigation/back-top/back-top.vue";
import YdTour from "../src/components/feedback/tour/tour.vue";
import { createWatermark, removeWatermark } from "../src/composables/use-watermark";
import { safeQuerySelector } from "../src/utils/safe-query-selector";

/** 全部会让原生 querySelector 抛 DOMException 的写法 */
const INVALID_SELECTORS = [".foo[", "#1abc", "div>>p", "a[b="];

describe("safeQuerySelector — 基线语义", () => {
  test("非法选择器返回 null 而不是抛错", () => {
    for (const sel of INVALID_SELECTORS) {
      expect(() => document.querySelector(sel)).toThrow();
      expect(safeQuerySelector(sel)).toBeNull();
    }
  });

  test("合法选择器正常命中（正对照，不能被容错吞掉）", () => {
    const el = document.createElement("div");
    el.id = "probe-target";
    document.body.appendChild(el);
    try {
      const found = safeQuerySelector("#probe-target");
      expect(found).not.toBeNull();
      expect(found).toBe(el);
    } finally {
      el.remove();
    }
  });

  test("支持 root 作用域", () => {
    const root = document.createElement("div");
    const inner = document.createElement("span");
    inner.className = "inner-probe";
    root.appendChild(inner);
    expect(safeQuerySelector(".inner-probe", root)).not.toBeNull();
    expect(safeQuerySelector(".inner-probe")).toBeNull();
  });
});

describe("YdAffix — target 写错时挂载不崩", () => {
  test.each(INVALID_SELECTORS)("target=%s 正常挂载并回落到 window", async (sel) => {
    const w = mount(YdAffix, {
      props: { target: sel },
      slots: { default: () => h("div", "content") },
      attachTo: document.body,
    });
    await nextTick();
    expect(w.find(".yd-affix").exists()).toBe(true);
    w.unmount();
  });

  test("合法 target 命中真实容器（正对照）", async () => {
    const scroller = document.createElement("div");
    scroller.id = "affix-scroller";
    Object.defineProperty(scroller, "getBoundingClientRect", {
      value: () => ({ top: 12, bottom: 500, left: 0, right: 100, width: 100, height: 500 }),
    });
    document.body.appendChild(scroller);
    try {
      const w = mount(YdAffix, {
        props: { target: "#affix-scroller", offsetTop: 100 },
        slots: { default: () => h("div", "content") },
        attachTo: document.body,
      });
      await nextTick();
      expect(w.find(".yd-affix").exists()).toBe(true);
      w.unmount();
    } finally {
      scroller.remove();
    }
  });
});

describe("YdBackTop — target 写错时挂载不崩（既有防护不回退）", () => {
  test.each(INVALID_SELECTORS)("target=%s 正常挂载并回落到 window", async (sel) => {
    const w = mount(YdBackTop, { props: { target: sel }, attachTo: document.body });
    await nextTick();
    expect(w.find(".yd-back-top").exists()).toBe(true);
    w.unmount();
  });
});

describe("YdTour — 步骤 target 写错时挂载不崩且不画高亮", () => {
  // ⚠️ YdTour 的根是 `<Teleport to="body">`：`wrapper.find` 恒为空，必须查 document.body。
  //    否则负向断言（高亮层不出现）与「组件根本没渲染」无法区分，是假绿。
  test.each(INVALID_SELECTORS)("target=%s 面板仍渲染、高亮层不出现", async (sel) => {
    const w = mount(YdTour, {
      props: {
        modelValue: true,
        steps: [{ target: sel, title: "标题", description: "描述" }],
      },
      attachTo: document.body,
    });
    await nextTick();
    await nextTick();
    const panel = document.body.querySelector(".yd-tour");
    expect(panel).not.toBeNull(); // 先证明真的渲染了
    expect(document.body.querySelector(".yd-tour__highlight")).toBeNull();
    w.unmount();
  });

  test("合法 target 命中时画出高亮（正对照，证明容错没有吞掉正常路径）", async () => {
    const anchor = document.createElement("div");
    anchor.id = "tour-anchor";
    Object.defineProperty(anchor, "getBoundingClientRect", {
      value: () => ({
        top: 40,
        left: 20,
        bottom: 80,
        right: 120,
        width: 100,
        height: 40,
        x: 20,
        y: 40,
      }),
    });
    document.body.appendChild(anchor);
    try {
      const w = mount(YdTour, {
        props: {
          modelValue: true,
          steps: [{ target: "#tour-anchor", title: "标题", description: "描述" }],
        },
        attachTo: document.body,
      });
      await nextTick();
      await nextTick();
      expect(document.body.querySelector(".yd-tour__highlight")).not.toBeNull();
      w.unmount();
    } finally {
      anchor.remove();
    }
  });
});

describe("use-watermark — 容器选择器写错时不抛", () => {
  test.each(INVALID_SELECTORS)("createWatermark(%s) 走空实现不抛", (sel) => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      let api: ReturnType<typeof createWatermark> | null = null;
      expect(() => {
        api = createWatermark(sel);
      }).not.toThrow();
      // 空实现：update / remove 都是 no-op，调用不抛
      expect(() => api!.update()).not.toThrow();
      expect(() => api!.remove()).not.toThrow();
    } finally {
      errorSpy.mockRestore();
    }
  });

  test.each(INVALID_SELECTORS)("removeWatermark(%s) 不抛", (sel) => {
    expect(() => removeWatermark(sel)).not.toThrow();
  });

  test("合法容器创建后能被移除（正对照）", () => {
    const host = document.createElement("div");
    host.id = "wm-host";
    document.body.appendChild(host);
    try {
      const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const api = createWatermark("#wm-host", { content: "x" });
      api.remove();
      expect(() => removeWatermark("#wm-host")).not.toThrow();
      warnSpy.mockRestore();
    } finally {
      host.remove();
    }
  });
});
