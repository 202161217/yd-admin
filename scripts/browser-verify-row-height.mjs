/**
 * 真机几何核验：变高行（`autoRowHeight`）。
 *
 * 为什么需要它：变高行的正确性**全在真实布局里** ——
 * 「行是否真的按内容变高（`min-height` 只是下界）」「后续行的位置是否等于前面各行
 * **实测高度**的前缀和」「虚拟容器总高是否等于各行高之和」「非自适应模式是否仍是
 * 逐像素的 `i × rowHeight`」，这几条 **jsdom 一条都测不了**：
 * `getBoundingClientRect()` 在 jsdom 里恒为 0，没有布局引擎，测出来的全是假绿。
 * 读 CSS 文本同样不可信（`min-height` 是否真的让行变高，只有布局引擎知道）。
 *
 * 做法：自带静态服务托管「项目根 + 一段内存里的探针页」，探针页用 import map 直接
 * 引 `dist/index.js`（库产物）+ `dist/style.css`，同页挂**两张表、同一份数据**：
 * - `#base`：`autoRowHeight: false` —— 作**几何基准**（固定行高）
 * - `#ada`：`autoRowHeight: true` —— 变高行
 * 行高由**列插槽**（`Column.slots.default`）渲染一个声明高度的 `div` 产生，
 * 因此「内容高度」是探针自己写下的已知量，行高则是布局引擎算出来的未知量。
 *
 * ⚠️ 本脚本**不**核验「滚动锚定」：锚定是对 `scrollTop` 的纯算术补偿，
 * 已被 `tests/table-row-height.test.ts` 的 `滚动锚定：测量发生在视口上方时…` 覆盖。
 * 这里只做**几何**核验（锚定的几何前提 = 前缀和正确，正是下面在测的）。
 *
 * 用法：
 *   node scripts/browser-verify-row-height.mjs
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
const PROBE_PATH = "/__row-height-probe.html";
const NOSTICS_STUB_PATH = "/__probe-nostics-stub.js";

/** `nostics` 的替身模块（同 `browser-verify-virtual-x.mjs` 的说明，本核验不涉及路由） */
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

/**
 * 每行的「内容高度」（px），由列插槽渲染成等高的 `div`。
 *
 * 取值刻意**互不相同且跨越 `rowHeight`（40）两侧**：
 * - 全部相等 → 乘法实现也能通过（假绿），区分不出前缀和；
 * - 全部 > 40 → 分不清「`min-height` 是下界」与「行高就是内容高」。
 */
const CONTENT_HEIGHTS = [40, 90, 60, 140, 40, 80, 50, 100];
const ROW_HEIGHT = 40;
const VIEWPORT = 200;
/**
 * ⚠️ `overscan` 必须**大到覆盖全部行**，否则初始只渲染 `ceil(VIEWPORT / rowHeight) = 5` 行，
 * 后面所有「第 i 行」的断言都会落空（就绪检查会一直等不到 8 行 → 挂载超时）。
 * `overscan` 只影响**渲染多少行**，不影响前缀和 / 总高 / `scrollToRow` —— 几何结论不受它影响。
 */
const OVERSCAN = CONTENT_HEIGHTS.length;

const PROBE_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>row-height probe</title>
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
  /* 自证用：已知尺寸 100×10 */
  #ctrl { width: 100px; height: 10px; }
</style>
</head>
<body>
<div id="ctrl"></div>
<div id="app"></div>
<script type="module">
import { createApp, h, reactive } from "vue";
import { YdTable } from "/dist/index.js";

const CONTENT_HEIGHTS = ${JSON.stringify(CONTENT_HEIGHTS)};
const ROW_HEIGHT = ${ROW_HEIGHT};
const VIEWPORT = ${VIEWPORT};
const OVERSCAN = ${OVERSCAN};

// ⚠️ 必须 reactive：下面的核验要在运行期改某一行的内容高度（触发重测）
const state = reactive({
  rows: CONTENT_HEIGHTS.map((h, i) => ({ id: "r" + i, h })),
});

const COLUMNS = [
  { key: "id", title: "ID", width: 80 },
  // 行高由这一列的内容决定；Column.slots.default 是**插槽名**（不是函数）
  { key: "h", title: "H", width: 200, slots: { default: "hcell" } },
];

const H_CELL = {
  hcell: (params) =>
    h(
      "div",
      { class: "probe-cell", style: { height: params.row.h + "px" } },
      String(params.row.h),
    ),
};

