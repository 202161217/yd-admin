/**
 * createNoticeFactory 测试 — 类型分派、入参归一化、全局配置合并与批量销毁。
 */
import { describe, test, expect, vi } from "vite-plus/test";
import { createNoticeFactory } from "../src/composables/use-notice-factory";

function setup() {
  const createFn = vi.fn((_type: string, _options: Record<string, unknown>) => ({ id: "n1" }));
  const normalize = vi.fn((raw: string | Record<string, unknown>) =>
    typeof raw === "string" ? { message: raw } : raw,
  );
  const config: Record<string, unknown> = { top: 20, duration: 3000 };
  const destroyAll = vi.fn();
  const api = createNoticeFactory(createFn, normalize, config, destroyAll);
  return { createFn, normalize, config, destroyAll, api };
}

describe("createNoticeFactory", () => {
  test("dispatches each level to createFn with normalized options", () => {
    const { createFn, normalize, api } = setup();
    api.info("hello");
    api.success({ message: "ok" });
    api.warning("careful");
    api.error("boom");

    expect(createFn).toHaveBeenNthCalledWith(1, "info", { message: "hello" });
    expect(createFn).toHaveBeenNthCalledWith(2, "success", { message: "ok" });
    expect(createFn).toHaveBeenNthCalledWith(3, "warning", { message: "careful" });
    expect(createFn).toHaveBeenNthCalledWith(4, "error", { message: "boom" });
    expect(normalize).toHaveBeenCalledTimes(4);
  });

  test("config merges into the shared global config object", () => {
    const { config, api } = setup();
    api.config({ top: 80 });
    expect(config.top).toBe(80);
    expect(config.duration).toBe(3000);
  });

  test("destroy delegates to destroyAll", () => {
    const { destroyAll, api } = setup();
    api.destroy();
    expect(destroyAll).toHaveBeenCalledTimes(1);
  });
});
