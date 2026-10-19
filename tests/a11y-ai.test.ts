/**
 * AI 组件无障碍（a11y）专项测试 — R20
 *
 * 这一轮补的是「读屏能正确理解界面」的契约，重点覆盖四类：
 * 1. 流式输出区的 live region（`role="log"` / `aria-live` / `aria-busy`）
 * 2. 纯装饰元素的隐藏（光标 / 头像 / 图标）
 * 3. 图标按钮与缩略图的可访问名
 * 4. 模态浮层的焦点圈闭与归还
 *
 * ⚠️ 焦点断言必须 `attachTo: document.body` —— jsdom 里 `focus()` 对**游离节点**
 * 不生效，而 `@vue/test-utils` 默认挂到游离节点上，不 attach 的话断言恒为假。
 * ⚠️ Teleport 到 body 的浮层在用例中途失败时会漏 `unmount()`，残留节点会污染
 * 后续用例 → 统一登记 + `afterEach` 兜底卸载。
 */
import { afterEach, describe, expect, test } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { ref } from "vue";
import YdStreamingText from "../src/components/base/streaming-text/streaming-text.vue";
import YdStreamingMarkdown from "../src/components/base/streaming-markdown/streaming-markdown.vue";
import YdChatBubble from "../src/components/base/chat-bubble/chat-bubble.vue";
import YdConversation from "../src/components/base/conversation/conversation.vue";
import YdAttachmentPreview from "../src/components/base/attachment-preview/attachment-preview.vue";
import YdArtifactsPanel from "../src/components/data-display/artifact/artifacts-panel.vue";
import YdInputNumber from "../src/components/base/input-number/input-number.vue";
import YdSelect from "../src/components/base/select/select.vue";
import YdGenerativeUi from "../src/components/base/generative-ui/generative-ui.vue";
import YdToolCall from "../src/components/base/tool-call/tool-call.vue";
import YdThoughtChain from "../src/components/base/thought-chain/thought-chain.vue";
import { useFocusTrap } from "../src/composables/use-focus-trap";
import type { ArtifactItem } from "../src/components/data-display/artifact/types";

// ── 统一登记挂载实例，避免 Teleport / 焦点残留污染后续用例 ────────────────
const mountedWrappers: { unmount: () => void }[] = [];

function mountAttached(
  component: Parameters<typeof mount>[0],
  options: Record<string, unknown> = {},
) {
  const wrapper = mount(component, { ...options, attachTo: document.body });
  mountedWrappers.push(wrapper);
  return wrapper;
}

afterEach(() => {
  for (const wrapper of mountedWrappers.splice(0)) wrapper.unmount();
  document.body.innerHTML = "";
  document.body.style.overflow = "";
});

// ── 1. 流式输出区 live region ────────────────────────────────────────────

describe("YdStreamingText — live region", () => {
  test("默认是 live region 且流式期为 aria-busy", () => {
    const wrapper = mount(YdStreamingText, { slots: { default: "hi" } });
    expect(wrapper.attributes("role")).toBe("log");
    expect(wrapper.attributes("aria-live")).toBe("polite");
    // streaming 默认 true → 辅助技术挂起播报
    expect(wrapper.attributes("aria-busy")).toBe("true");
  });

  test("streaming 翻假后 aria-busy 跟着翻假（播报在此刻整体触发一次）", async () => {
    const wrapper = mount(YdStreamingText, {
      props: { streaming: true },
      slots: { default: "hi" },
    });
    expect(wrapper.attributes("aria-busy")).toBe("true");
    await wrapper.setProps({ streaming: false });
    expect(wrapper.attributes("aria-busy")).toBe("false");
  });

  test("live='off' 时完全不挂 role / aria-live / aria-busy", () => {
    const wrapper = mount(YdStreamingText, {
      props: { live: "off" },
      slots: { default: "hi" },
    });
    expect(wrapper.attributes("role")).toBeUndefined();
    expect(wrapper.attributes("aria-live")).toBeUndefined();
    expect(wrapper.attributes("aria-busy")).toBeUndefined();
  });

  test("光标是纯装饰，必须 aria-hidden", () => {
    const wrapper = mount(YdStreamingText, { slots: { default: "hi" } });
    expect(wrapper.find(".yd-streaming-text__cursor").attributes("aria-hidden")).toBe("true");
  });
});

