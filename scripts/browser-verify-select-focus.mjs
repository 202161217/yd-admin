/**
 * 真机核验：`YdSelect` 的键盘游标是否**可见**，以及它与「已选中」的胜负关系。
 *
 * 为什么必须在真浏览器里测：两条判据都依赖 CSS 层叠引擎。
 * - 「游标有没有背景色」= `getComputedStyle().backgroundColor` 是否为透明 ——
 *   happy-dom 不做层叠，量出来恒为空串。
 * - 「游标经过已选中行时谁赢」= **特异度**。`:where()` 与 `:not()` 的差异
 *   只在层叠时体现：`:not()` 让 focused 变成 (0,2,0) 反压 `--active` 的 (0,1,0)。
 *   这正是本轮修掉的缺陷 —— 在 jsdom 里写多少条断言都看不见。
 *
 * 探针页挂一个 `modelValue` 已填好的 `YdSelect`，然后：
 * 1. 打开面板 → 用 `ArrowDown` 把游标移到某一行 → 量该行背景（必须非透明）
 * 2. 把游标移到**已选中**那一行 → 量背景（必须是 `primary-50`，而非 `muted`）
 *
 * 用法：
 *   pnpm build && node scripts/browser-verify-select-focus.mjs
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { EDGE_CANDIDATES, launchHeadlessEdge } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const PROBE_PATH = "/__probe-select-focus.html";
const NOSTICS_STUB_PATH = "/__nostics_stub.js";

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
};

const OPTIONS = 8;
const SELECTED_INDEX = 3;

const PROBE_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>select-focus probe</title>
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
<style>body { margin: 0; font: 14px/1.5 system-ui, sans-serif; }</style>
</head>
<body>
<div id="app"></div>
<script type="module">
import { createApp, h, ref } from "vue";
import { YdSelect } from "/dist/index.js";

const options = Array.from({ length: ${OPTIONS} }, (_, i) => ({
  label: "Option" + i,
  value: "v" + i,
}));
const value = ref("v${SELECTED_INDEX}");

createApp({
  render: () =>
    h(YdSelect, {
      modelValue: value.value,
      options,
      "onUpdate:modelValue": (v) => (value.value = v),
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

const clickOn = (sel) => `(() => {
  const el = document.querySelector(${JSON.stringify(sel)});
  if (!el) return "no-target";
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  return "ok";
})()`;

const pressOn = (sel, key, times) => `(async () => {
  const el = document.querySelector(${JSON.stringify(sel)});
  if (!el) return "no-target";
  el.focus();
  for (let i = 0; i < ${times}; i++) {
    el.dispatchEvent(new KeyboardEvent("keydown", { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true }));
    await new Promise((r) => requestAnimationFrame(r));
  }
  await new Promise((r) => setTimeout(r, 120));
  return "ok";
})()`;

/** 读出所有选项行的类名与计算背景色 */
const READ_ROWS = `(() => {
  const rows = Array.from(document.querySelectorAll(".yd-select__option"));
  return rows.map((el, i) => {
    const cs = getComputedStyle(el);
    return {
      i,
      text: (el.textContent || "").trim(),
      cls: el.className,
      bg: cs.backgroundColor,
      color: cs.color,
      weight: cs.fontWeight,
      outlineStyle: cs.outlineStyle,
      outlineWidth: cs.outlineWidth,
    };
  });
})()`;

const closeAll = `(() => {
  document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  return true;
})()`;

