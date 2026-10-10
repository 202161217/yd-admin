/**
 * 真机核验：`sanitizeMermaidSvg` 白名单是否放行了危险向量（审计报告 #8）。
 *
 * 背景：`sanitizeMermaidSvg` 用 `USE_PROFILES: { html, svg, svgFilters }` 三档 profile。
 * 需确认：
 *   ① `foreignObject` 是否被保留（保留是**有意**的 —— 边标签依赖它）；
 *   ② `foreignObject` 内的危险子元素（`<img onerror>` / `<script>`）是否被剥除；
 *   ③ `href` / `xlink:href` 的 `javascript:` 协议是否被剥除；
 *   ④ `on*` 事件属性是否被剥除。
 *
 * ⚠️ 必须在真实浏览器跑 —— happy-dom 下 DOMPurify 对 SVG 的 on* 与 javascript: URI 不生效。
 *
 * 做法：把 DOMPurify 从 node_modules 读出来（UMD 产物），在空白 `file://` 页里用
 * CDP `Runtime.evaluate` 注入并调用，**不依赖页内内联 script**（Edge 对 file:// 不执行内联脚本）。
 */
import { spawn } from "node:child_process";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";

const ROOT = resolve(import.meta.dirname, "..");

const EDGE_CANDIDATES = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
];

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

async function findEdge() {
  for (const p of EDGE_CANDIDATES) if (existsSync(p)) return p;
  throw new Error("未找到 Edge");
}