describe("YdStreamingMarkdown — live region", () => {
  test("默认是 live region 且流式期为 aria-busy", () => {
    const wrapper = mount(YdStreamingMarkdown, { props: { content: "hello" } });
    expect(wrapper.attributes("role")).toBe("log");
    expect(wrapper.attributes("aria-live")).toBe("polite");
    expect(wrapper.attributes("aria-busy")).toBe("true");
  });

  test("final 一真即算结束：即使 streaming 还是 true，aria-busy 也要翻假", () => {
    // 这是本组件最容易写错的点：只看 streaming 会让「已 final 但 streaming 未复位」的
    // 那一帧仍然显示 busy，辅助技术于是永远不播报
    const wrapper = mount(YdStreamingMarkdown, {
      props: { content: "hello", streaming: true, final: true },
    });
    expect(wrapper.attributes("aria-busy")).toBe("false");
  });

  test("streaming 与 final 都翻假后保持非 busy", async () => {
    const wrapper = mount(YdStreamingMarkdown, { props: { content: "hello", streaming: true } });
    expect(wrapper.attributes("aria-busy")).toBe("true");
    await wrapper.setProps({ streaming: false, final: true });
    expect(wrapper.attributes("aria-busy")).toBe("false");
  });

  test("live='off' 时完全不挂 role / aria-live / aria-busy", () => {
    const wrapper = mount(YdStreamingMarkdown, { props: { content: "hello", live: "off" } });
    expect(wrapper.attributes("role")).toBeUndefined();
    expect(wrapper.attributes("aria-live")).toBeUndefined();
    expect(wrapper.attributes("aria-busy")).toBeUndefined();
  });

  test("光标是纯装饰，必须 aria-hidden", () => {
    const wrapper = mount(YdStreamingMarkdown, { props: { content: "hello" } });
    expect(wrapper.find(".yd-streaming-markdown__cursor").attributes("aria-hidden")).toBe("true");
  });
});

describe("YdConversation — aria-busy 与 aria-live 的关系", () => {
  test("默认 polite 且非 busy", () => {
    const wrapper = mount(YdConversation, { slots: { default: "x" } });
    expect(wrapper.attributes("role")).toBe("log");
    expect(wrapper.attributes("aria-live")).toBe("polite");
    expect(wrapper.attributes("aria-busy")).toBeUndefined();
  });

  test("ariaBusy 为真时渲染 aria-busy='true'", () => {
    const wrapper = mount(YdConversation, { props: { ariaBusy: true } });
    expect(wrapper.attributes("aria-busy")).toBe("true");
  });

  test("ariaLive='off' 与 ariaBusy 互不干扰", () => {
    // 「流式中关掉 aria-live、结束时打开」是错的（切换取值不播报已有内容），
    // 正确做法是 live 保持 polite、用 aria-busy 控制播报时机
    const wrapper = mount(YdConversation, { props: { ariaLive: "off", ariaBusy: true } });
    expect(wrapper.attributes("aria-live")).toBe("off");
    expect(wrapper.attributes("aria-busy")).toBe("true");
  });
});

// ── 2. 消息关系语义 ─────────────────────────────────────────────────────

describe("YdChatBubble — 关系语义", () => {
  test("根节点是 article 而不是孤立的 listitem，并带可访问名", () => {
    const wrapper = mount(YdChatBubble, {
      props: { role: "assistant", name: "助手" },
      slots: { default: "hi" },
    });
    // 孤立的 listitem（无 role="list" 祖先）是无效 ARIA，辅助技术会直接忽略
    expect(wrapper.attributes("role")).toBe("article");
    expect(wrapper.attributes("aria-label")).toBe("助手");
  });

  test("未传 name 时用角色名兜底（assistant / user 各有默认文案）", () => {
    const assistant = mount(YdChatBubble, { props: { role: "assistant" } });
    const user = mount(YdChatBubble, { props: { role: "user" } });
    expect(assistant.attributes("aria-label")).toBeTruthy();
    expect(user.attributes("aria-label")).toBeTruthy();
    expect(assistant.attributes("aria-label")).not.toBe(user.attributes("aria-label"));
  });

  test("可访问名挂在根节点，不挂在无语义的 __bubble 上", () => {
    const wrapper = mount(YdChatBubble, { props: { name: "助手" } });
    // aria-label 挂在无 role 的 div 上会被忽略，等于没写
    expect(wrapper.find(".yd-chat-bubble__bubble").attributes("aria-label")).toBeUndefined();
  });

  test("头像是纯装饰，必须 aria-hidden", () => {
    const wrapper = mount(YdChatBubble, { props: { showAvatar: true } });
    expect(wrapper.find(".yd-chat-bubble__avatar").attributes("aria-hidden")).toBe("true");
  });
});

