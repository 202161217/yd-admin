/**
 * 真机浏览器核验：AI 交互实验场（docs/ai/playground.md）五个场景。
 *
 * 为什么需要它：`docs/ai/**` 的 demo 不在 `tests/**` 里，`tsconfig.json` 的 include
 * 也不含 `docs/**`，所以 `pnpm check`（六项守卫）与 `vp test` **都拦不住**
 * 「传了不存在的 prop」「交互根本没接线」这类缺陷 —— 它们只在真浏览器里表现为
 * 静默失效（空盒子 / 点了没反应）。R23 的 `:content` 事故就是这么漏出去的。
 *
 * 做法：自带一个静态服务托管 `docs/.vitepress/dist`，用系统浏览器 headless 打开页面，
 * 通过 CDP 真实点击 / 悬停 / 聚焦，再读回 demo 暴露的 `data-*` 状态做断言。
 *
 * 用法：
 *   node scripts/browser-verify.mjs                     # 用自带静态服务跑 dist
 *   VERIFY_BASE=http://127.0.0.1:5173 node scripts/browser-verify.mjs   # 指向 docs:dev
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const ROOT = resolve(import.meta.dirname, "..");
const DIST = join(ROOT, "docs", ".vitepress", "dist");

const EDGE_CANDIDATES = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ico": "image/x-icon",
  ".map": "application/json; charset=utf-8",
};

/**
 * 已知存量 console 报错（只许收缩、不许新增）。
 *
 * ⚠️ 这是**记账**不是**豁免**：任何不在此清单里的 console 报错都会让核验失败。
 * 加进来之前先确认「确实与本页的验收目标无关、且是存量」。
 */
const KNOWN_CONSOLE_MESSAGES = [
  {
    pattern: "Hydration completed but contains mismatches.",
    reason:
      "计划 K2：带 demo 的文档页在生产构建下报 hydration mismatch。" +
      "R6/R10 时代就存在（/components/streaming-markdown、/components/chat-page 同样复现），" +
      "且只在生产构建出现（VitePress dev 不做 SSR hydration），与本次 5 个验收场景无关。",
  },
];

const results = [];
let failures = 0;

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  if (!ok) failures += 1;
  const mark = ok ? "✅" : "❌";
  console.log(`${mark} ${name}${detail ? ` — ${detail}` : ""}`);
}

/* ── 静态服务 ───────────────────────────────────────────────────────────── */

function startStaticServer() {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      let pathname = decodeURIComponent(url.pathname);
      if (pathname.endsWith("/")) pathname += "index.html";
      const target = normalize(join(DIST, pathname));
      if (!target.startsWith(DIST + sep)) {
        res.writeHead(403).end("forbidden");
        return;
      }
      const info = await stat(target).catch(() => null);
      if (!info || !info.isFile()) {
        res.writeHead(404).end("not found");
        return;
      }
      const body = await readFile(target);
      res.writeHead(200, { "content-type": MIME[extname(target)] ?? "application/octet-stream" });
      res.end(body);
    } catch (error) {
      res.writeHead(500).end(String(error));
    }
  });
  return new Promise((resolveServer) => {
    server.listen(0, "127.0.0.1", () => resolveServer(server));
  });
}

/* ── CDP 客户端 ─────────────────────────────────────────────────────────── */

class Cdp {
  constructor(socket) {
    this.socket = socket;
    this.seq = 0;
    this.pending = new Map();
    this.listeners = new Map();
  }

  static async connect(wsUrl) {
    const socket = new WebSocket(wsUrl);
    await new Promise((res, rej) => {
      socket.onopen = res;
      socket.onerror = () => rej(new Error(`无法连接 CDP：${wsUrl}`));
    });
    const cdp = new Cdp(socket);
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id && cdp.pending.has(message.id)) {
        const { resolve: done, reject: fail } = cdp.pending.get(message.id);
        cdp.pending.delete(message.id);
        if (message.error) fail(new Error(JSON.stringify(message.error)));
        else done(message.result);
        return;
      }
      if (message.method) {
        for (const handler of cdp.listeners.get(message.method) ?? []) handler(message.params);
      }
    };
    return cdp;
  }

  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((done, fail) => {
      this.pending.set(id, { resolve: done, reject: fail });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, handler) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(handler);
  }

  async eval(expression) {
    const result = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      const detail = result.exceptionDetails.exception?.description ?? result.exceptionDetails.text;
      throw new Error(`页面内求值失败：${detail}`);
    }
    return result.result.value;
  }

  close() {
    this.socket.close();
  }
}

