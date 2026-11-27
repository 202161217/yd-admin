/**
 * YdLoadingBar 状态机接管契约
 *
 * `error()` 的 rAF 与 `finish()` / `error()` 的收尾定时器都是「延迟写状态」。
 * 一旦后续的显式入口（`start()` / `setPercent()` / 声明式 `percent`）不复位它们，
 * 旧回调就会在新一轮加载中途覆盖状态 —— 表现为「刚开始就满格」或「进度条自己消失」。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import YdLoadingBar from "../src/components/feedback/loading-bar/loading-bar.vue";

type BarVm = {
  start: () => void;
  finish: () => void;
  error: () => void;
  setPercent: (value: number) => void;
};

/** 组件根是 `<Teleport to="body">`，必须查 document 而非 wrapper。 */
function barInner(): HTMLElement | null {
  return document.body.querySelector(".yd-loading-bar__inner");
}
function barExists(): boolean {
  return !!document.body.querySelector(".yd-loading-bar");
}
function barWidth(): string {
  return barInner()?.style.width ?? "<hidden>";
}

let frames = new Map<number, FrameRequestCallback>();
let cancelled: number[] = [];
let frameSeq = 0;

beforeEach(() => {
  frames = new Map();
  cancelled = [];
  frameSeq = 0;
  vi.useFakeTimers();
  // 桩必须真的"取消"：只记录 id 而仍执行回调，等于把修复看成无效（假绿/假红）
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    const id = ++frameSeq;
    frames.set(id, cb);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    cancelled.push(id);
    frames.delete(id);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  document.body.innerHTML = "";
});

function mountBar(props: Record<string, unknown> = {}) {
  const wrapper = mount(YdLoadingBar, { props });
  return { wrapper, vm: wrapper.vm as unknown as BarVm };
}

function flushFrames() {
  const pending = [...frames.values()];
  frames.clear();
  pending.forEach((cb) => cb(0));
}

describe("YdLoadingBar — error() 的 rAF 必须可被后续入口作废", () => {
  test("start() 之后旧 error 帧不得把宽度写回 100%", async () => {
    const { wrapper, vm } = mountBar();
    await nextTick();

    vm.error();
    await nextTick();
    expect(barWidth()).toBe("80%");

    vm.start();
    await nextTick();
    expect(barWidth()).toBe("0%");

    flushFrames();
    await nextTick();
    expect(barWidth()).toBe("0%");

    wrapper.unmount();
  });

  test("setPercent() 之后旧 error 帧不得覆盖显式进度", async () => {
    const { wrapper, vm } = mountBar();
    await nextTick();

    vm.error();
    vm.setPercent(30);
    await nextTick();
    expect(barWidth()).toBe("30%");

    flushFrames();
    await nextTick();
    expect(barWidth()).toBe("30%");

    wrapper.unmount();
  });

  test("声明式 percent 变更后旧 error 帧不得覆盖", async () => {
    const { wrapper, vm } = mountBar({ percent: 0 });
    await nextTick();

    vm.error();
    await nextTick();
    await wrapper.setProps({ percent: 25 });
    expect(barWidth()).toBe("25%");

    flushFrames();
    await nextTick();
    expect(barWidth()).toBe("25%");

    wrapper.unmount();
  });

  test("正对照：无后续入口时 error() 仍推进到 100%", async () => {
    const { wrapper, vm } = mountBar();
    await nextTick();

    vm.error();
    await nextTick();
    expect(barWidth()).toBe("80%");

    flushFrames();
    await nextTick();
    expect(barWidth()).toBe("100%");

    wrapper.unmount();
  });

  test("error() 排帧时登记了 id，作废时调用了 cancelAnimationFrame", async () => {
    const { wrapper, vm } = mountBar();
    await nextTick();

    vm.error();
    await nextTick();
    expect(frames.size).toBe(1);

    vm.start();
    await nextTick();
    expect(cancelled).toEqual([1]);

    wrapper.unmount();
  });
});

