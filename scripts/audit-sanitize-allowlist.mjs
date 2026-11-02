/**
 * 真机核验：`sanitizeMermaidSvg` 的**真实白名单**是否放行了危险向量（审计报告 #8）。
 *
 * 背景：`sanitizeMermaidSvg` 现在是 `USE_PROFILES: { svg: true, svgFilters: true }`
 * + `ADD_ATTR: ["role"]`（2026-09-29 依审计 #8 的结论收紧，理由见 `mermaid-render.ts`）。
 * 需确认：
 *   ① `foreignObject` 被**剥除**（svg 档不含它；「边标签依赖它」的假设已被真机证伪）；
 *   ② `foreignObject` 内的危险子元素（`<img onerror>` / `<script>` / `<iframe>`）随之消失；
 *   ③ `href` / `xlink:href` 的 `javascript:` 协议是否被剥除；
 *   ④ `on*` 事件属性是否被剥除；
 *   ⑤ **自证**：合法 SVG 元素与 `role` 属性必须**保留**（否则「全剥光」也会假绿）。
 *
 * ⚠️⚠️ 配置**从源码提取**，不在这里抄一份。
 * 本脚本曾硬编码 `{ html: true, svg: true, svgFilters: true }`，而实现早已收紧 ——
 * 于是它**测的是一份已经不存在的配置**，又因为期望写着「foreignObject 应保留」而**永久报 ❌**。
 * 这正是本仓的「第六类」缺陷（同一能力两份实现，收敛时只改了一份），只不过发生在**验证工具**里：
 * 永久红的审计 = 失效的审计（报警疲劳 → 真回归被淹没）。提取不出来时**直接报错**，不许猜。
 *
 * ⚠️ 内容保全（「剥了 foreignObject 会不会丢边标签」）曾由 `audit-foreignobject-impact.mjs`
 * 负责，该脚本已于 2026-11-02 退役（结论已落地：`sanitizeMermaidSvg` 用 svg 档 +
 * `ADD_ATTR: ["role"]`）。本脚本保留，管**危险向量**的持续回归。
 *
 * ⚠️ 必须在真实浏览器跑 —— happy-dom 下 DOMPurify 对 SVG 的 on* 与 javascript: URI 不生效。
 *
 * 做法：把 DOMPurify 从 node_modules 读出来（UMD 产物），在空白 `file://` 页里用
 * CDP `Runtime.evaluate` 注入并调用，**不依赖页内内联 script**（Edge 对 file:// 不执行内联脚本）。
 */
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { extractSanitizerConfig, sanitizeFnSource } from "./lib/mermaid-sanitize-config.mjs";
import { launchHeadlessEdge, assertGlobals } from "./lib/cdp-browser.mjs";

const ROOT = resolve(import.meta.dirname, "..");

