/**
 * chat-export 工具测试 — 文件名清理、默认命名、下载副作用与无 DOM 降级。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import {
  buildChatExportFilename,
  downloadChatExport,
  sanitizeFilename,
} from "../src/utils/chat-export";

afterEach(async () => {
  // 等待下载用例排下的 setTimeout(0) 执行完，再还原全局，避免 stub 干扰后续宏任务
  await new Promise((r) => setTimeout(r, 0));
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("sanitizeFilename", () => {
  test("替换路径分隔符与 Windows 非法字符", () => {
    expect(sanitizeFilename('a/b\\c:d*e?f"g<h>i|j')).toBe("a_b_c_d_e_f_g_h_i_j");
  });

  test("移除控制字符并裁剪首尾空白", () => {
    // 中间的 NUL 与末尾的 \u001f 都换成下划线；首尾空格被 trim 掉
    expect(sanitizeFilename("  a\u0000b\u001f  ")).toBe("a_b_");
  });
  test("中文与常规字符原样保留", () => {
    expect(sanitizeFilename("会话导出-2026")).toBe("会话导出-2026");
  });

  test("裁掉结尾的点与空格（Windows 会静默丢弃）", () => {
    expect(sanitizeFilename("report.")).toBe("report");
    expect(sanitizeFilename("report. . ")).toBe("report");
  });

  test("Windows 保留设备名加前缀，避免写入失败", () => {
    expect(sanitizeFilename("CON")).toBe("_CON");
    expect(sanitizeFilename("nul")).toBe("_nul");
    expect(sanitizeFilename("lpt1")).toBe("_lpt1");
    expect(sanitizeFilename("com9")).toBe("_com9");
    // 非保留名不受影响
    expect(sanitizeFilename("console")).toBe("console");
    expect(sanitizeFilename("com10")).toBe("com10");
  });

  test("保留名带扩展名同样加前缀（Windows 按主干名判定设备）", () => {
    // `CON.json` 与裸 `CON` 一样无法创建：扩展名被忽略，设备名仍生效
    expect(sanitizeFilename("con.json")).toBe("_con.json");
    expect(sanitizeFilename("NUL.txt")).toBe("_NUL.txt");
    expect(sanitizeFilename("com9.md")).toBe("_com9.md");
    // 反向下限：前缀合法的名字不能被误伤
    expect(sanitizeFilename("console.json")).toBe("console.json");
    expect(sanitizeFilename("com10.json")).toBe("com10.json");
    expect(sanitizeFilename("con-notes.json")).toBe("con-notes.json");
  });

  test("纯点号名被裁成空串（交给调用方兜底命名）", () => {
    expect(sanitizeFilename(".")).toBe("");
    expect(sanitizeFilename("..")).toBe("");
  });

  test("全部非法字符时返回空串（交由调用方兜底命名）", () => {
    expect(sanitizeFilename("///")).toBe("___");
    expect(sanitizeFilename("   ")).toBe("");
  });
});

describe("buildChatExportFilename", () => {
  test("按格式决定扩展名并嵌入本地时间戳", () => {
    const ts = new Date(2026, 8, 22, 10, 15, 30).getTime();
    expect(buildChatExportFilename("json", ts)).toBe("yd-chat-export-20260922-101530.json");
    expect(buildChatExportFilename("markdown", ts)).toBe("yd-chat-export-20260922-101530.md");
  });

  test("默认参数为 json 格式", () => {
    expect(buildChatExportFilename()).toMatch(/^yd-chat-export-\d{8}-\d{6}\.json$/);
  });
});

describe("downloadChatExport", () => {
  function stubUrlApi() {
    const createObjectURL = vi.fn(() => "blob:mock");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    return { createObjectURL, revokeObjectURL };
  }

  test("创建锚点并触发下载，宏任务里回收 URL", async () => {
    const { createObjectURL, revokeObjectURL } = stubUrlApi();
    const clicked: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this.download);
    });

    expect(downloadChatExport("{}", { filename: "inbox" })).toBe(true);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clicked).toEqual(["inbox"]);

    // click 后同步阶段 URL 仍有效（浏览器需时间开始下载）
    expect(revokeObjectURL).not.toHaveBeenCalled();
    await new Promise((r) => setTimeout(r, 0));
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock");
    expect(document.body.querySelector("a")).toBeNull();
  });

  test("非法文件名回落到时间戳命名", () => {
    stubUrlApi();
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });

    downloadChatExport("x", { format: "markdown", filename: "   " });
    expect(names[0]).toMatch(/^yd-chat-export-\d{8}-\d{6}\.md$/);
  });

  test("程序化点击抛错时回收 URL 并返回 false", () => {
    const { revokeObjectURL } = stubUrlApi();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(downloadChatExport("x")).toBe(false);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:mock");
    // 锚点仍应被清理，不留 DOM 残留
    expect(document.body.querySelector("a")).toBeNull();
  });

  test("缺少 createObjectURL 时返回 false 而不抛错", () => {
    vi.stubGlobal("URL", {});
    expect(downloadChatExport("x")).toBe(false);
  });
});
