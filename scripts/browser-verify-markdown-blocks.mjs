/**
 * 真机验收：YdMarkdown 块级增量渲染（P2/P4）。
 *
 * 为什么必须是真机：这套改动的收益**全在 DOM 层**，而 happy-dom 没有布局、
 * 也没有真实的 DOMPurify 语义（它的 sanitize 只脱第一个顶层元素的壳，
 * 见 `src/utils/sanitize-html.ts` 头注）。单测能验证「块边界正确」「缓存命中」，
 * 但验证不了这四条真正被承诺的东西：
 *
 *   ① 未变化块的 DOM 节点**身份**保持不变（不是「重建后长得一样」）
 *   ② 单次输入的 DOM 变更量是常数级，不随文档增长
 *   ③ 未变化块里的选区保留
 *   ④ 未变化块里的 shiki / YdCodeBlock 不被重新水合
 *
 * 做法：自带静态服务托管 `dist/`（库产物）+ 一段内存探针页，页面里挂真实的
 * `YdMarkdown`，用 CDP 驱动输入并读回 MutationObserver 记录。
 *
 * 用法：
 *   vp pack && node scripts/browser-verify-markdown-blocks.mjs
 *
 * 另有 `--equivalence` 模式（默认也跑）：验证「逐块消毒拼接 === 整篇消毒」，
 * 这是块级渲染成立的前提，41 条对抗语料。
 *
 * ⚠️ 依赖 `dist/` 已是最新（先跑 `vp pack`）。
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { launchHeadlessEdge } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");
const PROBE_PATH = "/__markdown-blocks-probe.html";

/**
 * `nostics` 的替身模块（与 `browser-verify-virtual-x.mjs` 同一处置）：
 * 本环境 `vue-router` dev 构建里有一个被截断的包名 `nostics`，`node_modules` 中不存在。
 * 本核验不涉及路由，替身不影响结论。
 */
const NOSTICS_STUB_PATH = "/__probe-nostics-stub.js";
const NOSTICS_STUB = `const noop = () => {};
const anyCallable = () => new Proxy({}, { get: () => noop });
export function createConsoleReporter() { return anyCallable(); }
export function defineDiagnostics() { return anyCallable(); }
export default { createConsoleReporter, defineDiagnostics };
`;

/**
 * 等价性语料：每条都对应一个曾让「朴素切分」失败的规则。
 * 新增块规则时必须往这里加一条 —— 这个清单的价值全在覆盖面。
 */
const CORPUS = {
  // ── html 块跨空行：逐 token 消毒会把内容挤出容器 ──
  htmlDiv: "<div>\n\ninside\n\n</div>\n\nafter\n",
  htmlPre: "<pre>\n\na\n\n</pre>\n\nafter\n",
  htmlComment: "<!--\n\ncomment\n\n-->\n\nafter\n",
  htmlScript: "<script>\n\nvar a = 1;\n\n<\/script>\n\nafter\n",
  htmlStyle: "<style>\n\n.a{}\n\n</style>\n\nafter\n",
  htmlDetails: "<details>\n\n<summary>s</summary>\n\nbody\n\n</details>\n\nafter\n",
  htmlNested: "<div>\n\n<div>\n\nx\n\n</div>\n\ny\n\n</div>\n\nz\n",
  htmlInline: "text <span>x</span> more\n",
  htmlUnbalanced: "para\n\n</div>\n\npara2\n",
  htmlSelfClosing: '<img src="/a.png">\n\n<br>\n\npara\n',

  // ── ref 定义：def token 渲染为空串，但作用域是整篇 ──
  refDefAfter: "见 [foo] 引用。\n\n[foo]: https://example.com\n",
  refDefBefore: "[foo]: https://example.com\n\n见 [foo] 引用。\n",
  refDefMulti: '[a] [b]\n\n[a]: /1\n[b]: /2 "T"\n',
  refDefTitle: '[foo]: /x "标题"\n\n[bar][foo]\n',

  // ── 常规块型 ──
  heading: "# H1\n\npara\n\n## H2\n\npara2\n",
  headingInline: "# 标题 **粗体** 和 `代码`\n\n正文\n",
  listTight: "- a\n- b\n- c\n",
  listLoose: "- a\n\n- b\n",
  listNested: "- a\n  - b\n    - c\n\n- d\n",
  listFence: "- item\n\n  ```\n  code\n  ```\n",
  taskList: "- [ ] t\n- [x] d\n",
  ordered: "1. one\n2. two\n",
  table: "| a | b |\n| - | - |\n| 1 | 2 |\n\nafter\n",
  fence: "```ts\nconst a = 1;\n```\n\ntext\n",
  fenceTilde: "~~~\nx\n~~~\n\ny\n",
  fenceUnclosed: "intro\n\n```js\nconst a=1\n",
  blockquote: "> one\n\n> two\n",
  blockquoteLazy: "> a\nb\n\nc\n",
  indented: "para\n\n    code1\n    code2\n",
  indentedSplit: "para\n\n    code1\n\n    code2\n",
  hr: "a\n\n---\n\nb\n",
  setext: "Title\n---\n\nbody\n",
  hardBreak: "a  \nb\n\nc\n",
  autolink: "<https://example.com>\n",
  image: "![alt](/a.png)\n",

  // ── 混合 ──
  mixed: "# T\n\npara\n\n- a\n- b\n\n```\ncode\n```\n\n> q\n\n| a |\n| - |\n| 1 |\n",
  mixedWithDefs: '# T\n\n见 [a] 和 [b]\n\n[a]: /x\n[b]: /y "t"\n\n- l1\n- l2\n',
  crlf: "a\r\n\r\nb\r\n",
  empty: "",
  onlySpaces: "\n\n\n",
  onlyDefs: "[a]: /1\n[b]: /2\n",
};

