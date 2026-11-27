/**
 * YdArtifactsPanel 工具栏「复制 / 下载」的失败路径。
 *
 * 三条被冻结的行为（修复前均为可观测缺陷）：
 * 1. 非安全上下文（HTTP / 沙箱 iframe）下 `navigator.clipboard` 整个缺失 ——
 *    裸调用是可选项链 ⇒ **静默无操作**，用户点「复制」毫无反馈；必须降级到
 *    `execCommand("copy")` 并把内容真的交出去。
 * 2. `writeText` 返回 rejected promise（权限被拒）—— 裸调用变成**未处理拒绝**；
 *    必须同样降级，并在成功时进入「已复制」反馈态。
 * 3. `downloadActive` 的文件名来自消费者数据，`/`、`:` 等必须清洗（否则 Windows
 *    上落成别的路径）；anchor 必须先进文档再 click（Firefox 对游离节点不触发下载）；
 *    `click()` 抛错时要回收对象 URL 且不让异常冒泡。
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { mount, type VueWrapper } from "@vue/test-utils";
import { YdArtifactsPanel } from "../src/components/data-display/artifact/index";
import type { ArtifactItem } from "../src/components/data-display/artifact/types";

const CONTENT = "const a = 1;";

function mountPanel(filename?: string): VueWrapper {
  const artifacts: ArtifactItem[] = [
    {
      id: "a1",
      title: "App.vue",
      type: "code",
      language: "ts",
      content: CONTENT,
      ...(filename === undefined ? {} : { filename }),
    },
  ];
  return mount(YdArtifactsPanel, { props: { artifacts }, attachTo: document.body });
}

/** 工具栏第二个按钮是「复制」（split / copy / download / fullscreen） */
function copyButton(w: VueWrapper) {
  return w.findAll(".yd-artifacts-panel__btn")[1]!;
}
function downloadButton(w: VueWrapper) {
  return w.findAll(".yd-artifacts-panel__btn")[2]!;
}

const originalClipboard = navigator.clipboard;

function stubClipboard(value: unknown) {
  Object.defineProperty(navigator, "clipboard", { value, configurable: true });
}

afterEach(() => {
  stubClipboard(originalClipboard);
  vi.restoreAllMocks();
  delete (document as unknown as { execCommand?: unknown }).execCommand;
});

describe("YdArtifactsPanel 复制", () => {
  test("非安全上下文（无 navigator.clipboard）降级到 execCommand 并反馈已复制", async () => {
    stubClipboard(undefined);
    const execSpy = vi.fn(() => true);
    (document as unknown as { execCommand: unknown }).execCommand = execSpy;

    const w = mountPanel();
    try {
      expect(copyButton(w).attributes("title")).toBe("复制");

      await copyButton(w).trigger("click");
      await vi.waitFor(() => expect(execSpy).toHaveBeenCalledWith("copy"));
      // 反馈态：按钮文案切换（降级通道同样算成功）
      await vi.waitFor(() => expect(copyButton(w).attributes("title")).toBe("已复制"));
    } finally {
      w.unmount();
    }
  });

  test("writeText 被拒同样降级，且不产生未处理拒绝", async () => {
    const writeText = vi.fn(() => Promise.reject(new Error("NotAllowedError")));
    stubClipboard({ writeText });
    const execSpy = vi.fn(() => true);
    (document as unknown as { execCommand: unknown }).execCommand = execSpy;
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);

    const w = mountPanel();
    try {
      await copyButton(w).trigger("click");
      await vi.waitFor(() => expect(execSpy).toHaveBeenCalled());
      await new Promise((r) => setTimeout(r, 20));

      expect(writeText).toHaveBeenCalledWith(CONTENT);
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
      w.unmount();
    }
  });

  test("两条通道都失败时不进入「已复制」反馈态（避免误导）", async () => {
    stubClipboard({ writeText: () => Promise.reject(new Error("denied")) });
    (document as unknown as { execCommand: unknown }).execCommand = () => false;

    const w = mountPanel();
    try {
      await copyButton(w).trigger("click");
      await new Promise((r) => setTimeout(r, 30));
      expect(copyButton(w).attributes("title")).toBe("复制");
    } finally {
      w.unmount();
    }
  });

  test("正常路径：writeText 成功即进入反馈态，不触碰降级通道", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    stubClipboard({ writeText });
    const execSpy = vi.fn(() => true);
    (document as unknown as { execCommand: unknown }).execCommand = execSpy;

    const w = mountPanel();
    try {
      await copyButton(w).trigger("click");
      await vi.waitFor(() => expect(copyButton(w).attributes("title")).toBe("已复制"));
      expect(writeText).toHaveBeenCalledWith(CONTENT);
      expect(execSpy).not.toHaveBeenCalled();
    } finally {
      w.unmount();
    }
  });
});

