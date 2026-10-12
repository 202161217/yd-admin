/**
 * 真机几何核验：横向虚拟滚动（`virtualXConfig`）。
 *
 * 为什么需要它：横向虚拟滚动的正确性**全在几何里** ——
 * 「渲染列的位置是否与全量渲染逐像素相同」「滚动条长度是否不变」
 * 「表头与表体是否同列对齐」「固定列滚动时是否仍钉在两侧」
 * 这几条 **jsdom 一条都测不了**（没有布局引擎），读 CSS 文本同样不可信。
 *
 * 做法：自带静态服务托管「项目根 + 一段内存里的探针页」，探针页用 import map 直接
 * 引 `dist/index.js`（库产物）+ `dist/style.css`，同页挂三份表：
 * - `#full`：`enabled: false`（全量渲染，作**几何基准**）
 * - `#vx`：`enabled: true`（切片渲染）
 * - `#vxFixed`：`enabled: true` + 左右固定列
 * 再用 CDP 读回几何逐项比对。
 *
 * 用法：
 *   node scripts/browser-verify-virtual-x.mjs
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
const PROBE_PATH = "/__virtual-x-probe.html";
const NOSTICS_STUB_PATH = "/__probe-nostics-stub.js";

/**
 * `nostics` 的替身模块（见 `browser-verify-tree-line.mjs` 的同一说明）：
 * 本环境 `vue-router` dev 构建里有一个被截断的包名 `nostics`，`node_modules` 中不存在。
 * 横向虚拟滚动核验不涉及路由，替身不影响结论。
 */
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
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>virtual-x probe</title>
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
  .probe-wrap { width: 700px; padding: 12px; }
  #ctrl { width: 100px; height: 10px; }
</style>
</head>
<body>
<div id="ctrl"></div>
<div id="app"></div>
<script type="module">
import { createApp, h } from "vue";
import { YdTable } from "/dist/index.js";

const N = 30;
const WIDTH = 100;
const keys = Array.from({ length: N }, (_, i) => "c" + String(i).padStart(2, "0"));
const COLUMNS = keys.map((key) => ({ key, title: key.toUpperCase(), width: WIDTH }));
const ROW = Object.fromEntries(keys.map((k) => [k, k.toUpperCase()]));
const DATA = [ROW, ROW, ROW, ROW, ROW, ROW];

// 固定列：首 / 尾各一列，宽度与非固定列不同（顺带验证宽度累加）
const FIXED_COLUMNS = [
  { key: "L", title: "L", width: 120, fixed: "left" },
  ...COLUMNS,
  { key: "R", title: "R", width: 120, fixed: "right" },
];
const FIXED_DATA = [{ ...ROW, L: "L", R: "R" }];

const base = {
  virtualScroll: true,
  height: 200,
  rowHeight: 40,
  overscan: 0,
};