/**
 * 页面内的等价性探针。
 *
 * 分组逻辑是 `src/utils/markdown-blocks.ts` 的最小复刻 —— 浏览器侧无法直接
 * import 源码模块（`dist` 是打包产物），漂移由 `tests/markdown-blocks.test.ts`
 * 的行为断言兜住（分组边界用例是同一套语料）。
 */
const EQUIV_SCRIPT = `
const TAGS = ["p","br","strong","em","a","code","pre","ul","ol","li","h1","h2","h3","h4","h5","h6","blockquote","table","thead","tbody","tr","th","td","hr","img","dl","dt","dd","sup","sub","div","span","button","input"];
const ATTR = ["href","src","alt","title","class","id","rel","target","colspan","rowspan","align","width","height","type","checked","disabled","data-yd-copy","data-yd-shiki-lang","data-yd-code-lang","data-yd-md-w"];
const CFG = { ALLOWED_TAGS: TAGS, ALLOWED_ATTR: ATTR };
const VOID = new Set(["area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"]);
const RE_TAG = /<(\\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\\/?)>/g;

function tagDelta(raw) {
  let delta = 0;
  RE_TAG.lastIndex = 0;
  let m;
  while ((m = RE_TAG.exec(raw)) !== null) {
    const name = m[2].toLowerCase();
    if (VOID.has(name) || m[4] === "/") continue;
    delta += m[1] === "/" ? -1 : 1;
  }
  return delta;
}

function groupTokens(tokens) {
  const groups = [];
  const defs = [];
  let cur = [];
  let balance = 0;
  for (const tk of tokens) {
    if (tk.type === "space") continue;
    if (tk.type === "def") { defs.push(tk); continue; }
    cur.push(tk);
    if (tk.type === "html") balance += tagDelta(tk.raw);
    if (balance <= 0) { groups.push(cur); cur = []; balance = 0; }
  }
  if (cur.length) groups.push(cur);
  return { groups, defs };
}

function stripWrapper(html) {
  if (!html.startsWith("<div")) return html;
  const openEnd = html.indexOf(">");
  if (openEnd < 0) return html;
  if (!html.slice(0, openEnd + 1).includes("data-yd-md-w")) return html;
  const closeIdx = html.lastIndexOf("</div>");
  if (closeIdx < 0) return html;
  return html.slice(openEnd + 1, closeIdx);
}

window.__verifyEquivalence = (corpus) => {
  const { Marked } = window.__marked;
  const DOMPurify = window.__dompurify;
  const m = new Marked({ gfm: true, breaks: true });
  return Object.entries(corpus).map(([name, doc]) => {
    const full = DOMPurify.sanitize(m.parse(doc), CFG);
    const { groups, defs } = groupTokens(m.lexer(doc));
    const blocks = groups.map((g) => {
      const tokens = defs.length ? [...defs, ...g] : g;
      return stripWrapper(DOMPurify.sanitize("<div data-yd-md-w>" + m.parser(tokens) + "</div>", CFG));
    });
    const joined = blocks.join("");
    return { name, equal: full === joined, full, joined, blockCount: blocks.length };
  });
};
`;

