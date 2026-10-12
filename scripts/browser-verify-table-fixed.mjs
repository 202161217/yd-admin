/**
 * 真机几何核验：固定列（`Column.fixed`）在**四种行**里都要钉住。
 *
 * 为什么需要它：固定列的正确性**全在几何里** ——
 * 「表头 / 表体 / 汇总行 / 表尾 / 骨架屏的固定单元格是否都是 `position: sticky`」
 * 「横向滚动后它们的视口位置有没有变」「整张表有没有被 `<tfoot>` 撑爆」
 * 「汇总行 / 表尾的列有没有和表体对齐」，**jsdom 一条都测不了**（没有布局引擎），
 * 读 CSS 文本同样不可信（级联 / 特异性 / 盒类型都看不出来）。
 *
 * 历史事故（本脚本要钉住的两类）：
 *  1. 后置的 `.yd-table__th { position: relative }` 与 `.yd-table__th--fixed-left`
 *     **特异性相同、声明更靠后** → 把 sticky 覆盖成 relative，`left` 退化成
 *     「相对自身平移」，表头与表体固定列错位。
 *  2. 真实 `<table>` 内 `<tfoot class="yd-table__summary-row">` 拿到 `display: table-row`
 *     （应为 `table-row-group`）、`<tr class="yd-table__footer-row">` 拿到 `display: flex`
 *     → 浏览器包出匿名行 / 单元格，第 0 列吞掉全部余量（实测 600px 的表被撑到 1100px、
 *     col0 由 100px 变 600px），汇总行 / 表尾与表体列全部错位、固定列偏移一并失效。
 *
 * 做法：自带静态服务托管「项目根 + 一段内存里的探针页」，探针页用 import map 直接引
 * `dist/index.js`（库产物）+ `dist/style.css`，挂**真实 `YdTable`**（普通模式 + 骨架屏各一份），
 * 再用 CDP 读回几何。
 *
 * 用法：
 *   node scripts/browser-verify-table-fixed.mjs
 *
 * ⚠️ 依赖 `dist/` 已是最新（先跑 `vp pack`）。产物过期会核验到旧代码。
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { Cdp, EDGE_CANDIDATES } from "./browser-verify.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const PROBE_PATH = "/__table-fixed-probe.html";
const NOSTICS_STUB_PATH = "/__probe-nostics-stub.js";

/** 见 `browser-verify-tree-line.mjs` 的同名常量说明（`nostics` 是被截断的包名）。 */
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

/** 三列：前两列 `fixed: left`（各 100px），第三列 400px。合计 600px。 */
const COLUMNS_JS = `[
  { key: "a", title: "A", width: 100, fixed: "left" },
  { key: "b", title: "B", width: 100, fixed: "left" },
  { key: "c", title: "C", width: 400 },
]`;

const PROBE_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>table fixed probe</title>
<!-- 裸模块解析：库产物 externalize 了 vue / vue-router / dompurify / async-validator -->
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
<!-- vendor 的 dev 构建会读 process.env.NODE_ENV；浏览器里没有 process -->
<script>
  window.process = { env: { NODE_ENV: "development" }, platform: "browser" };
