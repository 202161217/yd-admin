/**
 * 一次性可行性探针：验证「用 `Range.getBoundingClientRect()` 量被 `overflow: hidden`
 * 裁掉的 `white-space: nowrap` 单元格的内容固有宽」这一测量技术是否成立。
 *
 * 为什么必须先验证：B7（列宽 `auto` 自适应）的全部测量都建立在这条技术上。
 * 若 Range 的矩形**被祖先的 `overflow: hidden` 裁剪**，量出来的就只是单元格自身宽度，
 * 「自适应」会退化成「原样不变」——而且**没有报错**。
 *
 * ⚠️ 探针自带「已知正确样本」自证：同一页放一个**没被裁剪**的对照单元格，
 * 两者的 Range 宽若不一致，说明技术本身不成立（而不是被测对象有问题）。
 *
 * 用法：node scripts/_probe-range-width.mjs
 */
import { createServer } from "node:http";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
// 启动与 CDP 客户端收敛到共享层（端口自选 + 落地断言），见 lib/cdp-browser.mjs
import { launchHeadlessEdge } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");

const HTML = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  body { margin: 0; font-family: Arial, sans-serif; font-size: 14px; }
  .row { display: flex; }
  .cell {
    padding: 8px 12px;
    border: 1px solid #ccc;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .clip { width: 60px; }        /* 明显窄于内容 -> 会被裁 */
  .free { width: max-content; } /* 不裁 -> 作为「已知正确样本」 */
  .narrow { width: 120px; }     /* 内容比 120px 窄 -> 内容固有宽 < 单元格宽 */
</style></head>
<body>
  <div class="row">
    <div class="cell clip" id="clip">这是一段很长很长很长的单元格文本内容</div>
    <div class="cell free" id="free">这是一段很长很长很长的单元格文本内容</div>
  </div>
  <div class="row">
    <div class="cell narrow" id="narrow">短</div>
  </div>
</body></html>`;

const server = createServer((_req, res) => {
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(HTML);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

// 调试端口交给 Edge 自选：手写随机端口时，上次残留实例抢不到端口就会连到**旧页面**。
const { cdp, close } = await launchHeadlessEdge("range-width", {
  extraArgs: ["--disable-extensions", "--hide-scrollbars", "--window-size=1280,900"],
  initialUrl: `http://127.0.0.1:${port}/`,
});

let fail = 0;
try {
  await delay(900);

  const result = await cdp.eval(`(() => {
    function rangeWidth(el) {
      const r = document.createRange();
      r.selectNodeContents(el);
      return r.getBoundingClientRect().width;
    }
    const out = {};
    for (const id of ["clip", "free", "narrow"]) {
      const el = document.getElementById(id);
      const cs = getComputedStyle(el);
      const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
                + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
      out[id] = {
        cellWidth: Math.round(el.getBoundingClientRect().width * 100) / 100,
        contentRange: Math.round(rangeWidth(el) * 100) / 100,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        padded: Math.round((rangeWidth(el) + pad) * 100) / 100,
      };
    }
    return out;
  })()`);

  console.log(JSON.stringify(result, null, 2));

  const checks = [
    [
      "裁剪单元格的内容固有宽 > 自身宽（未被 overflow 裁掉）",
      result.clip.contentRange > result.clip.cellWidth + 10,
    ],
    [
      "裁剪 / 自由单元格内容固有宽一致（技术自证）",
      Math.abs(result.clip.contentRange - result.free.contentRange) < 0.5,
    ],
    [
      "窄内容单元格：内容固有宽 < 自身宽（能区分，非恒等）",
      result.narrow.contentRange < result.narrow.cellWidth - 5,
    ],
    [
      "scrollWidth 给不出窄内容的固有宽（说明 Range 是必需的）",
      result.narrow.scrollWidth >= result.narrow.clientWidth,
    ],
  ];
  for (const [name, ok] of checks) {
    if (!ok) fail += 1;
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  }
} finally {
  close();
  server.close();
}
console.log(fail === 0 ? "\nALL PASS" : `\n${fail} FAIL`);
process.exit(fail === 0 ? 0 : 1);