// ── 3. 可访问名 ─────────────────────────────────────────────────────────

describe("YdAttachmentPreview — 可访问名", () => {
  test("缩略图是键盘可达的预览入口", () => {
    const wrapper = mount(YdAttachmentPreview, {
      props: { name: "photo.png", url: "https://example.com/a.png" },
    });
    const image = wrapper.find(".yd-attachment-preview__image");
    // <img> 不能直接当按钮用，只能显式声明语义
    expect(image.attributes("role")).toBe("button");
    expect(image.attributes("tabindex")).toBe("0");
    expect(image.attributes("aria-label")).toContain("photo.png");
  });

  test("card 与 chip 的移除按钮都带文件名", () => {
    const card = mount(YdAttachmentPreview, { props: { name: "a.txt" } });
    expect(card.find(".yd-attachment-preview__remove-btn").attributes("aria-label")).toContain(
      "a.txt",
    );

    const chip = mount(YdAttachmentPreview, { props: { name: "b.txt", variant: "chip" } });
    expect(chip.find(".yd-attachment-preview__chip-remove").attributes("aria-label")).toContain(
      "b.txt",
    );
  });

  test("没有文件名时用不带占位符的通用文案，不出现「移除附件 附件」", () => {
    const wrapper = mount(YdAttachmentPreview, { props: { fileSize: 10 } });
    const label = wrapper.find(".yd-attachment-preview__remove-btn").attributes("aria-label");
    // 通用词被填进 {name} 占位符会念成「移除附件 附件」
    expect(label).toBe("移除附件");
  });
});

describe("YdAttachmentPreview — 预览浮层焦点管理", () => {
  test("浮层是 dialog + aria-modal 并带可访问名", async () => {
    const wrapper = mountAttached(YdAttachmentPreview, {
      props: { name: "photo.png", url: "https://example.com/a.png" },
    });
    await wrapper.find(".yd-attachment-preview__image").trigger("click");
    const modal = document.body.querySelector(".yd-attachment-preview__modal");
    expect(modal).not.toBeNull();
    expect(modal?.getAttribute("role")).toBe("dialog");
    expect(modal?.getAttribute("aria-modal")).toBe("true");
    expect(modal?.getAttribute("aria-label")).toContain("photo.png");
  });

  test("打开后焦点落到浮层内第一个可聚焦元素", async () => {
    const wrapper = mountAttached(YdAttachmentPreview, {
      props: { name: "photo.png", url: "https://example.com/a.png" },
    });
    await wrapper.find(".yd-attachment-preview__image").trigger("click");
    await new Promise((resolve) => setTimeout(resolve, 0));
    const close = document.body.querySelector(".yd-attachment-preview__modal-close");
    expect(document.activeElement).toBe(close);
  });

  test("Escape 关闭浮层并把焦点还给缩略图", async () => {
    const wrapper = mountAttached(YdAttachmentPreview, {
      props: { name: "photo.png", url: "https://example.com/a.png" },
    });
    const image = wrapper.find(".yd-attachment-preview__image");
    await image.trigger("click");
    await new Promise((resolve) => setTimeout(resolve, 0));

    const modal = document.body.querySelector(".yd-attachment-preview__modal") as HTMLElement;
    modal.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await wrapper.vm.$nextTick();

    expect(document.body.querySelector(".yd-attachment-preview__modal")).toBeNull();
    // 焦点掉回 body 的话键盘用户要重新走一遍整页
    expect(document.activeElement).toBe(image.element);
  });

  test("Tab 不会把焦点漏到浮层外（圈闭）", async () => {
    const wrapper = mountAttached(YdAttachmentPreview, {
      props: { name: "photo.png", url: "https://example.com/a.png" },
    });
    await wrapper.find(".yd-attachment-preview__image").trigger("click");
    await new Promise((resolve) => setTimeout(resolve, 0));

    const modal = document.body.querySelector(".yd-attachment-preview__modal") as HTMLElement;
    modal.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));

    expect(modal.contains(document.activeElement)).toBe(true);
  });
});

