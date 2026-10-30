/**
 * 真机几何核验：RTL 方向下逻辑属性是否真的镜像。
 *
 * 为什么需要它：`happy-dom` 没有布局引擎，逻辑属性的镜像**一条都测不了**。
 * 单元测试只能证明「类名/样式键写对了」，证明不了「浏览器把 `inset-inline-start`
 * 解析到了右边」。这个脚本在真实 Edge 里读几何。
 *
 * 核验项：
 *   1. 自证：`<html dir="rtl">` 生效后，一段手写 `margin-inline-start` 确实落到右侧
 *   2. `YdSwitch` 的滑块在 RTL 下从右侧起始（`inset-inline-start` → 右边）
 *   3. `YdTable` 固定列 `fixed:"left"` 在 RTL 下钉在**视觉右侧**
 *   4. `YdTooltip` 的 `placement="left"` 在 RTL 下弹到 trigger 右侧（mirrorPlacement）
 *   5. 代码块在 RTL 下仍是 LTR（`unicode-bidi: isolate`）
 *
 * 用法：
 *   node scripts/browser-verify-rtl.mjs
 *
 * ⚠️ 依赖 `dist/` 已是最新（先跑 `vp pack`）。产物过期会核验到旧代码。
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { EDGE_CANDIDATES, launchHeadlessEdge } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const PROBE_PATH = "/__rtl-probe.html";
const NOSTICS_STUB_PATH = "/__probe-nostics-stub.js";

/** 见 `browser-verify-table-fixed.mjs` 的同名常量说明。 */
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

const PROBE_HTML = `<!doctype html>
<html lang="zh-CN" dir="rtl">
<head>
<meta charset="utf-8" />
<title>rtl probe</title>
<script type="importmap">
{
  "imports": {
    "vue": "/node_modules/vue/dist/vue.esm-browser.js",
    "vue-router": "/node_modules/vue-router/dist/vue-router.js",
    "dompurify": "/node_modules/dompurify/dist/purify.es.mjs",
    "async-validator": "/node_modules/async-validator/dist-web/index.js",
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
  .probe-wrap { padding: 12px; }
  /* 自证样本：手写逻辑属性，用于确认测量链路与浏览器行为都可信 */
  #logical-ref { width: 200px; height: 12px; position: relative; background: #eee; }
  #logical-ref-child { position: absolute; inset-inline-start: 40px; width: 20px; height: 12px; background: #f00; }
  /* 对照：物理属性在 RTL 下不镜像 */
  #physical-ref { width: 200px; height: 12px; position: relative; background: #eee; margin-top: 6px; }
  #physical-ref-child { position: absolute; left: 40px; width: 20px; height: 12px; background: #00f; }
  .box { width: 320px; border: 1px solid #ccc; margin: 12px 0; }
  /* ⚠️ tooltip 探针必须放在视口**中间偏左**：placement 镜像后若贴近视口边缘，
     computeTooltip 的溢出翻转会把方向翻回去（这是正确的防溢出行为，但会让断言
     失去意义）。这里用固定定位把它钉在中间。 */
  #tip { position: fixed; left: 500px; top: 400px; }
</style>
</head>
<body>
<div id="app"></div>
<div class="probe-wrap">
  <div id="logical-ref"><div id="logical-ref-child"></div></div>
  <div id="physical-ref"><div id="physical-ref-child"></div></div>
</div>
<script type="module">
import { createApp, h, ref, nextTick } from "vue";
import { YdSwitch, YdTable, YdTooltip, YdCodeBlock, YdConfigProvider } from "/dist/index.js";

const COLS = [
  { key: "a", title: "A", width: 100, fixed: "left" },
  { key: "b", title: "B", width: 100 },
  { key: "c", title: "C", width: 400 },
];
const DATA = [{ a: "a1", b: "b1", c: "c1" }];

const App = {
  setup() {
    const on = ref(false);
    return () =>
      h(YdConfigProvider, { textDirection: "rtl" }, () => [
        h("div", { id: "sw" }, [h(YdSwitch, { modelValue: on.value, "onUpdate:modelValue": (v) => (on.value = v) })]),
        h("div", { id: "tb", class: "box" }, [h(YdTable, { columns: COLS, data: DATA })]),
        h("div", { id: "tip" }, [
          h(
            YdTooltip,
            { content: "hello", placement: "left", trigger: "click" },
            () => h("button", { id: "tip-trigger" }, "trigger"),
          ),
        ]),
        h("div", { id: "cb" }, [h(YdCodeBlock, { code: "const a = 1;", language: "js" })]),
      ]);
  },
};

createApp(App).mount("#app");

window.__probeReady = async () => {
  await nextTick();
  // 触发 tooltip（click 触发模式更确定）
  const trigger = document.querySelector("#tip-trigger");
  if (trigger) trigger.click();
  await nextTick();
  await new Promise((r) => setTimeout(r, 120));
  return Boolean(document.querySelector(".yd-switch") && document.querySelector(".yd-table"));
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
  const R = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, w: r.width, t: r.top, b: r.bottom }; };
  const logicalParent = document.querySelector("#logical-ref");
  const logicalChild = document.querySelector("#logical-ref-child");
  const physicalParent = document.querySelector("#physical-ref");
  const physicalChild = document.querySelector("#physical-ref-child");

  // 自证：逻辑属性样本应贴在**右侧**（距右边缘 40px）
  const lp = R(logicalParent), lc = R(logicalChild);
  const pp = R(physicalParent), pc = R(physicalChild);

  const thumb = document.querySelector(".yd-switch__thumb");
  const sw = document.querySelector(".yd-switch");

  const fixedLeftTh = document.querySelector(".yd-table__th--fixed-left");
  const tableWrap = document.querySelector(".yd-table-wrapper");
  const normalTh = document.querySelector(".yd-table__th:not([class*='--fixed'])");

  const tip = document.querySelector(".yd-tooltip");
  const trigger = document.querySelector("#tip-trigger");

  const pre = document.querySelector(".yd-code-block__pre");

  return {
    htmlDir: document.documentElement.getAttribute("dir"),
    // 自证
    logical: { parent: lp, child: lc, gapFromRight: lp && lc ? lp.r - lc.r : null },
    physical: { parent: pp, child: pc, gapFromLeft: pp && pc ? pc.l - pp.l : null },
    // switch
    switch: { box: R(sw), thumb: R(thumb) },
    // table
    table: { wrap: R(tableWrap), fixedLeftTh: R(fixedLeftTh), normalTh: R(normalTh) },
    // tooltip
    tooltip: { box: R(tip), trigger: R(trigger) },
    // code block
    codeBlock: pre ? { dir: getComputedStyle(pre).direction, bidi: getComputedStyle(pre).unicodeBidi } : null,
  };
})()`;

