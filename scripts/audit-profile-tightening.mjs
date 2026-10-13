/**
 * 真机核验：把 `sanitizeMermaidSvg` 的 profile 从 html+svg 收窄为 svg-only，
 * 对真实 mermaid 产物是否有代价（承接 audit-foreignobject-impact.mjs）。
 *
 * 假设：`htmlLabels:false` 下 mermaid 产物**不含 foreignObject 等 HTML 元素**
 * → `html` profile 纯属多余攻击面。
 *
 * ⚠️ **本脚本是历史探针，结论已过时过一次**：初版结论写「⚠️ 8 类图有差异 → 需保留 html 档」，
 * 但那 8 处差异**全部只是根 `<svg>` 上的 `role` 属性**（`lostTags` 全空、
 * `rawHtmlTags` 全 0）—— 按那个结论会为了一个属性保留整档 HTML 攻击面。
 * 正解已落在 `src/utils/mermaid-render.ts`：`svg` 档 + `ADD_ATTR: ["role"]`。
 *
 * 现在的判据（把「代价」钉在真实配置上）：
 *   ① `rawHtmlTags === 0` —— html 档到底买没买到东西；
 *   ② **生产配置消毒产物 === html+svg 消毒产物**（逐字节）—— 收窄 + `ADD_ATTR: role`
 *      之后是否与宽档**零差异**。相等 ⇒ 收窄零代价；不等 ⇒ 真的丢了东西，必须逐一审查。
 *   ③ 历史信息：宽档 vs 窄档（无 role）差在哪 —— 仅用于说明「当初差异只是 role」。
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { extractSanitizerConfig, sanitizeFnSource } from "./lib/mermaid-sanitize-config.mjs";
import { launchHeadlessEdge, assertGlobals } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const MIME = { ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8" };

/** 历史宽档 —— 对照臂（**不是被测对象**，故刻意硬编码） */
const WIDE_CONFIG = { USE_PROFILES: { html: true, svg: true, svgFilters: true } };
/** 裸窄档 —— 历史信息臂（**不是被测对象**，故刻意硬编码） */
const NARROW_CONFIG = { USE_PROFILES: { svg: true, svgFilters: true } };

async function main() {
  // 生产配置从源码提取（不硬编码副本 —— 副本漂移就是本脚本当初测错的原因）
  const { config: sanitizerConfig } = extractSanitizerConfig();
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
  // ⚠️ 随机端口 + setup 落地断言：固定端口会连到上次残留实例的旧页面
  // （本脚本 2026-10-13 就踩到过一次：注入的配置压根没执行，探针却全绿）。
  const { cdp, close } = await launchHeadlessEdge("audit8c-profile", {
    initialUrl: `${base}/blank.html`,
    pageUrlPattern: /^http:\/\/127\.0\.0\.1/,
  });

  try {
    await cdp.eval(`
      (() => {
        ${dompurifySrc}
        window.__purify = typeof DOMPurify !== "undefined" ? DOMPurify : window.DOMPurify;
        // ① 历史宽档（html + svg + svgFilters）—— 对照臂，刻意硬编码
        ${sanitizeFnSource("__wide", WIDE_CONFIG)}
        // ② 裸窄档（svg + svgFilters）—— 历史信息臂，刻意硬编码
        ${sanitizeFnSource("__narrow", NARROW_CONFIG)}
        // ③ 生产档 = 从源码提取的真实配置（窄档 + ADD_ATTR: ["role"]）
        ${sanitizeFnSource("__prod", sanitizerConfig)}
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

    // setup 落地断言：连到残留实例的旧页面时，这里就直接报清楚
    // （否则只会以 `window.__wide is not a function` 这种难懂报错暴露）
    // ⚠️ `__mermaid` 是模块默认导出 → object，不是 function
    await assertGlobals(
      cdp,
      {
        __purify: "function",
        __wide: "function",
        __narrow: "function",
        __prod: "function",
        __mermaid: "object",
      },
      "DOMPurify + mermaid 注入",
    );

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
          const p = window.__prod(svgRaw);
          return {
            equal: w === n,
            equalProd: w === p,
            prodLen: p.length,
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

    console.log("\n=== 审计 #8 终局：收窄 profile（html+svg → svg-only）的代价 ===\n");
    let mismatch = 0;
    let anyHtmlTag = 0;
    for (const r of results) {
      if (!r.equalProd) mismatch++;
      if (r.rawHtmlTags > 0) anyHtmlTag++;
      console.log(
        `[${r.id}] ${r.equalProd ? "✅ 生产档 == 宽档（逐字节）" : "❌ 生产档 != 宽档"}` +
          ` | 原始 HTML 标签=${r.rawHtmlTags}`,
      );
      console.log(
        `  产物长度 raw=${r.rawLen} wide=${r.wideLen} narrow=${r.narrowLen} prod=${r.prodLen}`,
      );
      console.log(
        `  foreignObject: raw=${r.rawFO} wide=${r.wideFO} narrow=${r.narrowFO} | 历史差异仅 role: ${r.equal ? "否（还有别的）" : "是（narrow 无 role）"}`,
      );
      if (r.lostTags?.length) console.log(`  ⬇️ narrow 丢失元素: ${r.lostTags.join(", ")}`);
      if (r.lostAttrs?.length) console.log(`  ⬇️ narrow 丢失属性: ${r.lostAttrs.join(", ")}`);
    }
    const conclusion =
      mismatch === 0 && anyHtmlTag === 0
        ? "✅ 8 类图原始产物均 0 个 HTML 标签 → html 档未买到任何元素；" +
          '且「生产配置（svg 档 + ADD_ATTR: ["role"]）」与宽档逐字节相同 → 收窄零代价，正解已落地'
        : mismatch > 0
          ? `❌ ${mismatch} 类图「生产档 != 宽档」→ 真的丢了东西，必须逐一审查（见上方 lostAttrs / lostTags）`
          : `⚠️ ${anyHtmlTag} 类图原始产物含 HTML 标签 → html 档买到了东西，需重新评估收窄`;
    console.log(`\n结论：${conclusion}`);
    process.exitCode = mismatch === 0 && anyHtmlTag === 0 ? 0 : 1;
  } finally {
    close();
    server.close();
  }
}

main().catch((err) => {
  console.error("核验失败：", err);
  process.exit(2);
});
