/**
 * `<html dir>` 是**全局唯一属性**，而每个 `YdConfigProvider` 实例各持一份
 * `originalHtmlDir` 快照 —— 多实例顺序卸载时互相覆盖，页面被永久污染。
 *
 * 真实场景：微前端分区各包一层 Provider、嵌套布局（外壳 LTR + 内容区 RTL）、
 * 或同一页面先后挂载两个 Provider（弹层里再包一层）。卸载顺序与挂载顺序相反，
 * 后挂的先卸，它把自己记录的「原值」（其实是上一个 Provider 写入的值）写回，
 * 于是 `<html dir="rtl">` 永远留在页面上，而所有 Provider 都以为已还原。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdConfigProvider from "../src/components/config-provider/config-provider.vue";
import { resetHtmlDirection } from "../src/composables/use-html-direction";

function htmlDir(): string | null {
  return document.documentElement.getAttribute("dir");
}

afterEach(() => {
  document.documentElement.removeAttribute("dir");
  resetHtmlDirection();
});

describe("YdConfigProvider — html[dir] 多实例不互相污染", () => {
  test("单实例 rtl → 卸载后还原为原值", async () => {
    document.documentElement.setAttribute("dir", "ltr");
    const w = mount(YdConfigProvider, { props: { textDirection: "rtl" } });
    await nextTick();
    expect(htmlDir()).toBe("rtl");

    w.unmount();
    await nextTick();
    expect(htmlDir()).toBe("ltr");
  });

  test("单实例无原值 → 卸载后移除属性", async () => {
    const w = mount(YdConfigProvider, { props: { textDirection: "rtl" } });
    await nextTick();
    expect(htmlDir()).toBe("rtl");

    w.unmount();
    await nextTick();
    expect(htmlDir()).toBeNull();
  });

  /**
   * 外层 RTL + 内层 LTR，按**卸载顺序反转**（后挂的先卸，Vue 真实行为）。
   * 内层卸载后 `<html dir>` 必须回到外层要求的 rtl —— 而不是内层看到的 null。
   *
   * 注：`textDirection: "ltr"` 的语义是「无方向」，实现上移除属性（让样式表的
   * 默认 LTR 生效）而非写成 `dir="ltr"`，因此断言用 `null` 表示。
   */
  test("嵌套 RTL/LTR：内层卸载后回到外层方向", async () => {
    document.documentElement.setAttribute("dir", "ltr");
    const outer = mount(YdConfigProvider, {
      props: { textDirection: "rtl" },
      slots: { default: () => null },
    });
    await nextTick();
    expect(htmlDir()).toBe("rtl");

    const inner = mount(YdConfigProvider, { props: { textDirection: "ltr" } });
    await nextTick();
    // 内层 ltr = 移除属性
    expect(htmlDir()).toBeNull();

    inner.unmount();
    await nextTick();
    // 关键断言：必须回到外层的 rtl，不能停在内层留下的 null
    expect(htmlDir()).toBe("rtl");

    outer.unmount();
    await nextTick();
    // 栈空后还原首个实例挂载前的原值
    expect(htmlDir()).toBe("ltr");
  });

  /**
   * 两个同级 RTL Provider 顺序卸载：最后一个卸载后才还原。
   * 前者卸载时若直接把「原值」写回，后者仍在要求 rtl，页面就提前变回 ltr
   * —— 表现为「关掉一个弹窗，整站方向突然变了」。
   */
  test("两个 RTL Provider：先卸载者不得提前还原", async () => {
    document.documentElement.setAttribute("dir", "ltr");
    const first = mount(YdConfigProvider, { props: { textDirection: "rtl" } });
    await nextTick();
    expect(htmlDir()).toBe("rtl");

    const second = mount(YdConfigProvider, { props: { textDirection: "rtl" } });
    await nextTick();
    expect(htmlDir()).toBe("rtl");

    first.unmount();
    await nextTick();
    // 第二个仍在，必须保持 rtl
    expect(htmlDir()).toBe("rtl");

    second.unmount();
    await nextTick();
    expect(htmlDir()).toBe("ltr");
  });
});