createApp({
  render: () =>
    h("div", { class: "probe-wrap" }, [
      h("div", { id: "full" }, [
        h(YdTable, {
          ...base,
          columns: COLUMNS,
          data: DATA,
          virtualXConfig: { enabled: false },
        }),
      ]),
      h("div", { id: "vx" }, [
        h(YdTable, { ...base, columns: COLUMNS, data: DATA, virtualXConfig: { enabled: true } }),
      ]),
      h("div", { id: "vxFixed" }, [
        h(YdTable, {
          ...base,
          columns: FIXED_COLUMNS,
          data: FIXED_DATA,
          virtualXConfig: { enabled: true },
        }),
      ]),
      // 基线：内容宽于视口 + 固定列，但**不开**横向虚拟滚动（全量渲染 32 列）。
      // 用来判定「固定列钉不住」到底是 B2 引入的，还是横向滚动在虚拟模式下本就有的缺陷。
      h("div", { id: "vxOff" }, [
        h(YdTable, {
          ...base,
          columns: FIXED_COLUMNS,
          data: FIXED_DATA,
          virtualXConfig: { enabled: false },
        }),
      ]),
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

/** 量一遍几何量（列位置用 `getBoundingClientRect`，不受页面纵向滚动影响） */
const MEASURE = `(() => {
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, width: r.width, top: r.top, height: r.height };
  };
  const describe = (sel) => {
    const root = document.querySelector(sel);
    const wrapper = root.querySelector(".yd-table__wrapper");
    // 占位列不参与「与全量渲染比位置」的比对（它的 key/title 是内部约定）
    const ths = Array.from(root.querySelectorAll(".yd-table__virtual-header .yd-table__th")).filter(
      (el) => !el.classList.contains("yd-table__th--vx-spacer"),
    );
    const spacers = Array.from(root.querySelectorAll(".yd-table__th--vx-spacer")).map((el) => ({
      width: el.getBoundingClientRect().width,
      styleWidth: el.style.width,
    }));
    const tr = root.querySelector(".yd-table__virtual-container .yd-table__tr");
    const tds = tr
      ? Array.from(tr.querySelectorAll(".yd-table__td")).filter(
          (el) => !el.classList.contains("yd-table__td--vx-spacer"),
        )
      : [];
    const firstTh = root.querySelector(".yd-table__virtual-header .yd-table__th");
    const headerEl = root.querySelector(".yd-table__virtual-header");
    const hcs = headerEl ? getComputedStyle(headerEl) : null;
    return {
      wrapper: rect(wrapper),
      clientWidth: wrapper.clientWidth,
      scrollWidth: wrapper.scrollWidth,
      scrollLeft: wrapper.scrollLeft,
      maxScrollLeft: wrapper.scrollWidth - wrapper.clientWidth,
      header: ths.map((el) => ({
        title: (el.textContent || "").trim(),
        cls: el.className,
        position: getComputedStyle(el).position,
        ...rect(el),
      })),
      spacers,
      body: tds.map((el) => ({ text: (el.textContent || "").trim(), ...rect(el) })),
      rowHeight: tr ? rect(tr).height : 0,
      firstThPosition: firstTh ? getComputedStyle(firstTh).position : null,
      // 固定列 sticky 的**包含块**就是表头本身：它的宽度决定 sticky 能被钳到多远
      headerBox: headerEl ? { ...rect(headerEl), minWidth: hcs.minWidth, width: hcs.width } : null,
    };
  };
  return {
    ctrl: rect(document.querySelector("#ctrl")),
    full: describe("#full"),
    vx: describe("#vx"),
    vxFixed: describe("#vxFixed"),
    vxOff: describe("#vxOff"),
  };
})()`;

/** 把四张表都滚到最右（浏览器会把 scrollLeft 钳到 max） */
const SCROLL_TO_MAX = `(() => {
  for (const sel of ["#full", "#vx", "#vxFixed", "#vxOff"]) {
    const w = document.querySelector(sel + " .yd-table__wrapper");
    w.scrollLeft = w.scrollWidth;
    w.dispatchEvent(new Event("scroll"));
  }
  return true;
})()`;

/** 按标题把「已渲染列」对齐到基准列，返回逐列左边缘偏差 */
function compareColumns(baseList, targetList) {
  const byTitle = new Map(baseList.map((c) => [c.title, c]));
  const deltas = [];
  for (const col of targetList) {
    const ref = byTitle.get(col.title);
    if (!ref) return { missing: col.title, deltas };
    deltas.push({ title: col.title, delta: Math.abs(col.left - ref.left) });
  }
  return { missing: null, deltas };
}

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
  const port = 9800 + Math.floor(Math.random() * 150);
  const profileDir = join(ROOT, ".a11y-shots", `.edge-virtual-x-${process.pid}-${Date.now()}`);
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
        `document.querySelectorAll("#vx .yd-table__virtual-container .yd-table__tr").length > 0`,
      );
      if (ready) break;
      if (exceptions.length > 0) throw new Error(`探针页抛错：${exceptions.join(" | ")}`);
      if (Date.now() - started > 15000) throw new Error("探针页挂载超时");
      await delay(100);
    }
    await delay(300);

    const before = await cdp.eval(MEASURE);

    // ── 0. 自证：测量链路可信 ──────────────────────────────────────────────
    record(
      "自证 · `getBoundingClientRect` 读到已知尺寸（100×10）",
      Math.abs(before.ctrl.width - 100) < 0.5 && Math.abs(before.ctrl.height - 10) < 0.5,
      `实读 ${before.ctrl.width}×${before.ctrl.height}`,
    );
    record(
      "自证 · 基准表（enabled: false）渲染出全部 30 列",
      before.full.header.length === 30 && before.full.body.length === 30,
      `header=${before.full.header.length} body=${before.full.body.length}`,
    );
    if (before.full.header.length !== 30 || before.vx.header.length >= 30) {
      record(
        "前置条件：基准全量、切片确实少于全量",
        false,
        `full=${before.full.header.length} vx=${before.vx.header.length}`,
      );
    }

    // ── 1. 切片生效 ───────────────────────────────────────────────────────
    record(
      "切片生效：渲染列数远少于全量（30 → N）",
      before.vx.header.length > 0 && before.vx.header.length < 30,
      `vx 渲染 ${before.vx.header.length} 列（全量 30）`,
    );

    // ── 2. 表头 / 表体同列对齐（同一份切片） ───────────────────────────────
    const alignDeltas = before.vx.header.map((th, i) =>
      before.vx.body[i] ? Math.abs(th.left - before.vx.body[i].left) : 999,
    );
    record(
      "表头与表体逐列对齐（同一份切片，无错列）",
      alignDeltas.length > 0 && alignDeltas.every((d) => d < 0.6),
      `逐列偏差 = ${alignDeltas.map((d) => d.toFixed(2)).join(",")}`,
    );
    record(
      "表头 / 表体标题一致",
      JSON.stringify(before.vx.header.map((c) => c.title)) ===
        JSON.stringify(before.vx.body.map((c) => c.text)),
      `header=${before.vx.header.map((c) => c.title).join(",")}`,
    );

    // ── 3. 渲染列的位置与全量渲染逐像素相同（占位撑住了列位置） ────────────
    const posCmp = compareColumns(before.full.header, before.vx.header);
    record(
      "未滚动时：渲染列的 x 位置与全量渲染逐像素一致",
      posCmp.missing === null && posCmp.deltas.every((d) => d.delta < 0.6),
      posCmp.missing
        ? `找不到基准列 ${posCmp.missing}`
        : `逐列偏差 = ${posCmp.deltas.map((d) => d.delta.toFixed(2)).join(",")}`,
    );

    // ── 4. 总宽 / 滚动条长度不变（占位把折叠掉的列宽补了回来） ─────────────
    record(
      "滚动宽度与全量渲染一致（滚动条长度不变）",
      Math.abs(before.vx.scrollWidth - before.full.scrollWidth) <= 1,
      `vx=${before.vx.scrollWidth} full=${before.full.scrollWidth}`,
    );

    // ── 5. 行高不被占位顶大 ───────────────────────────────────────────────
    record(
      "行高与全量渲染一致（占位是横向的，不影响行高）",
      Math.abs(before.vx.rowHeight - before.full.rowHeight) < 0.6,
      `vx=${before.vx.rowHeight} full=${before.full.rowHeight}`,
    );

    // ── 6. 固定列：滚动前后都钉在两侧 ─────────────────────────────────────
    const fixedBefore = before.vxFixed;
    const fixedHeaderTitles = fixedBefore.header.map((c) => c.title);
    record(
      "固定列始终渲染（首列 L / 末列 R 都在）",
      fixedHeaderTitles[0] === "L" && fixedHeaderTitles[fixedHeaderTitles.length - 1] === "R",
      `首=${fixedHeaderTitles[0]} 末=${fixedHeaderTitles[fixedHeaderTitles.length - 1]}`,
    );
    record(
      "固定列不参与切片：首尾之外的列被折叠",
      fixedBefore.header.length > 2 && fixedBefore.header.length < 32,
      `渲染 ${fixedBefore.header.length} 列（全量 32）`,
    );

    // ── 7. 滚到最右：仍逐列对齐、最右列可达 ───────────────────────────────
    await cdp.eval(SCROLL_TO_MAX);
    await delay(350);
    const after = await cdp.eval(MEASURE);

    record(
      "滚到最右后仍能渲染出末尾列（右占位补足了滚动宽度）",
      after.vx.header.some((c) => c.title === "C29"),
      `vx 首列=${after.vx.header[0]?.title} 末列=${after.vx.header[after.vx.header.length - 1]?.title}`,
    );

    const posAfter = compareColumns(after.full.header, after.vx.header);
    record(
      "滚到最右后：渲染列位置与全量渲染仍逐像素一致",
      posAfter.missing === null && posAfter.deltas.every((d) => d.delta < 0.6),
      posAfter.missing
        ? `找不到基准列 ${posAfter.missing}`
        : `逐列偏差 = ${posAfter.deltas.map((d) => d.delta.toFixed(2)).join(",")}`,
    );

    const alignAfter = after.vx.header.map((th, i) =>
      after.vx.body[i] ? Math.abs(th.left - after.vx.body[i].left) : 999,
    );
    record(
      "滚到最右后表头与表体仍逐列对齐",
      alignAfter.length > 0 && alignAfter.every((d) => d < 0.6),
      `逐列偏差 = ${alignAfter.map((d) => d.toFixed(2)).join(",")}`,
    );

    record(
      "滚到最右后滚动宽度仍与全量一致",
      Math.abs(after.vx.scrollWidth - after.full.scrollWidth) <= 1,
      `vx=${after.vx.scrollWidth} full=${after.full.scrollWidth}`,
    );

    // 固定列在滚动后必须钉住：L 的左边 = 滚动容器的内容左缘；R 的右边 = 内容右缘
    /** 某个描述块里「L 贴左缘 / R 贴右缘」是否成立（表头与表体都要成立） */
    const pinnedDetail = (desc) => {
      const l = desc.header.find((c) => c.title === "L");
      const r = desc.header.find((c) => c.title === "R");
      const bl = desc.body.find((c) => c.text === "L");
      const br = desc.body.find((c) => c.text === "R");
      const ok = (el, edge, bound) => Boolean(el) && Math.abs(el[edge] - desc.wrapper[bound]) < 1.5;
      return {
        ok:
          ok(l, "left", "left") &&
          ok(r, "right", "right") &&
          ok(bl, "left", "left") &&
          ok(br, "right", "right"),
        detail:
          `表头 L.left=${l?.left.toFixed(1)} / R.right=${r?.right.toFixed(1)}；` +
          `表体 L.left=${bl?.left.toFixed(1)} / R.right=${br?.right.toFixed(1)}；` +
          `容器左=${desc.wrapper.left.toFixed(1)} 右=${desc.wrapper.right.toFixed(1)}；` +
          `scrollLeft=${desc.scrollLeft} max=${desc.maxScrollLeft} scrollWidth=${desc.scrollWidth}；` +
          `表头盒宽=${desc.headerBox?.width} minWidth=${desc.headerBox?.minWidth}`,
      };
    };

    const pinnedFixed = pinnedDetail(after.vxFixed);
    record("滚到最右后固定列仍钉在容器两侧（表头 + 表体）", pinnedFixed.ok, pinnedFixed.detail);

    // ⚠️ 基线：**不开**横向虚拟滚动的宽表（全量渲染）也必须钉住。
    // 若不成立，说明「固定列钉不住」是虚拟模式下横向滚动本就有的缺陷，与 B2 无关。
    const pinnedOff = pinnedDetail(after.vxOff);
    record(
      "基线：未开横向虚拟滚动的宽表，固定列同样钉在两侧（证明与 B2 无关）",
      pinnedOff.ok,
      pinnedOff.detail,
    );

    // 表头盒（承载 `background` 底色与底边框）在滚到最右后必须仍覆盖整个视口。
    // 同一根因的**视觉**表现：盒子若只有视口宽，横向滚动时它随内容一起移出视野，
    // 表头底色 / 底边框整条消失（单元格是溢出在盒子外的，位置看着仍对）。
    const hb = after.vxFixed.headerBox;
    const wAfter = after.vxFixed.wrapper;
    record(
      "滚到最右后表头盒子仍覆盖整个视口（底色 / 底边框不随内容移出视野）",
      Boolean(hb) && hb.left <= wAfter.left + 0.5 && hb.right >= wAfter.right - 0.5,
      `表头盒 left=${hb?.left.toFixed(1)} right=${hb?.right.toFixed(1)}；` +
        `容器 left=${wAfter.left.toFixed(1)} right=${wAfter.right.toFixed(1)}`,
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