describe("YdArtifactsPanel — 工具栏与全屏浮层", () => {
  const sample: ArtifactItem[] = [
    { id: "a1", title: "App.vue", type: "code", language: "vue", content: "const a = 1;" },
  ];

  test("图标按钮都有可访问名", () => {
    const wrapper = mount(YdArtifactsPanel, { props: { artifacts: sample } });
    const buttons = wrapper.findAll(".yd-artifacts-panel__btn");
    expect(buttons.length).toBeGreaterThan(0);
    for (const button of buttons) {
      // 只有 title 时触屏 / 部分读屏拿不到名字
      expect(button.attributes("aria-label")).toBeTruthy();
    }
  });

  test("全屏浮层是 dialog + aria-modal，可访问名取当前产物标题", async () => {
    const wrapper = mountAttached(YdArtifactsPanel, { props: { artifacts: sample } });
    const buttons = wrapper.findAll(".yd-artifacts-panel__btn");
    await buttons[buttons.length - 1]!.trigger("click");
    await new Promise((resolve) => setTimeout(resolve, 0));

    const overlay = document.body.querySelector(".yd-artifacts-panel__fullscreen");
    expect(overlay).not.toBeNull();
    expect(overlay?.getAttribute("role")).toBe("dialog");
    expect(overlay?.getAttribute("aria-modal")).toBe("true");
    expect(overlay?.getAttribute("aria-label")).toBe("App.vue");
  });

  test("打开时锁 body 滚动，关闭后恢复", async () => {
    const wrapper = mountAttached(YdArtifactsPanel, { props: { artifacts: sample } });
    const buttons = wrapper.findAll(".yd-artifacts-panel__btn");
    await buttons[buttons.length - 1]!.trigger("click");
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.body.style.overflow).toBe("hidden");

    const close = document.body.querySelector(
      ".yd-artifacts-panel__fullscreen-bar .yd-artifacts-panel__btn",
    ) as HTMLElement;
    close.click();
    await wrapper.vm.$nextTick();
    expect(document.body.style.overflow).toBe("");
  });

  test("Escape 关闭全屏浮层", async () => {
    const wrapper = mountAttached(YdArtifactsPanel, { props: { artifacts: sample } });
    const buttons = wrapper.findAll(".yd-artifacts-panel__btn");
    await buttons[buttons.length - 1]!.trigger("click");
    await new Promise((resolve) => setTimeout(resolve, 0));

    const overlay = document.body.querySelector(".yd-artifacts-panel__fullscreen") as HTMLElement;
    overlay.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await wrapper.vm.$nextTick();

    expect(document.body.querySelector(".yd-artifacts-panel__fullscreen")).toBeNull();
  });
});

// ── 4. 表单控件的 ariaLabel 落到内层可聚焦元素 ──────────────────────────

describe("YdInputNumber — ariaLabel", () => {
  test("ariaLabel 落到内层 input", () => {
    const wrapper = mount(YdInputNumber, { props: { modelValue: 3, ariaLabel: "温度" } });
    expect(wrapper.find(".yd-input-number__input").attributes("aria-label")).toBe("温度");
  });

  test("未传 ariaLabel 时不挂 aria-label（而不是挂空串）", () => {
    const wrapper = mount(YdInputNumber, { props: { modelValue: 3 } });
    expect(wrapper.find(".yd-input-number__input").attributes("aria-label")).toBeUndefined();
  });

  test("加减按钮用本地化文案，不再是硬编码英文 Decrease / Increase", () => {
    const wrapper = mount(YdInputNumber, { props: { modelValue: 3 } });
    const buttons = wrapper.findAll(".yd-input-number__btn");
    const labels = buttons.map((b) => b.attributes("aria-label"));
    expect(labels).not.toContain("Decrease");
    expect(labels).not.toContain("Increase");
    // zh-CN 为默认语言
    expect(labels).toEqual(["减少数值", "增加数值"]);
  });

  test("加减按钮与输入框同属一个命名 group，读屏才知道加减的是哪个字段", () => {
    const wrapper = mount(YdInputNumber, { props: { modelValue: 3, ariaLabel: "温度" } });
    const group = wrapper.find(".yd-input-number__controls");
    expect(group.attributes("role")).toBe("group");
    expect(group.attributes("aria-label")).toBe("温度");
  });

  test("图标不参与可访问名", () => {
    const wrapper = mount(YdInputNumber, { props: { modelValue: 3 } });
    const icons = wrapper.findAll(".yd-icon");
    expect(icons.length).toBeGreaterThan(0);
    // YdIcon 的 aria-hidden 落在它的包装 span 上（整棵子树被隐藏），不是内层 <svg>
    for (const icon of icons) {
      expect(icon.attributes("aria-hidden")).toBe("true");
    }
  });
});