/** 页面内的行为探针：DOM 身份 / 变更量 / 选区 / 重水合 */
const BEHAVIOR_SCRIPT = `
const para = "这是一段用于验收的中文段落文本，长度适中，包含标点与英文 mixed words。".repeat(4);

function buildDoc(nBlocks, withCode) {
  const out = [];
  for (let i = 0; i < nBlocks; i++) {
    if (i % 6 === 0) out.push("## Section " + i + "\\n\\n" + para);
    else if (i % 6 === 1) out.push("- item a\\n- item b\\n- item c");
    else if (i % 6 === 2) out.push(withCode ? "\\\`\\\`\\\`js\\nconst a = 1;\\nconsole.log(a);\\n\\\`\\\`\\\`" : para);
    else if (i % 6 === 3) out.push("| a | b |\\n| - | - |\\n| 1 | 2 |");
    else out.push(para);
  }
  return out.join("\\n\\n") + "\\n";
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function splitContent() {
  return document.querySelector(".yd-markdown__split-preview .yd-markdown__content");
}

async function waitText(sub, ms) {
  const t0 = performance.now();
  while (performance.now() - t0 < ms) {
    if (splitContent()?.textContent.includes(sub)) return true;
    await sleep(20);
  }
  return false;
}

async function toSplit(ctx) {
  await sleep(60);
  document.querySelectorAll(".yd-md-toolbar__mode-btn")[2]?.click();
  await sleep(320);
}

window.__accept = async (ctx) => {
  const out = { rows: [], selection: null, rehydration: null, codeBlock: null };
  const setDoc = ctx.setDoc;
  const setOpts = ctx.setOpts;

  async function oneKeystroke(nBlocks, withCode, codeBlock) {
    setOpts({ codeBlock });
    await sleep(60);
    await toSplit();
    const doc = buildDoc(nBlocks, withCode);
    setDoc(doc);
    await sleep(1300);

    const el = splitContent();
    if (!el) return { nBlocks, error: "no content" };
    const blocks = [...el.querySelectorAll(":scope > .yd-markdown__block")];
    blocks.forEach((b) => { b.__probe = true; });
    const totalNodes = el.querySelectorAll("*").length;

    const recs = [];
    const ob = new MutationObserver((l) => recs.push(...l));
    ob.observe(el, { childList: true, subtree: true, characterData: true });

    setDoc(doc + "tail");
    await waitText("tail", 8000);
    await sleep(150);
    ob.disconnect();

    const after = [...el.querySelectorAll(":scope > .yd-markdown__block")];
    const kept = blocks.filter((b, i) => after[i] === b && b.__probe === true).length;
    const added = recs.reduce((a, r) => a + r.addedNodes.length, 0);
    const removed = recs.reduce((a, r) => a + r.removedNodes.length, 0);

    return {
      nBlocks,
      withCode,
      codeBlock,
      blockCount: after.length,
      totalNodes,
      nodesAdded: added,
      nodesRemoved: removed,
      rebuildRatio: +((added + removed) / Math.max(totalNodes, 1)).toFixed(3),
      keptIdentity: kept,
      identityRatio: +(kept / Math.max(after.length, 1)).toFixed(3),
    };
  }

  for (const [n, wc, cb] of [[20, false, false], [60, false, false], [60, true, false], [60, true, true]]) {
    out.rows.push(await oneKeystroke(n, wc, cb));
  }

  // 选区：选一个靠前段落（不在尾块里）
  setOpts({ codeBlock: false });
  await sleep(60);
  await toSplit();
  const doc = buildDoc(20, false);
  setDoc(doc);
  await sleep(1300);
  {
    const el = splitContent();
    const ps = el.querySelectorAll("p");
    const target = ps[2];
    const sel = getSelection();
    const range = document.createRange();
    range.setStart(target.firstChild, 2);
    range.setEnd(target.firstChild, 10);
    sel.removeAllRanges();
    sel.addRange(range);
    const before = { collapsed: sel.isCollapsed, text: sel.toString().slice(0, 12) };
    setDoc(doc + "tail");
    await waitText("tail", 8000);
    await sleep(150);
    const after = { collapsed: sel.isCollapsed, text: sel.toString().slice(0, 12) };
    out.selection = { before, after, kept: !after.collapsed && after.text === before.text };
  }

  // 重水合：未变化块里的 shiki 不应被再水合
  await toSplit();
  const doc2 = buildDoc(20, true);
  setDoc(doc2);
  await sleep(1600);
  {
    const el = splitContent();
    const settled = {
      done: el.querySelectorAll(".yd-shiki--done").length,
      total: el.querySelectorAll(".yd-shiki").length,
    };
    const nodes = [...el.querySelectorAll(".yd-shiki")];
    let touched = 0;
    const ob = new MutationObserver((list) => {
      for (const r of list) {
        if (r.type === "attributes" && r.attributeName === "data-yd-shiki-done") touched += 1;
      }
    });
    ob.observe(el, { attributes: true, subtree: true, attributeFilter: ["data-yd-shiki-done"] });
    setDoc(doc2 + "tail");
    await waitText("tail", 8000);
    await sleep(500);
    ob.disconnect();
    const afterShiki = [...el.querySelectorAll(".yd-shiki")];
    out.rehydration = {
      settled,
      shikiNodes: nodes.length,
      rehydrateTouches: touched,
      keptShikiNodes: nodes.filter((n) => afterShiki.includes(n)).length,
    };
  }

  // YdCodeBlock 实例身份
  setOpts({ codeBlock: true });
  await sleep(80);
  await toSplit();
  const doc3 = buildDoc(30, true);
  setDoc(doc3);
  await sleep(2200);
  {
    const el = splitContent();
    const before = [...el.querySelectorAll(".yd-code-block")];
    setDoc(doc3 + "tail");
    await waitText("tail", 8000);
    await sleep(300);
    const after = [...el.querySelectorAll(".yd-code-block")];
    out.codeBlock = {
      before: before.length,
      after: after.length,
      keptIdentity: before.filter((n) => after.includes(n)).length,
    };
  }

  return out;
};
`;

