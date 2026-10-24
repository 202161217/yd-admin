import { describe, expect, test, vi } from "vite-plus/test";
import { effectScope } from "vue";
import { useResizeObserver } from "../src/composables/use-resize-observer";

/**
 * 测试桩：可手动触发回调；observe/unobserve/disconnect 均为 vi.fn 便于断言。
 * （生产代码对「无 ResizeObserver 环境」静默降级，故用例内先 stubGlobal。）
 */
class ResizeObserverStub {
  static instances: ResizeObserverStub[] = [];
  callback: ResizeObserverCallback;
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    ResizeObserverStub.instances.push(this);
  }
}

function makeEl(): Element {
  return document.createElement("div");
}

describe("useResizeObserver", () => {
  test("observe 建立 observing 并把目标传给 observe", () => {
    ResizeObserverStub.instances = [];
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
    const cb = vi.fn();
    const ro = useResizeObserver(cb);
    const el = makeEl();
    ro.observe(el);
    expect(ResizeObserverStub.instances).toHaveLength(1);
    expect(ResizeObserverStub.instances[0]!.observe).toHaveBeenCalledWith(el);
  });

  test("重复 observe 替换旧实例（先 disconnect 再新建）", () => {
    ResizeObserverStub.instances = [];
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
    const ro = useResizeObserver(() => {});
    const first = makeEl();
    const second = makeEl();
    ro.observe(first);
    ro.observe(second);
    expect(ResizeObserverStub.instances).toHaveLength(2);
    expect(ResizeObserverStub.instances[0]!.disconnect).toHaveBeenCalled();
    expect(ResizeObserverStub.instances[1]!.observe).toHaveBeenCalledWith(second);
  });

  test("disconnect 幂等且可再次 observe", () => {
    ResizeObserverStub.instances = [];
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
    const ro = useResizeObserver(() => {});
    ro.disconnect();
    expect(ResizeObserverStub.instances).toHaveLength(0);
    ro.observe(makeEl());
    ro.disconnect();
    ro.disconnect();
    expect(ResizeObserverStub.instances[0]!.disconnect).toHaveBeenCalledTimes(1);
    ro.observe(makeEl());
    expect(ResizeObserverStub.instances).toHaveLength(2);
  });

  test("环境无 ResizeObserver 时 observe 静默跳过", () => {
    const original = globalThis.ResizeObserver;
    // @ts-expect-error 测试环境刻意删除全局
    delete globalThis.ResizeObserver;
    try {
      const ro = useResizeObserver(() => {});
      expect(() => ro.observe(makeEl())).not.toThrow();
    } finally {
      vi.stubGlobal("ResizeObserver", original);
    }
  });

  test("effect scope 销毁时自动 disconnect", () => {
    ResizeObserverStub.instances = [];
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
    const scope = effectScope();
    scope.run(() => {
      useResizeObserver(() => {}).observe(makeEl());
    });
    expect(ResizeObserverStub.instances).toHaveLength(1);
    scope.stop();
    expect(ResizeObserverStub.instances[0]!.disconnect).toHaveBeenCalled();
  });

  test("回调经 ResizeObserver 转发触发", () => {
    ResizeObserverStub.instances = [];
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
    const cb = vi.fn();
    const ro = useResizeObserver(cb);
    ro.observe(makeEl());
    const entry = { target: makeEl(), contentRect: { width: 10, height: 20 } };
    ResizeObserverStub.instances[0]!.callback([entry as never], {} as never);
    expect(cb).toHaveBeenCalledWith([entry], expect.anything());
  });
});