describe("YdSelect — ariaLabel 与可视 label 关联", () => {
  test("ariaLabel 落到 combobox（非 filterable 分支）", () => {
    const wrapper = mount(YdSelect, {
      props: { ariaLabel: "选择模型", options: [{ label: "A", value: "a" }] },
    });
    expect(wrapper.find(".yd-select__display").attributes("aria-label")).toBe("选择模型");
  });

  test("ariaLabel 落到 combobox（filterable 分支）", () => {
    const wrapper = mount(YdSelect, {
      props: { ariaLabel: "选择模型", filterable: true, options: [{ label: "A", value: "a" }] },
    });
    expect(wrapper.find(".yd-select__input").attributes("aria-label")).toBe("选择模型");
  });

  test("未传 ariaLabel 时回落到 placeholder，而不是固定的「请选择」", () => {
    const wrapper = mount(YdSelect, {
      props: { placeholder: "请选择城市", options: [{ label: "A", value: "a" }] },
    });
    expect(wrapper.find(".yd-select__display").attributes("aria-label")).toBe("请选择城市");
  });

  test("ariaLabel 优先于可视 label 与 placeholder", () => {
    const wrapper = mount(YdSelect, {
      props: {
        ariaLabel: "显式名",
        label: "可视名",
        placeholder: "占位名",
        options: [{ label: "A", value: "a" }],
      },
    });
    expect(wrapper.find(".yd-select__display").attributes("aria-label")).toBe("显式名");
  });

  test("可视 label 通过 for 关联到控件 id", () => {
    const wrapper = mount(YdSelect, {
      props: { label: "城市", options: [{ label: "A", value: "a" }] },
    });
    const forId = wrapper.find("label").attributes("for");
    expect(forId).toBeTruthy();
    expect(wrapper.find(".yd-select__display").attributes("id")).toBe(forId);
  });

  test("清空按钮键盘可达且带本地化可访问名", () => {
    const wrapper = mount(YdSelect, {
      props: {
        modelValue: "a",
        clearable: true,
        options: [{ label: "A", value: "a" }],
      },
    });
    const clear = wrapper.find(".yd-select__clear");
    expect(clear.exists()).toBe(true);
    // role="button" 但没有 tabindex / 键盘处理 = 键盘用户完全用不了
    expect(clear.attributes("tabindex")).toBe("0");
    expect(clear.attributes("aria-label")).toBe("清空选择");
    expect(clear.attributes("aria-label")).not.toBe("Clear selection");
  });
});

// ── 5. useFocusTrap 单元契约 ────────────────────────────────────────────

