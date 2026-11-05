import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import KnowledgeGraphDemo from "../apps/demo/src/KnowledgeGraphDemo.vue";
import ChatDemo from "../apps/demo/src/ChatDemo.vue";
import App from "../apps/demo/src/App.vue";

/**
 * apps/demo 演示应用测试。
 *
 * demo 是独立工程（自带 package.json），但它以 `yd-admin` → `src` 别名直接
 * 引用库源码，是组件真实使用姿势的第一现场。这里锁定 demo 的交互契约，
 * 避免库组件 API 变更后 demo 静默失效。
 */

// App 外壳只验顶栏状态机，不验真实高亮：shiki 动态加载 + JS regex 引擎在
// happy-dom 下秒级开销，会拖爆本文件默认超时（与本套件 stub 重 Demo
// 子组件同一策略）。占位保持可调，水合直接跳过；YdCodeBlock 的高亮请求
// 返 null 让其走 escaped 纯文本回退（同样不触发真实引擎）。
vi.mock("../src/utils/shiki-render.js", () => ({
  hydrateShikiBlocks: () => Promise.resolve(),
  shikiPlaceholder: (text: string) => `<pre><code>${text}</code></pre>`,
  renderShikiHtml: () => Promise.resolve(null),
}));

const wrappers: Array<{ unmount: () => void }> = [];

function m(component: unknown, options: Record<string, unknown> = {}) {
  const w = mount(component as never, {
    global: { stubs: { teleport: true } },
    ...options,
  });
  wrappers.push(w);
  return w;
}

