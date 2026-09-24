/**
 * Modal 命令式 API 测试
 * 注意：createApp 在 happy-dom 环境中的异步渲染行为复杂，
 * 此处仅测试不涉及 DOM 挂载的静态方法。
 */
import { expect, test, describe } from "vite-plus/test";
import { Modal } from "../src/components/feedback/modal/modal-factory";

describe("Modal factory", () => {
  test("exported API has all expected methods", () => {
    expect(typeof Modal.info).toBe("function");
    expect(typeof Modal.success).toBe("function");
    expect(typeof Modal.warning).toBe("function");
    expect(typeof Modal.error).toBe("function");
    expect(typeof Modal.confirm).toBe("function");
    expect(typeof Modal.config).toBe("function");
    expect(typeof Modal.destroy).toBe("function");
  });

  test("config does not throw", () => {
    expect(() => Modal.config({ okText: "确认" })).not.toThrow();
    expect(() => Modal.config({ cancelText: "取消" })).not.toThrow();
  });

  test("destroy does not throw when no modals exist", () => {
    expect(() => Modal.destroy()).not.toThrow();
  });
});