describe("useFocusTrap", () => {
  /**
   * `useFocusTrap` 不依赖任何生命周期钩子，只是「拿容器 + 处理事件」，
   * 所以可以直接调用，不必为了它挂一个空组件。
   */
  function makeTrap() {
    const containerRef = ref<HTMLElement | null>(null);
    const api = useFocusTrap(containerRef);
    const panel = document.createElement("div");
    panel.innerHTML = '<button class="first">1</button><button class="last">2</button>';
    document.body.appendChild(panel);
    containerRef.value = panel;
    return { panel, api };
  }

  test("正向 Tab 从末个回绕到首个", () => {
    const { panel, api } = makeTrap();
    const buttons = panel.querySelectorAll("button");
    (buttons[1] as HTMLButtonElement).focus();
    const handled = api.handleTabKey(new KeyboardEvent("keydown", { key: "Tab" }));
    expect(handled).toBe(true);
    expect(document.activeElement).toBe(buttons[0]);
  });

  test("Shift+Tab 从首个回绕到末个", () => {
    const { panel, api } = makeTrap();
    const buttons = panel.querySelectorAll("button");
    (buttons[0] as HTMLButtonElement).focus();
    const handled = api.handleTabKey(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true }));
    expect(handled).toBe(true);
    expect(document.activeElement).toBe(buttons[1]);
  });

  test("非 Tab 键不拦截", () => {
    const { api } = makeTrap();
    expect(api.handleTabKey(new KeyboardEvent("keydown", { key: "Enter" }))).toBe(false);
  });

  test("focusFirst 聚焦容器内第一个可聚焦元素", () => {
    const { panel, api } = makeTrap();
    api.focusFirst();
    expect(document.activeElement).toBe(panel.querySelector("button"));
  });

  test("容器内没有可聚焦元素时不抛错", () => {
    const containerRef = ref<HTMLElement | null>(null);
    const api = useFocusTrap(containerRef);
    const panel = document.createElement("div");
    panel.textContent = "纯文本";
    document.body.appendChild(panel);
    containerRef.value = panel;
    expect(api.handleTabKey(new KeyboardEvent("keydown", { key: "Tab" }))).toBe(false);
    expect(() => api.focusFirst()).not.toThrow();
  });
});

// ── R21：多维审计遗留的 P0 a11y 缺陷（容器零 aria / 状态只靠图标表达）──────
describe("AI a11y — P0 遗留项：语义缺失", () => {
  test("YdGenerativeUi 不再是 0 aria：容器带 role 与可访问名", () => {
    const wrapper = mount(YdGenerativeUi, {
      props: { calls: [{ id: "c1", name: "weather", arguments: {} }] },
    });
    mountedWrappers.push(wrapper);
    const root = wrapper.find(".yd-generative-ui");
    expect(root.attributes("role")).toBe("group");
    // 可访问名必须非空（此前 aria 属性数为 0，读屏完全不知道这块是什么）
    expect(root.attributes("aria-label") ?? "").not.toBe("");
  });

  test("YdToolCall 状态不再只靠图标表达", () => {
    const wrapper = mount(YdToolCall, {
      props: {
        toolName: "rm",
        status: "approval",
        input: { a: 1 },
        output: { b: 2 },
        defaultExpanded: true,
      },
    });
    mountedWrappers.push(wrapper);
    const icon = wrapper.find('[class*="status-icon"]');
    expect(icon.attributes("role")).toBe("img");
    expect(icon.attributes("aria-label") ?? "").not.toBe("");

    // 两个复制按钮必须可区分（否则读屏只听到两个「复制」）
    const copyBtns = wrapper.findAll('[class*="copy-btn"]');
    expect(copyBtns.length).toBe(2);
    const labels = copyBtns.map((b) => b.attributes("aria-label") ?? "");
    expect(labels[0]).not.toBe("");
    expect(labels[1]).not.toBe("");
    expect(labels[0]).not.toBe(labels[1]);
  });

  test("YdToolCall 错误区用 role=alert 播报", () => {
    const wrapper = mount(YdToolCall, {
      props: { toolName: "rm", status: "error", error: "boom", defaultExpanded: true },
    });
    mountedWrappers.push(wrapper);
    const err = wrapper.find('[class*="__error"]');
    expect(err.exists()).toBe(true);
    expect(err.attributes("role")).toBe("alert");
  });

  test("YdThoughtChain 每个节点的状态点带可访问名（且随状态变化）", () => {
    const wrapper = mount(YdThoughtChain, {
      props: {
        items: [
          { id: "n1", title: "思考中", status: "running" },
          { id: "n2", title: "已完成", status: "success" },
        ],
      },
    });
    mountedWrappers.push(wrapper);
    const dots = wrapper.findAll('[class*="__dot"]');
    expect(dots.length).toBe(2);
    const labels = dots.map((d) => d.attributes("aria-label") ?? "");
    expect(labels[0]).not.toBe("");
    expect(labels[1]).not.toBe("");
    expect(labels[0]).not.toBe(labels[1]);
  });
});