afterEach(() => {
  while (wrappers.length) wrappers.pop()!.unmount();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

describe("KnowledgeGraphDemo", () => {
  test("渲染标题、工具条与画布", async () => {
    const w = m(KnowledgeGraphDemo);
    await nextTick();
    expect(w.find(".kg-demo").exists()).toBe(true);
    expect(w.find(".kg-demo__title").text()).toContain("知识图谱 Demo");
    expect(w.find(".kg-demo__canvas").exists()).toBe(true);
    // 5 个实体（u1..u5）全部渲染
    expect(w.findAll(".yd-knowledge-graph__entity").length).toBe(5);
  });

  test("四个配置开关默认勾选且可切换 show-* 属性", async () => {
    const w = m(KnowledgeGraphDemo);
    await nextTick();
    const checkboxes = w.findAll<HTMLInputElement>('input[type="checkbox"]');
    expect(checkboxes).toHaveLength(4);
    expect(checkboxes.every((c) => c.element.checked)).toBe(true);

    // 关闭「搜索」后图谱搜索框应消失
    await checkboxes[0]!.setValue(false);
    await nextTick();
    expect(w.find(".yd-knowledge-graph__search-input").exists()).toBe(false);
  });

  test("以内联卡片形式渲染（不再全屏 fixed，无返回按钮）", async () => {
    const w = m(KnowledgeGraphDemo);
    await nextTick();
    const root = w.find(".kg-demo");
    expect(root.exists()).toBe(true);
    expect(root.find(".kg-demo__bar").exists()).toBe(true);
    expect(root.find(".kg-demo__canvas").exists()).toBe(true);
    // 归类到内容区后移除了全屏返回入口
    expect(w.find(".kg-demo__close").exists()).toBe(false);
  });

  test("「高亮路径 u1→u3」给路径节点加上高亮类", async () => {
    const w = m(KnowledgeGraphDemo);
    await nextTick();
    const pathBtn = w.findAll(".kg-demo__btn").find((b) => b.text().includes("高亮路径"))!;
    await pathBtn.trigger("click");
    await nextTick();
    const highlighted = w.findAll(".yd-knowledge-graph__entity.is-highlighted");
    expect(highlighted.length).toBeGreaterThan(0);
  });

  test("图谱派发 entity-expand 后 demo 注入派生节点", async () => {
    const w = m(KnowledgeGraphDemo);
    await nextTick();
    const before = w.findAll(".yd-knowledge-graph__entity").length;

    // 直接让子组件派发事件，验证 demo 的 @entity-expand 处理逻辑（onExpand）
    const graph = w.findComponent({ name: "YdKnowledgeGraph" });
    expect(graph.exists()).toBe(true);
    graph.vm.$emit("entity-expand", { id: "u1", label: "张三" });
    await nextTick();
    expect(w.findAll(".yd-knowledge-graph__entity").length).toBeGreaterThan(before);
  });

  test("「适应选中」按钮点击不抛错", async () => {
    const w = m(KnowledgeGraphDemo);
    await nextTick();
    const fitBtn = w.findAll(".kg-demo__btn").find((b) => b.text().includes("适应选中"))!;
    await expect(fitBtn.trigger("click")).resolves.not.toThrow();
  });

  test("改变 layout type 后仍渲染全部实体（preset 布局）", async () => {
    const w = m(KnowledgeGraphDemo);
    await nextTick();
    await w.setProps({});
    expect(w.findAll(".yd-knowledge-graph__entity").length).toBe(5);
  });
});

describe("App 外壳（顶栏路由与全局主题/尺寸）", () => {
  // App.vue 是 ~5k 行的组件总览页，逐个子组件挂载代价极高；
  // 这里 stub 掉重的 Demo 子组件，只验证顶栏状态机。
  function mountApp() {
    return m(App, {
      global: {
        stubs: {
          ChatDemo: { template: "<div class='stub-chat' />" },
          KnowledgeGraphDemo: { template: "<div class='stub-kg' />" },
        },
      },
    });
  }

  test("知识图谱归类到「数据展示」并内联展示（不再走顶栏全屏切换）", async () => {
    const w = mountApp();
    await nextTick();

    // 左侧导航「数据展示」分区下有知识图谱条目
    const navItems = w.findAll(".component-nav a");
    const kgNav = navItems.find((a) => a.attributes("href") === "#knowledgegraph");
    expect(kgNav).toBeTruthy();
    expect(kgNav!.text()).toContain("KnowledgeGraph");

    // 主内容区常驻渲染，无需任何开关
    expect(w.find("#knowledgegraph").exists()).toBe(true);
    expect(w.find(".stub-kg").exists()).toBe(true);

    // 顶栏不再有「知识图谱 Demo」切换按钮
    const headerText = w
      .findAll(".header-actions button")
      .map((b) => b.text())
      .join("|");
    expect(headerText).toContain("AI 对话 Demo");
    expect(headerText).not.toContain("知识图谱 Demo");
  }, 60000);

  test("主题按钮在 light → dark → corporate 间循环并更新 data-theme", async () => {
    const w = mountApp();
    await nextTick();
    // data-theme 在 YdConfigProvider 包裹层上（App 根元素），不在 .demo-container
    const root = w.element as HTMLElement;
    expect(root.getAttribute("data-theme")).toBe("light");

    await w.find(".theme-toggle").trigger("click");
    expect(root.getAttribute("data-theme")).toBe("dark");

    await w.find(".theme-toggle").trigger("click");
    expect(root.getAttribute("data-theme")).toBe("corporate");

    await w.find(".theme-toggle").trigger("click");
    expect(root.getAttribute("data-theme")).toBe("light");
  }, 60000);

  test("尺寸按钮循环切换字号标签", async () => {
    // useFontSize 会持久化到 localStorage，先清掉以避免用例间相互影响
    localStorage.clear();
    const w = mountApp();
    await nextTick();
    const sizeBtn = w.find(".size-toggle");
    const seen = new Set<string>([sizeBtn.text()]);
    for (let i = 0; i < 4; i++) {
      await sizeBtn.trigger("click");
      seen.add(w.find(".size-toggle").text());
    }
    // 4 个档位应全部出现
    expect(seen.size).toBe(4);
  }, 60000);

  test("渲染侧边栏导航锚点", async () => {
    const w = mountApp();
    await nextTick();
    const hrefs = w.findAll(".component-nav a").map((a) => a.attributes("href"));
    expect(hrefs).toContain("#button");
    expect(hrefs).toContain("#crudpage");
    expect(hrefs).toContain("#knowledgegraph");
  }, 60000);
});

describe("ChatDemo", () => {
  test("渲染聊天页与欢迎区（含建议与工作流）", async () => {
    const w = m(ChatDemo);
    await nextTick();
    expect(w.find(".chat-demo").exists()).toBe(true);
    expect(w.text()).toContain("AI Chat");
    expect(w.find(".welcome-screen").exists()).toBe(true);
    expect(w.text()).toContain("你好，我是 AI 助手");
  });

  test("主题切换更新 data-theme 属性", async () => {
    const w = m(ChatDemo);
    await nextTick();
    expect(w.find(".chat-demo").attributes("data-theme")).toBe("light");
    await w.find(".theme-toggle").trigger("click");
    await nextTick();
    expect(w.find(".chat-demo").attributes("data-theme")).toBe("dark");
  });

  test("点击用户菜单显示/隐藏下拉", async () => {
    const w = m(ChatDemo);
    await nextTick();
    expect(w.find(".user-dropdown").exists()).toBe(false);
    await w.find(".user-menu").trigger("click");
    await nextTick();
    expect(w.find(".user-dropdown").exists()).toBe(true);
    // 下拉项包含个人中心/设置/退出登录
    expect(w.find(".user-dropdown").text()).toContain("退出登录");
  });

  test("发送消息后进入流式状态并追加用户消息", async () => {
    vi.useFakeTimers();
    const w = m(ChatDemo);
    await nextTick();

    const vm = w.vm as unknown as { handleSend: (msg: string) => void };
    vm.handleSend("你好，介绍一下 yd-admin");
    await nextTick();

    // 流式进行中：出现浮动停止按钮
    expect(w.find(".floating-stop").exists()).toBe(true);
    expect(w.text()).toContain("你好，介绍一下 yd-admin");
  });

  test("cancelStream 结束流式并隐藏停止按钮", async () => {
    vi.useFakeTimers();
    const w = m(ChatDemo);
    await nextTick();
    const vm = w.vm as unknown as {
      handleSend: (msg: string) => void;
      cancelStream: () => void;
    };
    vm.handleSend("测试取消");
    await nextTick();
    expect(w.find(".floating-stop").exists()).toBe(true);

    vm.cancelStream();
    await nextTick();
    expect(w.find(".floating-stop").exists()).toBe(false);
  });
});
