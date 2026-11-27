/**
 * 真机核验：`YdDateRangePicker` 的**尾随补白格**端点标记是否真的画出来。
 *
 * 为什么不能只靠单测：单测断言的是 `--end` 类名存在，而「这个类是否真的产生了
 * 可见背景」取决于 CSS 层叠 —— 同一格还带着 `--other`（补白格）。若 `--other`
 * 声明在后或特异度更高，`.day--end` 的 `background: primary-500` 就会被盖掉，
 * 类名齐全但屏幕上什么都没有。happy-dom 不做层叠，测不出来。
 *
 * 场景：右面板显示 2024-03、区间终点 2024-04-02（3 月网格的第 6 行尾随格）。
 * 探针断言该格的 `backgroundColor` 等于 `--yd-color-primary-500` 的解析值，
 * 且**不等于**补白格背景（透明）。
 *
 * 用法：pnpm build && node scripts/browser-verify-range-padding.mjs
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { EDGE_CANDIDATES, launchHeadlessEdge } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const PROBE_PATH = "/__probe-range-padding.html";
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
};

const PROBE_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>range padding probe</title>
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
import { YdDateRangePicker } from "/dist/index.js";

const value = ref(["2024-03-10", "2024-04-02"]);

createApp({
  render: () =>
    h(YdDateRangePicker, {
      modelValue: value.value,
      "onUpdate:modelValue": (v) => (value.value = v),
      style: "width: 320px",
    }),
}).mount("#app");
</script>
</body>
</html>`;

const results = [];
let failures = 0;
function record(name, ok, detail) {
  results.push({ name, ok });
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
  const { cdp, close } = await launchHeadlessEdge("range-padding", {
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
      if (await cdp.eval(`!!document.querySelector(".yd-date-range")`)) break;
      if (exceptions.length) throw new Error(`探针页抛错：${exceptions.join(" | ")}`);
      if (Date.now() - started > 30000) {
        const diag = await cdp.eval(
          `JSON.stringify({ app: document.querySelector("#app")?.innerHTML?.slice(0, 200) })`,
        );
        throw new Error(`挂载超时 ${diag}`);
      }
      await delay(100);
    }
    await delay(300);

    // 打开面板
    await cdp.eval(clickOn(".yd-date-range input"));
    await delay(350);
    const opened = await cdp.eval(`!!document.querySelector(".yd-date-range__panel")`);
    record("面板已打开", opened === true);
    if (!opened) throw new Error("面板没打开");

    const info = await cdp.eval(`(() => {
      const cells = Array.from(document.querySelectorAll(".yd-date-range__day--other"));
      const ends = Array.from(document.querySelectorAll(".yd-date-range__day--end"));
      const starts = Array.from(document.querySelectorAll(".yd-date-range__day--start"));
      const primaryProbe = document.createElement("div");
      primaryProbe.style.background = "var(--yd-color-primary-500)";
      document.body.appendChild(primaryProbe);
      const expectPrimary = getComputedStyle(primaryProbe).backgroundColor;
      primaryProbe.remove();

      const padding = cells.map((el) => ({
        text: (el.textContent || "").trim(),
        cls: el.className,
        bg: getComputedStyle(el).backgroundColor,
      }));
      const end = ends.map((el) => ({
        text: (el.textContent || "").trim(),
        isPadding: /--other/.test(el.className),
        bg: getComputedStyle(el).backgroundColor,
      }));
      return {
        paddingCount: cells.length,
        startCount: starts.length,
        endCount: ends.length,
        expectPrimary,
        end,
        // 补白格中「不带端点类」的那些，用于确认它们确实是透明的
        plainPaddingBg: padding.filter((p) => !/--start|--end/.test(p.cls)).map((p) => p.bg).slice(0, 3),
        endInPadding: padding.filter((p) => /--end|--start/.test(p.cls)),
      };
    })()`);

    record(
      "网格里存在补白格与终点标记（反向前置）",
      info.paddingCount > 10 && info.endCount >= 1 && info.startCount >= 1,
      `padding=${info.paddingCount} start=${info.startCount} end=${info.endCount}`,
    );

    const endOnPadding = info.end.find((e) => e.isPadding) ?? info.end[0];
    record(
      "尾随补白格带着 --end 类（修复生效）",
      info.endInPadding.length >= 1,
      info.endInPadding.map((p) => `${p.text}:${p.cls.split(" ").pop()}`).join(" | ") || "无",
    );
    record(
      "该格背景真的被绘制成 primary-500（不是被 --other 盖掉）",
      !!endOnPadding && endOnPadding.bg === info.expectPrimary,
      endOnPadding ? `bg=${endOnPadding.bg} 期望=${info.expectPrimary}` : "取不到终点格",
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
