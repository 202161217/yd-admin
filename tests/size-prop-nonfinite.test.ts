/**
 * 尺寸 prop 的非有限值（第九十一轮）。
 *
 * 统一判据：Vue 渲染 style 走 `setAttribute("style", …)` 而不是 CSSOM 的
 * `style.width = …`，后者会**拒绝**非法值、前者原样写入 DOM 再被浏览器丢弃。
 * 于是 `NaN` / `Infinity` 拼出的 `"NaNpx"` 让整条声明静默消失，约束回到初始值
 * —— 组件照常渲染、不报错、`vue-tsc` 也放行（`number` 允许 `NaN`）。
 *
 * 断言一律落在 style 属性的**字面内容**上：happy-dom 不做布局，
 * `getComputedStyle` 对 `gap` / `line-height` 之类不可靠。
 */
import { describe, test, expect, beforeEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { h } from "vue";
import YdSpin from "../src/components/feedback/spin/spin.vue";
import YdBackTop from "../src/components/navigation/back-top/back-top.vue";
import YdSpace from "../src/components/layout/space/space.vue";
import YdDrawer from "../src/components/feedback/drawer/drawer.vue";
import YdLayoutFooter from "../src/components/layout/layout/layout-footer.vue";

const NON_FINITE = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

function styleOf(el: { attributes(name: string): string | undefined }): string {
  return el.attributes("style") ?? "";
}

describe("YdSpin — size / duration 归一", () => {
  test.each(NON_FINITE)("size=%s 回落 24px", (size) => {
    const w = mount(YdSpin, { props: { size } });
    const style = styleOf(w.find(".yd-spin__icon"));
    expect(style).toContain("width: 24px");
    expect(style).toContain("height: 24px");
    expect(style).not.toContain("NaN");
  });

  test.each(NON_FINITE)("duration=%s 回落 1.4s", (duration) => {
    const w = mount(YdSpin, { props: { duration } });
    const style = styleOf(w.find(".yd-spin__icon"));
    expect(style).toContain("--yd-spin-duration: 1.4s");
    expect(style).not.toContain("NaN");
  });

  test("正向对照：size=40 / duration=2 原样生效", () => {
    const w = mount(YdSpin, { props: { size: 40, duration: 2 } });
    const style = styleOf(w.find(".yd-spin__icon"));
    expect(style).toContain("width: 40px");
    expect(style).toContain("--yd-spin-duration: 2s");
  });

  test("svg 的 width/height 同样使用归一后的值", () => {
    const w = mount(YdSpin, { props: { size: Number.NaN } });
    const svg = w.find("svg");
    expect(svg.attributes("width")).toBe("24");
    expect(svg.attributes("height")).toBe("24");
  });

  test("size=0 与 duration=0 视为非法（不可见 / 静止的加载图标没有意义）", () => {
    const w = mount(YdSpin, { props: { size: 0, duration: 0 } });
    const style = styleOf(w.find(".yd-spin__icon"));
    expect(style).toContain("width: 24px");
    expect(style).toContain("--yd-spin-duration: 1.4s");
  });
});

describe("YdBackTop — bottom / right 归一", () => {
  test.each(NON_FINITE)("bottom=%s 回落 30px", (bottom) => {
    const w = mount(YdBackTop, { props: { bottom } });
    const style = styleOf(w.find(".yd-back-top"));
    expect(style).toContain("bottom: 30px");
    expect(style).not.toContain("NaN");
  });

  test.each(NON_FINITE)("right=%s 回落 30px", (right) => {
    const w = mount(YdBackTop, { props: { right } });
    const style = styleOf(w.find(".yd-back-top"));
    expect(style).toContain("right: 30px");
    expect(style).not.toContain("NaN");
  });

  test("正向对照：合法值原样生效", () => {
    const w = mount(YdBackTop, { props: { bottom: 80, right: 24 } });
    const style = styleOf(w.find(".yd-back-top"));
    expect(style).toContain("bottom: 80px");
    expect(style).toContain("right: 24px");
  });

  test("0 保留（贴边是合法配置）", () => {
    const w = mount(YdBackTop, { props: { bottom: 0, right: 0 } });
    const style = styleOf(w.find(".yd-back-top"));
    expect(style).toContain("bottom: 0px");
    expect(style).toContain("right: 0px");
  });
});

describe("YdSpace — size 归一", () => {
  test.each(NON_FINITE)("数字 size=%s 回落 medium token", (size) => {
    const w = mount(YdSpace, { props: { size } });
    expect(styleOf(w.find(".yd-space"))).toContain("gap: var(--yd-spacing-md)");
  });

  test.each(NON_FINITE)("数组形式的分量非有限 → 该分量回落 medium", (size) => {
    const w = mount(YdSpace, { props: { size: [size, 8] } });
    const style = styleOf(w.find(".yd-space"));
    // 顺序是 `${vertical} ${horizontal}`
    expect(style).toContain("gap: 8px var(--yd-spacing-md)");
    expect(style).not.toContain("NaN");
  });

  test("正向对照：数字 / 字符串 / 数组三种形态", () => {
    expect(styleOf(mount(YdSpace, { props: { size: 12 } }).find(".yd-space"))).toContain(
      "gap: 12px",
    );
    expect(styleOf(mount(YdSpace, { props: { size: "small" } }).find(".yd-space"))).toContain(
      "gap: var(--yd-spacing-sm)",
    );
    expect(styleOf(mount(YdSpace, { props: { size: [16, "8px"] } }).find(".yd-space"))).toContain(
      "gap: 8px 16px",
    );
  });

  test("size=0 保留（紧凑排列合法）", () => {
    expect(styleOf(mount(YdSpace, { props: { size: 0 } }).find(".yd-space"))).toContain("gap: 0px");
  });
});

describe("YdDrawer — width 归一", () => {
  test.each(NON_FINITE)("width=%s 回落 400px", (width) => {
    const w = mount(YdDrawer, { props: { modelValue: true, width, teleport: false } });
    const style = styleOf(w.find(".yd-drawer"));
    expect(style).toContain("width: 400px");
    expect(style).not.toContain("NaN");
  });

  test("竖直 placement 下作用于 height", () => {
    const w = mount(YdDrawer, {
      props: { modelValue: true, width: Number.NaN, placement: "top", teleport: false },
    });
    const style = styleOf(w.find(".yd-drawer"));
    expect(style).toContain("height: 400px");
  });

  test("正向对照：数字 / 字符串", () => {
    expect(
      styleOf(
        mount(YdDrawer, { props: { modelValue: true, width: 520, teleport: false } }).find(
          ".yd-drawer",
        ),
      ),
    ).toContain("width: 520px");
    expect(
      styleOf(
        mount(YdDrawer, { props: { modelValue: true, width: "60%", teleport: false } }).find(
          ".yd-drawer",
        ),
      ),
    ).toContain("width: 60%");
  });
});

describe("YdLayoutFooter — height 归一", () => {
  test.each(NON_FINITE)("height=%s 回落 60px（height 与 line-height 同步）", (height) => {
    const w = mount(YdLayoutFooter, { props: { height } });
    const style = styleOf(w.find(".yd-layout-footer"));
    expect(style).toContain("height: 60px");
    expect(style).toContain("line-height: 60px");
    expect(style).not.toContain("NaN");
  });

  test("正向对照：数字 / 字符串", () => {
    const num = styleOf(mount(YdLayoutFooter, { props: { height: 88 } }).find(".yd-layout-footer"));
    expect(num).toContain("height: 88px");
    expect(num).toContain("line-height: 88px");

    const str = styleOf(
      mount(YdLayoutFooter, { props: { height: "5rem" } }).find(".yd-layout-footer"),
    );
    expect(str).toContain("height: 5rem");
    expect(str).toContain("line-height: 5rem");
  });

  test("自定义 style 仍能覆盖 height", () => {
    const w = mount(YdLayoutFooter, {
      props: { height: Number.NaN, style: { height: "10px" } },
    });
    expect(styleOf(w.find(".yd-layout-footer"))).toContain("height: 10px");
  });
});

describe("YdContextMenu — x / y 归一", () => {
  const NON_FINITE = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

  // Teleport 到 body：每个用例前清空，否则 querySelector 会拿到上一个用例的节点
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  test.each(NON_FINITE)("x=%s 回落 0px", async (x) => {
    const { default: YdContextMenu } =
      await import("../src/components/feedback/context-menu/context-menu.vue");
    mount(YdContextMenu, { props: { x, y: 120, visible: true }, attachTo: document.body });
    const el = document.body.querySelector(".yd-context-menu")!;
    const style = el.getAttribute("style") ?? "";
    expect(style).toContain("left: 0px");
    expect(style).not.toContain("NaN");
  });

  test.each(NON_FINITE)("y=%s 回落 0px", async (y) => {
    const { default: YdContextMenu } =
      await import("../src/components/feedback/context-menu/context-menu.vue");
    mount(YdContextMenu, { props: { x: 60, y, visible: true }, attachTo: document.body });
    const el = document.body.querySelector(".yd-context-menu")!;
    const style = el.getAttribute("style") ?? "";
    expect(style).toContain("top: 0px");
    expect(style).not.toContain("NaN");
  });

  test("正向对照：合法坐标原样生效", async () => {
    const { default: YdContextMenu } =
      await import("../src/components/feedback/context-menu/context-menu.vue");
    mount(YdContextMenu, { props: { x: 120, y: 240, visible: true }, attachTo: document.body });
    const el = document.body.querySelector(".yd-context-menu")!;
    const style = el.getAttribute("style") ?? "";
    expect(style).toContain("left: 120px");
    expect(style).toContain("top: 240px");
  });
});

describe("YdLayout / YdLayoutHeader — 骨架尺寸归一", () => {
  test.each(NON_FINITE)("siderCollapsedWidth=%s 回落默认值", async (value) => {
    const { default: YdLayout } = await import("../src/components/layout/layout/layout.vue");
    const w = mount(YdLayout, { props: { siderCollapsedWidth: value } });
    const style = styleOf(w.find(".yd-layout"));
    expect(style).not.toContain("NaN");
    expect(style).toContain("--yd-layout-sidebar-width-collapsed: 48px");
  });

  test.each(NON_FINITE)("headerHeight=%s 回落默认值", async (value) => {
    const { default: YdLayoutHeader } =
      await import("../src/components/layout/layout/layout-header.vue");
    const w = mount(YdLayoutHeader, { props: { headerHeight: value } });
    const style = styleOf(w.find(".yd-layout-header"));
    expect(style).not.toContain("NaN");
    expect(style).toContain("--yd-layout-header-height: 56px");
  });

  test("正向对照：合法值原样生效", async () => {
    const { default: YdLayoutHeader } =
      await import("../src/components/layout/layout/layout-header.vue");
    const w = mount(YdLayoutHeader, { props: { headerHeight: 72 } });
    expect(styleOf(w.find(".yd-layout-header"))).toContain("--yd-layout-header-height: 72px");
  });
});
