/**
 * 观察器 API 缺失时的降级（第二百五十三轮）
 *
 * `IntersectionObserver` / `MutationObserver` 在旧浏览器、部分内嵌 WebView 与受限宿主里
 * 不存在，而两者的构造点都写在 `onMounted` 里 —— 裸构造会让**整棵组件树挂载失败**
 * （不是单个功能降级）。它们对宿主能力都只是**增强**：锚点列表本身可渲染可点击，
 * 水印本身可绘制，缺 API 时应当照常工作。
 *
 * ⚠️ happy-dom 三种观察器都提供，所以「组件挂不崩」这类断言在缺陷版上也是绿的 ——
 * 必须 `vi.stubGlobal(..., undefined)` 才走得到缺陷分支（与第八十七轮
 * `requestIdleCallback` 同一族、相反方向）。缺陷版下 `mount()` 会直接抛 TypeError，
 * 因此「不抛错」不需要额外断言：挂载本身就是判据。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick } from "vue";
import { mount } from "@vue/test-utils";
import YdAnchor from "../src/components/navigation/anchor/anchor.vue";
import YdWatermark from "../src/components/data-display/watermark/watermark.vue";

const ANCHOR_ITEMS = [
  {
    title: "快速上手",
    href: "#probe253-intro",
    children: [{ title: "安装", href: "#probe253-install" }],
  },
  { title: "进阶", href: "#probe253-usage" },
];
const TARGET_IDS = ["probe253-intro", "probe253-install", "probe253-usage"];

function addTargets() {
  for (const id of TARGET_IDS) {
    const el = document.createElement("div");
    el.id = id;
    document.body.appendChild(el);
  }
}

class IOStub {
  static instances: IOStub[] = [];
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  constructor(
    public callback: IntersectionObserverCallback,
    public options?: unknown,
  ) {
    IOStub.instances.push(this);
  }
}

class MOStub {
  static instances: MOStub[] = [];
  observe = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn(() => []);
  constructor(public callback: MutationCallback) {
    MOStub.instances.push(this);
  }
}

const originalScrollIntoView = Element.prototype.scrollIntoView;

afterEach(() => {
  vi.unstubAllGlobals();
  IOStub.instances = [];
  MOStub.instances = [];
  Element.prototype.scrollIntoView = originalScrollIntoView;
  document.body.innerHTML = "";
});

describe("YdAnchor：缺 IntersectionObserver 时降级", () => {
  test("仍渲染完整列表，点击照常跳转", async () => {
    addTargets();
    vi.stubGlobal("IntersectionObserver", undefined);
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;

    const w = mount(YdAnchor, {
      props: { items: ANCHOR_ITEMS },
      attachTo: document.body,
    });
    const links = w.findAll("a");
    expect(links.map((l) => l.text())).toEqual(["快速上手", "安装", "进阶"]);

    // 降级丢的只是滚动联动，点击路径必须完好
    await links[2]!.trigger("click");
    expect(w.emitted("change")!.at(-1)).toEqual(["#probe253-usage"]);
    expect(scrollIntoView).toHaveBeenCalled();
    expect(links[2]!.classes()).toContain("yd-anchor__title--active");
    w.unmount();
  });

  test("改 items 触发 deep watch 重跑 setupObserver，仍不抛错", async () => {
    addTargets();
    vi.stubGlobal("IntersectionObserver", undefined);

    const w = mount(YdAnchor, {
      props: { items: ANCHOR_ITEMS },
      attachTo: document.body,
    });
    await w.setProps({
      items: [...ANCHOR_ITEMS, { title: "常见问题", href: "#probe253-usage" }],
    });
    await nextTick();

    expect(w.findAll("a")).toHaveLength(4);
    w.unmount();
  });

  test("正向对照：API 存在时观察器照常建立并观察全部目标", () => {
    addTargets();
    vi.stubGlobal("IntersectionObserver", IOStub as unknown as typeof IntersectionObserver);

    const w = mount(YdAnchor, {
      props: { items: ANCHOR_ITEMS },
      attachTo: document.body,
    });
    expect(IOStub.instances).toHaveLength(1);
    expect(IOStub.instances[0]!.observe).toHaveBeenCalledTimes(3);
    w.unmount();
  });
});

describe("YdWatermark：缺 MutationObserver 时降级", () => {
  test("仍渲染容器与覆盖层", async () => {
    vi.stubGlobal("MutationObserver", undefined);

    const w = mount(YdWatermark, {
      props: { content: "probe253" },
      attachTo: document.body,
    });
    await nextTick();

    expect(w.find(".yd-watermark").exists()).toBe(true);
    expect(w.find(".yd-watermark__overlay").exists()).toBe(true);
    w.unmount();
  });

  test("卸载时 stopTamperGuard 面对 null 观察器不抛错", () => {
    vi.stubGlobal("MutationObserver", undefined);

    const w = mount(YdWatermark, {
      props: { content: "probe253" },
      attachTo: document.body,
    });
    w.unmount();
    expect(document.querySelectorAll(".yd-watermark").length).toBe(0);
  });

  test("正向对照：API 存在时防篡改观察器建立、观察容器并在卸载时断开", () => {
    vi.stubGlobal("MutationObserver", MOStub as unknown as typeof MutationObserver);

    const w = mount(YdWatermark, {
      props: { content: "probe253" },
      attachTo: document.body,
    });
    expect(MOStub.instances).toHaveLength(1);
    expect(MOStub.instances[0]!.observe).toHaveBeenCalledTimes(1);
    w.unmount();
    expect(MOStub.instances[0]!.disconnect).toHaveBeenCalled();
  });
});
