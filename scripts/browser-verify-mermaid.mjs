/**
 * 真机核验：YdMermaid 渲染链路在真实 Edge 里的行为。
 *
 * 为什么需要它：mermaid 相关的 6 个测试全部 `vi.mock("mermaid")`，
 * `htmlLabels:false` + viewBox 修正 + 消毒这些关键行为在 happy-dom 里
 * 一条都测不了（getBBox 依赖真实排版）。mermaid 12 把默认 layout 从 dagre
 * 改为 ELK，本库的布局安全配置是针对 dagre 调的 —— 升级前必须先有这份基线。
 *
 * 核验项：
 *   0. 自证：探针页挂载 + mermaid 动态加载成功
 *   1. `graph TD` 渲染出 <svg>，viewBox 高宽比在合理区间（布局未爆，~2062×4281 的事故特征）
 *   2. 消毒有效：SVG 无 foreignObject、无 on* 事件属性、无 javascript: URI
 *   3. ARIA 保留：<svg> 带 role="graphics-document document"
 *   4. inline max-width 已剥离（stripMermaidInlineMaxWidth）
 *   5. 错误语法走降级（fallback → 源码代码块 或 错误文案），页面不崩
 *   6. 明暗两态渲染均成功（主题烘焙路径）
 *
 * 用法：
 *   pnpm build && node scripts/browser-verify-mermaid.mjs
 *
 * ⚠️ 依赖 `dist/` 已是最新（先跑 `pnpm build`）。产物过期会核验到旧代码。
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { EDGE_CANDIDATES, launchHeadlessEdge } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const PROBE_PATH = "/__mermaid-probe.html";
const NOSTICS_STUB_PATH = "/__probe-nostics-stub.js";

/** 见 `browser-verify-rtl.mjs` 的同名常量说明。 */
const NOSTICS_STUB = `const noop = () => {};
const anyCallable = () => new Proxy({}, { get: () => noop });
export function createConsoleReporter() { return anyCallable(); }
export function defineDiagnostics() { return anyCallable(); }
export default { createConsoleReporter, defineDiagnostics };
`;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

const FLOW_TD = `graph TD
  A[开始] --> B{是否合规}
  B -->|是| C[通过]
  B -->|否| D[驳回]
  D --> A`;

const SEQUENCE = `sequenceDiagram
  participant U as 用户
  participant A as AI
  U->>A: 提问
  A-->>U: 流式回答`;

const PIE = `pie title 用量分布
  "输入" : 40
  "输出" : 60`;

const BAD_SYNTAX = `graph TD
  A[unclosed --> B`;

const DIAGRAM_CASES = [
  { id: "flow-td", code: FLOW_TD, narrowish: true },
  { id: "sequence", code: SEQUENCE, narrowish: false },
  { id: "pie", code: PIE, narrowish: false },
];

const PROBE_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>mermaid probe</title>
<script type="importmap">
{
  "imports": {
    "vue": "/node_modules/vue/dist/vue.esm-browser.js",
    "vue-router": "/node_modules/vue-router/dist/vue-router.js",
    "dompurify": "/node_modules/dompurify/dist/purify.es.mjs",
    "async-validator": "/node_modules/async-validator/dist-web/index.js",
    "katex": "/node_modules/katex/dist/katex.mjs",
    "marked": "/node_modules/marked/lib/marked.esm.js",
    "mermaid": "/node_modules/mermaid/dist/mermaid.esm.min.mjs",
    "shiki/core": "/node_modules/shiki/dist/core.mjs",
    "shiki/engine/javascript": "/node_modules/shiki/dist/engine-javascript.mjs",
    "shiki/themes/github-light.mjs": "/node_modules/shiki/dist/themes/github-light.mjs",
    "shiki/themes/github-dark.mjs": "/node_modules/shiki/dist/themes/github-dark.mjs",
    "shiki/langs/javascript.mjs": "/node_modules/shiki/dist/langs/javascript.mjs",
    "@shikijs/core": "/node_modules/.pnpm/@shikijs+core@4.6.0/node_modules/@shikijs/core/dist/index.mjs",
    "@shikijs/engine-javascript": "/node_modules/.pnpm/@shikijs+engine-javascript@4.6.0/node_modules/@shikijs/engine-javascript/dist/index.mjs",
    "@shikijs/themes/github-light": "/node_modules/.pnpm/@shikijs+themes@4.6.0/node_modules/@shikijs/themes/dist/github-light.mjs",
    "@shikijs/themes/github-dark": "/node_modules/.pnpm/@shikijs+themes@4.6.0/node_modules/@shikijs/themes/dist/github-dark.mjs",
    "@shikijs/langs/javascript": "/node_modules/.pnpm/@shikijs+langs@4.6.0/node_modules/@shikijs/langs/dist/javascript.mjs",
    "@vue/devtools-api":
      "/node_modules/.pnpm/@vue+devtools-api@6.6.4/node_modules/@vue/devtools-api/lib/esm/index.js",
    "nostics": "${NOSTICS_STUB_PATH}"
  }
}
</script>
<script>
  window.process = { env: { NODE_ENV: "development" }, platform: "browser" };
