/**
 * YdBreadcrumb 测试（T2.1 第二批：此前仅 1 处顺带引用）
 * 末项 current 语义、to 链接的 navigate 事件、分隔符 prop/插槽、无障碍标注。
 */
import { describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import YdBreadcrumb from "../src/components/navigation/breadcrumb/breadcrumb.vue";

const items = [
  { label: "首页", to: "/home" },
  { label: "设置", to: "/settings" },
  { label: "安全" },
];

describe("YdBreadcrumb", () => {
  test("渲染全部层级；末项为 aria-current 的 span，非末项为链接", () => {
    const w = mount(YdBreadcrumb, { props: { items } });
    const links = w.findAll("a");
    expect(links).toHaveLength(2); // 末项不是 <a>
    links[0]!.attributes("href") === "/home";
    const current = w.find(`[aria-current="page"]`);
    expect(current.exists()).toBe(true);
    expect(current.text()).toBe("安全");
    expect(current.element.tagName).toBe("SPAN");
  });

  test("无 to 的中间项渲染为 span 且点击不触发 navigate", async () => {
    const w = mount(YdBreadcrumb, {
      props: { items: [{ label: "首页" }, { label: "安全" }] },
    });
    expect(w.findAll("a")).toHaveLength(0);
    await w.find(".yd-breadcrumb__link").trigger("click");
    expect(w.emitted("navigate")).toBeUndefined();
  });

  test("点击 to 链接 emit navigate 且携带该项", async () => {
    const w = mount(YdBreadcrumb, { props: { items } });
    await w.findAll("a")[1]!.trigger("click");
    expect(w.emitted("navigate")![0]).toEqual([{ label: "设置", to: "/settings" }]);
  });

  test("separator prop 与 separator 插槽均可定制", () => {
    const w1 = mount(YdBreadcrumb, { props: { items, separator: ">" } });
    expect(w1.findAll(".yd-breadcrumb__separator")[0]!.text()).toBe(">");
    w1.unmount();
    const w2 = mount(YdBreadcrumb, {
      props: { items },
      slots: { separator: "<i>→</i>" },
    });
    expect(w2.find(".yd-breadcrumb__separator i").exists()).toBe(true);
  });

  test("nav 节点带本地化 aria-label", () => {
    const w = mount(YdBreadcrumb, { props: { items } });
    const label = w.find("nav").attributes("aria-label");
    expect(label).toBeTruthy();
    expect(label).not.toBe("breadcrumb.ariaLabel"); // 必须是解析后的文案而非 key
  });
});