const results = [];
let failures = 0;
function record(name, ok, detail) {
  results.push({ name, ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? "✅" : "❌"} ${name}${detail ? ` — ${detail}` : ""}`);
}

async function main() {
  if (!EDGE_CANDIDATES.some((candidate) => existsSync(candidate))) {
    console.error("找不到 Edge 可执行文件：", EDGE_CANDIDATES.join(", "));
    process.exit(2);
  }
  if (!existsSync(join(ROOT, "dist", "index.js"))) {
    console.error("缺少 dist/index.js，请先跑 `pnpm exec vp pack`");
    process.exit(2);
  }

  const server = await startStaticServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const { cdp, close } = await launchHeadlessEdge("rtl", {
    extraArgs: ["--disable-extensions", "--hide-scrollbars", "--window-size=1280,900"],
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
      if (Date.now() - started > 15000) throw new Error("探针页挂载超时");
      await delay(100);
    }
    await delay(300);

    const m = await cdp.eval(MEASURE);

    // ── 0. 自证 ────────────────────────────────────────────────────────────
    record("<html dir='rtl'> 生效", m.htmlDir === "rtl", `dir=${m.htmlDir}`);
    record(
      "自证 · `inset-inline-start: 40px` 在 RTL 下贴右边（距右 40px）",
      m.logical.gapFromRight !== null && Math.abs(m.logical.gapFromRight - 40) < 1,
      `实读距右 ${m.logical.gapFromRight}`,
    );
    record(
      "自证 · 物理 `left: 40px` 在 RTL 下**不**镜像（距左 40px）",
      m.physical.gapFromLeft !== null && Math.abs(m.physical.gapFromLeft - 40) < 1,
      `实读距左 ${m.physical.gapFromLeft}`,
    );

    // ── 1. Switch 滑块 ──────────────────────────────────────────────────────
    const sw = m.switch;
    record(
      "YdSwitch · 关闭态滑块贴**右侧**（inset-inline-start 镜像）",
      sw.box && sw.thumb && sw.box.r - sw.thumb.r < 5,
      sw.box && sw.thumb ? `box.r=${sw.box.r} thumb.r=${sw.thumb.r}` : "缺元素",
    );

    // ── 2. 表格固定列 ──────────────────────────────────────────────────────
    const tb = m.table;
    record(
      "YdTable · `fixed:'left'` 在 RTL 下钉在**视觉右侧**",
      tb.wrap && tb.fixedLeftTh && Math.abs(tb.wrap.r - tb.fixedLeftTh.r) < 3,
      tb.wrap && tb.fixedLeftTh ? `wrap.r=${tb.wrap.r} th.r=${tb.fixedLeftTh.r}` : "缺元素",
    );

    // ── 3. Tooltip 方位镜像 ────────────────────────────────────────────────
    const tip = m.tooltip;
    record(
      "YdTooltip · `placement='left'` 在 RTL 下弹到 trigger **右侧**",
      tip.box && tip.trigger && tip.box.l > tip.trigger.r - 2,
      tip.box && tip.trigger
        ? `tip.l=${tip.box.l} trigger.r=${tip.trigger.r}`
        : "缺元素（可能未打开）",
    );

    // ── 4. 代码块强制 LTR ──────────────────────────────────────────────────
    record(
      "YdCodeBlock · 代码区在 RTL 下仍为 LTR + isolate",
      m.codeBlock?.dir === "ltr" && m.codeBlock?.bidi === "isolate",
      m.codeBlock ? `direction=${m.codeBlock.dir} unicode-bidi=${m.codeBlock.bidi}` : "缺元素",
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
