/**
 * 真机核验：`foreignObject` 被 DOMPurify 剥除后，mermaid 图是否真的丢内容。
 *
 * 承接 `audit-sanitize-allowlist.mjs` 的发现：`sanitizeMermaidSvg` 的三档 profile
 * **实际不保留 `foreignObject`**，与函数注释「保留 html 档因为边标签可能产出 foreignObject」矛盾。
 *
 * 本脚本用真实 mermaid（vite 预打包 ESM）render 若干含**边标签**的图，
 * 对比「消毒前 vs 消毒后」的文本内容，量化实际丢了多少。
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { launchHeadlessEdge, assertGlobals } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");

const MIME = { ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8" };

async function main() {
  const vm = await import("node:vm");
  void vm;

  const depsDir = join(ROOT, "node_modules", ".vite", "deps");
  const dompurifyPath = join(ROOT, "node_modules", "dompurify", "dist", "purify.min.js");
  const dompurifySrc = await readFile(dompurifyPath, "utf8");

  // 起静态服务托管 .vite/deps（mermaid.js 用相对分块导入）+ 一个同源空白页。
  // ⚠️ 页面与模块必须同源：file:// 页 fetch http:// 会被跨源拦（CORS）。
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

  // ⚠️ 随机端口 + setup 落地断言：固定端口会连到上次残留实例的旧页面
  const { cdp, close } = await launchHeadlessEdge("audit8b-foreignobject", {
    initialUrl: `${base}/blank.html`,
    pageUrlPattern: /^http:\/\/127\.0\.0\.1/,
  });

  try {
    await cdp.eval(`
      (() => {
        ${dompurifySrc}
        window.__purify = typeof DOMPurify !== "undefined" ? DOMPurify : window.DOMPurify;
        window.__sanitizeMermaidSvg = (svg) =>
          window.__purify.sanitize(svg, { USE_PROFILES: { html: true, svg: true, svgFilters: true } });
        return true;
      })()
    `);

    // 动态 import mermaid（vite 预打包 ESM，含相对分块）
    await cdp.eval(`
      (async () => {
        const mod = await import(${JSON.stringify(`${base}/mermaid.js`)});
        window.__mermaid = mod.default;
        window.__mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "default",
          htmlLabels: false,
        });
        return true;
      })()
    `);

    // setup 落地断言：连到残留实例的旧页面时，这里就直接报清楚
    await assertGlobals(
      cdp,
      { __purify: "function", __sanitizeMermaidSvg: "function", __mermaid: "object" },
      "DOMPurify + mermaid 注入",
    );

    const diagrams = [
      {
        id: "1-LR-带边标签",
        code: "graph LR\n  A[开始] -->|成功| B[处理]\n  B -->|失败| C[重试]\n  C -->|超时| A",
      },
      {
        id: "2-TD-带边标签",
        code: "graph TD\n  X[请求] -->|校验通过| Y[执行]\n  Y -->|异常| Z[回滚]",
      },
      { id: "3-普通无标签", code: "graph LR\n  A[甲] --> B[乙] --> C[丙]" },
      { id: "4-节点含特殊字符", code: 'graph LR\n  A["含 < > & 的节点"] -->|边标签| B[结束]' },
    ];

    const results = [];
    for (const d of diagrams) {
      const out = await cdp.eval(`
        (async () => {
          const raw = await window.__mermaid.render("id" + Math.random().toString(36).slice(2), ${JSON.stringify(d.code)});
          const svgRaw = typeof raw === "string" ? raw : raw.svg;
          const clean = window.__sanitizeMermaidSvg(svgRaw);
          const count = (s, re) => (s.match(re) || []).length;
          // 文本采样：抓 <text> 与 foreignObject 内文本
          const domRaw = new DOMParser().parseFromString(svgRaw, "image/svg+xml");
          const domClean = new DOMParser().parseFromString(clean, "image/svg+xml");
          return {
            rawLen: svgRaw.length,
            cleanLen: clean.length,
            rawFO: count(svgRaw, /<foreignObject/g),
            cleanFO: count(clean, /<foreignObject/g),
            rawText: count(svgRaw, /<text/g),
            cleanText: count(clean, /<text/g),
            rawTextContent: (domRaw.documentElement.textContent || "").replace(/\\s+/g, " ").trim(),
            cleanTextContent: (domClean.documentElement.textContent || "").replace(/\\s+/g, " ").trim(),
          };
        })()
      `);
      results.push({ ...d, ...out });
    }

    console.log("\n=== 审计 #8 续：foreignObject 剥除对真实 mermaid 图的影响 ===\n");
    for (const r of results) {
      const lost = r.rawTextContent !== r.cleanTextContent;
      console.log(`[${r.id}] ${JSON.stringify(r.code.split("\n")[0])}`);
      console.log(`  foreignObject: ${r.rawFO} → ${r.cleanFO}`);
      console.log(`  <text> 数: ${r.rawText} → ${r.cleanText}`);
      console.log(`  文本(消毒前): ${r.rawTextContent.slice(0, 160)}`);
      console.log(`  文本(消毒后): ${r.cleanTextContent.slice(0, 160)}`);
      console.log(`  ${lost ? "❌ 文本内容丢失" : "✅ 文本一致"}\n`);
    }

    const anyLost = results.some((r) => r.rawTextContent !== r.cleanTextContent);
    const anyFO = results.some((r) => r.rawFO > 0);
    console.log(
      `结论：${anyFO ? (anyLost ? "❌ foreignObject 存在且剥除后丢内容" : "⚠️ foreignObject 存在但未丢文本") : "✅ 无 foreignObject（htmlLabels:false 下不需保留）"}`,
    );
  } finally {
    close();
    server.close();
  }
}

main().catch((err) => {
  console.error("核验失败：", err);
  process.exit(2);
});
