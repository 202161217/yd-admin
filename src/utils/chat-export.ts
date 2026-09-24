/**
 * 会话导出下载工具（R16）
 *
 * `YdChatPage` 的 `export-messages` 事件只派发**文本**，不做任何副作用——这是组件层
 * 一贯的约定（与 `retry` / `switch-version` 一致）：组件不碰 `window`、不碰 DOM 下载，
 * 单测里就不必 mock 一堆浏览器 API。
 *
 * 「默认实现」因此落在这里：消费方在 `@export-messages` 里调一行即可。
 *
 * ```vue
 * <YdChatPage @export-messages="(format, payload) => downloadChatExport(payload, { format })" />
 * ```
 */

/** 下载选项 */
export interface ChatExportDownloadOptions {
  /** 决定扩展名与 MIME，默认 `json` */
  format?: "json" | "markdown";
  /** 自定义文件名（不含路径）。缺省按时间戳生成；会做非法字符清理 */
  filename?: string;
}

/** 各格式的扩展名与 MIME */
const FORMAT_META = {
  json: { ext: "json", mime: "application/json;charset=utf-8" },
  markdown: { ext: "md", mime: "text/markdown;charset=utf-8" },
} as const;

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** 时间戳片段：`20260922-101530`（本地时区，便于用户按导出时间辨认） */
function formatTimestamp(now: number): string {
  const date = new Date(now);
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  );
}

/**
 * 清理文件名中的非法字符。
 *
 * 消费方常拿会话标题当文件名，而标题来自用户输入——可能含 `/`、`:`、换行等。
 * 这些字符在 Windows 上会导致下载失败或落成别的路径，必须替换掉。
 */
export function sanitizeFilename(name: string): string {
  // eslint-disable-next-line no-control-regex
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim();
}

/** 生成默认文件名 */
export function buildChatExportFilename(
  format: "json" | "markdown" = "json",
  now: number = Date.now(),
): string {
  return `yd-chat-export-${formatTimestamp(now)}.${FORMAT_META[format].ext}`;
}

/**
 * 触发浏览器下载。
 *
 * 无 `document` / `URL.createObjectURL` 的环境（SSR、部分测试环境）返回 `false` 而**不抛错**
 * ——导出是次要操作，不该把整个页面拖崩。
 *
 * `revokeObjectURL` 放在宏任务里而不是 `click()` 之后立即调用：部分浏览器在下载真正
 * 开始前就释放 blob 会拿到空文件。
 *
 * @returns 是否真的发起了下载
 */
export function downloadChatExport(
  payload: string,
  options: ChatExportDownloadOptions = {},
): boolean {
  if (typeof document === "undefined" || typeof URL === "undefined") return false;
  if (typeof URL.createObjectURL !== "function") return false;

  const format = options.format ?? "json";
  const meta = FORMAT_META[format];
  const filename = sanitizeFilename(options.filename ?? "") || buildChatExportFilename(format);

  const blob = new Blob([payload], { type: meta.mime });
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = "noopener";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } catch {
    // 极少数环境不允许程序化点击（如无用户手势的弹窗拦截）——静默失败，调用方可自行降级
    URL.revokeObjectURL(url);
    return false;
  }

  setTimeout(() => URL.revokeObjectURL(url), 0);
  return true;
}
