/**
 * 真机几何核验：列宽 `auto` 自适应（B7，虚拟模式）。
 *
 * 为什么需要它：`auto` 的**全部正确性都在真实布局里** ——
 * 「列宽是否真的等于内容固有宽」「剩余空间是否真的被均分」「整行是否真的撑满容器」
 * 「同一列在各行是否真的同宽」，这几条 **jsdom 一条都测不了**：
 * 没有布局引擎，`getBoundingClientRect()` 恒为 0，单测只能把「内容 → 宽度」桩掉，
 * 于是它验的是**接线与算术**，不是排版。
 *
 * 做法：自带静态服务托管「项目根 + 一段内存里的探针页」，探针页用 import map 直接
 * 引 `dist/index.js` + `dist/style.css`，同页挂**四张表、同一份数据**：
 * - `#base`：虚拟模式、全部**定宽**列 —— 作几何基准（对照）
 * - `#auto`：虚拟模式、两个 `width: "auto"` 列 + 一个定宽列 —— 被测对象
 * - `#normal`：**非虚拟**模式、`width: "auto"` —— 验证「交给浏览器」的既有语义没被破坏
 * - `#autofixed`：虚拟模式、`auto` 列**同时固定**（三列全固定）—— 钉的是
 *   「固定列偏移必须用**有效列**（含 `auto` 实测值）」这条不变式。
 *   `computeFixedOffsets` 若拿到**原始声明**，`w2.left` 会回落成 `80 + 100 = 180`；
 *   正确值是「容器宽 − w2 自身宽」（唯一 `auto` 列吃满剩余空间）→ 两者相差 320px。
 *
 * ⚠️ 内容宽度是**探针自己写下的已知量**：`auto` 列的单元格由列插槽渲染一个
 * **声明宽度**的 `div`（`.probe-w`），因此「内容固有宽」可被独立算出，
 * 断言才能是「实测 == 已知量」而不是「实测 == 上次实测」。
 *
 * 用法：
 *   node scripts/browser-verify-auto-width.mjs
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
const PROBE_PATH = "/__auto-width-probe.html";
const NOSTICS_STUB_PATH = "/__probe-nostics-stub.js";

/** `nostics` 的替身模块（同 `browser-verify-row-height.mjs`） */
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

/** 探针页的固定表宽（px）—— 容器宽由它决定，是「可用宽」计算的已知输入 */
const PROBE_WIDTH = 700;
/** 定宽列（对照） */
const FIXED_COL_WIDTH = 80;
/**
 * 各行两个 `auto` 列的**内容声明宽**（px）。
 *
 * ⚠️ 刻意让两列的最大值**不同**（120 / 200）且行间**不一致**：
 * - 两列最大值相同 → 「按内容排」与「平均分」不可区分（假绿）；
 * - 行间一致 → 「取各单元格最大值」与「取第一行」不可区分。
 */
const AUTO_CONTENT = [
  { w1: 120, w2: 60 },
  { w1: 90, w2: 200 },
  { w1: 60, w2: 40 },
  { w1: 110, w2: 150 },
];
const ROW_HEIGHT = 40;
const VIEWPORT = 200;
/** 让全部行都渲染出来（几何不变式与 overscan 无关） */
const OVERSCAN = AUTO_CONTENT.length;

const PROBE_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>auto-width probe</title>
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
  .probe-box { width: ${PROBE_WIDTH}px; margin-bottom: 24px; }
  /* 自证用：已知尺寸 100×10 */
  #ctrl { width: 100px; height: 10px; }
</style>
</head>
<body>
<div id="ctrl"></div>
<div id="app"></div>
<script type="module">
import { createApp, h } from "vue";
import { YdTable } from "/dist/index.js";

const AUTO_CONTENT = ${JSON.stringify(AUTO_CONTENT)};
const ROW_HEIGHT = ${ROW_HEIGHT};
const VIEWPORT = ${VIEWPORT};
const OVERSCAN = ${OVERSCAN};
const FIXED_COL_WIDTH = ${FIXED_COL_WIDTH};

const rows = AUTO_CONTENT.map((r, i) => ({ id: "r" + i, w1: r.w1, w2: r.w2 }));

// 单元格内容：一个**声明宽度**的 div —— 内容固有宽因此是探针已知的量
const W_CELL = {
  wcell: (params) =>
    h("div", {
      class: "probe-w",
      style: { width: params.row[params.column.key] + "px", height: "10px" },
    }),
};

