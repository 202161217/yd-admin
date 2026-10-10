/**
 * 真机核验：把 `sanitizeMermaidSvg` 的 profile 从 html+svg 收窄为 svg-only，
 * 对真实 mermaid 产物是否 no-op（承接 audit-foreignobject-impact.mjs）。
 *
 * 假设：`htmlLabels:false` 下 mermaid 产物**不含 foreignObject 等 HTML 元素**
 * → `html` profile 纯属多余攻击面，去掉后产物应逐字节相同。
 *
 * 判据 = 对多类图，「html+svg 消毒产物」与「svg-only 消毒产物」**完全相等**。
 * 若相等 ⇒ 收窄安全且零代价；若不等 ⇒ 必须保留 html 档，需逐一审查差异。
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";

const ROOT = resolve(import.meta.dirname, "..");
const EDGE_CANDIDATES = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
];
const MIME = { ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8" };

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
  const depsDir = join(ROOT, "node_modules", ".vite", "deps");
  const dompurifySrc = await readFile(
    join(ROOT, "node_modules", "dompurify", "dist", "purify.min.js"),
    "utf8",
  );

  const server = createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url ?? "/").split("?")[0]);
      if (urlPath === "/" || urlPath === "/blank.html") {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end("<!doctype html><html><body></body></html>");
        return;
      }
      const file = join(depsDir, urlPath.replace(/^\//, ""));
      const body = await readFile(file);
      res.writeHead(200, {
        "content-type": MIME[extname(file)] ?? "application/octet-stream",
        "access-control-allow-origin": "*",
      });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end("404");
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  const profileDir = join(tmpdir(), `yd-audit8c-${Date.now()}`);
  const dbgPort = 9225;

  const child = spawn(
    edge,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      `--remote-debugging-port=${dbgPort}`,
      `--user-data-dir=${profileDir}`,
      "--no-proxy-server",
      "--proxy-bypass-list=<-loopback>",
      `${base}/blank.html`,
    ],
    { stdio: "ignore" },
  );

  let cdp;
  try {
    let page = null;
    for (let i = 0; i < 80; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${dbgPort}/json/list`);
        const list = await res.json();
        page = list.find((t) => t.type === "page" && t.url.startsWith("http://127.0.0.1"));
        if (page?.webSocketDebuggerUrl) break;
      } catch {
        /* not up */
      }
      await delay(150);
    }
    if (!page?.webSocketDebuggerUrl) throw new Error("未找到 page target");
    cdp = await Cdp.connect(page.webSocketDebuggerUrl);
    await cdp.send("Runtime.enable");
    await cdp.send("Page.enable");
    for (let i = 0; i < 60; i++) {
      try {
        const r = await cdp.eval("document.readyState");
        if (r === "complete" || r === "interactive") break;
      } catch {
        /* not ready */
      }
      await delay(150);
    }
    await delay(300);

    await cdp.eval(`
      (() => {
        ${dompurifySrc}
        window.__purify = typeof DOMPurify !== "undefined" ? DOMPurify : window.DOMPurify;
        window.__wide = (svg) => window.__purify.sanitize(svg, { USE_PROFILES: { html: true, svg: true, svgFilters: true } });
        window.__narrow = (svg) => window.__purify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true } });
        return true;
      })()
    `);

    await cdp.eval(`
      (async () => {
        const mod = await import(${JSON.stringify(`${base}/mermaid.js`)});
        window.__mermaid = mod.default;
        window.__mermaid.initialize({
          startOnLoad: false, securityLevel: "strict", theme: "default",
          htmlLabels: false, fontFamily: "inherit",
        });
        return true;
      })()
    `);

    const diagrams = [
      {
        id: "flowchart-LR",
        code: "graph LR\n  A[开始] -->|成功| B[处理]\n  B -->|失败| C[重试]\n  C -->|超时| A",
      },
      {
        id: "flowchart-TD",
        code: "graph TD\n  X[请求] -->|校验通过| Y[执行]\n  Y -->|异常| Z[回滚]",
      },
      {
        id: "sequence",
        code: "sequenceDiagram\n  Alice->>Bob: 你好\n  Bob-->>Alice: 你也好\n  Note over Alice,Bob: 双向问候",
      },
      { id: "pie", code: 'pie title 占比\n  "A" : 40\n  "B" : 35\n  "C" : 25' },
      {
        id: "classDiagram",
        code: "classDiagram\n  class Animal {\n    +String name\n    +makeSound()\n  }\n  Animal <|-- Dog",
      },
      {
        id: "stateDiagram",
        code: "stateDiagram-v2\n  [*] --> 待机\n  待机 --> 运行: 启动\n  运行 --> [*]: 停止",
      },
      {
        id: "er",
        code: "erDiagram\n  USER ||--o{ ORDER : places\n  ORDER ||--|{ LINE_ITEM : contains",
      },
      {
        id: "gantt",
        code: "gantt\n  title 计划\n  dateFormat YYYY-MM-DD\n  section 阶段一\n  任务A :a1, 2024-01-01, 30d",
      },
    ];

    const results = [];
    for (const d of diagrams) {
      const out = await cdp.eval(`
        (async () => {
          const r = await window.__mermaid.render("id" + Math.random().toString(36).slice(2), ${JSON.stringify(d.code)});
          const svgRaw = typeof r === "string" ? r : r.svg;
          const w = window.__wide(svgRaw);
          const n = window.__narrow(svgRaw);
          return {
            equal: w === n,
            rawLen: svgRaw.length,
            wideLen: w.length,
            narrowLen: n.length,
            rawFO: (svgRaw.match(/foreignObject/g) || []).length,
            wideFO: (w.match(/foreignObject/g) || []).length,
            narrowFO: (n.match(/foreignObject/g) || []).length,
            rawHtmlTags: (svgRaw.match(/<(div|span|p|img|iframe|script|section|table)\\b/gi) || []).length,
            firstDiff: w === n ? null : (() => {
              for (let i = 0; i < Math.max(w.length, n.length); i++) {
                if (w[i] !== n[i]) return w.slice(Math.max(0,i-60), i+60) + " ⟂ " + n.slice(Math.max(0,i-60), i+60);
              }
              return null;
            })(),
            // 逐条列出「wide 有、narrow 无」的属性/元素
            lostAttrs: (() => {
              const attrsOf = (s) => new Set((s.match(/ [a-zA-Z-]+(?==)/g) || []).map((a) => a.trim()));
              const w2 = attrsOf(w), n2 = attrsOf(n);
              return [...w2].filter((a) => !n2.has(a));
            })(),
            lostTags: (() => {
              const tagsOf = (s) => new Set((s.match(/<([a-zA-Z][a-zA-Z0-9-]*)/g) || []).map((t) => t.slice(1)));
              const w2 = tagsOf(w), n2 = tagsOf(n);
              return [...w2].filter((t) => !n2.has(t));
            })(),
          };
        })()
      `);
      results.push({ ...d, ...out });
    }

    console.log("\n=== 审计 #8 终局：收窄 profile（html+svg → svg-only）是否为 no-op ===\n");
    let mismatch = 0;
    for (const r of results) {
      if (!r.equal) mismatch++;
      console.log(`[${r.id}] ${r.equal ? "✅ 逐字节相同" : "❌ 有差异"}`);
      console.log(`  产物长度 raw=${r.rawLen} wide=${r.wideLen} narrow=${r.narrowLen}`);
      console.log(
        `  foreignObject: raw=${r.rawFO} wide=${r.wideFO} narrow=${r.narrowFO} | 原始 HTML 标签数=${r.rawHtmlTags}`,
      );
      if (r.lostTags?.length) console.log(`  ⬇️ narrow 丢失元素: ${r.lostTags.join(", ")}`);
      if (r.lostAttrs?.length) console.log(`  ⬇️ narrow 丢失属性: ${r.lostAttrs.join(", ")}`);
      if (r.firstDiff) console.log(`  首个差异: ${r.firstDiff}`);
    }
    console.log(
      `\n结论：${mismatch === 0 ? "✅ 全部 8 类图逐字节相同 → 可安全收窄为 svg-only" : `⚠️ ${mismatch} 类图有差异 → 需保留 html 档`}`,
    );
    process.exitCode = mismatch === 0 ? 0 : 1;
  } finally {
    try {
      cdp?.close();
    } catch {
      /* ignore */
    }
    child.kill();
    server.close();
  }
}

main().catch((err) => {
  console.error("核验失败：", err);
  process.exit(2);
});
