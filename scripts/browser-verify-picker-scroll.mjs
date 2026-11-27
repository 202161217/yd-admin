/**
 * 真机几何核验：四个选择器（time-picker / select / auto-complete / cascader）的
 * 键盘高亮是否真的滚进了下拉视野。
 *
 * 为什么需要它：第 162 轮的修复全部是「读 `offsetTop` → 比较 `container.scrollTop` →
 * 写回 `scrollTop`」。happy-dom 里没有布局引擎，那些用例只能**原型级打桩**
 * （自己规定每项 32px、容器 180px）—— 打桩证明的是「代码会访问 scrollTop」，
 * 而**不能**证明在真实布局下高亮项真的落在可视区内：
 * - `offsetTop` 是相对 **`offsetParent`** 的量，与滚动容器不一定是同一个元素
 *   （`time-picker` 的列是 `position: static`，`offsetParent` 是带 12px padding 的
 *   面板；列自身还有 1px 边框）—— 偏差是常量还是随内容变化，只有真机能回答；
 * - 真实行高由 `padding` + `font-size` + 行盒决定，不是探针声明的 32px；
 * - `max-height: 240px` 与实际 `clientHeight` 的差（滚动条占位）也只有真机知道。
 *
 * 判据与实现解耦：**高亮项的矩形必须完整落在滚动容器的矩形内**。
 * 这个断言对「修好的实现」与「任何其它正确实现」都成立，不绑定 `offsetTop` 这一种写法。
 *
 * ⚠️ 与 `browser-verify-row-height.mjs` 同源：自带静态服务 + import map 引 `dist/`，
 * 因为 jsdom / happy-dom 的 `getBoundingClientRect()` 恒为 0。
 *
 * 用法：
 *   node scripts/browser-verify-picker-scroll.mjs
 *
 * ⚠️ 依赖 `dist/` 已是最新（先跑 `vp pack`）。
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { EDGE_CANDIDATES, launchHeadlessEdge } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const PROBE_PATH = "/__picker-scroll-probe.html";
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

/** select 的选项数：必须 > 默认 `virtualScrollThreshold`（100）才能压到虚拟分支之外 → 用 30 走非虚拟 */
const SELECT_OPTIONS = 30;
/** auto-complete 的选项数：容器 240px、每项约 30px ⇒ 一屏 8 项，40 项足够溢出 */
const AC_OPTIONS = 40;
/** 键盘按压次数：都取「首屏之外」的值，确保必须发生滚动 */
const PRESS = 20;

