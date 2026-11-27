/**
 * ResizeObserver 生命周期契约（chat-page + useChatScrollVirtual）
 *
 * 两个**真实缺陷**（同属「观察器生命周期」一族，各自可独立变红）：
 *
 * ① `chat-page.vue` 的 `watch(useVirtualEnabled, …)` 不带 `immediate`。
 *    恢复的历史会话挂载时 `messages` 就已超 `virtualThreshold`（默认 200）⇒
 *    首次求值即 true ⇒ 不带 immediate 的 watch **一次都不触发** ⇒ 观察器从不创建。
 *    后果：流式输出 / 图片加载导致的行高变化全部量不到，虚拟窗口按挂载时的
 *    过期高度计算（`heights` 缓存只在 `bindItem` 时写过一次）。
 *
 * ② `useChatScrollVirtual.stopObserving()` 只 `disconnect` 不重置 `observed`
 *    WeakSet。重启后同一批**复用的**行元素仍被记为「已观察」，新观察器一个都
 *    接不上 ⇒ 动态测量静默停摆，且没有任何报错。
 *
 * 两处必须**同时**修好：只加 `immediate` 会让「关闭再开启虚拟滚动」这条路径
 * （阈值可被 props 改动，`messages` 也可增删跨回阈值以下）依旧失灵。
 */
import { describe, expect, test, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { defineComponent, h, nextTick, ref } from "vue";
import YdChatPage from "../src/components/base/chat-page/chat-page.vue";
import { useChatScrollVirtual } from "../src/composables/use-chat-scroll-virtual";

const stubs = {
  YdButton: { template: "<button><slot /></button>" },
  YdIcon: { props: ["name"], template: "<i />" },
  YdMarkdown: { props: ["modelValue"], template: "<div />" },
  YdModelSelector: { template: "<div />" },
  YdConversation: {
    template: "<div class='yd-conversation-stub'><slot /></div>",
    methods: { followIfAtBottom: () => {}, scrollToBottom: () => {}, getIsAtBottom: () => true },
  },
  YdPromptInput: { template: "<div><slot /><slot name='toolbar' /></div>" },
  YdReasoning: true,
  YdStreamingMarkdown: true,
  YdChatWelcome: true,
  YdFeedbackButtons: true,
  YdMessageActions: true,
  YdAiLoader: true,
  YdSources: true,
  YdTokenCounter: true,
};

interface Recorder {
  instances: { cb: ResizeObserverCallback; targets: Element[] }[];
}

function installRecordingResizeObserver(): Recorder {
  const recorder: Recorder = { instances: [] };
  class RecordingRO {
    private readonly entry: { cb: ResizeObserverCallback; targets: Element[] };
    constructor(cb: ResizeObserverCallback) {
      this.entry = { cb, targets: [] };
      recorder.instances.push(this.entry);
    }
    observe(el: Element) {
      this.entry.targets.push(el);
    }
    unobserve() {}
    disconnect() {}
    takeRecords(): ResizeObserverEntry[] {
      return [];
    }
  }
  vi.stubGlobal("ResizeObserver", RecordingRO);
  return recorder;
}

function mkMessages(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    id: `m${i}`,
    role: "user" as const,
    content: `msg ${i}`,
  }));
}