</script>
<link rel="stylesheet" href="/dist/style.css" />
<style>
  body { margin: 0; font: 14px/1.5 system-ui, sans-serif; }
  .case { width: 720px; border: 1px solid #ccc; margin: 12px 0; padding: 8px; }
  .dark-host { background: #14161a; color: #e6e6e6; }
</style>
</head>
<body>
<div id="app"></div>
<script type="module">
import { createApp, h, ref, nextTick } from "vue";
import { YdMermaid, YdConfigProvider } from "/dist/index.js";

const CASES = ${JSON.stringify(DIAGRAM_CASES)};
const BAD = ${JSON.stringify(BAD_SYNTAX)};

const App = {
  setup() {
    return () =>
      h(YdConfigProvider, null, () => [
        ...CASES.map((c) =>
          h("div", { class: "case", "data-case": c.id }, [h(YdMermaid, { code: c.code })]),
        ),
        // 降级用例：语法错误 + fallback 默认 true → 应回退为源码代码块
        h("div", { class: "case", "data-case": "bad-syntax" }, [h(YdMermaid, { code: BAD })]),
        // 错误透出用例：fallback=false → 显示错误文案
        h("div", { class: "case", "data-case": "bad-syntax-err" }, [
          h(YdMermaid, { code: BAD, fallback: false }),
        ]),
        // 暗色主题用例
        h("div", { class: "case dark-host", "data-case": "dark-flow", "data-theme": "dark" }, [
          h(YdMermaid, { code: CASES[0].code }),
        ]),
      ]);
  },
};

createApp(App).mount("#app");

window.__probeReady = async () => {
  await nextTick();
  return Boolean(document.querySelector(".yd-mermaid"));
};

window.__waitForSettled = async () => {
  // 等 loading 骨架全部退场（渲染成功或降级都算 settle）
  for (let i = 0; i < 100; i++) {
    const loading = document.querySelectorAll(".yd-mermaid__skeleton").length;
    if (loading === 0) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
};
</script>
</body>
</html>`;

const ENV_REWRITES = [
  ["import.meta.env.DEV", "false"],
  ["import.meta.env.PROD", "true"],
  ["import.meta.env.MODE", '"production"'],
  ["import.meta.env.VITE_SESSION_STORAGE_KEY", '"yd-probe-session-key"'],
  ["import.meta.env.VITE_STORAGE_KEY", '"yd-probe-storage-key"'],
  ["import.meta.env.VITE_CRYPTO_SALT", '"yd-probe-crypto-salt"'],
  ["import.meta.env", '({ DEV: false, PROD: true, MODE: "production" })'],
];

function rewriteEnv(code) {
  let out = code;
  for (const [from, to] of ENV_REWRITES) out = out.split(from).join(to);
  return out;
}

function startStaticServer() {
  const server = createServer(async (req, res) => {
    try {
      const path = req.url.split("?")[0];
      if (path === PROBE_PATH) {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(PROBE_HTML);
        return;
      }
      if (path === NOSTICS_STUB_PATH) {
        res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
        res.end(NOSTICS_STUB);
        return;
      }
      const url = new URL(req.url, "http://localhost");
      let pathname = decodeURIComponent(url.pathname);
      if (pathname.endsWith("/")) pathname += "index.html";
      const target = normalize(join(ROOT, pathname));
      if (!target.startsWith(ROOT + sep)) {
        res.writeHead(403).end("forbidden");
        return;
      }
      const info = await stat(target).catch(() => null);
      if (!info || !info.isFile()) {
        res.writeHead(404).end("not found");
        return;
      }
      const mime = MIME[extname(target)] ?? "application/octet-stream";
      const isProbeJs = pathname.startsWith("/dist/") && pathname.endsWith(".js");
      const body = isProbeJs ? rewriteEnv(await readFile(target, "utf8")) : await readFile(target);
      res.writeHead(200, { "content-type": mime });
      res.end(body);
    } catch (error) {
      res.writeHead(500).end(String(error));
    }
  });
  return new Promise((resolveListen) => {
    server.listen(0, "127.0.0.1", () => resolveListen(server));
  });
}

const MEASURE = `(() => {
  const q = (sel) => document.querySelector(sel);
  const qa = (sel) => [...document.querySelectorAll(sel)];
  const caseRoot = (id) => document.querySelector('.case[data-case="' + id + '"]');

  function inspectCase(id) {
    const root = caseRoot(id);
    if (!root) return null;
    // 图表 svg 只认 __svg-body（v-html 注入点）内的 svg —— fallback 分支里
    // CodeBlock 自带的 icon svg 不算图表。svg-body 为空（v-html=""）时 hasSvg=false。
    const svgEl = root.querySelector(".yd-mermaid__svg-body svg");
    const pre = root.querySelector(".yd-code-block__pre");
    const err = root.querySelector(".yd-mermaid__error-msg");
    let vb = null;
    if (svgEl) {
      const raw = svgEl.getAttribute("viewBox");
      if (raw) {
        const p = raw.trim().split(/[\\s,]+/).map(Number);
        if (p.length === 4 && p.every((n) => Number.isFinite(n))) vb = { x: p[0], y: p[1], w: p[2], h: p[3] };
      }
    }
    const onAttrs = svgEl ? [...svgEl.querySelectorAll("*")].filter((el) =>
      [...el.attributes].some((a) => /^on/i.test(a.name)),
    ).length : -1;
    const jsUris = svgEl ? [...svgEl.querySelectorAll("*")].filter((el) =>
      [...el.attributes].some((a) => /href|src|xlink/i.test(a.name) && /^\\s*javascript:/i.test(a.value)),
    ).length : -1;
    const fo = svgEl ? svgEl.querySelectorAll("foreignObject").length : -1;
    return {
      hasSvg: Boolean(svgEl),
      viewBox: vb,
      widthAttr: svgEl?.getAttribute("width") ?? null,
      styleAttr: svgEl?.getAttribute("style") ?? null,
      role: svgEl?.getAttribute("role") ?? null,
      foreignObjectCount: fo,
      onEventAttrs: onAttrs,
      javascriptUris: jsUris,
      fallbackToCode: Boolean(pre),
      errorMsg: err ? err.textContent : null,
    };
  }

  return {
    cases: Object.fromEntries(
      ["flow-td", "sequence", "pie", "bad-syntax", "bad-syntax-err", "dark-flow"].map((id) => [id, inspectCase(id)]),
    ),
    // bad-syntax 用 fallback（true，回退为源码块，svg-body 为空）；
    // bad-syntax-err 是同一渲染结果的另一种 id 查询路径，改为按容器直接找：
    // fallback=false 时组件渲染 .yd-mermaid__error-msg 容器
    errNoFallback: (() => {
      const errBox = qa(".yd-mermaid__error-msg").at(0);
      return errBox ? errBox.textContent : null;
    })(),
  };
})()`;

const results = [];
let failures = 0;
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? "✅" : "❌"} ${name}${detail ? ` — ${detail}` : ""}`);
}

/** viewBox 合理性：既不是 htmlLabels 事故的巨型框（>4000），也不是 0 尺寸。 */
function viewBoxSane(vb) {
  return vb && vb.w > 10 && vb.w < 4000 && vb.h > 10 && vb.h < 4000;
}

async function main() {
  if (!EDGE_CANDIDATES.some((candidate) => existsSync(candidate))) {
    console.error("找不到 Edge 可执行文件：", EDGE_CANDIDATES.join(", "));
    process.exit(2);
  }
  if (!existsSync(join(ROOT, "dist", "index.js"))) {
    console.error("缺少 dist/index.js，请先跑 `pnpm build`");
    process.exit(2);
  }

  const server = await startStaticServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const { cdp, close } = await launchHeadlessEdge("mermaid", {
    extraArgs: ["--disable-extensions", "--hide-scrollbars", "--window-size=1280,1400"],
  });
  await cdp.send("Page.enable");

  try {
    const exceptions = [];
    cdp.on("Runtime.exceptionThrown", (params) => {
      exceptions.push(params.exceptionDetails?.exception?.description ?? "unknown");
    });

    await cdp.send("Page.navigate", { url: `${base}${PROBE_PATH}` });
    const started = Date.now();
    for (;;) {
      if (await cdp.eval("Boolean(window.__probeReady && window.__probeReady())")) break;
      if (exceptions.length > 0) throw new Error(`探针页抛错：${exceptions.join(" | ")}`);
      if (Date.now() - started > 20000) throw new Error("探针页挂载超时");
      await delay(100);
    }

    // 等全部图表 settle（成功或降级），最长 15s
    const settled = await cdp.eval("window.__waitForSettled()");
    if (!settled) throw new Error("图表渲染未在 15s 内 settle（骨架屏未退场）");
    await delay(300);

    const m = await cdp.eval(MEASURE);

    // ── 0. 自证 ────────────────────────────────────────────────────────────
    record(
      "mermaid 动态加载并渲染出 SVG（flow-td）",
      m.cases["flow-td"]?.hasSvg === true,
      m.cases["flow-td"] ? `viewBox=${JSON.stringify(m.cases["flow-td"].viewBox)}` : "缺用例",
    );

    // ── 1. 三类图布局合理性 ────────────────────────────────────────────────
    for (const c of DIAGRAM_CASES) {
      const k = m.cases[c.id];
      record(
        `${c.id} · viewBox 合理（无 htmlLabels 爆框 / 非 0 尺寸）`,
        viewBoxSane(k?.viewBox),
        k?.viewBox ? `${k.viewBox.w}×${k.viewBox.h}` : "无 viewBox",
      );
      record(
        `${c.id} · width/height 属性已写入（呈现尺寸）`,
        k?.hasSvg && k.widthAttr !== null && k.widthAttr !== "100%",
        `width=${k?.widthAttr}`,
      );
      record(
        `${c.id} · inline max-width 已剥离`,
        k?.styleAttr === null || !/max-width/i.test(k.styleAttr ?? ""),
        `style=${k?.styleAttr}`,
      );
    }

    // ── 2. 消毒 + ARIA（对成功渲染的图逐项核验）────────────────────────────
    const okCases = DIAGRAM_CASES.filter((c) => m.cases[c.id]?.hasSvg);
    for (const c of okCases) {
      const k = m.cases[c.id];
      record(
        `${c.id} · 无 foreignObject（htmlLabels:false 生效）`,
        k.foreignObjectCount === 0,
        `count=${k.foreignObjectCount}`,
      );
      record(`${c.id} · 无 on* 事件属性`, k.onEventAttrs === 0, `count=${k.onEventAttrs}`);
      record(`${c.id} · 无 javascript: URI`, k.javascriptUris === 0, `count=${k.javascriptUris}`);
      record(
        `${c.id} · role="graphics-document document" 保留（ARIA）`,
        (k.role ?? "").includes("graphics-document"),
        `role=${k.role}`,
      );
    }
    if (okCases.length === 0) {
      record("至少一类图渲染成功（消毒/ARIA 核验的前提）", false, "全部用例均无 SVG");
    }

    // ── 3. 降级路径 ────────────────────────────────────────────────────────
    // 组件行为（mermaid.vue 模板）：error && fallback → 渲染源码 CodeBlock，
    // svg-body 仍存在但为空（svg ref 是 ''）。因此判据：
    //   - .yd-mermaid__error 容器存在（fallback 渲染源码块）
    //   - .yd-mermaid__svg-body 内**无**真实图表 svg（mermaid 产物为空）
    const bad = m.cases["bad-syntax"];
    record(
      "语法错误 · fallback 路径回退为源码代码块（__error 容器 + CodeBlock）",
      Boolean(bad?.fallbackToCode) && !bad?.hasSvg,
      bad ? `errorBox=${bad.fallbackToCode} chartSvg=${bad.hasSvg}` : "缺用例",
    );
    record(
      "语法错误 · fallback=false 显示错误文案（__error-msg）",
      m.errNoFallback !== null,
      `msg=${m.errNoFallback}`,
    );

    // ── 4. 暗色主题 ────────────────────────────────────────────────────────
    const dark = m.cases["dark-flow"];
    record(
      "暗色主题 · 渲染成功（主题烘焙路径）",
      dark?.hasSvg === true && viewBoxSane(dark.viewBox),
      dark?.viewBox ? `${dark.viewBox.w}×${dark.viewBox.h}` : "无 SVG",
    );

    record("页面无未捕获异常", exceptions.length === 0, exceptions.slice(0, 2).join(" | "));
  } finally {
    try {
      await cdp?.send("Browser.close");
    } catch {
      /* 已经关了 */
    }
    await delay(400);
    close();
    server.close();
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
