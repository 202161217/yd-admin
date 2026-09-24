/**
 * Modal 命令式 API 挂载测试 — 覆盖 createModal/destroy/内容渲染/回调分支。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { nextTick, h } from "vue";
import { Modal } from "../src/components/feedback/modal/modal-factory";

function findModals(): HTMLElement[] {
  return Array.from(document.querySelectorAll(".yd-modal-overlay"));
}

function buttonTexts(): string[] {
  return Array.from(document.querySelectorAll("button")).map((b) => b.textContent || "");
}

afterEach(() => {
  Modal.destroy();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("Modal factory — 实例创建", () => {
  test("info mounts a modal with default title and content", async () => {
    Modal.info({ content: "hello world" });
    await nextTick();
    expect(findModals()).toHaveLength(1);
    expect(document.body.textContent).toContain("提示");
    expect(document.body.textContent).toContain("hello world");
    expect(buttonTexts()).toContain("知道了");
  });

  test("confirm renders cancel and confirm buttons", async () => {
    Modal.confirm({ content: "sure?" });
    await nextTick();
    const btns = buttonTexts();
    expect(btns).toContain("确定");
    expect(btns).toContain("取消");
  });

  test("info hides the cancel button", async () => {
    Modal.info({ content: "x" });
    await nextTick();
    const btns = buttonTexts();
    expect(btns).not.toContain("取消");
  });

  test("custom okText/cancelText override defaults", async () => {
    Modal.confirm({ content: "x", okText: "YES", cancelText: "NO" });
    await nextTick();
    const btns = buttonTexts();
    expect(btns).toContain("YES");
    expect(btns).toContain("NO");
  });

  test("global config okText/cancelText apply to later modals", async () => {
    Modal.config({ okText: "全局确定", cancelText: "全局取消" });
    Modal.confirm({ content: "x" });
    await nextTick();
    const btns = buttonTexts();
    expect(btns).toContain("全局确定");
    expect(btns).toContain("全局取消");
  });

  test("title and width options are applied", async () => {
    Modal.info({ title: "我的标题", width: 300 });
    await nextTick();
    expect(document.body.textContent).toContain("我的标题");
    const modalEl = document.querySelector(".yd-modal") as HTMLElement | null;
    expect(modalEl?.style.width).toBe("300px");
  });

  test("multiple modals can coexist", async () => {
    Modal.info({ content: "one" });
    Modal.warning({ content: "two" });
    await nextTick();
    expect(findModals()).toHaveLength(2);
  });
});

describe("Modal factory — 内容渲染", () => {
  test("contentHtml sanitizes inline event handlers", async () => {
    Modal.info({ contentHtml: '<p onclick="evil()">hi</p>' });
    await nextTick();
    expect(document.body.textContent).toContain("hi");
    expect(document.body.querySelector("[onclick]")).toBeNull();
  });

  test("contentHtml strips standalone script tags", async () => {
    Modal.info({ contentHtml: "<script>alert(1)</script>" });
    await nextTick();
    expect(document.body.querySelector("script")).toBeNull();
  });

  test("contentRender renders a custom component", async () => {
    Modal.info({ contentRender: () => h("div", "rendered-content") });
    await nextTick();
    expect(document.body.textContent).toContain("rendered-content");
  });
});

describe("Modal factory — 回调与关闭", () => {
  test("confirm button triggers onOk", async () => {
    const onOk = vi.fn();
    Modal.confirm({ content: "x", onOk });
    await nextTick();
    const confirmBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("确定"),
    ) as HTMLButtonElement;
    confirmBtn.click();
    await nextTick();
    expect(onOk).toHaveBeenCalled();
  });

  test("onOk rejection keeps the modal open and logs an error", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const onOk = vi.fn().mockRejectedValue(new Error("boom"));
    Modal.confirm({ content: "x", onOk });
    await nextTick();
    const confirmBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("确定"),
    ) as HTMLButtonElement;
    confirmBtn.click();
    await nextTick();
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("Modal onOk callback error"),
      expect.anything(),
    );
    expect(findModals()).toHaveLength(1);
  });

  test("cancel button destroys the modal and triggers onClose", async () => {
    const onClose = vi.fn();
    Modal.confirm({ content: "x", onClose });
    await nextTick();
    const cancelBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      b.textContent?.includes("取消"),
    ) as HTMLButtonElement;
    cancelBtn.click();
    await nextTick();
    expect(onClose).toHaveBeenCalled();
    expect(findModals()).toHaveLength(0);
  });

  test("close button triggers onClose and destroys the modal", async () => {
    const onClose = vi.fn();
    Modal.info({ content: "x", onClose, closable: true });
    await nextTick();
    const closeBtn = document.querySelector(".yd-modal__close") as HTMLElement | null;
    expect(closeBtn).not.toBeNull();
    closeBtn!.click();
    await nextTick();
    expect(onClose).toHaveBeenCalled();
    expect(findModals()).toHaveLength(0);
  });

  test("destroy removes all active instances", async () => {
    Modal.info({ content: "a" });
    Modal.success({ content: "b" });
    Modal.confirm({ content: "c" });
    await nextTick();
    expect(findModals()).toHaveLength(3);
    Modal.destroy();
    await nextTick();
    expect(findModals()).toHaveLength(0);
  });
});
