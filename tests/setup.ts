/**
 * 全局测试环境桩（由 vite.config.ts `test.setupFiles` 挂载，每个测试文件环境执行一次）。
 *
 * happy-dom 不提供 ResizeObserver；此前 10+ 个测试文件各自手抄空桩（T1.3-B 收口）。
 * 新测试无需再复制。需要「捕获回调手动触发」等定制行为的用例，仍可在文件内用
 * vi.stubGlobal 覆盖——文件级 stub 优先于本文件的兜底桩。
 */
import { vi } from "vite-plus/test";

if (typeof globalThis.ResizeObserver === "undefined") {
  vi.stubGlobal(
    "ResizeObserver",
    class ResizeObserverStub {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}
