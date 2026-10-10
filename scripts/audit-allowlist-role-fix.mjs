/**
 * 真机核验：给 `sanitizeMermaidSvg` 显式补 `ADD_ATTR: ["role"]` 后，
 * 能否在**去掉 html 档**的同时保住 mermaid 的 ARIA `role`（承接前两个核验）。
 *
 * 前情：
 *   - `htmlLabels:false` 下 mermaid 产物**零 foreignObject、零 HTML 元素**；
 *   - 收窄为 svg-only 后，8 类图唯一差异是丢了 `role="graphics-document document"`；
 *   - 即 html 档的唯一实际作用 = 保 `role`，代价 = 放开整套 HTML 元素与属性。
 *
 * 本核验验证目标配置：
 *   USE_PROFILES: { svg: true, svgFilters: true } + ADD_ATTR: ["role"]
 * 期望：与现行 html+svg 产物的 `role` 保留情况一致，且无 HTML 元素被放行。
 *
 * 同时做 XSS 回归：确认去掉 html 档后攻击面**只减不增**。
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
  const profileDir = join(tmpdir(), `yd-audit8d-${Date.now()}`);
  const dbgPort = 9226;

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
        const p = typeof DOMPurify !== "undefined" ? DOMPurify : window.DOMPurify;
        window.__purify = p;
        // 现行配置
        window.__current = (svg) => p.sanitize(svg, { USE_PROFILES: { html: true, svg: true, svgFilters: true } });
        // 候选配置：去 html 档 + 显式保 role
        window.__candidate = (svg) => p.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true }, ADD_ATTR: ["role"] });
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
      { id: "flowchart-LR", code: "graph LR\n  A[开始] -->|成功| B[处理]\n  B -->|失败| C[重试]" },
      {
        id: "flowchart-TD",
        code: "graph TD\n  X[请求] -->|校验通过| Y[执行]\n  Y -->|异常| Z[回滚]",
      },
      { id: "sequence", code: "sequenceDiagram\n  Alice->>Bob: 你好\n  Bob-->>Alice: 你也好" },
      { id: "pie", code: 'pie title 占比\n  "A" : 40\n  "B" : 35\n  "C" : 25' },
      {
        id: "classDiagram",
        code: "classDiagram\n  class Animal {\n    +String name\n    +makeSound()\n  }",
      },
      { id: "stateDiagram", code: "stateDiagram-v2\n  [*] --> 待机\n  待机 --> 运行: 启动" },
      { id: "er", code: "erDiagram\n  USER ||--o{ ORDER : places" },
      {
        id: "gantt",
        code: "gantt\n  title 计划\n  dateFormat YYYY-MM-DD\n  section 阶段一\n  任务A :a1, 2024-01-01, 30d",
      },
      {
        id: "journey",
        code: "journey\n  title 用户旅程\n  section 浏览\n    打开页面: 5: 用户\n    搜索: 4: 用户",
      },
      { id: "mindmap", code: "mindmap\n  root((主题))\n    分支一\n    分支二" },
      {
        id: "quadrant",
        code: "quadrantChart\n  title 象限\n  x-axis 低 --> 高\n  y-axis 低 --> 高\n  点A: [0.3, 0.6]",
      },
      {
        id: "gitgraph",
        code: "gitGraph\n  commit\n  branch dev\n  commit\n  checkout main\n  merge dev",
      },
    ];

    const results = [];
    for (const d of diagrams) {
      const out = await cdp.eval(`
        (async () => {
          let svgRaw;
          try {
            const r = await window.__mermaid.render("id" + Math.random().toString(36).slice(2), ${JSON.stringify(d.code)});
            svgRaw = typeof r === "string" ? r : r.svg;
          } catch (e) {
            return { error: String(e).slice(0, 120) };
          }
          const c = window.__current(svgRaw);
          const k = window.__candidate(svgRaw);
          const roleOf = (s) => (s.match(/<svg[^>]*\\brole="([^"]*)"/) || [])[1] ?? null;
          return {
            rawRole: roleOf(svgRaw),
            currentRole: roleOf(c),
            candidateRole: roleOf(k),
            currentLen: c.length,
            candidateLen: k.length,
            candidateFO: (k.match(/foreignObject/g) || []).length,
            // 候选配置是否仍放行 HTML 元素
            candidateHtmlTags: (k.match(/<(div|span|p|iframe|img|script|form|input|button|object|embed|table|section)\\b/gi) || []).length,
            currentHtmlTags: (c.match(/<(div|span|p|iframe|img|script|form|input|button|object|embed|table|section)\\b/gi) || []).length,
          };
        })()
      `);
      results.push({ ...d, ...out });
    }

    console.log("\n=== 审计 #8 终局：svg-only + ADD_ATTR['role'] 是否与现行等价 ===\n");
    let roleLost = 0;
    let htmlLeak = 0;
    let errs = 0;
    for (const r of results) {
      if (r.error) {
        errs++;
        console.log(`[${r.id}] ⚪ 渲染跳过（${r.error}）`);
        continue;
      }
      const keepRole = r.rawRole == null || r.currentRole === r.candidateRole;
      if (!keepRole) roleLost++;
      if (r.candidateHtmlTags > 0) htmlLeak++;
      console.log(
        `${keepRole ? "✅" : "❌"} [${r.id}] role: raw=${JSON.stringify(r.rawRole)} current=${JSON.stringify(r.currentRole)} candidate=${JSON.stringify(r.candidateRole)}`,
      );
      console.log(
        `     HTML 元素放行数: current=${r.currentHtmlTags} candidate=${r.candidateHtmlTags}`,
      );
    }

    // XSS 回归：候选配置不得比现行更宽松
    const payloads = [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><image href="x" onerror="window.__p=1"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><foreignObject width="9" height="9"><img xmlns="http://www.w3.org/1999/xhtml" src="x" onerror="window.__p=1"></foreignObject></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><a href="javascript:window.__p=1"><text>x</text></a></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>window.__p=1</script></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="9" height="9" onclick="window.__p=1"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><foreignObject width="9" height="9"><iframe xmlns="http://www.w3.org/1999/xhtml" src="javascript:window.__p=1"></iframe></foreignObject></svg>',
    ];
    const xss = await cdp.eval(`
      (() => {
        window.__p = 0;
        const payloads = ${JSON.stringify(payloads)};
        const verdicts = [];
        for (const raw of payloads) {
          const k = window.__candidate(raw);
          window.__p = 0;
          const host = document.createElement("div");
          host.innerHTML = k;
          document.body.appendChild(host);
          host.remove();
          verdicts.push({ executed: window.__p, stillHasOn: /\\son[a-z]+=/i.test(k), stillHasJs: /javascript:/i.test(k), hasHtml: /<(iframe|script|img|div)\\b/i.test(k) });
        }
        return verdicts;
      })()
    `);

    console.log("\n【XSS 回归 — 候选配置】");
    let xssFail = 0;
    payloads.forEach((p, i) => {
      const v = xss[i];
      const ok = v.executed === 0 && !v.stillHasOn && !v.stillHasJs && !v.hasHtml;
      if (!ok) xssFail++;
      console.log(
        `${ok ? "✅" : "❌"} 载荷 ${i + 1}: executed=${v.executed} on*=保留:${v.stillHasOn} javascript:保留:${v.stillHasJs} HTML元素保留:${v.hasHtml}`,
      );
    });

    console.log(
      `\n结论：role 丢失 ${roleLost} 例 · HTML 泄漏 ${htmlLeak} 例 · 渲染跳过 ${errs} 例 · XSS 失败 ${xssFail} 例`,
    );
    const pass = roleLost === 0 && htmlLeak === 0 && xssFail === 0;
    console.log(
      pass
        ? "✅ 候选配置（svg-only + ADD_ATTR role）与现行 ARIA 等价且不更宽松"
        : "❌ 候选配置存在退化",
    );
    process.exitCode = pass ? 0 : 1;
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
