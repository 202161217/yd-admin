/**
 * 真机几何核验：树连接线（`TreeConfig.showLine`）。
 *
 * 为什么需要它：连接线的正确性**全在几何里** ——
 * 「竖线是否贯穿整行」「相邻行的竖线是否首尾相接」「├ / └ 的横线是否落在行中线」
 * 「开连线后行高与缩进有没有被顶大」这几条，**jsdom 一条都测不了**（没有布局引擎），
 * 读 CSS 文本同样不可信。所以必须起真浏览器用 `getBoundingClientRect` /
 * `getComputedStyle` 量。
 *
 * 做法：自带静态服务托管「项目根 + 一段内存里的探针页」，探针页用 import map 直接
 * 引 `dist/index.js`（库产物）+ `dist/style.css`，同时挂两份 YdTable（`showLine` 开 / 关）
 * 做对照，再用 CDP 读回几何。
 *
 * 用法：
 *   node scripts/browser-verify-tree-line.mjs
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
const PROBE_PATH = "/__tree-line-probe.html";
const NOSTICS_STUB_PATH = "/__probe-nostics-stub.js";

/**
 * `nostics` 的替身模块。
 *
 * ⚠️ 本环境的 `vue-router` dev 构建（`dist/vue-router.js` / `useApi-*.js`）里写着
 * `import { createConsoleReporter, defineDiagnostics } from "nostics"` —— 这是一个
 * **被截断的包名**（正常应是 `@vue-router/diagnostics` 之类），`node_modules` 里并不存在。
 * 库产物把 `vue-router` 当外部依赖，构建期不解析它，所以 `vp pack` 不受影响；
 * 但浏览器必须真加载它 → 用替身顶上。连接线核验**不涉及路由**，替身不影响结论。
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

/** 探针页：两份表（开 / 关连线）+ 两个「已知正确样本」用于自证测量链路 */
const PROBE_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>tree-line probe</title>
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
  /* 控制组 2：用同一条「伪元素测高」路径量一个**已知**值（20px 的一半 = 10px） */
  #ctrl2 { position: relative; width: 40px; height: 20px; background: #eee; }
  #ctrl2::before { content: ""; position: absolute; top: 0; left: 0; height: 50%; border-left: 1px solid #000; }
</style>
</head>
<body>
<div id="app"></div>
<div id="ctrl" style="width: 100px; height: 10px"></div>
<div id="ctrl2"></div>
<script type="module">
import { createApp, h } from "vue";
import { YdTable } from "/dist/index.js";

const NESTED = [
  {
    id: 1, name: "A",
    children: [
      { id: 11, name: "A1", children: [ { id: 111, name: "A1a" }, { id: 112, name: "A1b" } ] },
      { id: 12, name: "A2", children: [ { id: 121, name: "A2a" } ] },
    ],
  },
  { id: 2, name: "B", children: [ { id: 21, name: "B1" } ] },
];
const COLUMNS = [{ key: "name", title: "Name" }];

function makeTable(showLine) {
  return h(YdTable, {
    columns: COLUMNS,
    data: NESTED,
    treeConfig: {
      rowField: "id",
      childrenField: "children",
      expandRowKeys: [1, 11, 12, 2],
      indent: 20,
      showLine,
    },
  });
}

createApp({
  render: () =>
    h("div", { class: "probe-wrap" }, [
      h("div", { id: "on" }, [makeTable(true)]),
      h("div", { id: "off" }, [makeTable(false)]),
    ]),
}).mount("#app");

window.__probeReady = () => document.querySelectorAll("#on tbody tr").length === 8;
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
 *
 * 不改 `dist`（那会污染门禁的产物），只在**静态服务这一层**按需改写后送出：
 * 探针页拿到的是一份「env 已内联」的产物，磁盘上的 `dist` 保持原样。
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
      const payload = isProbeJs ? rewriteEnv(body.toString("utf8")) : body;
      res.writeHead(200, { "content-type": mime });
      res.end(payload);
    } catch (error) {
      res.writeHead(500).end(String(error));
    }
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done(server)));
}