const COLUMNS_FIXED = [
  { key: "id", title: "ID", width: FIXED_COL_WIDTH },
  { key: "w1", title: "W1", width: 150 },
  { key: "w2", title: "W2", width: 150 },
];

const COLUMNS_AUTO = [
  { key: "id", title: "ID", width: FIXED_COL_WIDTH },
  { key: "w1", title: "W1", width: "auto", slots: { default: "wcell" } },
  { key: "w2", title: "W2", width: "auto", slots: { default: "wcell" } },
];

// auto 列同时固定（三列全固定）：w2 的 left 偏移 = 80 + w1 的宽。
// 期望值与判别力的推导见文件头 #autofixed 的说明。
const COLUMNS_AUTO_FIXED = [
  { key: "id", title: "ID", width: FIXED_COL_WIDTH, fixed: "left" },
  { key: "w1", title: "W1", width: "auto", fixed: "left", slots: { default: "wcell" } },
  { key: "w2", title: "W2", width: 200, fixed: "left" },
];

const base = { height: VIEWPORT, rowHeight: ROW_HEIGHT, overscan: OVERSCAN };

const table = (id, props) =>
  h("div", { id, class: "probe-box" }, [h(YdTable, { ...base, ...props, data: rows }, W_CELL)]);

createApp({
  render: () =>
    h("div", { class: "probe-wrap" }, [
      table("base", { columns: COLUMNS_FIXED, virtualScroll: true }),
      table("auto", { columns: COLUMNS_AUTO, virtualScroll: true }),
      table("normal", { columns: COLUMNS_AUTO, virtualScroll: false }),
      table("autofixed", { columns: COLUMNS_AUTO_FIXED, virtualScroll: true }),
    ]),
}).mount("#app");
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

/** 产物里的 `import.meta.env.*`（Vite 专有）在裸浏览器里没有定义；只在静态服务层改写 */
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
      if (req.url.split("?")[0] === PROBE_PATH) {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(PROBE_HTML);
        return;
      }
      if (req.url.split("?")[0] === NOSTICS_STUB_PATH) {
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
      res.writeHead(200, { "content-type": mime });
      res.end(isProbeJs ? rewriteEnv(body.toString("utf8")) : body);
    } catch (error) {
      res.writeHead(500).end(String(error));
    }
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done(server)));
}

/**
 * 量一遍几何量。
 *
 * ⚠️ 列宽取 `getBoundingClientRect().width`（真机布局），不是读行内样式 ——
 * 读行内样式只能证明「我们写了什么」，证明不了「浏览器排出来是多少」。
 * 行内样式单独读一份（`inlineWidth`），用来核验「非虚拟模式仍是 CSS 的 auto」。
 */
const MEASURE = `(() => {
  const num = (v) => Math.round(Number(v) * 100) / 100;
  const box = (el) => {
    const cs = getComputedStyle(el);
    return num(
      parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
      + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth)
    );
  };
  const describe = (sel) => {
    const root = document.querySelector(sel);
    const wrapper = root.querySelector(".yd-table__wrapper");
    const headerEls = Array.from(
      root.querySelectorAll("th[data-col-key], [role=columnheader][data-col-key]")
    );
    const header = headerEls.map((el) => ({
      key: el.getAttribute("data-col-key"),
      width: num(el.getBoundingClientRect().width),
      inlineWidth: el.style.width || "",
      // 固定列偏移的直接产物（\`getFixedStyle\` → 行内 \`left\`）
      inlineLeft: el.style.left || "",
      box: box(el),
    }));
    const rows = Array.from(root.querySelectorAll(".yd-table__tr")).map((tr) => {
      const cells = Array.from(tr.querySelectorAll("[data-col-key]"));
      const left0 = cells.length ? cells[0].getBoundingClientRect().left : 0;
      return cells.map((el) => ({
        key: el.getAttribute("data-col-key"),
        width: num(el.getBoundingClientRect().width),
        left: num(el.getBoundingClientRect().left - left0),
        // 表体的固定列偏移（与表头那条路径**各自独立**，见下方同源断言）
        inlineLeft: el.style.left || "",
      }));
    });
    return {
      containerWidth: wrapper.clientWidth,
      header,
      rows,
      rowCount: rows.length,
      // 插槽里那个「声明宽度」的 div 的实读宽 —— 自证内容宽确实是已知量
      declared: Array.from(root.querySelectorAll(".probe-w")).map((el) =>
        num(el.getBoundingClientRect().width)
      ),
    };
  };
  const ctrl = document.querySelector("#ctrl").getBoundingClientRect();
  return {
    ctrl: { width: num(ctrl.width), height: num(ctrl.height) },
    base: describe("#base"),
    auto: describe("#auto"),
    normal: describe("#normal"),
    autofixed: describe("#autofixed"),
  };
})()`;

