/**
 * 真机布局核验：表格筛选下拉的「区间」两栏（`.yd-table__filter-range`）。
 *
 * 为什么需要它：`.yd-table__filter-input` / `.filter-range` 在 `table.css` 里
 * **没有基础样式规则**（只有 `--mini/--small/--large` 的 padding/font-size 覆盖），
 * 于是两个 `<input>` 是浏览器默认宽度、`.filter-range` 也不是 flex 容器。
 * 这类「级联/几何」问题**读 CSS 文本得出的结论一律不可信**（见 REFERENCE「真机几何核验」），
 * 必须真机 `getBoundingClientRect`。
 *
 * 做法：把真实 class 名 + 真实 `tokens.css` / `table.css` 拼成临时 html，`file://` 直开
 * （不需要 dev server），Edge headless + CDP 量几何。
 *
 * 用法：node scripts/_probe-filter-range-layout.mjs
 */
import { writeFileSync, unlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
// 启动与 CDP 客户端收敛到共享层：端口由 Edge 自选（不再有 `PROBE_PORT` 这个固定值），
// 连上后还有 `assertGlobals` 兜底「setup 真的落地」。见 lib/cdp-browser.mjs 头注。
import { assertGlobals, launchHeadlessEdge } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");
/**
 * 允许用另一份 `table.css` 复现「修复前」几何（相对 ROOT 的路径，供 `file://` 直开）。
 * 例：先把旧版导到 ROOT 下，再 `PROBE_TABLE_CSS=./.tmp-table-before.css node scripts/...`
 */
const TABLE_CSS = process.env.PROBE_TABLE_CSS ?? "./src/components/data-display/table/table.css";

/**
 * 复刻真实 DOM 结构（class 名逐字取自 `table-filter-dropdown.vue`）。
 * 外层给一个 `position: relative; width: 140px` 的容器模拟 `<th>` 作为包含块 ——
 * 下拉是 `position: absolute; max-width: 300px`，其收缩宽度依赖包含块。
 */
const HTML = `<!doctype html>
<html><head><meta charset="utf-8">
<link rel="stylesheet" href="./src/styles/tokens.css">
<link rel="stylesheet" href="${TABLE_CSS}">
</head>
<body style="margin:0">
<div class="yd-table-wrapper">
  <div id="host" style="position:relative;width:140px;height:40px">
    <div class="yd-table__filter-dropdown" id="dd">
      <div class="yd-table__filter-dropdown-header">
        <span class="yd-table__filter-dropdown-title">入职日期</span>
      </div>
      <div class="yd-table__filter-dropdown-body" id="body-date">
        <div class="yd-table__filter-range" id="range-date">
          <input class="yd-table__filter-input" id="d-start" type="date" aria-label="开始日期" value="2026-01-01">
          <span class="yd-table__filter-range-separator">~</span>
          <input class="yd-table__filter-input" id="d-end" type="date" aria-label="结束日期" value="2026-03-31">
        </div>
      </div>
      <div class="yd-table__filter-dropdown-footer">
        <button class="yd-table__filter-clear-btn">清除</button>
        <button class="yd-table__filter-apply-btn">确定</button>
      </div>
    </div>
  </div>

  <!-- 对照组：数值筛选（同样两个 input + 分隔符，属既有实现） -->
  <div id="host2" style="position:relative;width:140px;height:40px">
    <div class="yd-table__filter-dropdown" id="dd2">
      <div class="yd-table__filter-dropdown-body" id="body-num">
        <div class="yd-table__filter-range" id="range-num">
          <input class="yd-table__filter-input" id="n-min" type="number" placeholder="最小值">
          <span class="yd-table__filter-range-separator">~</span>
          <input class="yd-table__filter-input" id="n-max" type="number" placeholder="最大值">
        </div>
      </div>
    </div>
  </div>

  <!-- 对照组 2：文本筛选（select + input，同一 .filter-dropdown-body 内的既有实现） -->
  <div id="host3" style="position:relative;width:140px;height:40px">
    <div class="yd-table__filter-dropdown" id="dd3">
      <div class="yd-table__filter-dropdown-body" id="body-text">
        <select class="yd-table__filter-select" id="t-op">
          <option>包含</option>
        </select>
        <input class="yd-table__filter-input" id="t-input" type="text" placeholder="筛选值">
      </div>
    </div>
  </div>
</div>
<script>
  // 让脚本能区分「CSS 没加载」与「量到了 0」——两者都表现为 0，必须分开
  window.__probeReady = getComputedStyle(document.body).margin === "0px";
</script>
</body></html>`;

const htmlPath = join(ROOT, ".tmp-filter-range-probe.html");
writeFileSync(htmlPath, HTML, "utf8");

const cleanup = () => {
  try {
    unlinkSync(htmlPath);
  } catch {
    /* ignore */
  }
};
process.on("exit", cleanup);

// 端口交给 Edge 自选；`file://` 直开，不需要 dev server。
const { cdp, close } = await launchHeadlessEdge("filter-range", {
  initialUrl: `file:///${htmlPath.replace(/\\/g, "/")}`,
});
const evaluate = (expression) => cdp.eval(expression);

const MEASURE = `(() => {
  const rect = (id) => {
    const el = document.getElementById(id);
    const r = el.getBoundingClientRect();
    return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), top: +r.top.toFixed(1), right: +r.right.toFixed(1) };
  };
  const overflow = (id) => {
    const el = document.getElementById(id);
    return el.scrollWidth - el.clientWidth;
  };
  const cs = (id, prop) => getComputedStyle(document.getElementById(id))[prop];
  return {
    cssLoaded: window.__probeReady === true,
    dropdownW: rect("dd").w,
    dateBodyOverflow: overflow("body-date"),
    dateRangeDisplay: cs("range-date", "display"),
    dStart: rect("d-start"),
    dEnd: rect("d-end"),
    numBodyOverflow: overflow("body-num"),
    numRangeDisplay: cs("range-num", "display"),
    nMin: rect("n-min"),
    nMax: rect("n-max"),
    dropdownW3: rect("dd3").w,
    textBodyOverflow: overflow("body-text"),
    tOp: rect("t-op"),
    tInput: rect("t-input"),
  };
})()`;

// `__probeReady` 是探针自证：CSS 有没有真的加载进来（血量 0 与「CSS 没加载」
// 在几何上同表现为 0，必须分开）。类型是 boolean，不是 function。
await assertGlobals(cdp, { __probeReady: "boolean" }, "探针页 setup");
await delay(300);

const m = await evaluate(MEASURE);
console.log("=== 真机几何（Edge headless + CDP）===");
console.log(JSON.stringify(m, null, 2));

const problems = [];
if (!m.cssLoaded) problems.push("正对照失败：CSS 未生效（body margin 不是 0）—— 结论不可信");
if (m.dropdownW <= 0) problems.push("下拉宽度为 0 —— 元素未渲染");
// 换行判据：两个输入不在同一行（top 不同）
if (Math.abs(m.dStart.top - m.dEnd.top) > 1) {
  problems.push(`日期两栏换行：start.top=${m.dStart.top} end.top=${m.dEnd.top}`);
}
if (m.dateBodyOverflow > 0) {
  problems.push(`日期区间溢出容器 ${m.dateBodyOverflow}px`);
}
if (Math.abs(m.nMin.top - m.nMax.top) > 1) {
  problems.push(`[对照] 数值两栏换行：min.top=${m.nMin.top} max.top=${m.nMax.top}`);
}
// 文本筛选：`select` 与 `input` 各自独立成行是**既有设计**（不是缺陷），只查溢出
if (m.textBodyOverflow > 0) {
  problems.push(`[对照] 文本筛选溢出容器 ${m.textBodyOverflow}px`);
}

console.log("\n=== 结论 ===");
if (problems.length === 0) {
  console.log("✅ 两栏同排、无溢出");
} else {
  for (const p of problems) console.log(`❌ ${p}`);
}
console.log(
  `\n日期区间：dropdown=${m.dropdownW}px  display=${m.dateRangeDisplay}  ` +
    `start=${m.dStart.w}x${m.dStart.h}@${m.dStart.top}  end=${m.dEnd.w}x${m.dEnd.h}@${m.dEnd.top}`,
);
console.log(
  `数值区间：overflow=${m.numBodyOverflow}px  display=${m.numRangeDisplay}  ` +
    `min=${m.nMin.w}x${m.nMin.h}@${m.nMin.top}  max=${m.nMax.w}x${m.nMax.h}@${m.nMax.top}`,
);
console.log(
  `文本筛选：dropdown=${m.dropdownW3}px  overflow=${m.textBodyOverflow}px  ` +
    `select=${m.tOp.w}x${m.tOp.h}@${m.tOp.top}  input=${m.tInput.w}x${m.tInput.h}@${m.tInput.top}`,
);

close();
cleanup();
process.exit(problems.length === 0 ? 0 : 1);