</script>
<link rel="stylesheet" href="/dist/style.css" />
<style>
  body { margin: 0; font: 14px/1.5 system-ui, sans-serif; }
  .probe-wrap { padding: 12px; }
  /* 每个表都关进 260px 宽的盒子 → 600px 的表必然横向滚动 */
  .box { width: 260px; border: 1px solid #ccc; margin-bottom: 12px; }
  /* 控制组：已知正确样本，用于自证测量链路 */
  #ctrl { width: 100px; height: 10px; }
  #sticky-ref-wrap { width: 260px; overflow: auto; }
  #sticky-ref-inner { width: 600px; }
  #sticky-ref { position: sticky; left: 0; width: 100px; height: 12px; background: #fdd; }
</style>
</head>
<body>
<div id="app"></div>
<div id="ctrl"></div>
<div id="sticky-ref-wrap"><div id="sticky-ref-inner"><div id="sticky-ref">REF</div></div></div>
<script type="module">
import { createApp, h } from "vue";
import { YdTable } from "/dist/index.js";

const COLUMNS = ${COLUMNS_JS};
const DATA = [
  { a: "a1", b: "b1", c: "c1" },
  { a: "a2", b: "b2", c: "c2" },
];

createApp({
  render: () =>
    h("div", { class: "probe-wrap" }, [
      // A：普通模式 —— 表头 / 表体 / 汇总行 / 表尾 四类行都有
      h("div", { class: "box", id: "a" }, [
        h(YdTable, {
          columns: COLUMNS,
          data: DATA,
          showSummary: true,
          footerData: [{ a: "f1", b: "f2", c: "f3" }],
        }),
      ]),
      // B：骨架屏 —— 独立渲染分支（v-if="skeleton"），固定列同样要钉住
      h("div", { class: "box", id: "b" }, [
        h(YdTable, { columns: COLUMNS, data: [], skeleton: true, skeletonRows: 3, maxHeight: 120 }),
      ]),
    ]),
}).mount("#app");

window.__probeReady = () =>
  document.querySelectorAll("#a tbody tr").length === 2 &&
  document.querySelectorAll("#a tfoot .yd-table__summary-cell").length === 3 &&
  document.querySelectorAll("#a tfoot .yd-table__footer-cell").length === 3 &&
  document.querySelectorAll("#b tbody tr").length === 3;
</script>
</body>
</html>`;

const results = [];
let failures = 0;

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  if (!ok) failures += 1;
  console.log(`${ok ? "✅" : "❌"} ${name}${detail ? ` — ${detail}` : ""}`);
}

/**
 * 产物里的 `import.meta.env.*`（Vite 专有）在裸浏览器里没有定义。
 * 不改 `dist`（那会污染门禁的产物），只在**静态服务这一层**按需改写后送出。
 */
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
      const body = await readFile(target);
      const payload = isProbeJs ? rewriteEnv(body.toString("utf8")) : body;
      res.writeHead(200, { "content-type": mime });
      res.end(payload);
    } catch (error) {
      res.writeHead(500).end(String(error));
    }
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done(server)));
}

/** 在页面里量一遍所有需要的几何量（`scrollLeft` 由调用方给） */
const measureScript = (scrollLeft) => `(() => {
  const L = (el) => (el ? Math.round(el.getBoundingClientRect().left) : null);
  const P = (el) => (el ? getComputedStyle(el).position : null);
  const W = (el) => (el ? el.offsetWidth : null);

  const a = document.querySelector("#a");
  const b = document.querySelector("#b");
  const wrapA = a.querySelector(".yd-table__wrapper");
  const wrapB = b.querySelector(".yd-table__skeleton-wrapper");
  const refWrap = document.querySelector("#sticky-ref-wrap");
  const ref = document.querySelector("#sticky-ref");

  const pick = (root, sel, i) => root.querySelectorAll(sel)[i] || null;
  const th = (i) => pick(a, "thead th", i);
  const td = (i) => pick(a, "tbody td", i);
  const sm = (i) => pick(a, "tfoot .yd-table__summary-cell", i);
  const ft = (i) => pick(a, "tfoot .yd-table__footer-cell", i);
  const skth = (i) => pick(b, "thead th", i);
  const sktd = (i) => pick(b, "tbody td", i);

  if (wrapA) wrapA.scrollLeft = ${scrollLeft};
  if (wrapB) wrapB.scrollLeft = ${scrollLeft};
  refWrap.scrollLeft = ${scrollLeft};

  return {
    scroll: { a: wrapA ? wrapA.scrollLeft : null, b: wrapB ? wrapB.scrollLeft : null, ref: refWrap.scrollLeft },
    scrollW: { a: wrapA ? wrapA.scrollWidth : null, b: wrapB ? wrapB.scrollWidth : null },
    clientW: { a: wrapA ? wrapA.clientWidth : null, b: wrapB ? wrapB.clientWidth : null },
    tableW: { a: W(a.querySelector("table")), b: W(b.querySelector("table")) },
    colW: { a0: W(th(0)), a1: W(th(1)), a2: W(th(2)) },
    pos: {
      th0: P(th(0)), th1: P(th(1)), td0: P(td(0)), td1: P(td(1)),
      sm0: P(sm(0)), sm1: P(sm(1)), ft0: P(ft(0)), ft1: P(ft(1)),
      skth0: P(skth(0)), skth1: P(skth(1)), sktd0: P(sktd(0)), sktd1: P(sktd(1)),
      ref: P(ref),
    },
    left: {
      th0: L(th(0)), th1: L(th(1)), th2: L(th(2)),
      td0: L(td(0)), td1: L(td(1)), td2: L(td(2)),
      sm0: L(sm(0)), sm1: L(sm(1)), sm2: L(sm(2)),
      ft0: L(ft(0)), ft1: L(ft(1)), ft2: L(ft(2)),
      skth0: L(skth(0)), skth1: L(skth(1)), skth2: L(skth(2)),
      sktd0: L(sktd(0)), sktd1: L(sktd(1)), sktd2: L(sktd(2)),
      ref: L(ref),
      ctrl: L(document.querySelector("#ctrl")),
    },
    ctrl: (() => { const r = document.querySelector("#ctrl").getBoundingClientRect(); return { w: r.width, h: r.height }; })(),
    rowCounts: {
      a: a.querySelectorAll("tbody tr").length,
      sm: a.querySelectorAll("tfoot .yd-table__summary-cell").length,
      ft: a.querySelectorAll("tfoot .yd-table__footer-cell").length,
      b: b.querySelectorAll("tbody tr").length,
    },
  };
})()`;

const SCROLL = 150;

async function main() {
  const edge = EDGE_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!edge) {
    console.error("找不到 Edge 可执行文件：", EDGE_CANDIDATES.join(", "));
    process.exit(2);
  }
  if (!existsSync(join(ROOT, "dist", "index.js"))) {
    console.error("缺少 dist/index.js，请先跑 `pnpm exec vp pack`");
    process.exit(2);
  }

  const server = await startStaticServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const port = 9800 + Math.floor(Math.random() * 200);
  const profileDir = join(ROOT, ".a11y-shots", `.edge-table-fixed-${process.pid}-${Date.now()}`);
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
    cdp.on("Runtime.exceptionThrown", (params) => {
      exceptions.push(params.exceptionDetails?.exception?.description ?? "unknown");
    });

    await cdp.send("Page.navigate", { url: `${base}${PROBE_PATH}` });
    const started = Date.now();
    for (;;) {
      if (await cdp.eval("Boolean(window.__probeReady && window.__probeReady())")) break;
      if (exceptions.length > 0) {
        throw new Error(`探针页抛错：${exceptions.join(" | ")}`);
      }
      if (Date.now() - started > 15000) throw new Error("探针页挂载超时");
      await delay(100);
    }
    await delay(200);

    const before = await cdp.eval(measureScript(0));
    const after = await cdp.eval(measureScript(SCROLL));

    // ── 0. 自证：测量链路可信 ────────────────────────────────────────────────
    record(
      "自证 · `getBoundingClientRect` 读到已知尺寸（100×10）",
      Math.abs(before.ctrl.w - 100) < 0.5 && Math.abs(before.ctrl.h - 10) < 0.5,
      `实读 ${before.ctrl.w}×${before.ctrl.h}`,
    );
    record(
      "自证 · 手写 `position: sticky` 样本在滚动后钉住",
      before.left.ref === after.left.ref,
      `before=${before.left.ref} after=${after.left.ref}`,
    );

    // ── 1. 前置条件：DOM 真的挂出来了、滚动真的生效 ──────────────────────────
    const rc = before.rowCounts;
    record(
      "前置 · 普通模式 2 行 + 汇总 3 格 + 表尾 3 格；骨架屏 3 行",
      rc.a === 2 && rc.sm === 3 && rc.ft === 3 && rc.b === 3,
      JSON.stringify(rc),
    );
    record(
      "前置 · 两个容器都真的横向滚动了",
      after.scroll.a === SCROLL && after.scroll.b === SCROLL && after.scroll.ref === SCROLL,
      JSON.stringify(after.scroll),
    );
    record(
      "前置 · 内容确实溢出（scrollWidth > clientWidth）",
      after.scrollW.a > after.clientW.a && after.scrollW.b > after.clientW.b,
      `a=${after.scrollW.a}/${after.clientW.a} b=${after.scrollW.b}/${after.clientW.b}`,
    );

    // ── 2. 表格几何：不被 `<tfoot>` 撑爆 ────────────────────────────────────
    record(
      "普通模式表宽 = 列宽合计 600（不被 tfoot 撑到 1100）",
      before.tableW.a === 600,
      `实读 ${before.tableW.a}；列宽 ${before.colW.a0}/${before.colW.a1}/${before.colW.a2}`,
    );
    record(
      "第 0 列宽 = 100（未被匿名单元格吞掉余量）",
      before.colW.a0 === 100 && before.colW.a1 === 100 && before.colW.a2 === 400,
      `${before.colW.a0}/${before.colW.a1}/${before.colW.a2}`,
    );

    // ── 3. 五类固定单元格的 `position` 都必须是 sticky ──────────────────────
    const notSticky = Object.entries(before.pos)
      .filter(([k]) => k !== "ref")
      .filter(([, v]) => v !== "sticky")
      .map(([k, v]) => `${k}=${v}`);
    record(
      "表头 / 表体 / 汇总行 / 表尾 / 骨架屏的固定单元格全部 `position: sticky`",
      notSticky.length === 0,
      notSticky.length === 0 ? "共 12 处" : notSticky.join(", "),
    );

    // ── 4. 固定列钉住（滚动前后视口位置不变） ───────────────────────────────
    const pinnedKeys = [
      "th0",
      "th1",
      "td0",
      "td1",
      "sm0",
      "sm1",
      "ft0",
      "ft1",
      "skth0",
      "skth1",
      "sktd0",
      "sktd1",
    ];
    const drifted = pinnedKeys
      .filter((k) => before.left[k] !== after.left[k])
      .map((k) => `${k}: ${before.left[k]}→${after.left[k]}`);
    record(
      "四类行的固定列横向滚动后都不动（表头 / 表体 / 汇总 / 表尾 / 骨架屏）",
      drifted.length === 0,
      drifted.length === 0 ? pinnedKeys.join(",") : drifted.join(" | "),
    );
    // 用**相对**偏移断言，避免依赖探针页的 padding / 边框（绝对坐标会整体平移）
    const offsetPairs = [
      ["th1", "th0"],
      ["td1", "td0"],
      ["sm1", "sm0"],
      ["ft1", "ft0"],
      ["skth1", "skth0"],
      ["sktd1", "sktd0"],
    ];
    const badOffsets = offsetPairs
      .filter(([b, a]) => after.left[b] - after.left[a] !== 100)
      .map(([b, a]) => `${b}-${a}=${after.left[b] - after.left[a]}`);
    record(
      "固定列停在正确偏移（第 2 列相对第 1 列 = 前者的列宽 100）",
      badOffsets.length === 0,
      badOffsets.length === 0
        ? offsetPairs.map(([b, a]) => `${b}-${a}=100`).join(",")
        : badOffsets.join(" | "),
    );

    // ── 5. 非固定列必须随滚动位移 −150（正对照） ────────────────────────────
    const scrollKeys = ["th2", "td2", "sm2", "ft2", "skth2", "sktd2"];
    const notScrolled = scrollKeys
      .filter((k) => after.left[k] - before.left[k] !== -SCROLL)
      .map((k) => `${k}: ${before.left[k]}→${after.left[k]}`);
    record(
      "非固定列随滚动位移 −150（证明滚动真的发生、且 sticky 不是「全体不动」）",
      notScrolled.length === 0,
      notScrolled.length === 0 ? scrollKeys.join(",") : notScrolled.join(" | "),
    );

    // ── 6. 汇总行 / 表尾与表体按列对齐 ──────────────────────────────────────
    const pairs = [
      ["sm0", "td0"],
      ["sm1", "td1"],
      ["sm2", "td2"],
      ["ft0", "td0"],
      ["ft1", "td1"],
      ["ft2", "td2"],
    ];
    const misaligned = pairs
      .filter(([x, y]) => Math.abs(before.left[x] - before.left[y]) > 1)
      .map(([x, y]) => `${x}=${before.left[x]} vs ${y}=${before.left[y]}`);
    record(
      "汇总行 / 表尾的单元格与表体按列对齐",
      misaligned.length === 0,
      misaligned.length === 0 ? pairs.map(([x]) => x).join(",") : misaligned.join(" | "),
    );

    record("页面无未捕获异常", exceptions.length === 0, exceptions.slice(0, 2).join(" | "));
  } finally {
    try {
      await cdp?.send("Browser.close");
    } catch {
      /* 已经关了 */
    }
    await delay(400);
    cdp?.close();
    browser.kill();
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
