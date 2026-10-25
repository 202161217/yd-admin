/**
 * YdAnchor 测试（T2.1 第二批：此前仅 1 处顺带引用）
 * 渲染层级、点击激活与 change 事件、不安全 fragment 拦截、
 * IntersectionObserver 驱动的滚动联动（stub 捕获回调手动触发）。
 */
import { describe, expect, test, vi, afterEach } from "vite-plus/test";
import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import YdAnchor from "../src/components/navigation/anchor/anchor.vue";

const items = [
  {
    title: "快速上手",
    href: "#intro",
    children: [{ title: "安装", href: "#install" }],
  },
  { title: "进阶", href: "#usage" },
];

/** IntersectionObserver 捕获桩：收集实例以便手动触发回调 */
class IOStub {
  static instances: IOStub[] = [];
  callback: IntersectionObserverCallback;
  options: unknown;
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  constructor(cb: IntersectionObserverCallback, options?: unknown) {
    this.callback = cb;
    this.options = options;
    IOStub.instances.push(this);
  }
}

function mountWithTargets() {
  for (const id of ["intro", "install", "usage"]) {
    const el = document.createElement("div");
    el.id = id;
    document.body.appendChild(el);
  }
  const w = mount(YdAnchor, { props: { items }, attachTo: document.body });
  return w;
}

function cleanupTargets() {
  for (const id of ["intro", "install", "usage"]) {
    document.getElementById(id)?.remove();
  }
}

afterEach(() => {
  IOStub.instances = [];
  vi.unstubAllGlobals();
  cleanupTargets();
});

describe("YdAnchor", () => {
  test("渲染层级链接（父级 + 子级）", () => {
    const w = mount(YdAnchor, { props: { items } });
    const links = w.findAll("a");
    expect(links).toHaveLength(3);
    expect(links.map((l) => l.text())).toEqual(["快速上手", "安装", "进阶"]);
    w.unmount();
  });

  test("点击链接：激活态迁移并 emit change（含子级）", async () => {
    const w = mountWithTargets();
    const child = w.findAll("a").find((a) => a.text() === "安装")!;
    await child.trigger("click");
    expect(w.emitted("change")![0]).toEqual(["#install"]);
    expect(child.classes()).toContain("yd-anchor__child--active");
    expect(
      w
        .findAll("a")
        .find((a) => a.text() === "快速上手")!
        .classes(),
    ).not.toContain("yd-anchor__title--active");
    w.unmount();
  });

  test("非 # 开头的 href：change 照发，但不做 DOM 查询滚动", async () => {
    const w = mount(YdAnchor, {
      props: { items: [{ title: "外链", href: "https://example.com" }] },
    });
    const spy = vi.spyOn(document, "getElementById");
    spy.mockClear(); // 挂载时 observer 建立本身会按 href 查询，只看点击路径
    await w.find("a").trigger("click");
    expect(w.emitted("change")![0]).toEqual(["https://example.com"]);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    w.unmount();
  });

  test("不安全 fragment 字符被点击路径拦截（不查询、不滚动，change 照发）", async () => {
    const w = mount(YdAnchor, {
      props: { items: [{ title: "注入尝试", href: "#a b" }] },
    });
    const spy = vi.spyOn(document, "getElementById");
    spy.mockClear(); // 挂载期 setupObserver 对 href 无校验（查询返回 null 无副作用），
    // 本用例钉的是 handleClick 的正则拦截
    await w.find("a").trigger("click");
    expect(spy).not.toHaveBeenCalled();
    expect(w.emitted("change")![0]).toEqual(["#a b"]);
    spy.mockRestore();
    w.unmount();
  });

  test("IntersectionObserver 回调驱动激活态（滚动联动）", async () => {
    vi.stubGlobal("IntersectionObserver", IOStub as unknown as typeof IntersectionObserver);
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;

    const w = mountWithTargets();
    expect(IOStub.instances).toHaveLength(1);
    const io = IOStub.instances[0]!;
    // 观察目标存在（intro / install / usage 三个 id 可查询）
    expect(io.observe).toHaveBeenCalledTimes(3);

    // usage 进入视口 → 激活迁移到 #usage 并 emit change
    io.callback(
      [
        {
          target: document.getElementById("usage")!,
          isIntersecting: true,
          intersectionRatio: 0.5,
        },
      ] as never,
      io as never,
    );
    await nextTick();
    expect(w.emitted("change")!.at(-1)).toEqual(["#usage"]);
    expect(
      w
        .findAll("a")
        .find((a) => a.text() === "进阶")!
        .classes(),
    ).toContain("yd-anchor__title--active");

    // usage 离开且 intro 进入 → 激活切换到 #intro（
    // 组件语义：全部离开视口时激活态粘滞保持，直到有新的目标进入）
    io.callback(
      [
        {
          target: document.getElementById("usage")!,
          isIntersecting: false,
          intersectionRatio: 0,
        },
        {
          target: document.getElementById("intro")!,
          isIntersecting: true,
          intersectionRatio: 0.8,
        },
      ] as never,
      io as never,
    );
    await nextTick();
    expect(w.emitted("change")!.at(-1)).toEqual(["#intro"]);
    expect(
      w
        .findAll("a")
        .find((a) => a.text() === "进阶")!
        .classes(),
    ).not.toContain("yd-anchor__title--active");
    expect(
      w
        .findAll("a")
        .find((a) => a.text() === "快速上手")!
        .classes(),
    ).toContain("yd-anchor__title--active");
    w.unmount();
  });
});