describe("YdLoadingBar — finish()/error() 收尾定时器必须被显式进度作废", () => {
  test("finish() 后 setPercent() 不被旧收尾定时器隐藏", async () => {
    const { wrapper, vm } = mountBar();
    await nextTick();

    vm.start();
    vm.finish();
    await nextTick();
    expect(barWidth()).toBe("100%");

    vm.setPercent(30);
    await nextTick();
    expect(barWidth()).toBe("30%");

    vi.advanceTimersByTime(1000);
    await nextTick();
    expect(barExists()).toBe(true);
    expect(barWidth()).toBe("30%");

    wrapper.unmount();
  });

  test("finish() 后声明式 percent 不被旧收尾定时器隐藏", async () => {
    const { wrapper, vm } = mountBar({ percent: 0 });
    await nextTick();

    vm.finish();
    await nextTick();
    await wrapper.setProps({ percent: 25 });
    expect(barWidth()).toBe("25%");

    vi.advanceTimersByTime(1000);
    await nextTick();
    expect(barExists()).toBe(true);
    expect(barWidth()).toBe("25%");

    wrapper.unmount();
  });

  test("finish() 第一段定时器已触发后，setPercent() 不得被第二段归 0", async () => {
    const { wrapper, vm } = mountBar();
    await nextTick();

    vm.finish();
    // 第一段定时器已触发（隐藏），第二段待触发（归 0）
    vi.advanceTimersByTime(200);
    await nextTick();
    expect(barExists()).toBe(false);

    // 不经过 start()：`setPercent` 自己就是显式接管入口
    vm.setPercent(40);
    await nextTick();

    vi.advanceTimersByTime(1000);
    await nextTick();
    expect(barExists()).toBe(true);
    expect(barWidth()).toBe("40%");

    wrapper.unmount();
  });

  test("正对照：无后续入口时 finish() 仍会自行隐藏并把进度归 0", async () => {
    const { wrapper, vm } = mountBar();
    await nextTick();

    vm.start();
    vm.setPercent(60);
    vm.finish();
    await nextTick();
    expect(barWidth()).toBe("100%");

    vi.advanceTimersByTime(400);
    await nextTick();
    expect(barExists()).toBe(false);

    wrapper.unmount();
  });

  test("卸载时取消待执行的 error 帧", async () => {
    const { wrapper, vm } = mountBar();
    await nextTick();

    vm.error();
    await nextTick();
    wrapper.unmount();
    expect(cancelled).toContain(1);
  });
});

describe("YdLoadingBar — error() 必须真的进入失败状态", () => {
  function barClasses(): string {
    return document.body.querySelector(".yd-loading-bar")?.className ?? "<none>";
  }
  function barBackground(): string {
    return (
      (document.body.querySelector(".yd-loading-bar__inner") as HTMLElement | null)?.style
        .background ?? "<none>"
    );
  }

  test("error() 渲染失败态与失败色", async () => {
    const { wrapper, vm } = mountBar();
    await nextTick();

    vm.error();
    await nextTick();
    expect(barClasses()).toContain("yd-loading-bar--error");
    expect(barBackground()).toBe("var(--yd-color-error)");

    wrapper.unmount();
  });

  test("正对照：start() 是正常态与主色", async () => {
    const { wrapper, vm } = mountBar();
    await nextTick();

    vm.start();
    await nextTick();
    expect(barClasses()).toContain("yd-loading-bar--normal");
    expect(barBackground()).toBe("var(--yd-color-primary-500)");

    wrapper.unmount();
  });

  test("error() 之后 start() 必须回到正常态", async () => {
    const { wrapper, vm } = mountBar();
    await nextTick();

    vm.error();
    await nextTick();
    vm.start();
    await nextTick();
    expect(barClasses()).toContain("yd-loading-bar--normal");
    expect(barBackground()).toBe("var(--yd-color-primary-500)");

    wrapper.unmount();
  });

  test("error() 之后 finish() 不得停留在失败色", async () => {
    const { wrapper, vm } = mountBar();
    await nextTick();

    vm.error();
    await nextTick();
    vm.finish();
    await nextTick();
    expect(barClasses()).not.toContain("yd-loading-bar--error");
    expect(barBackground()).toBe("var(--yd-color-primary-500)");

    wrapper.unmount();
  });

  test("声明式 status prop 仍然生效（props 语义不被破坏）", async () => {
    const { wrapper, vm } = mountBar({ status: "error" });
    await nextTick();

    // 未调用 error() 时没有内部覆盖 ⇒ 以 props.status 为准
    vm.start();
    await nextTick();
    expect(barClasses()).toContain("yd-loading-bar--error");

    await wrapper.setProps({ status: "success" });
    await nextTick();
    expect(barClasses()).toContain("yd-loading-bar--success");
    expect(barBackground()).toBe("var(--yd-color-success)");

    wrapper.unmount();
  });

  test("声明式 status 在 error() 之后仍可被 start() 释放回 props 值", async () => {
    const { wrapper, vm } = mountBar({ status: "normal" });
    await nextTick();

    vm.error();
    await nextTick();
    expect(barClasses()).toContain("yd-loading-bar--error");

    vm.start();
    await nextTick();
    expect(barClasses()).toContain("yd-loading-bar--normal");

    wrapper.unmount();
  });
});