const maxAbs = (list) => (list.length ? Math.max(...list.map((v) => Math.abs(v))) : Number.NaN);
const fmt = (list) => list.map((v) => (typeof v === "number" ? v.toFixed(2) : String(v))).join(",");

/** 取某张表某列的表头项 */
const headerOf = (table, key) => table.header.find((item) => item.key === key);
/** 从行内样式值里取出像素数（`"500px"` → 500）；空值 → NaN */
const pxOf = (value) => (value ? Number.parseFloat(value) : Number.NaN);
/** 取某张表某列在各行的宽度 */
const columnWidths = (table, key) =>
  table.rows.map((row) => row.find((cell) => cell.key === key)?.width ?? Number.NaN);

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
  const port = 9960 + Math.floor(Math.random() * 100);
  const profileDir = join(ROOT, ".a11y-shots", `.edge-auto-width-${process.pid}-${Date.now()}`);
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
      "--window-size=1280,1400",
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
      const ready = await cdp.eval(
        `document.querySelectorAll("#auto .yd-table__virtual-container .yd-table__tr").length === ${AUTO_CONTENT.length}` +
          ` && document.querySelectorAll("#auto .probe-w").length > 0`,
      );
      if (ready) break;
      if (exceptions.length > 0) throw new Error(`探针页抛错：${exceptions.join(" | ")}`);
      if (Date.now() - started > 15000) throw new Error("探针页挂载超时");
      await delay(100);
    }
    // 等「测量 → 重排 → 再测量」落定
    await delay(500);

    const m = await cdp.eval(MEASURE);

    // ── 0. 自证：测量链路可信 ──────────────────────────────────────────────
    record(
      "自证 · `getBoundingClientRect` 读到已知尺寸（100×10）",
      Math.abs(m.ctrl.width - 100) < 0.5 && Math.abs(m.ctrl.height - 10) < 0.5,
      `实读 ${m.ctrl.width}×${m.ctrl.height}`,
    );
    const declaredSet = new Set(m.auto.declared.map((v) => Math.round(v)));
    const expectedDeclared = new Set(AUTO_CONTENT.flatMap((r) => [r.w1, r.w2]));
    const declaredOk =
      declaredSet.size === expectedDeclared.size &&
      [...expectedDeclared].every((v) => declaredSet.has(v));
    record(
      "自证 · 插槽渲染的内容宽 = 探针声明的值（内容固有宽确实是已知量）",
      declaredOk,
      `实读 = [${fmt([...declaredSet].sort((a, b) => a - b))}]；声明 = [${fmt([...expectedDeclared].sort((a, b) => a - b))}]`,
    );
    record(
      "自证 · 两张虚拟表渲染出同样的行数（对照组可比）",
      m.base.rowCount === AUTO_CONTENT.length && m.auto.rowCount === AUTO_CONTENT.length,
      `base=${m.base.rowCount} auto=${m.auto.rowCount}`,
    );
    if (!declaredOk) throw new Error("自证失败：内容宽不可信，后续断言无意义");

    // ── 1. 对照组：定宽列必须逐像素不变 ────────────────────────────────────
    const baseFixed = columnWidths(m.base, "w1");
    record(
      "对照组 · 定宽列（无 auto）宽度恒为声明值 150",
      baseFixed.every((w) => Math.abs(w - 150) < 0.6),
      `实读 = [${fmt(baseFixed)}]`,
    );

    // ── 2. 非虚拟模式：`auto` 仍是 CSS 的 auto（交给浏览器） ───────────────
    const normalTh = headerOf(m.normal, "w1");
    record(
      "非虚拟模式 · `auto` 列不写像素宽，仍是 CSS 的 auto",
      normalTh != null && normalTh.inlineWidth.trim().toLowerCase() === "auto",
      `行内 width = "${normalTh ? normalTh.inlineWidth : "<缺失>"}"`,
    );
    record(
      "非虚拟模式 · 整表仍撑满容器（浏览器 table-layout:auto 的既有行为）",
      Math.abs(
        m.normal.header.reduce((acc, item) => acc + item.width, 0) - m.normal.containerWidth,
      ) < 1.5,
      `列宽和 = ${fmt([m.normal.header.reduce((acc, i) => acc + i.width, 0)])}；容器 = ${m.normal.containerWidth}`,
    );

    // ── 3. 核心：auto 列宽 = 内容固有宽 + 剩余均分 ─────────────────────────
    const w1Header = headerOf(m.auto, "w1");
    const w2Header = headerOf(m.auto, "w2");
    if (!w1Header || !w2Header) throw new Error("找不到 #auto 的 auto 列（data-col-key 没挂上？）");

    // 内容固有宽 = 各单元格插槽 div 的最大声明宽 + 单元格的 padding/border
    const maxContent1 = Math.max(...AUTO_CONTENT.map((r) => r.w1));
    const maxContent2 = Math.max(...AUTO_CONTENT.map((r) => r.w2));
    const measured1 = maxContent1 + w1Header.box;
    const measured2 = maxContent2 + w2Header.box;
    const available = m.auto.containerWidth - FIXED_COL_WIDTH;
    const surplus = available - measured1 - measured2;
    const expectSurplusShare = surplus > 0 ? surplus / 2 : 0;
    const expect1 = measured1 + expectSurplusShare;
    const expect2 = measured2 + expectSurplusShare;

    record(
      "自证 · 可用宽为正且内容**没吃满**（均分分支确实被走到）",
      surplus > 0,
      `容器 ${m.auto.containerWidth} − 定宽 ${FIXED_COL_WIDTH} = ${available}；实测 ${measured1.toFixed(2)} + ${measured2.toFixed(2)}`,
    );
    record(
      "auto 列宽 = 内容固有宽 + 剩余均分（逐像素对齐算出的期望值）",
      Math.abs(w1Header.width - expect1) < 1 && Math.abs(w2Header.width - expect2) < 1,
      `w1 实读 ${w1Header.width} vs 期望 ${expect1.toFixed(2)}；w2 实读 ${w2Header.width} vs 期望 ${expect2.toFixed(2)}`,
    );
    record(
      "auto 列宽**随内容变化**（不是平均分：w2 内容更宽 → 列更宽，差值 = 内容差）",
      Math.abs(w2Header.width - w1Header.width - (maxContent2 - maxContent1)) < 1,
      `实读差 ${(w2Header.width - w1Header.width).toFixed(2)} vs 内容差 ${maxContent2 - maxContent1}`,
    );
    record(
      "整表撑满容器（列宽和 == 容器宽）",
      Math.abs(m.auto.header.reduce((acc, item) => acc + item.width, 0) - m.auto.containerWidth) <
        1.5,
      `列宽和 = ${m.auto.header.reduce((acc, i) => acc + i.width, 0).toFixed(2)}；容器 = ${m.auto.containerWidth}`,
    );
    record(
      "定宽列不受 auto 影响（仍为 80）",
      Math.abs(headerOf(m.auto, "id").width - FIXED_COL_WIDTH) < 0.6,
      `实读 = ${headerOf(m.auto, "id").width}`,
    );

    // ── 4. 跨行同宽（虚拟模式每行独立按内容定宽会错位） ─────────────────────
    const autoW1 = columnWidths(m.auto, "w1");
    const autoW2 = columnWidths(m.auto, "w2");
    record(
      "auto 列在**所有行**上同宽（虚拟模式每行独立定宽会让列错位）",
      autoW1.every((w) => Math.abs(w - autoW1[0]) < 0.6) &&
        autoW2.every((w) => Math.abs(w - autoW2[0]) < 0.6),
      `w1 = [${fmt(autoW1)}]；w2 = [${fmt(autoW2)}]`,
    );
    record(
      "同一行内各列的左偏移与表头一致（表头 / 表体不错列）",
      (() => {
        const headLefts = [];
        let acc = 0;
        for (const item of m.auto.header) {
          headLefts.push(acc);
          acc += item.width;
        }
        return m.auto.rows.every((row) =>
          row.every((cell, i) => Math.abs(cell.left - headLefts[i]) < 1),
        );
      })(),
      `表头左偏移 = [${fmt(
        m.auto.header.reduce((acc, item, i, arr) => {
          acc.push(i === 0 ? 0 : acc[i - 1] + arr[i - 1].width);
          return acc;
        }, []),
      )}]`,
    );

    // ── 5. auto 列**同时是固定列**：偏移必须用实测宽，不能回落 100 ───────────
    const afContainer = m.autofixed.containerWidth;
    const afW1 = headerOf(m.autofixed, "w1");
    const afW2 = headerOf(m.autofixed, "w2");
    if (!afW1 || !afW2) throw new Error("找不到 #autofixed 的列（data-col-key 没挂上？）");

    // 唯一 auto 列会吃满剩余空间 → 期望值可**独立算出**，与实测值无关
    const afExpectW1Width = afContainer - FIXED_COL_WIDTH - 200;
    const afExpectW2Left = afContainer - 200;
    // 自证判别力：期望值必须明显区别于「auto 被当成 100px 累加」的结果
    const afFallbackW2Left = FIXED_COL_WIDTH + 100;
    record(
      "自证 · 固定列偏移的期望值与「auto 回落 100px」路径可区分（判别力）",
      Math.abs(afExpectW2Left - afFallbackW2Left) > 50,
      `期望 ${afExpectW2Left} vs 回落路径 ${afFallbackW2Left}`,
    );
    record(
      "auto 列作为固定列时，其渲染宽 = 容器宽 − 两个非 auto 列宽（撑满容器）",
      Math.abs(afW1.width - afExpectW1Width) < 1,
      `实读 ${afW1.width}；期望 ${afExpectW1Width}`,
    );
    record(
      "auto 列**之后**的固定列偏移 = 前置固定列宽 + auto 实测宽（不是回落 100px）",
      Math.abs(pxOf(afW2.inlineLeft) - afExpectW2Left) < 0.6,
      `行内 left = "${afW2.inlineLeft}"；期望 ${afExpectW2Left}px（auto 实测宽 ${afW1.width}）`,
    );
    record(
      "固定列偏移与单元格渲染宽**同源**（偏移累加值 == 前置列实测宽之和）",
      Math.abs(pxOf(afW2.inlineLeft) - (FIXED_COL_WIDTH + afW1.width)) < 0.6,
      `left=${pxOf(afW2.inlineLeft)} vs 80 + ${afW1.width} = ${FIXED_COL_WIDTH + afW1.width}`,
    );

    // ── 5b. 表头与表体的固定列偏移**同源** ─────────────────────────────────
    // ⚠️ 这是**两条各自独立**的路径：表头读 `table-header.vue` 的 `props.allColumns`，
    //    表体读 `use-table-fixed.ts` 的 `columns()`；二者只靠「上游同一个 `leafColumns`」
    //    保证一致（并无强制）。历史上正是这类「双实现 + 隐式同源」出过错位缺陷。
    const afBodyLefts = new Map(
      (m.autofixed.rows[0] ?? []).map((cell) => [cell.key, cell.inlineLeft]),
    );
    record(
      "表头与表体的固定列 left 偏移逐列相等（两条路径必须同源）",
      m.autofixed.header.every((item) => (afBodyLefts.get(item.key) ?? "") === item.inlineLeft),
      `表头 = [${m.autofixed.header.map((i) => i.inlineLeft || "-").join(", ")}]；表体 = [${(
        m.autofixed.rows[0] ?? []
      )
        .map((c) => c.inlineLeft || "-")
        .join(", ")}]`,
    );

    // ── 6. 回归守卫：能力若整体失效（列宽回落到 100）必须红 ─────────────────
    record(
      "回归守卫 · auto 列宽明显区别于「回落默认列宽 100」（能力确实生效）",
      Math.abs(w1Header.width - 100) > 2 && Math.abs(w2Header.width - 100) > 2,
      `w1=${w1Header.width} w2=${w2Header.width}`,
    );

    if (exceptions.length > 0) {
      record("探针页无未捕获异常", false, exceptions.join(" | "));
    }
  } finally {
    if (cdp) cdp.close();
    browser.kill();
    server.close();
  }

  console.log(`\n${results.length - failures}/${results.length} 通过`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
