/**
 * YdDrawer 测试（T2.1 盲区第三批：此前仅 2 处顺带引用）
 * 开合与事件、遮罩/Esc 关闭、placement 几何、footer 按钮区、loading。
 * 关闭后的 DOM 移除依赖 Transition leave（happy-dom 不可判定），关闭断言只看事件。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { ref } from "vue";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import YdDrawer from "../src/components/feedback/drawer/drawer.vue";
import { YD_CONFIG_KEY } from "../src/constants/injection-keys";

describe("YdDrawer", () => {
  test("modelValue=false 隐藏；true 渲染 role=dialog、标题与 aria-modal", async () => {
    const w = mount(YdDrawer, { props: { modelValue: false, title: "详情", teleport: false } });
    expect(w.find(".yd-drawer__overlay").exists()).toBe(false);
    await w.setProps({ modelValue: true });
    const overlay = w.find(".yd-drawer__overlay");
    expect(overlay.exists()).toBe(true);
    expect(overlay.attributes("role")).toBe("dialog");
    expect(overlay.attributes("aria-modal")).toBe("true");
    expect(overlay.attributes("aria-label")).toBe("详情");
    expect(w.find(".yd-drawer__title").text()).toBe("详情");
  });

  test("placement 决定类名；width 决定宽度（垂直 placement 时为高度）", async () => {
    const w = mount(YdDrawer, {
      props: { modelValue: true, placement: "left", width: 320, teleport: false },
    });
    expect(w.find(".yd-drawer").classes()).toContain("yd-drawer--left");
    expect(w.find(".yd-drawer").attributes("style")).toContain("width: 320px");
    await w.setProps({ placement: "top" });
    expect(w.find(".yd-drawer").attributes("style")).toContain("height: 320px");
  });

  test("closable 关闭按钮：emit update:modelValue(false) 与 close", async () => {
    const w = mount(YdDrawer, { props: { modelValue: true, title: "T", teleport: false } });
    await w.find(".yd-drawer__close").trigger("click");
    expect(w.emitted("update:modelValue")!.at(-1)).toEqual([false]);
    expect(w.emitted("close")).toHaveLength(1);
  });

  test("maskClosable：点击遮罩自身可关；false 时点击不关", async () => {
    const w1 = mount(YdDrawer, { props: { modelValue: true, teleport: false } });
    await w1.find(".yd-drawer__overlay").trigger("click");
    expect(w1.emitted("update:modelValue")!.at(-1)).toEqual([false]);
    w1.unmount();

    const w2 = mount(YdDrawer, {
      props: { modelValue: true, maskClosable: false, teleport: false },
    });
    await w2.find(".yd-drawer__overlay").trigger("click");
    expect(w2.emitted("update:modelValue")).toBeUndefined();
  });

  test("Escape 键关闭（document 级：焦点在 body 也生效）", async () => {
    const w = mount(YdDrawer, { props: { modelValue: true, teleport: false } });
    // happy-dom 不触发 Transition after-enter，而 document 级监听由 onAfterEnter
    // 注册 —— 手动补一次（等价于真实浏览器里动画结束后的状态）
    const internals = w.vm.$ as unknown as {
      setupState: { onAfterEnter?: () => void };
    };
    internals.setupState.onAfterEnter?.();
    // Esc 由 use-overlay 的 trapFocus 在 document 上监听（浮层元素级监听已移除，
    // 焦点落在 body 时元素级收不到 —— 那正是本修复针对的缺陷）
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(w.emitted("update:modelValue")!.at(-1)).toEqual([false]);
    expect(w.emitted("close")).toHaveLength(1);
    w.unmount();
  });

  test("showFooter 默认按钮：取消发 cancel 并关闭，确认只发 confirm 不关闭", async () => {
    const w = mount(YdDrawer, {
      props: { modelValue: true, showFooter: true, teleport: false },
    });
    const buttons = w.findAll("button").filter((b) => b.text() !== "");
    // footer 两个按钮：cancel 在前，confirm 在后（closable 的关闭按钮是图标按钮）
    const cancelBtn = buttons.find((b) => b.classes().some((c) => c.includes("button")));
    void cancelBtn;
    const all = w.findAll(".yd-drawer__footer button");
    expect(all).toHaveLength(2);
    await all[1]!.trigger("click");
    expect(w.emitted("confirm")).toHaveLength(1);
    expect(w.emitted("update:modelValue")).toBeUndefined(); // 确认不自动关闭

    await all[0]!.trigger("click");
    expect(w.emitted("cancel")).toHaveLength(1);
    expect(w.emitted("update:modelValue")!.at(-1)).toEqual([false]);
  });

  test("loading 时 body 出现加载遮罩", async () => {
    const w = mount(YdDrawer, { props: { modelValue: true, loading: true, teleport: false } });
    expect(w.find(".yd-drawer__body--loading").exists()).toBe(true);
    expect(w.find(".yd-drawer__loading").exists()).toBe(true);
  });

  test("footer 插槽覆盖默认按钮区", () => {
    const w = mount(YdDrawer, {
      props: { modelValue: true, showFooter: true, teleport: false },
      slots: { footer: "<button class='my-footer-btn'>自定义</button>" },
    });
    expect(w.find(".my-footer-btn").exists()).toBe(true);
    expect(w.findAll(".yd-drawer__footer button")).toHaveLength(1); // 只有插槽那一个
  });
});

describe("YdDrawer — textDirection 方位镜像", () => {
  test("LTR：placement=right 渲染 --right 类", () => {
    const w = mount(YdDrawer, { props: { modelValue: true, teleport: false, placement: "right" } });
    expect(w.find(".yd-drawer").classes()).toContain("yd-drawer--right");
    w.unmount();
  });

  test("RTL：placement=right 镜像成 --left 类（用户意图是「结束侧」）", () => {
    // 删掉 drawer.vue 里的 mirrorSide 接线这条就红。
    const w = mount(YdDrawer, {
      props: { modelValue: true, teleport: false, placement: "right" },
      global: {
        provide: {
          [YD_CONFIG_KEY as symbol]: {
            theme: ref("light"),
            locale: ref("zh-CN"),
            size: ref("medium"),
            zIndex: ref(1000),
            textDirection: ref("rtl"),
          },
        },
      },
    });
    expect(w.find(".yd-drawer").classes()).toContain("yd-drawer--left");
    w.unmount();
  });

  test("RTL：placement=left 镜像成 --right 类", () => {
    const w = mount(YdDrawer, {
      props: { modelValue: true, teleport: false, placement: "left" },
      global: {
        provide: {
          [YD_CONFIG_KEY as symbol]: {
            theme: ref("light"),
            locale: ref("zh-CN"),
            size: ref("medium"),
            zIndex: ref(1000),
            textDirection: ref("rtl"),
          },
        },
      },
    });
    expect(w.find(".yd-drawer").classes()).toContain("yd-drawer--right");
    w.unmount();
  });

  test("RTL：top / bottom 不受影响", () => {
    const w = mount(YdDrawer, {
      props: { modelValue: true, teleport: false, placement: "top" },
      global: {
        provide: {
          [YD_CONFIG_KEY as symbol]: {
            theme: ref("light"),
            locale: ref("zh-CN"),
            size: ref("medium"),
            zIndex: ref(1000),
            textDirection: ref("rtl"),
          },
        },
      },
    });
    expect(w.find(".yd-drawer").classes()).toContain("yd-drawer--top");
    w.unmount();
  });
});

describe("YdDrawer — 过渡名与样式对齐（第一百九十轮）", () => {
  // `name="yd-fade"` 曾指向全库不存在的规则，loading 遮罩因此瞬间出现/消失，
  // 且 Vue 不报任何错。判据落在「模板里用到的每个过渡名都在 drawer.css 有规则」。
  const readSource = () => {
    const dir = resolve(import.meta.dirname, "..", "src", "components", "feedback", "drawer");
    return {
      vue: readFileSync(resolve(dir, "drawer.vue"), "utf-8"),
      css: readFileSync(resolve(dir, "drawer.css"), "utf-8"),
    };
  };

  test("模板中每个 Transition name 都有对应的 enter-active 规则", () => {
    const { vue, css } = readSource();
    const names = [...vue.matchAll(/<Transition[^>]*\bname="([^"]+)"/g)].map((m) => m[1]!);
    expect(names.length).toBeGreaterThanOrEqual(2);
    for (const name of names) {
      expect(css).toContain(`.${name}-enter-active`);
    }
  });

  test("loading 遮罩的过渡名与外层一致（同一文件内不得有两种过渡名）", () => {
    const { vue } = readSource();
    const names = new Set([...vue.matchAll(/<Transition[^>]*\bname="([^"]+)"/g)].map((m) => m[1]!));
    expect([...names]).toEqual(["yd-drawer-fade"]);
  });
});