async function main() {
  if (!EDGE_CANDIDATES.some((c) => existsSync(c))) {
    console.error("找不到 Edge：", EDGE_CANDIDATES.join(", "));
    process.exit(2);
  }
  if (!existsSync(join(ROOT, "dist", "index.js"))) {
    console.error("缺少 dist/index.js，请先跑 `pnpm build`");
    process.exit(2);
  }

  const server = await startStaticServer();
  const base = `http://127.0.0.1:${server.address().port}`;
  const { cdp, close } = await launchHeadlessEdge("select-focus", {
    extraArgs: ["--disable-extensions", "--hide-scrollbars", "--window-size=1280,900"],
  });
  await cdp.send("Page.enable");

  try {
    const exceptions = [];
    cdp.on("Runtime.exceptionThrown", (p) => {
      exceptions.push(p.exceptionDetails?.exception?.description ?? "unknown");
    });

    await cdp.send("Page.navigate", { url: `${base}${PROBE_PATH}` });
    const started = Date.now();
    for (;;) {
      if (await cdp.eval(`!!document.querySelector(".yd-select-wrapper")`)) break;
      if (exceptions.length) throw new Error(`探针页抛错：${exceptions.join(" | ")}`);
      if (Date.now() - started > 30000) {
        const diag = await cdp.eval(
          `JSON.stringify({app: document.querySelector("#app")?.innerHTML?.slice(0,200), scripts: document.scripts.length, ready: document.readyState})`,
        );
        throw new Error("挂载超时 " + diag);
      }
      await delay(100);
    }
    await delay(300);

    // ── 自证：布局引擎在线 ───────────────────────────────
    const selfCheck = await cdp.eval(`(() => {
      const el = document.querySelector(".yd-select__display");
      const r = el ? el.getBoundingClientRect() : null;
      return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null;
    })()`);
    record(
      "自证 · 布局引擎在线（触发器量到非 0 尺寸）",
      !!selfCheck && selfCheck.w > 0 && selfCheck.h > 0,
      selfCheck ? `${selfCheck.w}×${selfCheck.h}` : "量不到",
    );

    // ── 1. 打开面板，游标落在第一行（未选中） ─────────────
    await cdp.eval(clickOn(".yd-select__display"));
    await delay(300);
    const opened = await cdp.eval(`!!document.querySelector(".yd-select__list")`);
    record("select · 面板已打开", opened === true);
    if (!opened) throw new Error("面板没打开，后续判据无法执行");

    // 初始 focusedIndex = -1；按一次 ArrowDown → 0（未选中行）
    await cdp.eval(pressOn(".yd-select__display", "ArrowDown", 1));
    const rows1 = await cdp.eval(READ_ROWS);
    const focusedRow1 = rows1.find((r) => /--focused/.test(r.cls));
    record(
      "select · 游标行有可见焦点框（outline 已绘制）",
      !!focusedRow1 &&
        focusedRow1.outlineStyle !== "none" &&
        parseFloat(focusedRow1.outlineWidth) > 0,
      focusedRow1
        ? `row${focusedRow1.i} outline=${focusedRow1.outlineStyle} ${focusedRow1.outlineWidth}`
        : "找不到 --focused 行",
    );

    // ── 2. 把游标移到已选中那一行（v${SELECTED_INDEX}） ────
    // 已选中是第 SELECTED_INDEX 项；当前游标在 0，再按 SELECTED_INDEX 次
    await cdp.eval(pressOn(".yd-select__display", "ArrowDown", SELECTED_INDEX));
    const rows2 = await cdp.eval(READ_ROWS);
    const both = rows2.find((r) => /--focused/.test(r.cls) && /--active/.test(r.cls));
    record(
      "select · 游标与选中落在同一行（前置条件）",
      !!both,
      both ? `row${both.i} "${both.text}"` : "没有同时带 --focused 与 --active 的行",
    );

    // 基准：同一页里另一个「只选中」的行不该存在（单选），
    // 因此用**已知的 primary-50 期望值**对照：读 CSS 变量实际解析值
    const expectPrimaryBg = await cdp.eval(`(() => {
      const probe = document.createElement("div");
      probe.style.background = "var(--yd-color-primary-50)";
      document.body.appendChild(probe);
      const v = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return v;
    })()`);
    const expectMutedBg = await cdp.eval(`(() => {
      const probe = document.createElement("div");
      probe.style.background = "var(--yd-color-muted)";
      document.body.appendChild(probe);
      const v = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return v;
    })()`);

    record(
      "select · 已选中行保持 primary-50 背景（与游标不争抢属性）",
      !!both && both.bg === expectPrimaryBg,
      both
        ? `row${both.i} bg=${both.bg} 期望(primary-50)=${expectPrimaryBg} 对照(muted)=${expectMutedBg}`
        : "缺前置条件",
    );
    record(
      "select · 已选中行同时带焦点框（outline 与 background 共存）",
      !!both && both.outlineStyle !== "none" && parseFloat(both.outlineWidth) > 0,
      both ? `outline=${both.outlineStyle} ${both.outlineWidth}` : "缺前置条件",
    );

    console.log("");
    console.log(`结果：${results.length - failures} 通过 / ${failures} 失败`);
    if (failures > 0) process.exitCode = 1;
  } finally {
    await close();
    server.close();
  }
}

main().catch((error) => {
  console.error("探针失败：", error);
  process.exit(1);
});