async function waitFor(cdp, expression, label, timeout = 10000) {
  const started = Date.now();
  for (;;) {
    if (await cdp.eval(expression)) return;
    if (Date.now() - started > timeout) throw new Error(`超时等待：${label}`);
    await delay(80);
  }
}

const q = (selector) => JSON.stringify(selector);

async function click(cdp, selector) {
  const ok = await cdp.eval(
    `(() => { const el = document.querySelector(${q(selector)}); if (!el) return false; el.click(); return true; })()`,
  );
  if (!ok) throw new Error(`找不到可点击元素：${selector}`);
}

async function hover(cdp, selector) {
  const point = await cdp.eval(`(() => {
    const el = document.querySelector(${q(selector)});
    if (!el) return null;
    el.scrollIntoView({ block: "center" });
    const rect = el.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  })()`);
  if (!point) throw new Error(`找不到可悬停元素：${selector}`);
  await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0, buttons: 0 });
  await delay(60);
  await cdp.send("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x: point.x,
    y: point.y,
    buttons: 0,
  });
  await delay(60);
}

const attr = (selector, name) =>
  `(document.querySelector(${q(selector)})?.getAttribute(${q(name)}) ?? null)`;

/* ── 五个场景 ───────────────────────────────────────────────────────────── */

async function scenarioStreamingSelection(cdp) {
  const name = "场景 1 · 长回答流式：选区不丢";
  try {
    await click(cdp, '[data-verify="ss-reset"]');
    await click(cdp, '[data-verify="ss-start"]');
    await waitFor(
      cdp,
      `(${attr('[data-verify="ss-status"]', "data-streaming")}) === "true"`,
      "流式开始",
    );
    // 等到中段小节出现，说明前面几个块已经稳定、不会再被重建
    await waitFor(
      cdp,
      `document.querySelector('[data-verify="streaming-selection"]').textContent.includes("成本与毛利")`,
      "前段块稳定",
      15000,
    );

    const selected = await cdp.eval(`(() => {
      const box = document.querySelector('[data-verify="streaming-selection"]');
      const block = box.querySelector("p");
      if (!block) return null;
      const range = document.createRange();
      range.selectNodeContents(block);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      return { length: selection.toString().length };
    })()`);
    if (!selected || selected.length === 0) {
      record(name, false, "没能建立选区");
      return;
    }

    // 再放几个分片进来
    await delay(1500);

    const after = await cdp.eval(`(() => {
      const selection = window.getSelection();
      return {
        length: selection.toString().length,
        alive: Boolean(selection.anchorNode && selection.anchorNode.isConnected),
      };
    })()`);

    const ok = after.length === selected.length && after.alive;
    record(
      name,
      ok,
      ok
        ? `选区保持 ${after.length} 字，锚点仍挂载`
        : `选区从 ${selected.length} 字变为 ${after.length} 字，锚点挂载=${after.alive}`,
    );
  } catch (error) {
    record(name, false, error.message);
  }
}

async function scenarioApprovalResume(cdp) {
  const name = "场景 2 · 审批续跑：interrupt → approve → resume";
  try {
    await click(cdp, '[data-verify="ar-send"]');
    await waitFor(
      cdp,
      `(${attr('[data-verify="ar-status"]', "data-pending")}) === "true"`,
      "挂起待审批",
    );
    const suspendedStreaming = await cdp.eval(attr('[data-verify="ar-status"]', "data-streaming"));
    if (suspendedStreaming !== "true") {
      record(name, false, `挂起时 isStreaming 应为 true，实际 ${suspendedStreaming}`);
      return;
    }

    await click(cdp, '[data-verify="ar-approve"]');
    await waitFor(
      cdp,
      `(${attr('[data-verify="ar-status"]', "data-pending")}) === "false" && (${attr('[data-verify="ar-status"]', "data-streaming")}) === "false"`,
      "续跑完成",
    );

    const state = await cdp.eval(`(() => {
      const box = document.querySelector('[data-verify="approval-resume"]');
      const tool = box.querySelector("[data-tool-status]");
      return {
        text: box.textContent,
        messageCount: Number(${attr('[data-verify="ar-status"]', "data-message-count")}),
        toolStatus: tool?.getAttribute("data-tool-status") ?? null,
      };
    })()`);

    const ok = state.text.includes("1,284,000") && state.messageCount === 2;
    record(
      name,
      ok,
      ok
        ? `续跑结果已追加到同一条消息（消息数 ${state.messageCount}，工具状态 ${state.toolStatus}）`
        : `消息数 ${state.messageCount}，含结果=${state.text.includes("1,284,000")}`,
    );
  } catch (error) {
    record(name, false, error.message);
  }
}

