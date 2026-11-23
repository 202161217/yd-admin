/**
 * `duration` 归一（第九十轮）。
 *
 * `YdMessage` / `YdNotification` 的 `duration` 是**文档化的公开 API**，
 * 语义是「多少毫秒后自动关闭」，`0` = 不自动关闭。但实现里的守卫是
 * `props.duration > 0` —— 它只挡 `0` 与负数：
 *
 * - `Infinity` 通过守卫，而 `setTimeout(fn, Infinity)` 被规范钳到 **1ms**
 *   （Node 直接抛 `TimeoutOverflowWarning: Timeout duration was set to 1`），
 *   于是「永不自动关闭」**反转成 1ms 后立刻关闭**；
 * - `NaN` 同样通过守卫（`NaN > 0` 为 false —— 这一条其实被挡住了），但一旦
 *   消费者经 `Message.config({ duration: NaN })` 传入，`??` 只挡 `undefined`，
 *   `NaN` 会一路进入 props，最终仍被 `> 0` 挡住。真正的缺口是 `Infinity`。
 *
 * 判据用 `setTimeout` 的**实际实参**：旧实现下它是 `Infinity`，修复后是默认值。
 * 断言 `Infinity` 是必红的（不是断言行为「最终会关闭」，那样 1ms 和 3000ms 都通过）。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdMessage from "../src/components/feedback/message/message.vue";
import YdNotification from "../src/components/feedback/notification/notification.vue";

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

/** 取本次挂载期间 `setTimeout` 收到的所有延时实参 */
function collectTimeouts<T>(fn: (spy: ReturnType<typeof vi.spyOn>) => T): number[] {
  const spy = vi.spyOn(globalThis, "setTimeout");
  try {
    fn(spy);
    return spy.mock.calls
      .map((call) => call[1])
      .filter((delay): delay is number => typeof delay === "number");
  } finally {
    spy.mockRestore();
  }
}

describe("YdMessage — duration 归一", () => {
  test("duration=Infinity 落回默认 3000（旧实现传 Infinity → 被钳成 1ms）", () => {
    const delays = collectTimeouts(() => {
      mount(YdMessage, { props: { content: "x", duration: Number.POSITIVE_INFINITY } });
    });
    expect(delays).toContain(3000);
    expect(delays).not.toContain(Number.POSITIVE_INFINITY);
  });

  test("duration=NaN 落回默认 3000", () => {
    const delays = collectTimeouts(() => {
      mount(YdMessage, { props: { content: "x", duration: Number.NaN } });
    });
    expect(delays).toContain(3000);
  });

  test("正向对照：合法 duration 原样生效", () => {
    const delays = collectTimeouts(() => {
      mount(YdMessage, { props: { content: "x", duration: 1200 } });
    });
    expect(delays).toContain(1200);
  });

  test("duration=0 是合法值：不排定时器（不自动关闭）", () => {
    const delays = collectTimeouts(() => {
      mount(YdMessage, { props: { content: "x", duration: 0 } });
    });
    expect(delays).toHaveLength(0);
  });

  test("默认值仍是 3000", () => {
    const delays = collectTimeouts(() => {
      mount(YdMessage, { props: { content: "x" } });
    });
    expect(delays).toContain(3000);
  });
});

describe("YdNotification — duration 归一", () => {
  test("duration=Infinity 落回默认 4500（旧实现传 Infinity → 被钳成 1ms）", () => {
    const delays = collectTimeouts(() => {
      mount(YdNotification, { props: { title: "t", duration: Number.POSITIVE_INFINITY } });
    });
    expect(delays).toContain(4500);
    expect(delays).not.toContain(Number.POSITIVE_INFINITY);
  });

  test("duration=NaN 落回默认 4500", () => {
    const delays = collectTimeouts(() => {
      mount(YdNotification, { props: { title: "t", duration: Number.NaN } });
    });
    expect(delays).toContain(4500);
  });

  test("正向对照：合法 duration 原样生效", () => {
    const delays = collectTimeouts(() => {
      mount(YdNotification, { props: { title: "t", duration: 800 } });
    });
    expect(delays).toContain(800);
  });

  test("duration=0 不排定时器", () => {
    const delays = collectTimeouts(() => {
      mount(YdNotification, { props: { title: "t", duration: 0 } });
    });
    expect(delays).toHaveLength(0);
  });
});

/**
 * 行为层的正向确认：`Infinity` 归一后**不会**在 1ms 后消失。
 *
 * 这条与上面的实参断言互补 —— 实参断言锁定实现细节，这条锁定用户可见行为。
 * 用真实定时器 + 宏任务推进（happy-dom 下 `setTimeout` 是真实的）。
 */
describe("duration=Infinity 不再立刻关闭", () => {
  test("YdMessage：等待 5ms 后仍然可见", async () => {
    const wrapper = mount(YdMessage, {
      props: { content: "x", duration: Number.POSITIVE_INFINITY },
    });
    await nextTick();
    await new Promise((resolve) => setTimeout(resolve, 5));
    await nextTick();
    expect(wrapper.find(".yd-message").exists()).toBe(true);
    wrapper.unmount();
  });
});