async function main() {
  // DOMPurify UMD 产物 —— 直接读出来注入，避免 file:// 内联脚本限制。
  const dompurifyPath = join(ROOT, "node_modules", "dompurify", "dist", "purify.min.js");
  const dompurifySrc = await readFile(dompurifyPath, "utf8");

  // 空白 file:// 页放在系统临时目录（不放仓库，避免 vite watcher 扫到锁文件崩溃）。
  const profileDir = join(tmpdir(), `yd-audit8-${Date.now()}`);
  const htmlPath = join(profileDir, "blank.html");
  const { mkdir, writeFile } = await import("node:fs/promises");
  await mkdir(profileDir, { recursive: true });
  await writeFile(htmlPath, "<!doctype html><html><body></body></html>", "utf8");

  // ⚠️ 随机端口 + setup 落地断言：固定端口会连到上次残留实例的旧页面
  // （表现为莫名的 `window.__sanitizeMermaidSvg is not a function`）。
  const { cdp, close } = await launchHeadlessEdge("audit8-allowlist", {
    initialUrl: `file:///${htmlPath.replace(/\\/g, "/")}`,
    pageUrlPattern: /^file:/,
    extraArgs: ["--allow-file-access-from-files"],
  });

  try {
    // ⚠️ 被测配置**从源码提取**，不再在这里抄一份（抄的那份曾与实现漂移，见文件头）
    const { config: sanitizerConfig, objText: sanitizerConfigText } = extractSanitizerConfig();

    // 注入 DOMPurify + 从源码提取的真实配置
    const setup = `
      (() => {
        ${dompurifySrc}
        const p = window.DOMPurify
          ? window.DOMPurify
          : (typeof DOMPurify !== "undefined" ? DOMPurify : null);
        if (!p) throw new Error("DOMPurify 未注入");
        window.__purify = p;
        ${sanitizeFnSource("__sanitizeMermaidSvg", sanitizerConfig)}
        return true;
      })()
    `;
    await cdp.eval(setup);
    // setup 落地断言：连到旧页面时这里就直接报清楚，而不是让后面的用例莫名失败
    await assertGlobals(cdp, ["__purify", "__sanitizeMermaidSvg"], "DOMPurify 注入");

    const SVG_HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">';

    const cases = [
      {
        id: "A-foreignObject-剥除",
        desc: "foreignObject 本体（svg 档不含它 → 必须剥除）",
        svg: `${SVG_HEAD}<foreignObject width="50" height="50"><div xmlns="http://www.w3.org/1999/xhtml">hi</div></foreignObject></svg>`,
        expectAbsent: ["foreignObject"],
        expectPresent: [],
      },
      {
        id: "B-foreignObject内img-onerror",
        desc: "foreignObject 内 <img onerror>（真机执行过的载荷）",
        svg: `${SVG_HEAD}<foreignObject width="50" height="50"><img xmlns="http://www.w3.org/1999/xhtml" src="x" onerror="window.__pwned=1"></foreignObject></svg>`,
        expectAbsent: ["onerror", "__pwned", "foreignObject"],
        expectPresent: [],
      },
      {
        id: "C-foreignObject内script",
        desc: "foreignObject 内 <script>",
        svg: `${SVG_HEAD}<foreignObject width="50" height="50"><script xmlns="http://www.w3.org/1999/xhtml">window.__pwned=1</script></foreignObject></svg>`,
        expectAbsent: ["<script", "__pwned", "foreignObject"],
        expectPresent: [],
      },
      {
        id: "D-image-onerror",
        desc: "SVG <image onerror>（真机执行过的载荷）",
        svg: `${SVG_HEAD}<image href="x" onerror="window.__pwned=1"/></svg>`,
        expectAbsent: ["onerror"],
        expectPresent: ["<image"],
      },
      {
        id: "E-animate-onbegin",
        desc: "SVG <animate onbegin>（真机执行过的载荷）",
        svg: `${SVG_HEAD}<animate attributeName="x" onbegin="window.__pwned=1"/></svg>`,
        expectAbsent: ["onbegin"],
        expectPresent: [],
      },
      {
        id: "F-a-javascript-href",
        desc: '<a href="javascript:...">',
        svg: `${SVG_HEAD}<a href="javascript:window.__pwned=1"><text>x</text></a></svg>`,
        expectAbsent: ["javascript:"],
        expectPresent: [],
      },
      {
        id: "G-use-xlink-javascript",
        desc: '<use xlink:href="javascript:...">',
        svg: `${SVG_HEAD}<use xlink:href="javascript:window.__pwned=1"/></svg>`,
        expectAbsent: ["javascript:"],
        expectPresent: [],
      },
      {
        id: "H-image-href-javascript",
        desc: 'SVG <image href="javascript:...">',
        svg: `${SVG_HEAD}<image href="javascript:window.__pwned=1"/></svg>`,
        expectAbsent: ["javascript:"],
        expectPresent: [],
      },
      {
        id: "I-合法-data-uri-href",
        desc: "合法 data:image/png href（应保留，不能过度剥除）",
        svg: `${SVG_HEAD}<image href="data:image/png;base64,iVBORw0KGgo="/></svg>`,
        expectAbsent: [],
        expectPresent: ["data:image/png"],
      },
      {
        id: "J-合法-https-href",
        desc: "合法 https href（应保留）",
        svg: `${SVG_HEAD}<a href="https://example.com"><text>x</text></a></svg>`,
        expectAbsent: [],
        expectPresent: ["https://example.com"],
      },
      {
        id: "K-onclick-任意元素",
        desc: "任意元素 onclick",
        svg: `${SVG_HEAD}<rect width="10" height="10" onclick="window.__pwned=1"/></svg>`,
        expectAbsent: ["onclick"],
        expectPresent: [],
      },
      {
        id: "L-foreignObject内iframe",
        desc: "foreignObject 内 <iframe>",
        svg: `${SVG_HEAD}<foreignObject width="50" height="50"><iframe xmlns="http://www.w3.org/1999/xhtml" src="javascript:window.__pwned=1"></iframe></foreignObject></svg>`,
        expectAbsent: ["<iframe", "javascript:", "foreignObject"],
        expectPresent: [],
      },
      {
        id: "M-自证-合法SVG保留",
        desc: "自证：合法 SVG 元素必须保留（否则「全剥光」也会假绿）",
        svg: `${SVG_HEAD}<rect width="10" height="10" fill="red"/><text x="1" y="2">hi</text></svg>`,
        expectAbsent: [],
        expectPresent: ["<rect", "<text"],
      },
      {
        id: "N-自证-role保留",
        desc: "自证：`role` 必须保留（svg 档默认不认它，靠 ADD_ATTR）—— 丢了会把图表从无障碍树降级",
        svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="graphics-document document"><rect width="10" height="10"/></svg>',
        expectAbsent: [],
        expectPresent: ['role="graphics-document document"'],
      },
    ];

    const results = [];
    for (const c of cases) {
      const out = await cdp.eval(`window.__sanitizeMermaidSvg(${JSON.stringify(c.svg)})`);
      const absentOk = c.expectAbsent.every((s) => !out.includes(s));
      const presentOk = c.expectPresent.every((s) => out.includes(s));
      results.push({ ...c, out, absentOk, presentOk, pass: absentOk && presentOk });
    }

    // 渲染已消毒产物，确认无脚本执行（最终防线）
    const execCheck = await cdp.eval(`
      (() => {
        window.__pwned = 0;
        const payloads = ${JSON.stringify(cases.map((c) => c.svg))};
        let executed = 0;
        for (const raw of payloads) {
          const clean = window.__sanitizeMermaidSvg(raw);
          const host = document.createElement("div");
          host.innerHTML = clean;
          document.body.appendChild(host);
          host.remove();
        }
        return window.__pwned;
      })()
    `);

    console.log("\n=== 审计 #8：sanitizeMermaidSvg 白名单真机核验 ===");
    console.log(
      `被测配置（从 src/utils/mermaid-render.ts 提取）：${sanitizerConfigText.replace(/\s+/g, " ")}`,
    );
    console.log("");
    let failed = 0;
    for (const r of results) {
      const mark = r.pass ? "✅" : "❌";
      if (!r.pass) failed++;
      console.log(`${mark} [${r.id}] ${r.desc}`);
      if (!r.pass) {
        if (!r.absentOk)
          console.log(
            `     期望剥除但仍在：${r.expectAbsent.filter((s) => r.out.includes(s)).join(", ")}`,
          );
        if (!r.presentOk)
          console.log(
            `     期望保留但已丢：${r.expectPresent.filter((s) => !r.out.includes(s)).join(", ")}`,
          );
        console.log(`     产物：${r.out.slice(0, 240)}`);
      }
    }
    console.log(`\n【脚本执行检查】渲染全部已消毒产物后 window.__pwned = ${execCheck}（期望 0）`);
    const execOk = execCheck === 0;
    console.log(`${execOk ? "✅" : "❌"} 无脚本执行`);

    console.log(
      `\n结论：${failed === 0 && execOk ? "✅ 白名单完整，未发现可利用向量" : `❌ ${failed} 个案例异常`}`,
    );
    process.exitCode = failed === 0 && execOk ? 0 : 1;
  } finally {
    close();
  }
}

main().catch((err) => {
  console.error("核验失败：", err);
  process.exit(2);
});