async function scenarioBranchSwitch(cdp) {
  const name = "场景 3 · 重新生成：上一版不丢 + 版本切换";
  try {
    await click(cdp, '[data-verify="bs-send"]');
    await waitFor(
      cdp,
      `(${attr('[data-verify="bs-status"]', "data-version-count")}) === "1" && (${attr('[data-verify="bs-status"]', "data-streaming")}) === "false"`,
      "首版完成",
    );
    const firstText = await cdp.eval(attr('[data-verify="bs-status"]', "data-active-text"));

    await click(cdp, '[data-verify="bs-regenerate"]');
    await waitFor(
      cdp,
      `(${attr('[data-verify="bs-status"]', "data-version-count")}) === "2" && (${attr('[data-verify="bs-status"]', "data-streaming")}) === "false"`,
      "第二版完成",
    );
    const secondText = await cdp.eval(attr('[data-verify="bs-status"]', "data-active-text"));

    // 切回上一版
    await click(cdp, '[data-verify="branch-switch"] .yd-message-actions__versions button');
    await waitFor(
      cdp,
      `(${attr('[data-verify="bs-status"]', "data-version-index")}) === "0"`,
      "切回版本 1",
    );
    const backText = await cdp.eval(attr('[data-verify="bs-status"]', "data-active-text"));

    const ok =
      firstText.includes("版本 A") && secondText.includes("版本 B") && backText === firstText;
    record(
      name,
      ok,
      ok
        ? `版本 A/B 都还在，切回后内容一致（${backText.slice(0, 18)}…）`
        : `A=${firstText.slice(0, 12)} B=${secondText.slice(0, 12)} 切回=${backText.slice(0, 12)}`,
    );
  } catch (error) {
    record(name, false, error.message);
  }
}

async function scenarioCitationHover(cdp) {
  const name = "场景 4 · 行内引用：hover / 键盘聚焦预览卡";
  try {
    await hover(cdp, '[data-verify="citation-hover"] .yd-inline-citation');
    await waitFor(
      cdp,
      `(${attr('[data-verify="ch-status"]', "data-preview-open")}) === "true"`,
      "hover 展开预览卡",
    );
    const hoverText = await cdp.eval(attr('[data-verify="ch-status"]', "data-preview-text"));
    const interactive = await cdp.eval(
      `document.querySelector(".yd-inline-citation__preview")?.querySelectorAll("a,button,[tabindex]").length ?? -1`,
    );

    // 移开鼠标
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 4, y: 4, buttons: 0 });
    await waitFor(
      cdp,
      `(${attr('[data-verify="ch-status"]', "data-preview-open")}) === "false"`,
      "移开后收起",
    );

    // 键盘聚焦等价：必须是**真实 Tab 导航**。
    // ⚠️ 直接 `el.focus()` 测不出来 —— `usePopper` 用 `keyboardNavigating` 标志把
    // 「键盘聚焦」与「鼠标点击导致的聚焦」区分开（否则点一下就把 hover 浮层留在屏幕上），
    // 该标志只在 `keydown` 的 `key === "Tab"` 时置位。所以先聚焦前一个可聚焦元素，
    // 再真按一次 Tab 把焦点移进来。
    const prepared = await cdp.eval(`(() => {
      const link = document.querySelector(
        '[data-verify="citation-hover"] .yd-inline-citation a, [data-verify="citation-hover"] .yd-inline-citation button',
      );
      if (!link) return { ok: false, reason: "找不到引用触发元素" };
      const focusables = Array.from(
        document.querySelectorAll(
          'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.getClientRects().length > 0);
      const index = focusables.indexOf(link);
      if (index <= 0) return { ok: false, reason: "没有前置可聚焦元素，index=" + index };
      focusables[index - 1].focus();
      return { ok: document.activeElement === focusables[index - 1] };
    })()`);
    if (!prepared.ok) {
      record(name, false, `键盘路径准备失败：${prepared.reason}`);
      return;
    }

    const tab = { key: "Tab", code: "Tab", windowsVirtualKeyCode: 9, nativeVirtualKeyCode: 9 };
    await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", ...tab });
    await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", ...tab });

    const focused = await cdp.eval(`(() => {
      const link = document.querySelector(
        '[data-verify="citation-hover"] .yd-inline-citation a, [data-verify="citation-hover"] .yd-inline-citation button',
      );
      return document.activeElement === link;
    })()`);
    await waitFor(
      cdp,
      `(${attr('[data-verify="ch-status"]', "data-preview-open")}) === "true"`,
      "键盘聚焦展开预览卡",
    );

    const ok = hoverText.includes("2026 Q3 经营分析") && interactive === 0 && focused;
    record(
      name,
      ok,
      ok
        ? "hover 与键盘聚焦均可展开，卡片内无交互元素"
        : `卡片文案命中=${hoverText.includes("2026 Q3")} 交互元素=${interactive} 键盘聚焦=${focused}`,
    );
  } catch (error) {
    record(name, false, error.message);
  }
}