function mountPage(props: Record<string, unknown>) {
  return mount(YdChatPage, { props, global: { stubs }, attachTo: document.body });
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("chat-page 虚拟滚动 ResizeObserver 生命周期", () => {
  test("挂载时消息数已超阈值 → 观察器必须立即创建（恢复的历史会话）", async () => {
    const recorder = installRecordingResizeObserver();
    const w = mountPage({ messages: mkMessages(250) });
    await nextTick();
    await nextTick();

    // 缺陷版：instances.length === 0 —— 观察器从未创建
    expect(recorder.instances).toHaveLength(1);
    // 且真的接上了渲染出的行元素（不是空转的观察器）
    expect(recorder.instances[0]!.targets.length).toBeGreaterThan(0);
    w.unmount();
  });

  test("正对照：从阈值以下增长到阈值以上仍会创建观察器", async () => {
    const recorder = installRecordingResizeObserver();
    const w = mountPage({ messages: mkMessages(10) });
    await nextTick();
    expect(recorder.instances).toHaveLength(0);

    await w.setProps({ messages: mkMessages(250) });
    await nextTick();
    await nextTick();
    expect(recorder.instances).toHaveLength(1);
    // 不止「被构造」，还要真的接上行元素
    expect(recorder.instances[0]!.targets.length).toBeGreaterThan(0);

    w.unmount();
  });

  // ⚠️ 不能用列表 padding 做断言：`topPad + bottomPad` 恒等于**未渲染**行高之和，
  // 而观察器只会重新测量已渲染的行 —— 改窗口内任意一行时两侧等量变化、padding 不变。
  // 正确的观测点是高度缓存本身（`_heights` 已作为测试钩子暴露）。
  test("观察器回调真的写入高度缓存（动态测量生效，而非只是被构造）", async () => {
    const recorder = installRecordingResizeObserver();
    const Harness = defineComponent({
      setup(_, { expose }) {
        const count = ref(3);
        const keys = ref(["a", "b", "c"]);
        const container = ref<HTMLElement | null>(null);
        const virtual = useChatScrollVirtual({ count, keys, container });
        expose({ virtual });
        return () =>
          h(
            "div",
            { ref: container },
            Array.from({ length: count.value }, (_, i) =>
              h(
                "div",
                {
                  key: keys.value[i],
                  class: "row",
                  ref: (el) => el && virtual.bindItem(i, el as HTMLElement),
                },
                keys.value[i],
              ),
            ),
          );
      },
    });
    const w = mount(Harness, { attachTo: document.body });
    const virtual = (w.vm as unknown as { virtual: ReturnType<typeof useChatScrollVirtual> })
      .virtual;
    await nextTick();

    virtual.startObserving((i) => document.querySelectorAll<HTMLElement>(".row")[i] ?? null);
    virtual.refresh();
    await nextTick();

    const obs = recorder.instances[0];
    expect(obs).toBeDefined();
    const target = obs!.targets[0] as HTMLElement;
    expect(target).toBeDefined();

    // 模拟「流式输出让这一行变高」
    obs!.cb(
      [
        {
          target,
          borderBoxSize: [{ blockSize: 400, inlineSize: 300 }],
          contentRect: { height: 400 },
        } as unknown as ResizeObserverEntry,
      ],
      {} as ResizeObserver,
    );
    await nextTick();

    expect(virtual._heights.get("a")).toBe(400);
    w.unmount();
  });

  test("stopObserving 后重启 → 新观察器必须重新接上同一批元素（WeakSet 必须复位）", async () => {
    const recorder = installRecordingResizeObserver();
    const Harness = defineComponent({
      setup(_, { expose }) {
        const count = ref(3);
        const keys = ref(["a", "b", "c"]);
        const container = ref<HTMLElement | null>(null);
        const virtual = useChatScrollVirtual({ count, keys, container });
        expose({ virtual });
        return () =>
          h(
            "div",
            { ref: container },
            Array.from({ length: count.value }, (_, i) =>
              h(
                "div",
                {
                  key: keys.value[i],
                  class: "row",
                  ref: (el) => el && virtual.bindItem(i, el as HTMLElement),
                },
                keys.value[i],
              ),
            ),
          );
      },
    });
    const w = mount(Harness, { attachTo: document.body });
    const virtual = (w.vm as unknown as { virtual: ReturnType<typeof useChatScrollVirtual> })
      .virtual;
    await nextTick();

    const resolve = (i: number) => document.querySelectorAll<HTMLElement>(".row")[i] ?? null;

    virtual.startObserving(resolve);
    virtual.refresh();
    await nextTick();

    virtual.stopObserving();
    virtual.startObserving(resolve);
    virtual.refresh();
    await nextTick();

    // 缺陷版：第二个观察器 targets.length === 0（同一批元素被 WeakSet 永久跳过）；
    // 修复版：3 个元素全部重新接上
    expect(recorder.instances).toHaveLength(2);
    expect(recorder.instances[0]!.targets).toHaveLength(3);
    expect(recorder.instances[1]!.targets).toHaveLength(3);
    w.unmount();
  });
});