const base = { virtualScroll: true, height: VIEWPORT, rowHeight: ROW_HEIGHT, overscan: OVERSCAN };

// 观测：记录表体对**行元素**调用 getBoundingClientRect 的次数与返回值。
// 用来区分三种病根：① 表体压根没量（measureRow 没接上）② 量到 0（布局时机）
// ③ 量到真实值但偏移量没更新（缓存 / 失效逻辑）。必须在 mount **之前**装好。
const origRect = Element.prototype.getBoundingClientRect;
window.__rectLog = [];
Element.prototype.getBoundingClientRect = function () {
  const r = origRect.call(this);
  if (this.classList && this.classList.contains("yd-table__tr")) {
    window.__rectLog.push(Math.round(r.height * 100) / 100);
  }
  return r;
};

const refs = {};
// h() 的函数 ref 收到的是组件的 **exposed proxy**（defineExpose 的内容）
// ⚠️ 本段位于 PROBE_HTML 模板字符串**内部** —— 注释里禁止出现反引号，否则会提前闭合模板串
window.__refs = refs;
const bind = (key) => (el) => {
  if (el) refs[key] = el;
};

createApp({
  render: () =>
    h("div", { class: "probe-wrap" }, [
      h("div", { id: "base" }, [
        h(
          YdTable,
          {
            ...base,
            columns: COLUMNS,
            data: state.rows,
            autoRowHeight: false,
            ref: bind("base"),
          },
          H_CELL,
        ),
      ]),
      h("div", { id: "ada" }, [
        h(
          YdTable,
          {
            ...base,
            columns: COLUMNS,
            data: state.rows,
            autoRowHeight: true,
            ref: bind("ada"),
          },
          H_CELL,
        ),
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

/**
 * 量一遍几何量。
 *
 * ⚠️⚠️ **定位基准必须是「行所在的那个」虚拟容器**：页面上有**两层**同名容器 ——
 * `table.vue` 的外层（里面是 sticky 表头 + 表体）与 `table-body.vue` 自己的内层
 * （行是它的绝对定位子元素）。选错外层会让每行 top 都多算一个**表头高度**，
 * 表现为「所有行的偏差都是同一个常数」（实测 +31px）—— 极易被误读成布局错乱。
 *
 * ⚠️ 行的 `top` 算成「相对该容器顶边的偏移」：`rect(row).top - rect(container).top`。
 * 两者处在同一滚动上下文里，差值**不受纵向滚动影响**，便于滚动后继续断言；
 * 且用**相对偏移**而非绝对坐标，避免被探针页的 padding / 边框整体平移。
 */
const MEASURE = `(() => {
  const num = (v) => Math.round(Number(v) * 100) / 100;
  const describe = (sel) => {
    const root = document.querySelector(sel);
    const wrapper = root.querySelector(".yd-table__wrapper");
    // 两层同名容器：取**最内层**含行的那一层（= 行的定位基准）
    // ⚠️ querySelector 是**后代**查找，外层容器同样「含行」→ 必须 filter 后取最后一个
    const all = Array.from(root.querySelectorAll(".yd-table__virtual-container"));
    const withRows = all.filter((el) => el.querySelector(".yd-table__tr"));
    const container = withRows[withRows.length - 1] ?? all[all.length - 1];
    const cTop = container.getBoundingClientRect().top;
    const rows = Array.from(container.querySelectorAll(".yd-table__tr")).map((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const cell = el.querySelector(".probe-cell");
      const firstTd = el.querySelector(".yd-table__td");
      return {
        id: firstTd ? (firstTd.textContent || "").trim() : "",
        top: num(r.top - cTop),
        styleTop: el.style.top,
        height: num(r.height),
        minHeight: cs.minHeight,
        usedHeight: cs.height,
        contentHeight: cell ? num(cell.getBoundingClientRect().height) : 0,
        declared: cell ? Number((cell.textContent || "").trim()) : -1,
      };
    });
    return {
      rows,
      containers: all.length,
      // 定位基准必须是「最内层」：它内部不应再嵌套同名容器
      containerNested: container.querySelectorAll(".yd-table__virtual-container").length,
      scrollTop: num(wrapper.scrollTop),
      clientHeight: wrapper.clientHeight,
      scrollHeight: wrapper.scrollHeight,
      containerHeight: num(container.getBoundingClientRect().height),
      containerStyleHeight: container.style.height,
    };
  };
  const ctrl = document.querySelector("#ctrl").getBoundingClientRect();
  return {
    ctrl: { width: num(ctrl.width), height: num(ctrl.height) },
    base: describe("#base"),
    ada: describe("#ada"),
  };
})()`;

/** 把两张表都滚到指定 `scrollTop`（浏览器会钳到最大值） */
const scrollBoth = (value) => `(() => {
  for (const sel of ["#base", "#ada"]) {
    const w = document.querySelector(sel + " .yd-table__wrapper");
    w.scrollTop = ${value};
    w.dispatchEvent(new Event("scroll"));
  }
  return true;
})()`;

/**
 * 调某张表暴露的 `scrollToRow`（传**下标**）。
 *
 * ⚠️ 必须走探针自己的组件 `ref`（`window.__refs`）：`defineExpose` 的成员挂在
 * **exposed proxy** 上，而 DOM 元素上的 `__vueParentComponent` 只在 dev 构建里存在
 * （生产构建取到 `undefined`，会静默变成「调不到」）。
 */
const scrollToRow = (sel, index) => `(() => {
  const inst = window.__refs[${JSON.stringify(sel.replace(/^#/, ""))}];
  if (!inst || typeof inst.scrollToRow !== "function") return "no-scrollToRow";
  inst.scrollToRow(${index});
  return "ok";
})()`;

const maxAbs = (list) => (list.length ? Math.max(...list.map((v) => Math.abs(v))) : Number.NaN);
const fmt = (list) => list.map((v) => v.toFixed(2)).join(",");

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
  const port = 9950 + Math.floor(Math.random() * 100);
  const profileDir = join(ROOT, ".a11y-shots", `.edge-row-height-${process.pid}-${Date.now()}`);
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
        `document.querySelectorAll("#ada .yd-table__virtual-container .yd-table__tr").length === ${CONTENT_HEIGHTS.length}`,
      );
      if (ready) break;
      if (exceptions.length > 0) throw new Error(`探针页抛错：${exceptions.join(" | ")}`);
      if (Date.now() - started > 15000) throw new Error("探针页挂载超时");
      await delay(100);
    }
    // 等测量 → 重排 → 再测量（ref 回调每次 patch 都会跑一轮）落定
    await delay(500);

    // ⚠️ 必须在 `MEASURE` **之前**读走：`MEASURE` 自己也会量行元素，
    //    会把探针自己的调用混进日志里（就分不清「表体量过没有」了）。
    const rectLog = await cdp.eval("window.__rectLog.slice()");

    const before = await cdp.eval(MEASURE);

    // ── 0. 自证：测量链路可信 ──────────────────────────────────────────────
    record(
      "自证 · `getBoundingClientRect` 读到已知尺寸（100×10）",
      Math.abs(before.ctrl.width - 100) < 0.5 && Math.abs(before.ctrl.height - 10) < 0.5,
      `实读 ${before.ctrl.width}×${before.ctrl.height}`,
    );
    const declaredOk = before.ada.rows.every(
      (r, i) => Math.abs(r.contentHeight - r.declared) < 0.6,
    );
    record(
      "自证 · 插槽渲染的内容高度 = 探针声明的值（内容高确实是已知量）",
      declaredOk && before.ada.rows.length === CONTENT_HEIGHTS.length,
      `内容实读 = [${before.ada.rows.map((r) => r.contentHeight).join(",")}]；声明 = [${CONTENT_HEIGHTS.join(",")}]`,
    );
    record(
      "自证 · 两张表渲染出同样的行数（对照组可比）",
      before.base.rows.length === before.ada.rows.length &&
        before.base.rows.length === CONTENT_HEIGHTS.length,
      `base=${before.base.rows.length} ada=${before.ada.rows.length}`,
    );
    // ⚠️ 页面上有**两层** `.yd-table__virtual-container`（外层含表头、内层含行）。
    // 探针取「含行的那一层」作定位基准；这里把它显式断言出来，防止日后结构变化后静默取错。
    record(
      "自证 · 定位基准取的是「最内层含行」的容器（页面共两层同名容器）",
      before.ada.containers === 2 && before.ada.containerNested === 0,
      `同名容器层数 = ${before.ada.containers}；基准内嵌套 = ${before.ada.containerNested}`,
    );
    // 诊断 + **回归守卫**：表体是否真的量到了行高、量到多少。
    // ⚠️⚠️ 这一条守住的是本能力**曾经的真实缺陷**：测量若发生在行元素 `ref` 回调里，
    // 那时整棵树还在自底向上插入（祖先尚未接入文档）→ `getBoundingClientRect()` **恒为 0**
    // → 0 被丢弃且此后不再补测 → 变高行静默失效（行位置全按 `rowHeight` 估、行行重叠）。
    // 实测当时 24 次测量**全部为 0**。修好后这里必须出现**非 0** 值。
    record(
      "回归守卫 · 表体量到的行高非 0，且出现 > rowHeight 的真实高度（自适应确实在量）",
      rectLog.length > 0 &&
        rectLog.every((h) => h > 0) &&
        rectLog.some((h) => h > ROW_HEIGHT + 0.5),
      `共 ${rectLog.length} 次；返回值 = [${rectLog.slice(0, 16).join(",")}]`,
    );
    if (!declaredOk || before.ada.rows.length !== CONTENT_HEIGHTS.length) {
      throw new Error("自证失败：测量链路或夹具不可信，后续断言无意义");
    }

    // ── 1. 对照组：非自适应必须**逐像素不变**（固定 `i × rowHeight`） ─────
    const baseHeights = before.base.rows.map((r) => r.height);
    record(
      "对照组 · 每行高度恒为 rowHeight（内容更高也被压住）",
      baseHeights.every((h) => Math.abs(h - ROW_HEIGHT) < 0.6),
      `实读 = [${fmt(baseHeights)}]`,
    );
    const baseTops = before.base.rows.map((r) => r.top);
    const baseTopDeltas = baseTops.map((t, i) => t - i * ROW_HEIGHT);
    record(
      "对照组 · 行 top 恒为 i × rowHeight（非自适应逐像素不变）",
      maxAbs(baseTopDeltas) < 0.6,
      `偏差 = [${fmt(baseTopDeltas)}]`,
    );
    record(
      "对照组 · 虚拟容器总高 = 行数 × rowHeight",
      Math.abs(before.base.containerHeight - CONTENT_HEIGHTS.length * ROW_HEIGHT) < 1,
      `实读 ${before.base.containerHeight}；期望 ${CONTENT_HEIGHTS.length * ROW_HEIGHT}`,
    );
    record(
      "对照组 · 行上写的是固定 `height`（不是 `min-height`）",
      before.base.rows.every((r) => r.usedHeight === `${ROW_HEIGHT}px`),
      `used height = ${before.base.rows.map((r) => r.usedHeight).join(",")}`,
    );

    // ── 2. 自适应：行真的按内容变高（`min-height` 是下界） ────────────────
    const ada = before.ada.rows;
    const adaHeights = ada.map((r) => r.height);
    record(
      "自适应 · 行上写的是 `min-height: rowHeight`（下界，不是硬高度）",
      ada.every((r) => r.minHeight === `${ROW_HEIGHT}px`) &&
        ada.some((r) => r.usedHeight !== `${ROW_HEIGHT}px`),
      `minHeight = ${ada[0]?.minHeight}；used height = ${ada.map((r) => r.usedHeight).join(",")}`,
    );
    record(
      "自适应 · 每行高度都 ≥ rowHeight（下界成立，矮内容行不变矮）",
      adaHeights.every((h) => h >= ROW_HEIGHT - 0.6),
      `实读 = [${fmt(adaHeights)}]`,
    );
    const grownIdx = CONTENT_HEIGHTS.map((c, i) => (c > ROW_HEIGHT ? i : -1)).filter((i) => i >= 0);
    record(
      "自适应 · 内容高于 rowHeight 的行**确实变高**了",
      grownIdx.every((i) => adaHeights[i] > ROW_HEIGHT + 0.6),
      `行 ${grownIdx.join(",")} 高度 = [${grownIdx.map((i) => adaHeights[i]).join(",")}]`,
    );
    record(
      "自适应 · 行高随内容单调（内容越高行越高）",
      adaHeights[3] > adaHeights[1] &&
        adaHeights[1] > adaHeights[2] &&
        adaHeights[2] > adaHeights[0],
      `h0=${adaHeights[0]} h1=${adaHeights[1]} h2=${adaHeights[2]} h3=${adaHeights[3]}`,
    );

    // ── 3. 前缀和：后续行的位置 = 前面各行**实测高度**之和 ────────────────
    record("自适应 · 首行 top = 0", Math.abs(ada[0].top) < 0.6, `实读 ${ada[0].top}`);
    const prefixDeltas = ada.slice(1).map((row, i) => row.top - (ada[i].top + ada[i].height));
    record(
      "自适应 · 行 top 严格等于「前面各行实测高度之和」（前缀和，非乘法）",
      maxAbs(prefixDeltas) < 0.6,
      `偏差 = [${fmt(prefixDeltas)}]`,
    );
    record(
      "自适应 · 相邻行不重叠 / 无空隙（前缀和自洽）",
      ada.every((row, i) => i === 0 || row.top >= ada[i - 1].top + ada[i - 1].height - 0.6),
      `末行底边 = ${(ada[ada.length - 1].top + ada[ada.length - 1].height).toFixed(2)}`,
    );
    record(
      "自适应 · 虚拟容器总高 = 各行高度之和",
      Math.abs(before.ada.containerHeight - adaHeights.reduce((a, b) => a + b, 0)) < 1,
      `实读 ${before.ada.containerHeight}；求和 ${adaHeights.reduce((a, b) => a + b, 0).toFixed(2)}`,
    );
    // ⚠️ **区分性**：乘法实现（`i × rowHeight`）必须过不了这一条
    const lastIdx = ada.length - 1;
    record(
      "自适应 · 末行 top **不等于** i × rowHeight（能区分前缀和与乘法）",
      Math.abs(ada[lastIdx].top - lastIdx * ROW_HEIGHT) > 5,
      `实读 ${ada[lastIdx].top}；乘法会给 ${lastIdx * ROW_HEIGHT}`,
    );

    // ── 4. 滚动：布局在滚动后仍自洽（行相对定位基准的 top 不变） ───────────
    await cdp.eval(scrollBoth(120));
    await delay(250);
    const scrolled = await cdp.eval(MEASURE);
    const adaTopsAfter = scrolled.ada.rows.map((r) => r.top);
    // `top` 是相对定位基准的量，故滚动前后必须一致（若把 `scrollTop` 掺进来就会漂）
    record(
      "滚动后行 top 不变（top 相对定位基准，布局未随滚动漂移）",
      adaTopsAfter.every((t, i) => Math.abs(t - ada[i].top) < 0.6),
      `偏差 = [${fmt(adaTopsAfter.map((t, i) => t - ada[i].top))}]`,
    );
    const lastRow = ada[ada.length - 1];
    record(
      "自适应 · 行区间恰好铺满容器（首行 top=0 且末行底边 = 容器总高，无空隙）",
      Math.abs(ada[0].top) < 0.6 &&
        Math.abs(lastRow.top + lastRow.height - before.ada.containerHeight) < 1,
      `首行 top=${ada[0].top}；末行底边=${(lastRow.top + lastRow.height).toFixed(2)}；` +
        `容器总高=${before.ada.containerHeight}`,
    );

    // ── 5. `scrollToRow` 走前缀和（乘法会跳错位置） ──────────────────────
    await cdp.eval(scrollBoth(0));
    await delay(150);
    const TARGET = 3;
    const callResult = await cdp.eval(scrollToRow("#ada", TARGET));
    await delay(250);
    const afterScrollTo = await cdp.eval(MEASURE);
    record(
      "自证 · `scrollToRow` 可从组件实例调到（`defineExpose`）",
      callResult === "ok",
      `返回 ${callResult}`,
    );
    record(
      `自适应 · scrollToRow(${TARGET}) 落到该行的前缀和偏移`,
      Math.abs(afterScrollTo.ada.scrollTop - ada[TARGET].top) < 1,
      `scrollTop=${afterScrollTo.ada.scrollTop}；行 ${TARGET} top=${ada[TARGET].top}`,
    );
    record(
      `自适应 · scrollToRow(${TARGET}) 的位置**不等于** ${TARGET} × rowHeight（乘法会跳错）`,
      Math.abs(afterScrollTo.ada.scrollTop - TARGET * ROW_HEIGHT) > 5,
      `scrollTop=${afterScrollTo.ada.scrollTop}；乘法会给 ${TARGET * ROW_HEIGHT}`,
    );
    // 对照组：非自适应下 `scrollToRow` 仍是 `index × rowHeight`（行为不变）
    await cdp.eval(scrollBoth(0));
    await delay(150);
    await cdp.eval(scrollToRow("#base", TARGET));
    await delay(250);
    const baseScrollTo = await cdp.eval(MEASURE);
    record(
      `对照组 · scrollToRow(${TARGET}) 仍是 ${TARGET} × rowHeight（非自适应行为不变）`,
      Math.abs(baseScrollTo.base.scrollTop - TARGET * ROW_HEIGHT) < 1,
      `scrollTop=${baseScrollTo.base.scrollTop}；期望 ${TARGET * ROW_HEIGHT}`,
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