async function scenarioVoiceInput(cdp) {
  const name = "场景 5 · 语音：录音 → 文本或降级为附件";
  try {
    const speechSupported = await cdp.eval(
      attr('[data-verify="vi-status"]', "data-speech-supported"),
    );

    await click(cdp, ".yd-voice-input__btn");
    await waitFor(
      cdp,
      `(${attr('[data-verify="vi-status"]', "data-recording")}) === "true" || (${attr('[data-verify="vi-status"]', "data-error")}) !== ""`,
      "进入录音态",
      8000,
    );
    const recording = await cdp.eval(attr('[data-verify="vi-status"]', "data-recording"));

    if (recording !== "true") {
      const message = await cdp.eval(attr('[data-verify="vi-status"]', "data-error"));
      record(name, false, `录音未能启动：${message}`);
      return;
    }

    // ⚠️ 不能只等一个固定时长再停。
    //
    // 「进入录音态」只代表 `start()` 已经返回 true，此刻 `MediaRecorder` 往往还没
    // 真正开始吐数据；而 `getUserMedia` + 编码器协商在**全新 profile 的首次调用**
    // 时明显更慢（实测同是等 1200ms，首轮 blobSize=0，第二三轮 11~12KB）。
    // 于是「等一下再停」在首轮会停在一个还没产出任何 chunk 的 recorder 上，
    // `onstop` 里 `new Blob([])` 就是 0 字节 —— 功能没坏，是**测量窗口被一次性
    // 开销整段吃掉**（与项目记忆里「首次 AES-GCM 写入 762ms」同一类根因）。
    //
    // 正确做法：等一个**录音期间就存在**的活信号。`blobSize` 要 `stop` 之后才有值，
    // 所以用 demo 暴露的 `liveSeconds`（录音中每秒 +1），等到 ≥ 2 秒再停，
    // 保证 recorder 至少跑过一个完整采样周期。
    await waitFor(
      cdp,
      `Number(${attr('[data-verify="vi-status"]', "data-live-seconds")}) >= 2 || (${attr('[data-verify="vi-status"]', "data-recording")}) === "false"`,
      "录音持续 2 秒以上",
      20000,
    );

    await click(cdp, ".yd-voice-input__btn");
    await waitFor(
      cdp,
      `(${attr('[data-verify="vi-status"]', "data-recording")}) === "false"`,
      "录音收尾",
    );
    await delay(400);

    const state = await cdp.eval(`(() => ({
      textLength: Number(${attr('[data-verify="vi-status"]', "data-text-length")}),
      blobSize: Number(${attr('[data-verify="vi-status"]', "data-blob-size")}),
      fallback: ${attr('[data-verify="vi-status"]', "data-fallback")},
      error: ${attr('[data-verify="vi-status"]', "data-error")},
    }))()`);

    const producedAudio = state.blobSize > 0;
    const ok = producedAudio && (state.textLength > 0 || state.fallback === "true");
    record(
      name,
      ok,
      ok
        ? `识别能力=${speechSupported === "true" ? "可用" : "不可用"}；产出 ${state.blobSize} 字节音频，` +
            (state.textLength > 0 ? `识别文本 ${state.textLength} 字` : "按预期降级为纯附件")
        : `blob=${state.blobSize} 文本=${state.textLength} fallback=${state.fallback} error=${state.error}`,
    );
  } catch (error) {
    record(name, false, error.message);
  }
}