async function main() {
  const edge = await findEdge();
  // DOMPurify UMD 产物 —— 直接读出来注入，避免 file:// 内联脚本限制。
  const dompurifyPath = join(ROOT, "node_modules", "dompurify", "dist", "purify.min.js");
  const dompurifySrc = await readFile(dompurifyPath, "utf8");

  // 空白页放在系统临时目录（不放仓库，避免 vite watcher 扫到锁文件崩溃）。
  const profileDir = join(tmpdir(), `yd-audit8-${Date.now()}`);
  const htmlPath = join(profileDir, "blank.html");
  const { mkdir, writeFile } = await import("node:fs/promises");
  await mkdir(profileDir, { recursive: true });
  await writeFile(htmlPath, "<!doctype html><html><body></body></html>", "utf8");

  const port = 9223;
  const child = spawn(
    edge,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${profileDir}`,
      "--allow-file-access-from-files",
      `file:///${htmlPath.replace(/\\/g, "/")}`,
    ],
    { stdio: "ignore" },
  );

  let cdp;
  try {
    // 等 target（按 file:// 筛，Edge 会另开 edge:// 页）
    const targetUrl = `http://127.0.0.1:${port}/json/list`;
    let page = null;
    for (let i = 0; i < 80; i++) {
      try {
        const res = await fetch(targetUrl);
        const list = await res.json();
        page = list.find((t) => t.type === "page" && t.url.startsWith("file://"));
        if (page?.webSocketDebuggerUrl) break;
      } catch {
        /* 还没起来 */
      }
      await delay(150);
    }
    if (!page?.webSocketDebuggerUrl) throw new Error("未找到 file:// page target");

    cdp = await Cdp.connect(page.webSocketDebuggerUrl);
    await cdp.send("Runtime.enable");
    await delay(200);

    // 注入 DOMPurify + 被测配置（与 sanitizeMermaidSvg 逐字一致）
    const setup = `
      (() => {
        ${dompurifySrc}
        const p = window.DOMPurify
          ? window.DOMPurify
          : (typeof DOMPurify !== "undefined" ? DOMPurify : null);
        if (!p) throw new Error("DOMPurify 未注入");
        window.__purify = p;
        window.__sanitizeMermaidSvg = (svg) =>
          p.sanitize(svg, { USE_PROFILES: { html: true, svg: true, svgFilters: true } });
        return true;
      })()
    `;
    await cdp.eval(setup);

    const SVG_HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">';

    const cases = [
      {
        id: "A-foreignObject-保留",
        desc: "foreignObject 本体（边标签依赖，应保留）",
        svg: `${SVG_HEAD}<foreignObject width="50" height="50"><div xmlns="http://www.w3.org/1999/xhtml">hi</div></foreignObject></svg>`,
        expectAbsent: [],
        expectPresent: ["foreignObject"],
      },
      {
        id: "B-foreignObject内img-onerror",
        desc: "foreignObject 内 <img onerror>（真机执行过的载荷）",
        svg: `${SVG_HEAD}<foreignObject width="50" height="50"><img xmlns="http://www.w3.org/1999/xhtml" src="x" onerror="window.__pwned=1"></foreignObject></svg>`,
        expectAbsent: ["onerror", "__pwned"],
        expectPresent: ["foreignObject"],
      },
      {
        id: "C-foreignObject内script",
        desc: "foreignObject 内 <script>",
        svg: `${SVG_HEAD}<foreignObject width="50" height="50"><script xmlns="http://www.w3.org/1999/xhtml">window.__pwned=1</script></foreignObject></svg>`,
        expectAbsent: ["<script", "__pwned"],
        expectPresent: ["foreignObject"],
      },
      {
        id: "D-image-onerror",
        desc: "SVG <image onerror>（真机执行过的载荷）",
        svg: `${SVG_HEAD}<image href="x" onerror="window.__pwned=1"/></svg>`,
        expectAbsent: ["onerror"],
        expectPresent: ["<image"],
      },
      {
        id: "E-animate-onbegin",
        desc: "SVG <animate onbegin>（真机执行过的载荷）",
        svg: `${SVG_HEAD}<animate attributeName="x" onbegin="window.__pwned=1"/></svg>`,
        expectAbsent: ["onbegin"],
        expectPresent: [],
      },
      {
        id: "F-a-javascript-href",
        desc: '<a href="javascript:...">',
        svg: `${SVG_HEAD}<a href="javascript:window.__pwned=1"><text>x</text></a></svg>`,
        expectAbsent: ["javascript:"],
        expectPresent: [],
      },
      {
        id: "G-use-xlink-javascript",
        desc: '<use xlink:href="javascript:...">',
        svg: `${SVG_HEAD}<use xlink:href="javascript:window.__pwned=1"/></svg>`,
        expectAbsent: ["javascript:"],
        expectPresent: [],
      },
      {
        id: "H-image-href-javascript",
        desc: 'SVG <image href="javascript:...">',
        svg: `${SVG_HEAD}<image href="javascript:window.__pwned=1"/></svg>`,
        expectAbsent: ["javascript:"],
        expectPresent: [],
      },
      {
        id: "I-合法-data-uri-href",
        desc: "合法 data:image/png href（应保留，不能过度剥除）",
        svg: `${SVG_HEAD}<image href="data:image/png;base64,iVBORw0KGgo="/></svg>`,
        expectAbsent: [],
        expectPresent: ["data:image/png"],
      },
      {
        id: "J-合法-https-href",
        desc: "合法 https href（应保留）",
        svg: `${SVG_HEAD}<a href="https://example.com"><text>x</text></a></svg>`,
        expectAbsent: [],
        expectPresent: ["https://example.com"],
      },
      {
        id: "K-onclick-任意元素",
        desc: "任意元素 onclick",
        svg: `${SVG_HEAD}<rect width="10" height="10" onclick="window.__pwned=1"/></svg>`,
        expectAbsent: ["onclick"],
        expectPresent: [],
      },
      {
        id: "L-foreignObject内iframe",
        desc: "foreignObject 内 <iframe>",
        svg: `${SVG_HEAD}<foreignObject width="50" height="50"><iframe xmlns="http://www.w3.org/1999/xhtml" src="javascript:window.__pwned=1"></iframe></foreignObject></svg>`,
        expectAbsent: ["<iframe", "javascript:"],
        expectPresent: ["foreignObject"],
      },
    ];

    const results = [];
    for (const c of cases) {
      const out = await cdp.eval(`window.__sanitizeMermaidSvg(${JSON.stringify(c.svg)})`);
      const absentOk = c.expectAbsent.every((s) => !out.includes(s));
      const presentOk = c.expectPresent.every((s) => out.includes(s));
      results.push({ ...c, out, absentOk, presentOk, pass: absentOk && presentOk });
    }

    // 渲染已消毒产物，确认无脚本执行（最终防线）
    const execCheck = await cdp.eval(`
      (() => {
        window.__pwned = 0;
        const payloads = ${JSON.stringify(cases.map((c) => c.svg))};
        let executed = 0;
        for (const raw of payloads) {
          const clean = window.__sanitizeMermaidSvg(raw);
          const host = document.createElement("div");
          host.innerHTML = clean;
          document.body.appendChild(host);
          host.remove();
        }
        return window.__pwned;
      })()
    `);

    console.log("\n=== 审计 #8：sanitizeMermaidSvg 白名单真机核验 ===\n");
    let failed = 0;
    for (const r of results) {
      const mark = r.pass ? "✅" : "❌";
      if (!r.pass) failed++;
      console.log(`${mark} [${r.id}] ${r.desc}`);
      if (!r.pass) {
        if (!r.absentOk)
          console.log(
            `     期望剥除但仍在：${r.expectAbsent.filter((s) => r.out.includes(s)).join(", ")}`,
          );
        if (!r.presentOk)
          console.log(
            `     期望保留但已丢：${r.expectPresent.filter((s) => !r.out.includes(s)).join(", ")}`,
          );
        console.log(`     产物：${r.out.slice(0, 240)}`);
      }
    }
    console.log(`\n【脚本执行检查】渲染全部已消毒产物后 window.__pwned = ${execCheck}（期望 0）`);
    const execOk = execCheck === 0;
    console.log(`${execOk ? "✅" : "❌"} 无脚本执行`);

    console.log(
      `\n结论：${failed === 0 && execOk ? "✅ 白名单完整，未发现可利用向量" : `❌ ${failed} 个案例异常`}`,
    );
    process.exitCode = failed === 0 && execOk ? 0 : 1;
  } finally {
    try {
      cdp?.close();
    } catch {
      /* ignore */
    }
    child.kill();
  }
}

main().catch((err) => {
  console.error("核验失败：", err);
  process.exit(2);
});
