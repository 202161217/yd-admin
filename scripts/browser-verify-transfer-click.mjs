/**
 * 真机核验：`YdTransfer` 行内的复选框是否一次点击只切换一次选中态。
 *
 * 为什么需要它：组件把「点行」与「点复选框」都接成了 `toggleSelect` ——
 * 行 div 上有 `@click`，内层 `YdCheckbox` 上有 `@change`。真实浏览器里点复选框
 * 会**同时**产生 `change`（原生控件）与冒泡到行的 `click`，于是两次切换相互抵消。
 *
 * happy-dom 的 `el.click()` 不派发 `change`，`trigger("click")` 更是合成事件，
 * 都无法复现这个序列 —— 既有 5 个 transfer 测试文件全部点 `.yd-transfer__item`
 * （行 div），从没点过复选框本身，因此结构上撞不上这个缺陷。
 *
 * 本探针用 CDP 的 `Input.dispatchMouseEvent` 发**真实鼠标事件**，并由页面自己
 * 统计 `select-change` 次数（不经由合成事件）。
 *
 * 用法：node scripts/browser-verify-transfer-click.mjs
 * ⚠️ 依赖 dist/ 已是最新（先跑 `vp build`）。
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { EDGE_CANDIDATES, launchHeadlessEdge } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const PROBE_PATH = "/__transfer-click-probe.html";
const NOSTICS_STUB_PATH = "/__probe-nostics-stub.js";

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
<title>transfer-click probe</title>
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
  // 页面自记账：所有 select-change 载荷按顺序存进 window.__log
  window.__log = [];
</script>
<link rel="stylesheet" href="/dist/style.css" />
<style>
  body { margin: 0; font: 14px/1.5 system-ui, sans-serif; padding: 16px; }
  #app { width: 520px; }
</style>
</head>
<body>
<div id="app"></div>
<script type="module">
import { createApp, h, ref } from "vue";
import { YdTransfer } from "/dist/index.js";

const data = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
  { value: "c", label: "Gamma" },
];
const model = ref([]);

createApp({
  render: () =>
    h(YdTransfer, {
      data,
      modelValue: model.value,
      selectAllText: "全选",
      "onUpdate:modelValue": (v) => (model.value = v),
      onSelectChange: (payload) => window.__log.push(JSON.parse(JSON.stringify(payload))),
    }),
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
      const pathOnly = req.url.split("?")[0];
      if (pathOnly === PROBE_PATH) {
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(PROBE_HTML);
        return;
      }
      if (pathOnly === NOSTICS_STUB_PATH) {
        res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
        res.end(NOSTICS_STUB);
        return;
      }
      let pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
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

/** 真实鼠标点击元素中心（CDP Input 域：走浏览器的完整命中测试与事件派发） */
async function realClick(cdp, selector) {
  const box = await cdp.eval(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return { zero: true };
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  })()`);
  if (!box || box.zero) throw new Error(`点不到 ${selector}：${JSON.stringify(box)}`);
  await cdp.send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: box.x,
    y: box.y,
    button: "left",
    clickCount: 1,
  });
  await cdp.send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: box.x,
    y: box.y,
    button: "left",
    clickCount: 1,
  });
  return box;
}

const readLog = `JSON.parse(JSON.stringify(window.__log))`;
const clearLog = `(window.__log.length = 0, true)`;

async function main() {
  if (!EDGE_CANDIDATES.some((candidate) => existsSync(candidate))) {
    console.error("找不到 Edge 可执行文件：", EDGE_CANDIDATES.join(", "));
    process.exit(2);
  }
  if (!existsSync(join(ROOT, "dist", "index.js"))) {
    console.error("缺少 dist/index.js，请先跑 `vp build`");
    process.exit(2);
  }

  const server = await startStaticServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const { cdp, close } = await launchHeadlessEdge("transfer-click", {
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
      const ready = await cdp.eval(`!!document.querySelector("#app .yd-transfer__item")`);
      if (ready) break;
      if (exceptions.length > 0) throw new Error(`探针页抛错：${exceptions.join(" | ")}`);
      if (Date.now() - started > 15000) throw new Error("探针页挂载超时");
      await delay(100);
    }
    await delay(200);

    // 自证：布局引擎在线
    const selfCheck = await cdp.eval(`(() => {
      const r = document.querySelector("#app .yd-transfer__item").getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    })()`);
    record(
      "自证 · 真实布局引擎在线（列表行量到非 0 尺寸）",
      selfCheck.w > 0 && selfCheck.h > 0,
      `${selfCheck.w}×${selfCheck.h}`,
    );

    // ── 1. 点复选框的可见方框（用户最自然的点击目标） ──────────────
    await cdp.eval(clearLog);
    await realClick(cdp, "#app .yd-transfer__item .yd-checkbox__box");
    await delay(200);
    let log = await cdp.eval(readLog);
    record(
      "点复选框方框 · 一次点击只产生一次 select-change",
      log.length === 1,
      `select-change × ${log.length}：${JSON.stringify(log)}`,
    );
    const selectedAfterBox = await cdp.eval(
      `document.querySelector("#app .yd-transfer__item").className.includes("--selected")`,
    );
    record(
      "点复选框方框 · 行进入选中态（净效果不是零）",
      selectedAfterBox === true,
      `row class = ${await cdp.eval(`document.querySelector("#app .yd-transfer__item").className`)}`,
    );

    // ── 2. 点复选框原生 input（键盘/自动化常用目标） ──────────────
    await cdp.eval(clearLog);
    await realClick(cdp, "#app .yd-transfer__item input[type=checkbox]");
    await delay(200);
    log = await cdp.eval(readLog);
    record(
      "点原生 input · 一次点击只产生一次 select-change",
      log.length === 1,
      `select-change × ${log.length}：${JSON.stringify(log)}`,
    );

    // ── 3. 点行空白处（非复选框区域，正确行为就是切换一次） ────────
    await cdp.eval(clearLog);
    const rowBox = await cdp.eval(`(() => {
      const el = document.querySelector("#app .yd-transfer__item");
      const r = el.getBoundingClientRect();
      return { right: r.right, left: r.left, y: r.top + r.height / 2 };
    })()`);
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mousePressed",
      x: rowBox.right - 8,
      y: rowBox.y,
      button: "left",
      clickCount: 1,
    });
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x: rowBox.right - 8,
      y: rowBox.y,
      button: "left",
      clickCount: 1,
    });
    await delay(200);
    log = await cdp.eval(readLog);
    record(
      "点行空白处 · 一次点击只产生一次 select-change（正向对照）",
      log.length === 1,
      `select-change × ${log.length}：${JSON.stringify(log)}`,
    );

    // ── 4. 全选复选框（面板头） ─────────────────────────────────
    await cdp.eval(clearLog);
    await realClick(cdp, "#app .yd-transfer__panel .yd-checkbox__box");
    await delay(200);
    log = await cdp.eval(readLog);
    const selectedRows = await cdp.eval(
      `document.querySelectorAll("#app .yd-transfer__item--selected").length`,
    );
    record(
      "点面板头全选 · 所有行进入选中态（不受行内双触发影响）",
      selectedRows > 0,
      `选中行数 = ${selectedRows}`,
    );

    // ── 5. 键盘可达性：列表容器能否进入焦点、方向键后焦点是否真的落在行上 ──
    const tabbable = await cdp.eval(`(() => {
      const body = document.querySelector("#app .yd-transfer__panel-body");
      const row = document.querySelector("#app .yd-transfer__item");
      if (!body || !row) return { missing: !body ? "body" : "row" };
      const t = (el) => el.getAttribute("tabindex");
      return {
        bodyTabindex: t(body),
        rowTabindex: t(row),
        bodyTabIndexProp: body.tabIndex,
        rowTabIndexProp: row.tabIndex,
      };
    })()`);
    record(
      "键盘 · 列表容器可被 Tab 聚焦（tabIndex >= 0）",
      !tabbable.missing && tabbable.bodyTabIndexProp >= 0,
      tabbable.missing
        ? `缺 ${tabbable.missing}`
        : `panel-body.tabIndex=${tabbable.bodyTabIndexProp} attr=${tabbable.bodyTabindex}`,
    );

    const kbd = await cdp.eval(`(async () => {
      const body = document.querySelector("#app .yd-transfer__panel-body");
      if (!body) return { missing: "body" };
      body.focus();
      const focusedOnEnter = document.activeElement === body;
      body.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await new Promise((r) => setTimeout(r, 120));
      const active = document.activeElement;
      return {
        focusedOnEnter,
        activeTag: active ? active.tagName : null,
        activeClass: active ? String(active.className || "").slice(0, 60) : null,
        isRow: !!(active && active.classList && active.classList.contains("yd-transfer__item")),
      };
    })()`);
    record(
      "键盘 · ArrowDown 后焦点落在列表行上（行必须可聚焦）",
      !kbd.missing && kbd.isRow === true,
      kbd.missing
        ? `缺 ${kbd.missing}`
        : `容器先获得焦点=${kbd.focusedOnEnter} 之后 activeElement=<${kbd.activeTag} class="${kbd.activeClass}"> 落在行上=${kbd.isRow}`,
    );

    // ── 6. 键盘激活：焦点在行上按 Space/Enter 必须切换该行选中态 ──────
    await cdp.eval(clearLog);
    const kbdActivate = await cdp.eval(`(async () => {
      const body = document.querySelector("#app .yd-transfer__panel-body");
      if (!body) return { missing: "body" };
      body.focus();
      const send = (key) =>
        body.dispatchEvent(
          new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
        );
      send("ArrowDown");
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await new Promise((r) => setTimeout(r, 120));
      const focused = document.activeElement;
      // 把按键派发到**当前焦点元素**上：真实用户按下的键就是从那里冒泡的
      (focused || body).dispatchEvent(
        new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true }),
      );
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await new Promise((r) => setTimeout(r, 150));
      return {
        focusedClass: focused ? String(focused.className) : null,
        logLength: window.__log.length,
      };
    })()`);
    record(
      "键盘 · 焦点在行上按 Space 能切换该行选中态",
      !kbdActivate.missing && kbdActivate.logLength >= 1,
      kbdActivate.missing
        ? `缺 ${kbdActivate.missing}`
        : `焦点在 "${kbdActivate.focusedClass}"，select-change × ${kbdActivate.logLength}`,
    );

    record("页面无未捕获异常", exceptions.length === 0, exceptions.join(" | ") || "无");
  } finally {
    close();
    server.close();
  }

  console.log(
    `\n合计 ${results.length} 项，通过 ${results.length - failures} 项，失败 ${failures} 项`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

await main();