/* ── 主流程 ─────────────────────────────────────────────────────────────── */

async function main() {
  const edge = EDGE_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!edge) {
    console.error("找不到 Edge 可执行文件，候选：", EDGE_CANDIDATES.join(", "));
    process.exit(2);
  }

  let server = null;
  let base = process.env.VERIFY_BASE;
  if (!base) {
    if (!existsSync(join(DIST, "ai", "playground.html"))) {
      console.error(`缺少产物 ${join(DIST, "ai", "playground.html")}，请先跑 pnpm docs:build`);
      process.exit(2);
    }
    server = await startStaticServer();
    base = `http://127.0.0.1:${server.address().port}`;
  }

  const port = 9333 + Math.floor(Math.random() * 200);
  // ⚠️ 每次跑用**独立** profile：复用同一个目录时，上一轮尚未完全退出的 Edge 会占住
  // profile，新进程可能直接把请求转交给旧实例（于是页面还是旧代码，核验结果不可信）。
  const profileDir = join(ROOT, ".a11y-shots", `.edge-profile-${process.pid}-${Date.now()}`);
  const browser = spawn(
    edge,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--hide-scrollbars",
      `--user-data-dir=${profileDir}`,
      `--remote-debugging-port=${port}`,
      "--window-size=1280,900",
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  let cdp = null;
  try {
    const target = await (async () => {
      const started = Date.now();
      for (;;) {
        try {
          const response = await fetch(`http://127.0.0.1:${port}/json/list`);
          const targets = await response.json();
          const page = targets.find((item) => item.type === "page" && item.webSocketDebuggerUrl);
          if (page) return page;
        } catch {
          /* 浏览器还没起来 */
        }
        if (Date.now() - started > 20000) throw new Error("等待浏览器调试端口超时");
        await delay(300);
      }
    })();

    cdp = await Cdp.connect(target.webSocketDebuggerUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    const exceptions = [];
    const consoleMessages = [];
    cdp.on("Runtime.exceptionThrown", (params) => {
      exceptions.push(params.exceptionDetails?.exception?.description ?? "unknown");
    });
    cdp.on("Runtime.consoleAPICalled", (params) => {
      if (params.type === "error" || params.type === "warning") {
        consoleMessages.push(
          `[${params.type}] ` +
            params.args.map((arg) => arg.value ?? arg.description ?? "").join(" "),
        );
      }
    });

    const url = `${base}${process.env.VERIFY_PATH ?? (server ? "/ai/playground.html" : "/ai/playground")}`;
    await cdp.send("Page.navigate", { url });
    await waitFor(
      cdp,
      `document.querySelector('[data-verify="streaming-selection"]') !== null`,
      "页面挂载",
    );

    console.log(`\n核验目标：${url}\n`);

    await scenarioStreamingSelection(cdp);
    await scenarioApprovalResume(cdp);
    await scenarioBranchSwitch(cdp);
    await scenarioCitationHover(cdp);
    await scenarioVoiceInput(cdp);

    record("页面无未捕获异常", exceptions.length === 0, exceptions.slice(0, 3).join(" | "));

    // console 报错：已知存量记账、新增一律失败（与 naming-baseline 同一思路）。
    const unexpected = consoleMessages.filter(
      (message) => !KNOWN_CONSOLE_MESSAGES.some((known) => message.includes(known.pattern)),
    );
    const known = consoleMessages.length - unexpected.length;
    record(
      "console 无新增报错",
      unexpected.length === 0,
      unexpected.length === 0
        ? known > 0
          ? `${known} 条已知存量（见 K2），无新增`
          : "无任何报错"
        : `新增 ${unexpected.length} 条：\n    ${unexpected.slice(0, 5).join("\n    ")}`,
    );
  } finally {
    // 先让浏览器自己优雅退出（`browser.kill()` 只杀 launcher，Edge 的子进程会留在
    // 后台，累积起来既占内存，也会在下一轮抢 profile）
    try {
      await cdp?.send("Browser.close");
    } catch {
      /* 已经关了 */
    }
    await delay(400);
    cdp?.close();
    browser.kill();
    server?.close();
  }

  console.log(
    `\n合计 ${results.length} 项，通过 ${results.length - failures} 项，失败 ${failures} 项\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("核验脚本自身出错：", error);
  process.exit(2);
});