describe("YdArtifactsPanel 下载", () => {
  let createdUrls: string[];
  let revokedUrls: string[];
  let clicked: { download: string; inDocument: boolean }[];

  beforeEach(() => {
    createdUrls = [];
    revokedUrls = [];
    clicked = [];
    vi.spyOn(URL, "createObjectURL").mockImplementation(() => {
      const url = `blob:probe-${createdUrls.length}`;
      createdUrls.push(url);
      return url;
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation((url: string) => {
      revokedUrls.push(url);
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push({ download: this.download, inDocument: document.body.contains(this) });
    });
  });

  test("文件名按同族口径清洗（路径分隔符 / 冒号不得原样落下）", async () => {
    const w = mountPanel("../../etc/passwd:bad");
    try {
      await downloadButton(w).trigger("click");
      expect(clicked).toHaveLength(1);
      expect(clicked[0]!.download).not.toContain("/");
      expect(clicked[0]!.download).not.toContain(":");
      expect(clicked[0]!.download).toContain("passwd");
    } finally {
      w.unmount();
    }
  });

  test("anchor 先进文档再 click（Firefox 对游离节点不触发下载）", async () => {
    const w = mountPanel("report.md");
    try {
      await downloadButton(w).trigger("click");
      expect(clicked).toHaveLength(1);
      expect(clicked[0]!.inDocument).toBe(true);
      expect(clicked[0]!.download).toBe("report.md");
    } finally {
      w.unmount();
    }
  });

  test("文件名清洗后为空时回退到 id + 扩展名（不留无扩展名产物）", async () => {
    // `sanitizeFilename` 对纯空白 / 纯点号返回空串 —— 直接用会让 a.download = ""，
    // 浏览器自行起名、保存出来的文件没有扩展名。
    const w = mountPanel("...");
    try {
      await downloadButton(w).trigger("click");
      expect(clicked).toHaveLength(1);
      expect(clicked[0]!.download).toBe("a1.ts");
    } finally {
      w.unmount();
    }
  });

  test("click 抛错：回收对象 URL、锚点被移除、异常不冒泡", async () => {
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
      throw new Error("blocked by popup blocker");
    });

    const w = mountPanel("ok.txt");
    try {
      // 不抛错即证明异常没有冒泡到事件处理器
      await expect(downloadButton(w).trigger("click")).resolves.toBeUndefined();
      expect(createdUrls).toHaveLength(1);
      expect(revokedUrls).toContain(createdUrls[0]);
      expect(document.querySelector("a[download]")).toBeNull();
    } finally {
      w.unmount();
    }
  });

  test("对照：成功路径的对象 URL 最终仍被回收", async () => {
    const w = mountPanel("ok.txt");
    try {
      await downloadButton(w).trigger("click");
      await new Promise((r) => setTimeout(r, 20));
      expect(createdUrls).toHaveLength(1);
      expect(revokedUrls).toContain(createdUrls[0]);
    } finally {
      w.unmount();
    }
  });
});