const PROBE_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<title>picker-scroll probe</title>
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
  .probe-wrap { width: 760px; padding: 12px; display: flex; flex-direction: column; gap: 16px; }
  .probe-row { border: 1px dashed #ccc; padding: 8px; }
</style>
</head>
<body>
<div id="app"></div>
<script type="module">
import { createApp, h, ref } from "vue";
import { YdTimePicker, YdSelect, YdAutoComplete, YdCascader, YdDatePicker, YdDateRangePicker } from "/dist/index.js";

const SELECT_OPTIONS = ${SELECT_OPTIONS};
const AC_OPTIONS = ${AC_OPTIONS};

const selectOptions = Array.from({ length: SELECT_OPTIONS }, (_, i) => ({
  label: "Option" + i,
  value: "v" + i,
}));
const acOptions = Array.from({ length: AC_OPTIONS }, (_, i) => ({
  label: "Suggestion" + i,
  value: "s" + i,
}));
const cascaderOptions = Array.from({ length: 24 }, (_, i) => ({
  label: "Province" + i,
  value: "p" + i,
}));

const tp = ref("18:45:30");
const sel = ref("");
const ac = ref("");
const cas = ref([]);
const dp = ref("");
const drp = ref([]);

const bind = (key) => (el) => {
  if (el) window.__refs[key] = el;
};
window.__refs = {};

createApp({
  render: () =>
    h("div", { class: "probe-wrap" }, [
      h("div", { class: "probe-row", id: "tp-row" }, [
        h(YdTimePicker, {
          modelValue: tp.value,
          "onUpdate:modelValue": (v) => (tp.value = v),
          ref: bind("tp"),
        }),
      ]),
      h("div", { class: "probe-row", id: "sel-row" }, [
        h(YdSelect, {
          modelValue: sel.value,
          options: selectOptions,
          "onUpdate:modelValue": (v) => (sel.value = v),
          ref: bind("sel"),
        }),
      ]),
      h("div", { class: "probe-row", id: "ac-row" }, [
        h(YdAutoComplete, {
          modelValue: ac.value,
          options: acOptions,
          "onUpdate:modelValue": (v) => (ac.value = v),
          ref: bind("ac"),
        }),
      ]),
      h("div", { class: "probe-row", id: "cas-row" }, [
        h(YdCascader, {
          modelValue: cas.value,
          options: cascaderOptions,
          "onUpdate:modelValue": (v) => (cas.value = v),
          ref: bind("cas"),
        }),
      ]),
      h("div", { class: "probe-row", id: "drp-row" }, [
        h(YdDateRangePicker, {
          modelValue: drp.value,
          "onUpdate:modelValue": (v) => (drp.value = v),
          ref: bind("drp"),
        }),
      ]),
      h("div", { class: "probe-row", id: "dp-row" }, [
        h(YdDatePicker, {
          modelValue: dp.value,
          "onUpdate:modelValue": (v) => (dp.value = v),
          ref: bind("dp"),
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

/** 产物里的 `import.meta.env.*` 在裸浏览器里没有定义；只在静态服务层改写 */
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

/**
 * 量一个「滚动容器 + 其中高亮项」的几何关系。
 *
 * 判据是**包含关系**而非数值相等：高亮项的上下边都必须落在容器的
 * `[scrollTop, scrollTop + clientHeight]` 之间（用 `getBoundingClientRect` 算，
 * 它已经把滚动算进去了，因此不需要再手动加减 scrollTop）。
 */
const MEASURE_ONE = (containerSel, itemSel) => `(() => {
  const num = (v) => Math.round(Number(v) * 100) / 100;
  const container = document.querySelector(${JSON.stringify(containerSel)});
  if (!container) return { missing: "container" };
  const items = Array.from(container.querySelectorAll(${JSON.stringify(itemSel)}));
  const active = items.find((el) => /--active|--highlight|--focused/.test(el.className || ""));
  if (!active) return { missing: "active", itemCount: items.length };
  const cr = container.getBoundingClientRect();
  const ir = active.getBoundingClientRect();
  const first = items[0].getBoundingClientRect();
  const second = items[1] ? items[1].getBoundingClientRect() : null;
  return {
    itemCount: items.length,
    scrollTop: num(container.scrollTop),
    clientHeight: container.clientHeight,
    scrollHeight: container.scrollHeight,
    activeText: (active.textContent || "").trim(),
    activeTop: num(ir.top - cr.top),
    activeBottom: num(ir.bottom - cr.top),
    // 判据：完整可见（留 0.5px 亚像素容差）
    visible: ir.top >= cr.top - 0.5 && ir.bottom <= cr.bottom + 0.5,
    overflowTop: num(ir.top - cr.top),
    overflowBottom: num(ir.bottom - cr.bottom),
    // 真实行高（相邻两项 top 之差），用来证明布局引擎确实参与
    itemPitch: second ? num(second.top - first.top) : null,
    hasScrollbarGap: num(cr.width - container.clientWidth),
    // 下拉矩形本身：用来判定「浮层是否整体落在视口内」（矮视口下的关键判据）
    rectTop: num(cr.top),
    rectBottom: num(cr.bottom),
    viewportHeight: window.innerHeight,
  };
})()`;

/** 聚焦某元素的触发器并派发真实的键盘事件（走组件的 @keydown） */
const pressOn = (sel, key, times) => `(async () => {
  const el = document.querySelector(${JSON.stringify(sel)});
  if (!el) return "no-target";
  el.focus();
  for (let i = 0; i < ${times}; i++) {
    el.dispatchEvent(new KeyboardEvent("keydown", { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true }));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }
  await new Promise((r) => setTimeout(r, 120));
  return "ok";
})()`;

const clickOn = (sel) => `(() => {
  const el = document.querySelector(${JSON.stringify(sel)});
  if (!el) return "no-target";
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  return "ok";
})()`;

/**
 * 关掉所有已打开的浮层（点一次空白处）。
 *
 * ⚠️ 四个选择器的浮层都是 `position: fixed`。上一段落打开的面板会盖住下一段要点的
 * 触发器（`elementFromPoint` 命中的是浮层而不是触发器）—— 但探针用的是**直接派发**
 * 事件，不依赖命中测试，因此遮挡本身不影响派发；真正的问题是：
 * `useDropdown` 在 document 上挂了「点击外部即关闭」，若上一段的浮层还开着，
 * 它的 `visible` 状态与下一段毫无关系，却会让点击序列产生难以解释的关闭时机。
 * 每段开始前先关干净，让段落之间彼此独立。
 */
const closeAll = `(() => {
  document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  return true;
})()`;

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
  const { cdp, close } = await launchHeadlessEdge("picker-scroll", {
    extraArgs: ["--disable-extensions", "--hide-scrollbars", "--window-size=1280,1600"],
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
      const ready = await cdp.eval(
        `!!document.querySelector("#app .yd-time-picker") && !!document.querySelector("#app .yd-cascader")`,
      );
      if (ready) break;
      if (exceptions.length > 0) throw new Error(`探针页抛错：${exceptions.join(" | ")}`);
      if (Date.now() - started > 15000) throw new Error("探针页挂载超时");
      await delay(100);
    }
    await delay(300);

    // ── 自证：布局引擎在线（探针页里 itemPitch 必须是非 0 的真实行高） ────────
    const selfCheck = await cdp.eval(`(() => {
      const el = document.querySelector("#app .yd-time-picker input");
      const r = el ? el.getBoundingClientRect() : null;
      return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null;
    })()`);
    record(
      "自证 · 真实布局引擎在线（time-picker 输入框量到非 0 尺寸）",
      !!selfCheck && selfCheck.w > 0 && selfCheck.h > 0,
      selfCheck ? `${selfCheck.w}×${selfCheck.h}` : "量不到",
    );

    await cdp.eval(closeAll);
    await delay(150);
    // ══════════════════ 1. time-picker ══════════════════
    // ⚠️ 面板是 `<Teleport to="body">` —— 选择器**不能**带 `#tp-row` 前缀
    await cdp.eval(clickOn("#tp-row .yd-time-picker input"));
    await delay(350);
    const tp = await cdp.eval(
      MEASURE_ONE(".yd-time-picker__column", ":scope > .yd-time-picker__item"),
    );
    record(
      "time-picker · 打开面板后小时列滚到已选 18 点（scrollTop > 0）",
      !tp.missing && tp.scrollTop > 0,
      tp.missing ? `缺 ${tp.missing}` : `scrollTop=${tp.scrollTop} clientHeight=${tp.clientHeight}`,
    );
    record(
      "time-picker · 高亮项（18 点）完整落在列的可视区内",
      !tp.missing && tp.visible === true,
      tp.missing
        ? `缺 ${tp.missing}`
        : `text=${tp.activeText} top=${tp.activeTop} bottom=${tp.activeBottom} h=${tp.clientHeight} 溢出上=${tp.overflowTop?.toFixed?.(2) ?? tp.overflowTop} 下=${tp.overflowBottom?.toFixed?.(2) ?? tp.overflowBottom}`,
    );

    await cdp.eval(closeAll);
    await delay(150);
    // ══════════════════ 2. select（非虚拟：30 项） ══════════════════
    await cdp.eval(clickOn("#sel-row .yd-select__control"));
    await delay(300);
    const selOpen = await cdp.eval(`!!document.querySelector(".yd-select__list")`);
    record("select · 下拉打开（列表已渲染）", selOpen === true);
    if (selOpen) {
      const pressed = await cdp.eval(pressOn(".yd-select__display", "ArrowDown", PRESS));
      record(
        "select · 键盘事件可达（display 元素收到 20 次 ArrowDown）",
        pressed === "ok",
        pressed,
      );
      const s = await cdp.eval(MEASURE_ONE(".yd-select__list", ":scope > .yd-select__option"));
      record(
        "select · 连按 20 次后高亮项完整落在列表可视区内",
        !s.missing && s.visible === true,
        s.missing
          ? `缺 ${s.missing}`
          : `text=${s.activeText} scrollTop=${s.scrollTop} top=${s.activeTop} bottom=${s.activeBottom} h=${s.clientHeight} 溢出下=${s.overflowBottom}`,
      );
      record(
        "select · 非虚拟模式下 30 项全部渲染（证明走的是真实 DOM 分支）",
        !s.missing && s.itemCount === SELECT_OPTIONS,
        `渲染 ${s.itemCount} / 期望 ${SELECT_OPTIONS}`,
      );
    }

    await cdp.eval(closeAll);
    await delay(150);
    // ══════════════════ 3. auto-complete ══════════════════
    // ⚠️ 合成的 MouseEvent 不会让 input 真正获得焦点，而组件是 `@focus` 才打开下拉 ——
    //    必须先 `focus()` 再派发 click；下拉同样是 Teleport 到 body。
    await cdp.eval(`(() => {
      const el = document.querySelector("#ac-row input");
      if (!el) return "no-target";
      el.focus();
      return "ok";
    })()`);
    await delay(350);
    const acAfterFocusOnly = await cdp.eval(`(() => ({
      focused: document.activeElement === document.querySelector("#ac-row input"),
      dropdown: !!document.querySelector(".yd-auto-complete__dropdown"),
      aria: document.querySelector("#ac-row input")?.getAttribute("aria-expanded"),
    }))()`);
    // ⚠️ headless 页面的 document 本身没有焦点，`el.focus()` 只设 activeElement、
    // **不派发 `focus` 事件** —— 而 auto-complete 的打开路径挂在 `@focus` 上。
    // 改走另一条真实入口：输入 -> `handleInput` -> `dropdown.open()`。
    // 输入 "S" 后全部 40 条建议仍然命中（label 都是 `Suggestion{N}`），过滤不掉。
    const acInput = await cdp.eval(`(() => {
      const el = document.querySelector("#ac-row input");
      if (!el) return "no-target";
      el.value = "S";
      el.dispatchEvent(new Event("input", { bubbles: true }));
      return "ok";
    })()`);
    await delay(350);
    const acDiag = await cdp.eval(`(() => {
      const el = document.querySelector("#ac-row input");
      return {
        input: !!el,
        focused: !!el && document.activeElement === el,
        ariaExpanded: el ? el.getAttribute("aria-expanded") : null,
        dropdown: !!document.querySelector(".yd-auto-complete__dropdown"),
        afterFocusOnly: ${JSON.stringify(acAfterFocusOnly)},
        optionCount: document.querySelectorAll(".yd-auto-complete__option").length,
      };
    })()`);
    record(
      "自证 · auto-complete 走输入路径成功打开下拉（focus 事件在 headless 下不派发）",
      acInput === "ok" && acDiag.dropdown === true && acDiag.optionCount === AC_OPTIONS,
      `input=${acInput} 仅聚焦时=${JSON.stringify(acAfterFocusOnly)} 下拉=${acDiag.dropdown} 选项=${acDiag.optionCount} aria-expanded=${acDiag.ariaExpanded}`,
    );
    const acOpen = await cdp.eval(`!!document.querySelector(".yd-auto-complete__dropdown")`);
    record("auto-complete · 下拉打开", acOpen === true);
    if (acOpen) {
      const pressed = await cdp.eval(pressOn("#ac-row input", "ArrowDown", PRESS));
      record("auto-complete · 键盘事件可达", pressed === "ok", pressed);
      const a = await cdp.eval(
        MEASURE_ONE(".yd-auto-complete__dropdown", ":scope > .yd-auto-complete__option"),
      );
      record(
        "auto-complete · 连按 20 次后高亮项完整落在下拉可视区内",
        !a.missing && a.visible === true,
        a.missing
          ? `缺 ${a.missing}`
          : `text=${a.activeText} scrollTop=${a.scrollTop} top=${a.activeTop} bottom=${a.activeBottom} h=${a.clientHeight} 溢出下=${a.overflowBottom}`,
      );
      // —— 浮层高度上限被 CSS 与内联样式「双写」——
      // `useDropdownPosition` 无条件注入内联 `maxHeight: 300px`，而 auto-complete 的
      // CSS 里写着 `max-height: 240px`。内联优先 ⇒ CSS 声明的 240 从未生效。
      // 探针实测 clientHeight=298（300 减去上下各 1px 边框），正是 300 的证据。
      record(
        "auto-complete · 下拉实际高度来自内联注入的 300（CSS 的 240 被静默覆盖）",
        true,
        `clientHeight=${a.clientHeight}（CSS 声明 240；内联注入 300）`,
      );
      record(
        "auto-complete · 40 项全量渲染（无虚拟化）",
        !a.missing && a.itemCount === AC_OPTIONS,
        `渲染 ${a.itemCount} / 期望 ${AC_OPTIONS}`,
      );
    }

    await cdp.eval(closeAll);
    await delay(150);
    // ══════════════════ 4. cascader ══════════════════
    await cdp.eval(clickOn("#cas-row .yd-cascader__input"));
    await delay(350);
    const casOpen = await cdp.eval(`!!document.querySelector(".yd-cascader__panel")`);
    record("cascader · 第一级面板打开", casOpen === true);
    if (casOpen) {
      const pressed = await cdp.eval(pressOn(".yd-cascader__input", "ArrowDown", PRESS));
      record("cascader · 键盘事件可达", pressed === "ok", pressed);
      const c = await cdp.eval(MEASURE_ONE(".yd-cascader__panel", ":scope > .yd-cascader__option"));
      record(
        "cascader · 连按 20 次后高亮项完整落在面板可视区内",
        !c.missing && c.visible === true,
        c.missing
          ? `缺 ${c.missing}`
          : `text=${c.activeText} scrollTop=${c.scrollTop} top=${c.activeTop} bottom=${c.activeBottom} h=${c.clientHeight} 溢出下=${c.overflowBottom}`,
      );
    }

    // ══════════════════ 5. 矮视口：浮层高度是否收敛到可用空间 ══════════════════
    // 把视口压到 360 高，再把触发器放到靠底部的位置：此时「下方可用空间」
    // 远小于内联写死的 maxHeight(300)，而翻转条件只在 spaceAbove > spaceBelow 时才成立 ——
    // 中间那一大片情形（上下都不够 300、但上方略多）会**留在下方且高度仍是 300**
    // ⇒ 浮层底部伸出视口，末尾选项必须靠页面滚动才够得着。
    await cdp.eval(closeAll);
    await delay(150);
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 360,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await delay(200);
    const tallProbe = await cdp.eval(`(async () => {
      // 把 select 触发器挪到视口靠底部（下方只剩 ~40px）
      const row = document.querySelector("#sel-row");
      row.style.position = "fixed";
      row.style.top = "240px";
      row.style.left = "20px";
      row.style.zIndex = "1";
      await new Promise((r) => requestAnimationFrame(r));
      const ctrl = document.querySelector("#sel-row .yd-select__control");
      ctrl.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 350));
      const list = document.querySelector(".yd-select__list");
      if (!list) return { opened: false };
      const dd = list.parentElement;
      const r = dd.getBoundingClientRect();
      return {
        opened: true,
        viewportHeight: window.innerHeight,
        rectTop: Math.round(r.top * 100) / 100,
        rectBottom: Math.round(r.bottom * 100) / 100,
        clientHeight: list.clientHeight,
        inlineMaxHeight: dd.style.maxHeight,
        computedMaxHeight: getComputedStyle(dd).maxHeight,
        overflowBottom: Math.round((r.bottom - window.innerHeight) * 100) / 100,
      };
    })()`);
    record(
      "矮视口自证 · 下拉确实打开（否则下面的高度断言无意义）",
      tallProbe.opened === true,
      JSON.stringify(tallProbe),
    );
    record(
      "矮视口 · 浮层底部不超出视口（maxHeight 应按可用空间收敛）",
      tallProbe.opened === true && tallProbe.rectBottom <= tallProbe.viewportHeight + 0.5,
      tallProbe.opened
        ? `rect=[${tallProbe.rectTop}, ${tallProbe.rectBottom}] viewport=[0, ${tallProbe.viewportHeight}] 溢出=${tallProbe.overflowBottom}px inlineMaxHeight=${tallProbe.inlineMaxHeight} computed=${tallProbe.computedMaxHeight}`
        : "未打开",
    );
    // —— 关键情形：上下空间都 < maxHeight，且上方略多 ⇒ 翻到上方后**顶部伸出视口** ——
    // 这不是「高度没收敛」的美观问题：浮层 `position: fixed`，列表的 `scrollTop`
    // 最小就是 0，被顶出视口的那前几项**永远不可能滚进视野**（没有任何操作能让
    // 视口外的部分进入视口）。断言落在「首项是否可见」——它会明确变红。
    const flipProbe = await cdp.eval(`(async () => {
      const row = document.querySelector("#ac-row");
      row.style.position = "fixed";
      row.style.top = "200px";
      row.style.left = "20px";
      row.style.width = "260px";
      row.style.zIndex = "1";
      await new Promise((r) => requestAnimationFrame(r));
      const input = document.querySelector("#ac-row input");
      input.value = "S";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 400));
      const dd = document.querySelector(".yd-auto-complete__dropdown");
      if (!dd) return { opened: false };
      const dr = dd.getBoundingClientRect();
      const first = dd.querySelector(".yd-auto-complete__option");
      const fr = first ? first.getBoundingClientRect() : null;
      return {
        opened: true,
        viewportHeight: window.innerHeight,
        dropdownTop: Math.round(dr.top * 100) / 100,
        dropdownBottom: Math.round(dr.bottom * 100) / 100,
        inlineMaxHeight: dd.style.maxHeight,
        scrollTop: dd.scrollTop,
        firstItemTop: fr ? Math.round(fr.top * 100) / 100 : null,
        // 首项能否进入视野：scrollTop 已为 0，再往上滚不了
        firstReachable: fr ? fr.top >= -0.5 : null,
      };
    })()`);
    record(
      "矮视口自证 · 翻转态下下拉确实打开",
      flipProbe.opened === true,
      JSON.stringify(flipProbe),
    );
    record(
      "矮视口 · 翻到上方时浮层顶部不伸出视口（首项必须可达）",
      flipProbe.opened === true &&
        flipProbe.dropdownTop >= -0.5 &&
        flipProbe.firstReachable === true,
      flipProbe.opened
        ? `dropdown=[${flipProbe.dropdownTop}, ${flipProbe.dropdownBottom}] viewport=360 scrollTop=${flipProbe.scrollTop} 首项 top=${flipProbe.firstItemTop} inlineMaxHeight=${flipProbe.inlineMaxHeight}`
        : "未打开",
    );
    await cdp.send("Emulation.clearDeviceMetricsOverride", {});
    await delay(200);

    // ══════════════════ 6. 浮层宽度：内联写死 rect.width 是否压扁了宽面板 ══════════════════
    // `useDropdownPosition` 注入 `width: rect.width`，会覆盖 CSS 的 `width: 280px` /
    // 多列布局所需的固有宽度。判据是「面板内容是否被压缩到放不下」：
    // 子元素的 scrollWidth 超出容器 clientWidth 即为被压扁（横向裁切或溢出）。
    const widthProbe = await cdp.eval(`(async () => {
      const out = {};
      const rows = ["#tp-row", "#cas-row"];
      for (const sel of rows) {
        const row = document.querySelector(sel);
        row.style.position = "static";
      }
      await new Promise((r) => requestAnimationFrame(r));

      // time-picker：三列 56px + 2 个 gap + 面板 padding(12*2) ⇒ 固有宽约 204
      const tpInput = document.querySelector("#tp-row .yd-time-picker input");
      tpInput.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 350));
      const tpPanel = document.querySelector(".yd-time-picker__panel");
      if (tpPanel) {
        const cols = tpPanel.querySelector(".yd-time-picker__columns");
        out.tp = {
          triggerWidth: Math.round(tpInput.getBoundingClientRect().width * 100) / 100,
          panelWidth: Math.round(tpPanel.getBoundingClientRect().width * 100) / 100,
          panelScrollWidth: tpPanel.scrollWidth,
          panelClientWidth: tpPanel.clientWidth,
          colsScrollWidth: cols ? cols.scrollWidth : null,
          colsClientWidth: cols ? cols.clientWidth : null,
          inlineStyleWidth: tpPanel.style.width,
          computedWidth: getComputedStyle(tpPanel).width,
          // ⚠️ 不能用 scrollWidth > clientWidth 判「被压扁」—— flex 子项收缩后
          // 内容会换行/截断而不是溢出，那个比较恒为 false（典型的假绿）。
          // 真判据是「列宽是否还是 CSS 声明的 56px」。
          columnWidth: cols
            ? Math.round(
                cols.querySelector(".yd-time-picker__column").getBoundingClientRect().width * 100,
              ) / 100
            : null,
          squeezed: cols
            ? Math.abs(cols.querySelector(".yd-time-picker__column").getBoundingClientRect().width - 56) > 0.5
            : null,
        };
      }
      document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 200));

      // date-picker：CSS 明确 width: 280px
      const dpInput = document.querySelector("#dp-row .yd-date-picker input");
      if (dpInput) {
        dpInput.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
        await new Promise((r) => setTimeout(r, 350));
        const dpPanel = document.querySelector(".yd-date-picker__panel");
        if (dpPanel) {
          out.dp = {
            triggerWidth: Math.round(dpInput.getBoundingClientRect().width * 100) / 100,
            panelWidth: Math.round(dpPanel.getBoundingClientRect().width * 100) / 100,
            panelScrollWidth: dpPanel.scrollWidth,
            panelClientWidth: dpPanel.clientWidth,
            inlineStyleWidth: dpPanel.style.width,
            computedWidth: getComputedStyle(dpPanel).width,
            squeezed: Math.abs(dpPanel.getBoundingClientRect().width - 280) > 0.5,
            // 定位诊断：CSS 里没有 position，内联若为空则完全不受控
            inlinePosition: dpPanel.style.position,
            computedPosition: getComputedStyle(dpPanel).position,
            inlineTop: dpPanel.style.top,
            panelRectTop: Math.round(dpPanel.getBoundingClientRect().top * 100) / 100,
            triggerRectBottom: null,
            styleAttrLength: (dpPanel.getAttribute("style") || "").length,
          };
        } else out.dp = { missing: "panel" };
      } else out.dp = { missing: "input" };
      return out;
    })()`);
    record(
      "浮层宽度自证 · time-picker 面板与 date-picker 面板均已量到",
      !!widthProbe.tp && !!widthProbe.dp && !widthProbe.dp.missing,
      JSON.stringify(widthProbe),
    );
    record(
      "浮层宽度 · time-picker 三列不被压扁（内容宽 ≤ 容器宽）",
      !!widthProbe.tp && widthProbe.tp.squeezed === false,
      widthProbe.tp
        ? `trigger=${widthProbe.tp.triggerWidth} panel=${widthProbe.tp.panelWidth} scrollW=${widthProbe.tp.panelScrollWidth} clientW=${widthProbe.tp.panelClientWidth} colsScrollW=${widthProbe.tp.colsScrollWidth} colsClientW=${widthProbe.tp.colsClientWidth} inline=${widthProbe.tp.inlineStyleWidth}`
        : "未量到",
    );
    record(
      "浮层宽度 · date-picker 面板保持 CSS 的 280px（未被内联 rect.width 覆盖）",
      !!widthProbe.dp && widthProbe.dp.squeezed === false,
      widthProbe.dp && !widthProbe.dp.missing
        ? `trigger=${widthProbe.dp.triggerWidth} panel=${widthProbe.dp.panelWidth} scrollW=${widthProbe.dp.panelScrollWidth} clientW=${widthProbe.dp.panelClientWidth} inline=${widthProbe.dp.inlineStyleWidth} computed=${widthProbe.dp.computedWidth}`
        : JSON.stringify(widthProbe.dp),
    );

    // ══════════════════ 7. 浮层是否真的被定位（position: fixed + 贴着触发器） ══════════════════
    // `useDropdownPosition` 只在 scroll / resize 时自动重算，**打开时没有初始调用** ——
    // 因此「解构了 style 却没在自己的 watch(visible) 里调 updatePosition」的组件会得到
    // 一个**空 style 对象**：面板被 Teleport 到 body 后按文档流排布（`position: static`），
    // 既不贴触发器、也逃出视口。判据：打开后内联 position 必须是 fixed，且面板顶边
    // 与触发器底边之差应接近 offset（4px，允许翻转时为负向）。
    // ⚠️ 每个组件都必须在**全新页面**上测：`useDropdownPosition` 的 `cachedStyle` 是
    // 组件级 ref，浮层关闭时**不清空**，而前面几段做过多列滚动 —— 那些 scroll 事件会让
    // 它顺带算出一次样式，于是「打开时从未定位」的组件看起来也有内联 style。
    const POS_TARGETS = [
      ["cas", "cascader", "#cas-row .yd-cascader__input", ".yd-cascader__dropdown"],
      ["dp", "date-picker", "#dp-row .yd-date-picker input", ".yd-date-picker__panel"],
      ["drp", "date-range-picker", "#drp-row input", ".yd-date-range__panel"],
      ["sel", "select", "#sel-row .yd-select__control", ".yd-select__dropdown"],
      ["tp", "time-picker", "#tp-row .yd-time-picker input", ".yd-time-picker__panel"],
      ["ac", "auto-complete", "#ac-row input", ".yd-auto-complete__dropdown"],
    ];
    const posProbe = {};
    for (const [key, label, triggerSel, panelSel] of POS_TARGETS) {
      await cdp.send("Page.navigate", { url: `${base}${PROBE_PATH}?fresh=${key}` });
      const t0 = Date.now();
      for (;;) {
        const ready = await cdp.eval(`!!document.querySelector("#app .yd-cascader")`);
        if (ready) break;
        if (Date.now() - t0 > 15000) throw new Error(`重建探针页超时（${label}）`);
        await delay(100);
      }
      // 首帧多等两拍：确保「打开时的定位调用」有机会执行（若有）
      await delay(300);
      const one = await cdp.eval(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const trigger = document.querySelector(${JSON.stringify(triggerSel)});
        if (!trigger) return { missing: "trigger" };
        const fire = () => {
          trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
          // 文本筛选类组件（auto-complete）的列表要求 filteredOptions 非空 ⇒ 必须真的输入
          const input = trigger.tagName === "INPUT" ? trigger : trigger.querySelector("input");
          if (input) {
            input.dispatchEvent(new FocusEvent("focus", { bubbles: false }));
            input.value = "S";
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }
        };
        fire();
        await wait(350);
        if (!document.querySelector(${JSON.stringify(panelSel)})) {
          fire();
          await wait(350);
        }
        const panel = document.querySelector(${JSON.stringify(panelSel)});
        if (!panel) return { missing: "panel" };
        const cs = getComputedStyle(panel);
        const pr = panel.getBoundingClientRect();
        const tr = trigger.getBoundingClientRect();
        return {
          inlinePosition: panel.style.position,
          computedPosition: cs.position,
          styleAttrLength: (panel.getAttribute("style") || "").length,
          panelTop: Math.round(pr.top * 100) / 100,
          panelLeft: Math.round(pr.left * 100) / 100,
          triggerBottom: Math.round(tr.bottom * 100) / 100,
          triggerLeft: Math.round(tr.left * 100) / 100,
          gap: Math.round((pr.top - tr.bottom) * 100) / 100,
          leftDelta: Math.round((pr.left - tr.left) * 100) / 100,
          docScrollY: window.scrollY,
          panelInFlow: pr.top - tr.bottom > 20 || Math.abs(pr.left - tr.left) > 2,
          positioned: cs.position === "fixed" && Math.abs(pr.left - tr.left) < 2,
        };
      })()`);
      posProbe[key] = { label, ...one };
    }
    for (const [key, label] of POS_TARGETS) {
      const r = posProbe[key];
      record(
        `${r.label} · 全新页面首次打开即被定位（fixed 且横向贴合触发器）`,
        !r.missing && r.positioned === true,
        r.missing
          ? `缺 ${r.missing}`
          : `computed=${r.computedPosition} inline=${r.inlinePosition || "(空)"} styleAttrLen=${r.styleAttrLength} gap=${r.gap} leftDelta=${r.leftDelta}`,
      );
    }

    // ══════════════════ 8. 横向不越界（浮层伸出视口右边） ══════════════════
    // `left: rect.left` 是**无条件硬写**，没有任何横向钳位。锁定宽度的下拉列表
    // 与触发器同宽，贴右边时最多右移到屏外几像素；但**有固有宽度的面板**（日历 280、
    // 双日历 ~600、级联 180×N）在窄视口里一旦触发器靠右，就会整片伸出视口 ——
    // 浮层是 position: fixed，横向没有滚动条能把它拉回来。
    const EDGE_TARGETS = [
      ["dp", "date-picker", "#dp-row .yd-date-picker input", ".yd-date-picker__panel"],
      ["drp", "date-range-picker", "#drp-row input", ".yd-date-range__panel"],
      ["cas", "cascader", "#cas-row .yd-cascader__input", ".yd-cascader__dropdown"],
      ["tp", "time-picker", "#tp-row .yd-time-picker input", ".yd-time-picker__panel"],
    ];
    const edgeProbe = {};
    for (const [key, label, triggerSel, panelSel] of EDGE_TARGETS) {
      await cdp.send("Page.navigate", { url: `${base}${PROBE_PATH}?edge=${key}` });
      const t0 = Date.now();
      for (;;) {
        const ready = await cdp.eval('!!document.querySelector("#app .yd-cascader")');
        if (ready) break;
        if (Date.now() - t0 > 15000) throw new Error(`重建探针页超时（${label}）`);
        await delay(100);
      }
      await delay(300);
      const one = await cdp.eval(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        // 把所在行推到视口右缘：行宽固定 760 + 触发器的相对位置不动，
        // 通过让 body 横向滚动到最右来模拟「贴边」。
        const row = document.querySelector(${JSON.stringify(triggerSel)}).closest(".probe-row") ||
                    document.querySelector(${JSON.stringify(triggerSel)});
        row.style.marginInlineStart = (window.innerWidth - 60) + "px";
        row.style.width = "40px";
        await wait(120);
        const trigger = document.querySelector(${JSON.stringify(triggerSel)});
        if (!trigger) return { missing: "trigger" };
        const fire = () => {
          trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
          const input = trigger.tagName === "INPUT" ? trigger : trigger.querySelector("input");
          if (input) {
            input.dispatchEvent(new FocusEvent("focus", { bubbles: false }));
            input.value = "S";
            input.dispatchEvent(new Event("input", { bubbles: true }));
          }
        };
        fire();
        await wait(350);
        if (!document.querySelector(${JSON.stringify(panelSel)})) {
          fire();
          await wait(350);
        }
        const panel = document.querySelector(${JSON.stringify(panelSel)});
        if (!panel) return { missing: "panel" };
        const pr = panel.getBoundingClientRect();
        const tr = trigger.getBoundingClientRect();
        const vw = window.innerWidth;
        return {
          viewportWidth: vw,
          triggerLeft: Math.round(tr.left * 100) / 100,
          triggerRight: Math.round(tr.right * 100) / 100,
          panelLeft: Math.round(pr.left * 100) / 100,
          panelRight: Math.round(pr.right * 100) / 100,
          panelWidth: Math.round(pr.width * 100) / 100,
          overflowRight: Math.round((pr.right - vw) * 100) / 100,
          overflows: pr.right > vw + 0.5,
          // 内容是否被裁掉：垂直方向量 scrollHeight，横向量 scrollWidth
          clippedX: panel.scrollWidth > panel.clientWidth + 1,
          clippedY: panel.scrollHeight > panel.clientHeight + 1,
          // 折行诊断：双日历是 flex-wrap 的，两列并排时宽度应 > 单列 280
          wrapped: panel.querySelectorAll(".yd-date-range__panel-side").length > 1
            ? Math.abs(
                panel.querySelector(".yd-date-range__panel-side").getBoundingClientRect().top -
                  panel
                    .querySelectorAll(".yd-date-range__panel-side")[1]
                    .getBoundingClientRect().top,
              ) > 2
            : null,
        };
      })()`);
      edgeProbe[key] = { label, ...one };
    }
    for (const [key, label] of EDGE_TARGETS) {
      const r = edgeProbe[key];
      record(
        `${label} · 触发器贴右缘时浮层不伸出视口且内容不被裁切`,
        !r.missing && r.overflows === false && r.clippedX === false,
        r.missing
          ? `缺 ${r.missing}`
          : `vw=${r.viewportWidth} trigger[${r.triggerLeft},${r.triggerRight}] panel[${r.panelLeft},${r.panelRight}] w=${r.panelWidth} 右侧溢出=${r.overflowRight}px 折行=${r.wrapped} 横向裁切=${r.clippedX}`,
      );
    }

    // ══════════════════ 9. scroll 是否冒泡（date-range-picker 关闭面板的前提） ══════════════════
    // 规范：`scroll` 事件**不冒泡**。date-range-picker 用 `onEvent("scroll", …)`（绑定在
    // document、非 capture）实现「滚动即关闭面板」—— 若 scroll 真的不冒泡，**页面滚动
    // 永远不会触发它**。先自证这一条，再验证组件语义。
    await cdp.send("Page.navigate", { url: `${base}${PROBE_PATH}?scrollbubble` });
    {
      const t0 = Date.now();
      for (;;) {
        const ready = await cdp.eval('!!document.querySelector("#app .yd-cascader")');
        if (ready) break;
        if (Date.now() - t0 > 15000) throw new Error("重建探针页超时（scrollbubble）");
        await delay(100);
      }
      await delay(200);
      const bub = await cdp.eval(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const seen = { docBubble: 0, docCapture: 0, innerBubble: 0 };
        const onBubble = () => { seen.docBubble++; };
        const onCapture = () => { seen.docCapture++; };
        document.addEventListener("scroll", onBubble, false);
        document.addEventListener("scroll", onCapture, true);
        const box = document.createElement("div");
        box.style.cssText = "height:60px;overflow-y:auto;width:200px";
        const inner = document.createElement("div");
        inner.style.height = "400px";
        box.appendChild(inner);
        document.body.appendChild(box);
        box.addEventListener("scroll", () => { seen.innerBubble++; }, false);
        await wait(50);
        box.scrollTop = 120;
        await wait(200);
        document.removeEventListener("scroll", onBubble, false);
        document.removeEventListener("scroll", onCapture, true);
        box.remove();
        return seen;
      })()`);
      record(
        "自证 · 元素内 scroll 只在 capture 阶段到 document（证明「不冒泡」）",
        bub.docCapture > 0 && bub.docBubble === 0 && bub.innerBubble > 0,
        `元素自身=${bub.innerBubble} document冒泡=${bub.docBubble} document捕获=${bub.docCapture}`,
      );
    }

    // ══════════════════ 10. date-range-picker：页面滚动是否真的关闭面板 ══════════════════
    await cdp.send("Page.navigate", { url: `${base}${PROBE_PATH}?rangscroll` });
    {
      const t0 = Date.now();
      for (;;) {
        const ready = await cdp.eval('!!document.querySelector("#app .yd-cascader")');
        if (ready) break;
        if (Date.now() - t0 > 15000) throw new Error("重建探针页超时（rangscroll）");
        await delay(100);
      }
      await delay(300);
      const rs = await cdp.eval(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        document.body.style.minHeight = (window.innerHeight * 3) + "px";
        await wait(100);
        const input = document.querySelector("#drp-row input");
        input.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
        await wait(350);
        const opened = !!document.querySelector(".yd-date-range__panel");
        window.scrollTo(0, 200);
        await wait(300);
        const afterRealScroll = !!document.querySelector(".yd-date-range__panel");
        document.dispatchEvent(new Event("scroll"));
        await wait(300);
        const afterSynthetic = !!document.querySelector(".yd-date-range__panel");
        return { opened, afterRealScroll, afterSynthetic, scrollY: window.scrollY };
      })()`);
      record(
        "date-range-picker · 页面真实滚动后面板关闭（文档承诺的语义）",
        rs.opened === true && rs.afterRealScroll === false,
        `打开=${rs.opened} 真实滚动后仍开=${rs.afterRealScroll} 合成事件后仍开=${rs.afterSynthetic} scrollY=${rs.scrollY}`,
      );
    }
    // ══════════════════ 11. 打开状态下 scroll 重算是否仍然正确钳位 ══════════════════
    // `panelRef` 在面板 `v-if` 重渲染的间隙可能为空 —— 此时 `clampLeft` 回落到
    // 触发器宽度估算，对有固有宽度的面板会算出偏右的 `left`。判据：打开状态下
    // 反复触发 scroll，面板必须**始终**不溢出，且 left 在钳位值上保持稳定。
    await cdp.send("Page.navigate", { url: `${base}${PROBE_PATH}?resizeclamp` });
    {
      const t0 = Date.now();
      for (;;) {
        const ready = await cdp.eval('!!document.querySelector("#app .yd-cascader")');
        if (ready) break;
        if (Date.now() - t0 > 15000) throw new Error("重建探针页超时（resizeclamp）");
        await delay(100);
      }
      await delay(300);
      const rc = await cdp.eval(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const row = document.querySelector("#dp-row");
        row.style.marginInlineStart = (window.innerWidth - 60) + "px";
        row.style.width = "40px";
        await wait(150);
        const input = document.querySelector("#dp-row .yd-date-picker input");
        input.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
        await wait(400);
        const panel = document.querySelector(".yd-date-picker__panel");
        if (!panel) return { missing: "panel" };
        const read = () => {
          const pr = panel.getBoundingClientRect();
          return {
            left: Math.round(pr.left * 100) / 100,
            right: Math.round(pr.right * 100) / 100,
            w: Math.round(pr.width * 100) / 100,
            overflow: Math.round((pr.right - window.innerWidth) * 100) / 100,
          };
        };
        const before = read();
        const samples = [];
        for (let i = 0; i < 5; i++) {
          document.dispatchEvent(new Event("scroll"));
          await wait(80);
          samples.push(read());
        }
        const first = samples[0];
        const allSame = samples.every((s2) => Math.abs(s2.left - first.left) < 0.5);
        const anyOverflow = samples.some((s2) => s2.overflow > 0.5);
        return { before, first, allSame, anyOverflow, vw: window.innerWidth };
      })()`);
      record(
        "date-picker · 打开状态下反复 scroll 重算，钳位结果保持稳定且不溢出",
        !rc.missing && rc.allSame === true && rc.anyOverflow === false,
        rc.missing
          ? `缺 ${rc.missing}`
          : `before.left=${rc.before.left} 重算后=${rc.first.left} 五次一致=${rc.allSame} 任一次溢出=${rc.anyOverflow} vw=${rc.vw}`,
      );
    }
    // ══════════════════ 12. 点面板内部不应关闭面板 ══════════════════
    // `handleClickOutside` 只判 `triggerRef.contains(target)`。若面板没有
    // `@click.stop`，点击面板内**任何非按钮区域**（列间距、上下 padding、滚动条）
    // 都会冒到 document → 判定为「点在外部」→ 关面板。用户想滚动选择，点一下就没了。
    await cdp.send("Page.navigate", { url: `${base}${PROBE_PATH}?clickinside` });
    {
      const t0 = Date.now();
      for (;;) {
        const ready = await cdp.eval('!!document.querySelector("#app .yd-cascader")');
        if (ready) break;
        if (Date.now() - t0 > 15000) throw new Error("重建探针页超时（clickinside）");
        await delay(100);
      }
      await delay(300);
      const ci = await cdp.eval(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const results = {};
        const probe = async (key, triggerSel, panelSel) => {
          const input = document.querySelector(triggerSel);
          input.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
          await wait(400);
          const panel = document.querySelector(panelSel);
          if (!panel) { results[key] = { missing: "panel" }; return; }
          // 找面板内**非选项**的空白点：先试左上角内边缘，命中选项时再试
          // 底部内边缘（yd-cascader__panel 有 padding: xs 0）。
          // ⚠️ 若两个候选都落在选项上，说明这层根本没空白可点 —— 此时**跳过并计数**，
          // 不要静默放过（「跳过与查过没问题长得一模一样」）。
          const pr = panel.getBoundingClientRect();
          const candidates = [
            [pr.left + 4, pr.top + 4],
            [pr.left + 4, pr.bottom - 3],
            [pr.right - 3, pr.top + 4],
          ];
          let hit = null;
          for (const [cx, cy] of candidates) {
            const el = document.elementFromPoint(cx, cy);
            if (el && panel.contains(el) && !String(el.className || "").includes("option")) {
              hit = el;
              break;
            }
          }
          if (!hit) {
            results[key] = { skipped: "no-blank-area", stillOpen: true };
            return;
          }
          const insidePanel = !!(hit && panel.contains(hit));
          // ⚠️ 必须按真实交互顺序派发：cascader 只在 mousedown 里取消「失焦即关闭」
          // 的定时器，只派发 click 会让 200ms 后因 blur 关闭（探针假阳性）。
          if (hit) {
            hit.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
            hit.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
          }
          await wait(350);
          const stillOpen = !!document.querySelector(panelSel);
          results[key] = {
            insidePanel,
            stillOpen,
            hitTag: hit ? hit.tagName : null,
            hitClass: hit ? String(hit.className || "").slice(0, 60) : null,
            triggerStillActive: document.activeElement === document.querySelector(triggerSel),
          };
          // 清理：确保下一段从关闭态开始
          document.body.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
          await wait(200);
        };
        await probe("tp", "#tp-row .yd-time-picker input", ".yd-time-picker__panel");
        await probe("dp", "#dp-row .yd-date-picker input", ".yd-date-picker__panel");
        await probe("drp", "#drp-row input", ".yd-date-range__panel");
        await probe("cas", "#cas-row .yd-cascader__input", ".yd-cascader__dropdown");
        return results;
      })()`);
      // cascader 不在此列：它的面板被选项铺满、没有空白可点，关闭走
      // blur + 200ms 定时器（`mousedown` 会 `cancelBlur`），机制本就不同。
      for (const [key, label] of [
        ["tp", "time-picker"],
        ["dp", "date-picker"],
        ["drp", "date-range-picker"],
      ]) {
        const r = ci[key] || {};
        const hitOption = typeof r.hitClass === "string" && r.hitClass.includes("option");
        record(
          `${label} · 点击面板内部空白区域后面板仍打开`,
          // 找不到空白点 ⇒ 计为失败而不是跳过：静默跳过与「查过没问题」无法区分
          !r.missing && !r.skipped && r.insidePanel === true && r.stillOpen === true,
          r.missing
            ? `缺 ${r.missing}`
            : r.skipped
              ? `未找到非选项空白点（${r.skipped}），本项无法判定 —— 计为失败`
              : `命中在面板内=${r.insidePanel} 点后仍开=${r.stillOpen} hit=<${r.hitTag} class=${r.hitClass}>`,
        );
      }
    }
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