function buildPage() {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<title>markdown blocks verify</title>
<style>
  body { margin: 0; font-family: sans-serif; }
  #host { width: 1200px; height: 620px; display: flex; }
  .yd-markdown { height: 100%; }
</style>
<script type="importmap">{"imports":{
  "marked":"/node_modules/marked/lib/marked.esm.js",
  "dompurify":"/node_modules/dompurify/dist/purify.es.mjs",
  "vue":"/node_modules/vue/dist/vue.esm-browser.js",
  "vue-router":"/node_modules/vue-router/dist/vue-router.js",
  "async-validator":"/node_modules/async-validator/dist-web/index.js",
  "@vue/devtools-api":"/node_modules/.pnpm/@vue+devtools-api@6.6.4/node_modules/@vue/devtools-api/lib/esm/index.js",
  "nostics":"${NOSTICS_STUB_PATH}"
}}</script>
<script>
  window.process = { env: { NODE_ENV: "development" }, platform: "browser" };
</script>
<link rel="stylesheet" href="/dist/style.css" />
</head><body><div id="host"></div>
<script type="module">
import * as markedMod from "marked";
import * as purifyMod from "dompurify";
import * as Vue from "vue";
window.__marked = markedMod;
window.__dompurify = purifyMod.default ?? purifyMod;

${EQUIV_SCRIPT}

// 真实组件来自 dist 产物
const { createApp, h, ref } = Vue;
const YdMarkdown = (await import("/dist/index.js")).YdMarkdown;
const value = ref("");
const opts = ref({ codeBlock: false });
const markdownRef = ref(null);
createApp({
  render: () => h(YdMarkdown, {
    ref: markdownRef,
    modelValue: value.value,
    "onUpdate:modelValue": (v) => (value.value = v),
    editable: true,
    codeBlock: opts.value.codeBlock,
    showToolbar: true,
  }),
}).mount("#host");

${BEHAVIOR_SCRIPT}

window.__corpus = ${JSON.stringify(CORPUS).replace(/</g, "\\u003c")};
window.__ctx = {
  setDoc: (v) => { value.value = v; markdownRef.value.setValue(v); },
  setOpts: (o) => { opts.value = { ...opts.value, ...o }; },
};
window.__ready = true;
</script></body></html>`;
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

/**
 * 产物里的 `import.meta.env.*`（Vite 专有）在裸浏览器里没有定义；
 * 只在静态服务层改写 `dist/*.js`（与 `browser-verify-virtual-x.mjs` 同一处置）。
 * 注意改写顺序：先长后短，否则 `import.meta.env` 会先吃掉 `.DEV`。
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

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://127.0.0.1");
  if (url.pathname === PROBE_PATH) {
    res.writeHead(200, { "content-type": MIME[".html"] });
    res.end(buildPage());
    return;
  }
  if (url.pathname === NOSTICS_STUB_PATH) {
    res.writeHead(200, { "content-type": MIME[".mjs"] });
    res.end(NOSTICS_STUB);
    return;
  }
  try {
    const rel = normalize(decodeURIComponent(url.pathname)).replace(/^[\\/]+/, "");
    const path = join(ROOT, rel);
    if (!path.startsWith(ROOT + sep)) throw new Error("outside root");
    const buf = await readFile(path);
    const isDistJs = path.startsWith(DIST + sep) && path.endsWith(".js");
    res.writeHead(200, { "content-type": MIME[extname(path)] ?? "application/octet-stream" });
    res.end(isDistJs ? rewriteEnv(buf.toString("utf8")) : buf);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

let failures = 0;
function check(name, ok, detail) {
  if (!ok) failures += 1;
  console.log(`${ok ? "✅" : "❌"} ${name}${detail ? ` — ${detail}` : ""}`);
}

if (!existsSync(join(DIST, "index.js"))) {
  console.error("❌ dist/index.js 不存在：先跑 `vp pack`");
  process.exit(1);
}

const { cdp, close } = await launchHeadlessEdge("md-blocks", { initialUrl: "about:blank" });
try {
  await cdp.send("Runtime.enable");
  await cdp.send("Page.enable");
  cdp.on("Runtime.exceptionThrown", (p) => {
    console.log("页面异常:", (p.exceptionDetails?.exception?.description ?? "").slice(0, 400));
    failures += 1;
  });

  await cdp.send("Page.navigate", { url: `http://127.0.0.1:${port}${PROBE_PATH}` });

  let ready = false;
  for (let i = 0; i < 300; i++) {
    if (await cdp.eval("window.__ready === true")) {
      ready = true;
      break;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!ready) {
    console.error("❌ 页面初始化失败（importmap / dist 产物）");
    process.exit(1);
  }

  // ── 1. 等价性 ──
  console.log("\n── 逐块消毒 vs 整篇消毒（等价性）──");
  const equiv = JSON.parse(
    await cdp.eval("JSON.stringify(window.__verifyEquivalence(window.__corpus))"),
  );
  for (const r of equiv) {
    if (!r.equal) {
      check(r.name, false, "逐块拼接与整篇消毒不一致");
      console.log(`   整篇: ${JSON.stringify(r.full)}`);
      console.log(`   逐块: ${JSON.stringify(r.joined)}`);
    }
  }
  const equivOk = equiv.filter((r) => r.equal).length;
  check(`${equivOk}/${equiv.length} 条语料等价`, equivOk === equiv.length);

  // ── 2. 块级增量的行为 ──
  console.log("\n── 块级增量行为（DOM 身份 / 变更量）──");
  const accept = JSON.parse(
    await cdp.eval("(async () => JSON.stringify(await window.__accept(window.__ctx)))()"),
  );

  for (const row of accept.rows) {
    if (row.error) {
      check(`n=${row.nBlocks}`, false, row.error);
      continue;
    }
    // 判据：身份保持率 ≥ 95%（尾块 + 可能的重排块允许变化）
    check(
      `n=${row.nBlocks}${row.withCode ? " +code" : ""}${row.codeBlock ? " +codeBlock" : ""}：身份保持 ${row.keptIdentity}/${row.blockCount}`,
      row.identityRatio >= 0.95,
      `变更 ${row.nodesAdded}+${row.nodesRemoved} 节点 / 共 ${row.totalNodes}`,
    );
  }

  check(
    "未变化块内的选区保留",
    accept.selection?.kept === true,
    JSON.stringify(accept.selection?.after),
  );
  check(
    "未变化块内的 shiki 零重水合",
    accept.rehydration?.rehydrateTouches === 0,
    `touched=${accept.rehydration?.rehydrateTouches}，保留 ${accept.rehydration?.keptShikiNodes}/${accept.rehydration?.shikiNodes} 节点`,
  );
  check(
    "未变化块内的 YdCodeBlock 实例保留",
    accept.codeBlock && accept.codeBlock.keptIdentity === accept.codeBlock.before,
    `${accept.codeBlock?.keptIdentity}/${accept.codeBlock?.before}`,
  );

  console.log(`\n${failures === 0 ? "✅" : "❌"} ${failures} 项失败`);
} finally {
  close();
  server.close();
}

process.exit(failures === 0 ? 0 : 1);