/** 在页面里量一遍所有需要的几何量 */
const MEASURE = `(() => {
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
  };
  const rowsOf = (root) => Array.from(root.querySelectorAll("tbody tr"));
  const describeRow = (tr) => {
    const td = tr.querySelector("td");
    const lines = Array.from(tr.querySelectorAll(".yd-table__tree-line"));
    const pseudoBefore = lines.map((el) => getComputedStyle(el, "::before"));
    const pseudoAfter = lines.map((el) => getComputedStyle(el, "::after"));
    return {
      text: (tr.textContent || "").trim(),
      row: rect(tr),
      cell: rect(td),
      cellStyle: {
        paddingTop: getComputedStyle(td).paddingTop,
        paddingBottom: getComputedStyle(td).paddingBottom,
        paddingLeft: getComputedStyle(td).paddingLeft,
        borderBottomWidth: getComputedStyle(td).borderBottomWidth,
        borderBottomColor: getComputedStyle(td).borderBottomColor,
      },
      lines: lines.map((el, i) => ({
        cls: el.className,
        rect: rect(el),
        before: {
          content: pseudoBefore[i].content,
          height: pseudoBefore[i].height,
          width: pseudoBefore[i].width,
          top: pseudoBefore[i].top,
          borderLeftWidth: pseudoBefore[i].borderLeftWidth,
          borderLeftColor: pseudoBefore[i].borderLeftColor,
        },
        after: {
          content: pseudoAfter[i].content,
          height: pseudoAfter[i].height,
          top: pseudoAfter[i].top,
          borderTopWidth: pseudoAfter[i].borderTopWidth,
        },
      })),
      indent: (() => {
        const el = tr.querySelector(".yd-table__tree-indent");
        return el ? rect(el) : null;
      })(),
      linesWrap: (() => {
        const el = tr.querySelector(".yd-table__tree-lines");
        return el ? { rect: rect(el), pointerEvents: getComputedStyle(el).pointerEvents } : null;
      })(),
      toggle: (() => {
        const el = tr.querySelector(".yd-table__tree-toggle");
        return el ? rect(el) : null;
      })(),
    };
  };
  return {
    ctrl: rect(document.querySelector("#ctrl")),
    ctrl2: {
      rect: rect(document.querySelector("#ctrl2")),
      beforeHeight: getComputedStyle(document.querySelector("#ctrl2"), "::before").height,
    },
    on: rowsOf(document.querySelector("#on")).map(describeRow),
    off: rowsOf(document.querySelector("#off")).map(describeRow),
    tableOn: rect(document.querySelector("#on table")),
    tableOff: rect(document.querySelector("#off table")),
  };
})()`;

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
  const port = 9533 + Math.floor(Math.random() * 200);
  const profileDir = join(ROOT, ".a11y-shots", `.edge-tree-line-${process.pid}-${Date.now()}`);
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
    const consoleMessages = [];
    cdp.on("Runtime.consoleAPICalled", (params) => {
      consoleMessages.push(
        `[${params.type}] ` +
          params.args.map((arg) => arg.value ?? arg.description ?? "").join(" "),
      );
    });

    await cdp.send("Page.navigate", { url: `${base}${PROBE_PATH}` });
    const started = Date.now();
    for (;;) {
      if (await cdp.eval("Boolean(window.__probeReady && window.__probeReady())")) break;
      if (exceptions.length > 0) {
        throw new Error(
          `探针页抛错：${exceptions.join(" | ")}；console=${consoleMessages.slice(0, 6).join(" | ") || "(空)"}`,
        );
      }
      if (Date.now() - started > 15000) {
        throw new Error(
          `探针页挂载超时；console=${consoleMessages.slice(0, 5).join(" | ") || "(空)"}`,
        );
      }
      await delay(100);
    }
    await delay(200);

    const m = await cdp.eval(MEASURE);

    // ── 0. 自证：测量链路可信（已知正确样本） ────────────────────────────────
    record(
      "自证 · `getBoundingClientRect` 读到已知尺寸（100×10）",
      Math.abs(m.ctrl.width - 100) < 0.5 && Math.abs(m.ctrl.height - 10) < 0.5,
      `实读 ${m.ctrl.width}×${m.ctrl.height}`,
    );
    record(
      "自证 · 伪元素测高路径读到已知值（20px 的 50% = 10px）",
      Math.abs(Number.parseFloat(m.ctrl2.beforeHeight) - 10) < 0.5,
      `::before height = ${m.ctrl2.beforeHeight}`,
    );

    const onRows = m.on;
    const offRows = m.off;
    if (onRows.length !== 8 || offRows.length !== 8) {
      record("行数前置条件", false, `on=${onRows.length} off=${offRows.length}（期望各 8）`);
    }

    // ── 1. 槽位类与预期一致 ────────────────────────────────────────────────
    const expected = [
      [],
      ["yd-table__tree-line--branch"],
      ["yd-table__tree-line--vertical", "yd-table__tree-line--branch"],
      ["yd-table__tree-line--vertical", "yd-table__tree-line--elbow"],
      ["yd-table__tree-line--elbow"],
      ["yd-table__tree-line--blank", "yd-table__tree-line--elbow"],
      [],
      ["yd-table__tree-line--elbow"],
    ];
    const actual = onRows.map((r) =>
      r.lines.map((l) => l.cls.split(/\s+/).find((c) => c.startsWith("yd-table__tree-line--"))),
    );
    record(
      "真机槽位类与 `_treeLineFlags` 一致",
      JSON.stringify(actual) === JSON.stringify(expected),
      JSON.stringify(actual),
    );

    // ── 2. 行高不被顶大（连线是装饰，不能改变布局） ─────────────────────────
    const onHeights = onRows.map((r) => r.row.height);
    const offHeights = offRows.map((r) => r.row.height);
    const sameHeights = onHeights.every((h, i) => Math.abs(h - offHeights[i]) < 0.5);
    record(
      "开连线不改变行高（与关闭时逐行一致）",
      sameHeights,
      `on=${onHeights.map((h) => h.toFixed(1)).join(",")} off=${offHeights
        .map((h) => h.toFixed(1))
        .join(",")}`,
    );

    // ── 3. 缩进几何不变：展开图标 x 坐标逐行一致 ───────────────────────────
    const toggleDelta = onRows.map((r, i) =>
      r.toggle && offRows[i].toggle ? Math.abs(r.toggle.left - offRows[i].toggle.left) : -1,
    );
    record(
      "开连线不改变缩进（展开图标 x 坐标与关闭时一致）",
      toggleDelta.every((d) => d >= 0 && d < 0.5),
      `逐行偏移 = ${toggleDelta.map((d) => d.toFixed(1)).join(",")}`,
    );

    // ── 4. 竖线铺满单元格的 padding box（上下不留白） ────────────────────────
    //
    // 竖线用 `top: 0; bottom: 0` 绝对定位铺满**padding box**，所以它的高度 =
    // 行高 − 行分隔线（td 的 border-bottom）。这 1px 不是「断口」：那一格由
    // 行分隔线占据，而分隔线与竖线**用的是同一个颜色令牌** → 视觉上连续。
    // 判据因此写成「Δ高 = 分隔线宽、Δtop = 0」，而不是放宽成一个模糊容差。
    const verticalChecks = [];
    for (const r of onRows) {
      const border = Number.parseFloat(r.cellStyle.borderBottomWidth) || 0;
      for (const l of r.lines) {
        if (!l.cls.includes("--vertical") && !l.cls.includes("--branch")) continue;
        verticalChecks.push({
          row: r.text,
          cls: l.cls,
          dHeight: Math.abs(l.rect.height - (r.row.height - border)),
          dTop: Math.abs(l.rect.top - r.row.top),
          border,
        });
      }
    }
    const badVertical = verticalChecks.filter((c) => c.dHeight > 0.6 || c.dTop > 0.6);
    record(
      "竖线铺满单元格（Δtop = 0、高度 = 行高 − 行分隔线）",
      badVertical.length === 0,
      badVertical.length === 0
        ? `${verticalChecks.length} 条槽位全部贴合（底部让出的 ${verticalChecks[0]?.border ?? 0}px 即行分隔线）`
        : badVertical
            .slice(0, 3)
            .map(
              (c) =>
                `${c.row}${c.cls}: Δ高=${c.dHeight.toFixed(2)} Δtop=${c.dTop.toFixed(2)}（分隔线 ${c.border}px）`,
            )
            .join(" | "),
    );

    // ── 5. 相邻行的竖线首尾相接：接缝 = 上一行的行分隔线宽（同色 → 视觉连续） ──
    const seamIssues = [];
    for (let i = 0; i < onRows.length - 1; i++) {
      const cur = onRows[i];
      const next = onRows[i + 1];
      const border = Number.parseFloat(cur.cellStyle.borderBottomWidth) || 0;
      for (const l of cur.lines) {
        if (!l.cls.includes("--vertical")) continue;
        const match = next.lines.find((n) => Math.abs(n.rect.left - l.rect.left) < 0.6);
        if (!match) continue;
        const gap = next.row.top - l.rect.bottom;
        const startOffset = Math.abs(match.rect.top - next.row.top);
        if (Math.abs(gap - border) > 0.6 || startOffset > 0.6) {
          seamIssues.push(
            `${cur.text}→${next.text}: 接缝=${gap.toFixed(2)}（期望 ${border}）起点偏移=${startOffset.toFixed(2)}`,
          );
        }
      }
    }
    record(
      "相邻行竖线首尾相接（接缝恰好是行分隔线，无额外断口）",
      seamIssues.length === 0,
      seamIssues.length === 0
        ? "所有同列相邻竖线接缝 = 行分隔线宽，且竖线颜色与分隔线同令牌"
        : seamIssues.slice(0, 3).join(" | "),
    );
    record(
      "竖线颜色与行分隔线同令牌（接缝视觉不可见）",
      onRows.every((r) =>
        r.lines
          .filter((l) => l.cls.includes("--vertical") || l.cls.includes("--branch"))
          .every((l) => l.before.borderLeftColor === r.cellStyle.borderBottomColor),
      ),
      `竖线/分隔线色 = ${onRows.find((r) => r.lines.length)?.lines[0]?.before.borderLeftColor} / ${onRows[0]?.cellStyle.borderBottomColor}`,
    );

    // ── 6. `├ / └` 的横线落在行中线；`└` 的竖线只有上半段 ──────────────────
    const elbowIssues = [];
    for (const r of onRows) {
      for (const l of r.lines) {
        if (l.cls.includes("--branch") || l.cls.includes("--elbow")) {
          // 横线：::after 的 top 应 ≈ 槽位高度的一半
          const half = l.rect.height / 2;
          const afterTop = Number.parseFloat(l.after.top);
          if (!Number.isFinite(afterTop) || Math.abs(afterTop - half) > 1) {
            elbowIssues.push(
              `${r.text} ${l.cls} ::after.top=${l.after.top} 期望≈${half.toFixed(1)}`,
            );
          }
          if (l.after.borderTopWidth !== "1px") {
            elbowIssues.push(`${r.text} ${l.cls} ::after 无边框`);
          }
        }
        if (l.cls.includes("--elbow")) {
          // `└` 的竖线只有上半段
          const beforeH = Number.parseFloat(l.before.height);
          if (!Number.isFinite(beforeH) || Math.abs(beforeH - l.rect.height / 2) > 1) {
            elbowIssues.push(
              `${r.text} ${l.cls} ::before.height=${l.before.height} 期望≈${(l.rect.height / 2).toFixed(1)}`,
            );
          }
        }
      }
    }
    record(
      "`├ / └` 横线落在行中线、`└` 竖线只画上半段",
      elbowIssues.length === 0,
      elbowIssues.length === 0 ? "全部符合" : elbowIssues.slice(0, 3).join(" | "),
    );

    // ── 7. 槽位横向位置：第 i 个槽位中心 = 内容左缘 + (i + 0.5) × indent ────
    const slotIssues = [];
    for (const r of onRows) {
      if (r.lines.length === 0) continue;
      const contentLeft = r.cell.left + Number.parseFloat(r.cellStyle.paddingLeft);
      r.lines.forEach((l, i) => {
        const expectedLeft = contentLeft + i * 20;
        if (Math.abs(l.rect.left - expectedLeft) > 0.6 || Math.abs(l.rect.width - 20) > 0.6) {
          slotIssues.push(
            `${r.text} 槽位${i}: left=${l.rect.left.toFixed(1)} 期望=${expectedLeft.toFixed(1)} width=${l.rect.width.toFixed(1)}`,
          );
        }
      });
    }
    record(
      "槽位横向位置与宽度正确（第 i 个槽位 = 内容左缘 + i×indent，宽 = indent）",
      slotIssues.length === 0,
      slotIssues.length === 0 ? "全部符合" : slotIssues.slice(0, 3).join(" | "),
    );

    // ── 8. 连线是纯装饰：不吃鼠标事件 ──────────────────────────────────────
    const peBad = onRows
      .filter((r) => r.linesWrap)
      .filter((r) => r.linesWrap.pointerEvents !== "none");
    record(
      "连线容器 `pointer-events: none`（不挡单元格交互）",
      peBad.length === 0,
      peBad.length === 0 ? "全部为 none" : peBad.map((r) => r.text).join(","),
    );

    // ── 9. 关闭时零槽位、缩进块总宽 = level × indent ───────────────────────
    const offLines = offRows.reduce((n, r) => n + r.lines.length, 0);
    const offIndentOk = offRows.every((r, i) => {
      const level = [0, 1, 2, 2, 1, 2, 0, 1][i];
      return r.indent && Math.abs(r.indent.width - level * 20) < 0.6;
    });
    record(
      "关闭时零槽位、缩进块宽度 = level × indent（正对照）",
      offLines === 0 && offIndentOk,
      `槽位数=${offLines}，缩进宽度逐行=${offRows
        .map((r) => (r.indent ? r.indent.width : "无"))
        .join(",")}`,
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
