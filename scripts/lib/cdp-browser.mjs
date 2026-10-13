/**
 * 真机探针共用启动层：Edge headless + CDP 连接。
 *
 * 为什么抽出来：`audit-sanitize-allowlist.mjs` / `audit-profile-tightening.mjs`
 * （以及 scripts/browser-verify-*.mjs）各自抄了一份启动逻辑。两份副本之间已经
 * 漂移出真实缺陷：
 *
 *   ① **固定调试端口**（9223 / 9225 / 9227）。上一次异常退出（`process.exit(2)`）
 *      留下的 Edge 实例不会立刻消亡，新脚本 spawn 的实例绑不上同一个端口，
 *      于是 `fetch(/json/list)` 连到的是**旧页面** —— 那里的 `setup` 从未执行，
 *      表现为偶发的 `window.__xxx is not a function`（实测踩到过）。
 *   ② 连上之后不校验「setup 是否真的落地」，缺陷 ① 就只能以一句难懂的报错暴露。
 *
 * 修法：`--remote-debugging-port=0` 让 Edge 自选端口，再从 user-data-dir 下的
 * `DevToolsActivePort` 读回真实端口；连接后由调用方断言关键全局函数存在
 * （见 `assertGlobals`）。
 */
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";

export const EDGE_CANDIDATES = [
  // 显式指定优先：一次性探针常在没有 Edge 的机器上跑，或想换渠道版本复现
  process.env.PROBE_BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
].filter(Boolean);

export async function findEdge() {
  for (const p of EDGE_CANDIDATES) if (existsSync(p)) return p;
  throw new Error("未找到 Edge");
}

/** CDP 客户端（与原脚本内实现逐字一致，避免「顺手改语义」） */
export class Cdp {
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
    // ⚠️ `set(method, [])` 这一行曾在「抽成共享模块」时被丢掉（副本与实现漂移的又一例）：
    // 首调 `!has` → `get` 拿到 undefined → TypeError；去掉 if 后变为**静默 no-op** ——
    // 监听永远不注册，`Runtime.exceptionThrown` 之类的页面异常会被静默吞掉。
    // 判据 = 「删掉这行，有没有测试会红」→ tests/scripts-lib-cdp-browser.test.ts。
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

/**
 * 起一个 headless Edge 并连上 CDP。
 *
 * @param {string} tag 用于拼临时 profile 目录名（日志排查用）
 * @param {Object} [options]
 * @param {string[]} [options.extraArgs] 追加的 Edge 启动参数
 * @param {string} [options.initialUrl] 初始页（默认 `about:blank`）
 * @param {RegExp|null} [options.pageUrlPattern] 只连匹配该 pattern 的 page target
 *   （Edge 会另开 `edge://` 页；默认过滤掉 `edge://` / `devtools://`）
 * @returns {Promise<{ cdp: Cdp, child: import("node:child_process").ChildProcess, close: () => void }>}
 */
export async function launchHeadlessEdge(tag, options = {}) {
  const edge = await findEdge();
  const profileDir = join(
    tmpdir(),
    `yd-probe-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  );
  const { mkdir } = await import("node:fs/promises");
  await mkdir(profileDir, { recursive: true });

  const initialUrl = options.initialUrl ?? "about:blank";
  const pageUrlPattern = options.pageUrlPattern ?? /^(https?|file|about):/;

  const child = spawn(
    edge,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=0",
      `--user-data-dir=${profileDir}`,
      "--no-proxy-server",
      "--proxy-bypass-list=<-loopback>",
      ...(options.extraArgs ?? []),
      initialUrl,
    ],
    { stdio: "ignore" },
  );

  const cleanup = () => {
    try {
      child.kill();
    } catch {
      /* ignore */
    }
  };
  process.once("exit", cleanup);

  // Edge 把真实端口写进 <user-data-dir>/DevToolsActivePort 首行
  const portFile = join(profileDir, "DevToolsActivePort");
  let port = null;
  for (let i = 0; i < 100; i++) {
    try {
      const text = await readFile(portFile, "utf8");
      const first = Number.parseInt(text.split("\n")[0] ?? "", 10);
      if (Number.isInteger(first) && first > 0) {
        port = first;
        break;
      }
    } catch {
      /* not up yet */
    }
    await delay(150);
  }
  if (port === null) {
    cleanup();
    throw new Error("未能从 DevToolsActivePort 读到调试端口");
  }

  let cdp = null;
  try {
    let page = null;
    for (let i = 0; i < 80; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`);
        const list = await res.json();
        page = list.find((t) => t.type === "page" && pageUrlPattern.test(t.url ?? ""));
        if (page?.webSocketDebuggerUrl) break;
      } catch {
        /* not up yet */
      }
      await delay(150);
    }
    if (!page?.webSocketDebuggerUrl) throw new Error("未找到 page target");
    cdp = await Cdp.connect(page.webSocketDebuggerUrl);
    await cdp.send("Runtime.enable");
    for (let i = 0; i < 60; i++) {
      try {
        const r = await cdp.eval("document.readyState");
        if (r === "complete" || r === "interactive") break;
      } catch {
        /* not ready */
      }
      await delay(150);
    }
    await delay(200);
  } catch (err) {
    cleanup();
    throw err;
  }

  return {
    cdp,
    child,
    close: () => {
      try {
        cdp?.close();
      } catch {
        /* ignore */
      }
      cleanup();
    },
  };
}

/**
 * 断言 setup 真的落地了（关键全局变量存在且类型相符）。
 *
 * ⚠️ 没有它，「连到了残留实例的旧页面」只会以一句 `window.__xxx is not a function`
 * 暴露 —— 难懂，且会被误判成「被测实现坏了」。
 * ⚠️ 类型要按实际期望写：mermaid 的默认导出是 **object**，写成 function 会误报
 * （实测踩过：断言本身因此红了一次）。
 *
 * @param {Cdp} cdp
 * @param {string[] | Record<string, string>} spec 名字数组（默认期望 `function`）或 `名字 → typeof 期望`
 * @param {string} [label]
 */
export async function assertGlobals(cdp, spec, label = "setup") {
  const entries = Array.isArray(spec)
    ? spec.map((name) => [name, "function"])
    : Object.entries(spec);
  const missing = [];
  for (const [name, expected] of entries) {
    const t = await cdp.eval(`typeof ${name}`);
    if (t !== expected) missing.push(`${name}(${t}，期望 ${expected})`);
  }
  if (missing.length > 0) {
    throw new Error(
      `${label} 未在页面落地：${missing.join("、")} —— 疑似连到了残留的 Edge 实例（旧页面）`,
    );
  }
}
