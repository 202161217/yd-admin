#!/usr/bin/env node
/**
 * Interactive-role guard —— `role="button"` / `role="link"` 的元素必须是**真的**能按的。
 *
 * 存在理由（真实缺陷，2026-11-23 第一百零二轮）：
 * `<span role="button" @click>` 是给辅助技术的承诺。若同时缺 `tabindex`（Tab 无法聚焦）
 * 或缺 `keydown`（回车/空格无效），承诺就不兑现 —— 屏幕阅读器念「按钮」，
 * 用户按下去什么也不会发生。实测 5 处：
 *
 * | 组件                                   | 缺什么                         |
 * | -------------------------------------- | ------------------------------ |
 * | `input.vue` / `color-picker.vue` / `tree-select.vue` 的 clear 按钮 | tabindex + keydown |
 * | `input-tag.vue` 的 clear（裸 YdIcon）  | role + tabindex + aria-label   |
 * | `date-picker.vue` 的年月切换标题       | keydown（可聚焦但回车无效）    |
 *
 * 为什么其余门禁全瞎：`role` / `tabindex` / `@keydown` 都是**合法属性**，
 * `vue-tsc` 只保证类型正确；`check-prop-drift` 只比属性**名**；
 * `test-quality` 只看测试；31 个守卫里没有一条读 `role`。
 *
 * 判据（零容忍、无基线）：
 *   只看**原生小写标签**上的 `role="button"` / `role="link"`（这两个角色的语义
 *   就是「可点击按钮/链接」，与键盘可达性是强绑定）。组件（YdXxx）自带语义，
 *   不参与判定。`role="option"` / `role="tab"` / `role="menuitem"` **不在范围内**
 *   —— 它们遵循 roving tabindex / aria-activedescendant 模式，焦点管理在容器上，
 *   逐项要求 tabindex 会产生大量误报。
 *
 * 三个自动豁免：
 *   1. 原生 `<button>` / `<a href>` 上加 `role="button"` —— 浏览器已给键盘语义，
 *      显式 role 只是冗余声明（`button.vue` 就是这种）。
 *   2. `aria-hidden="true"` 的装饰性元素 —— 对辅助技术不存在，也就无所谓可达性。
 *   3. 祖先统一处理键盘（容器 `@keydown` + 子项 `@click`）—— 静态不可判定，
 *      遇到时**计数上报**而不是静默跳过。
 *
 * 用法：`node scripts/check-interactive-roles.js` / `--src-dir=<dir>`（在 `pnpm guard` 链里）
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
// `--src-dir=<dir>` 供写入型用例在隔离目录里跑：探针若写进真实 `src/components`，
// 会与同时枚举该目录的其余守卫（check-registration / check-prop-drift …）互相踩，
// 中断时还会永久留在被跟踪文件里（2026-11-25 实测同类事故）。
const srcArg = process.argv.find((a) => a.startsWith("--src-dir="));
const SRC = srcArg ? resolve(srcArg.slice("--src-dir=".length)) : join(root, "src", "components");

const ROLES = new Set(["button", "link"]);
const NATIVE_INTERACTIVE = new Set(["button", "a"]);

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith(".vue")) out.push(p);
  }
  return out;
}

/** 逐个产出开标签（跨行合并，跳过注释/闭合/插值） */
function* openingTags(text) {
  let i = 0;
  while (i < text.length) {
    if (text[i] !== "<") {
      i++;
      continue;
    }
    if (text.startsWith("<!--", i)) {
      const e = text.indexOf("-->", i);
      i = e === -1 ? text.length : e + 3;
      continue;
    }
    if (text[i + 1] === "/" || text[i + 1] === "!") {
      const e = text.indexOf(">", i);
      i = e === -1 ? text.length : e + 1;
      continue;
    }
    let j = i + 1;
    let quote = null;
    while (j < text.length) {
      const c = text[j];
      if (quote) {
        if (c === quote) quote = null;
      } else if (c === '"' || c === "'") quote = c;
      else if (c === ">") break;
      j++;
    }
    if (j >= text.length) break;
    const tag = text.slice(i + 1, j);
    const nm = tag.match(/^([A-Za-z][\w.-]*)/);
    if (nm) {
      yield {
        tag: nm[1],
        attrs: tag.slice(nm[0].length),
        line: text.slice(0, i).split("\n").length,
      };
    }
    i = j + 1;
  }
}

const problems = [];
const deferred = [];
let scanned = 0;

for (const file of walk(SRC)) {
  // 目录枚举与读取之间存在窗口：守卫测试会往 src/ 写临时探针组件再删掉，
  // 并发运行时（`maxWorkers: 3`）可能正好在这个窗口里被清走。
  let text;
  try {
    text = readFileSync(file, "utf-8");
  } catch {
    continue;
  }
  const rel = relative(root, file).replace(/\\/g, "/");
  const tm = text.match(/<template>([\s\S]*?)<\/template>/);
  if (!tm) continue;
  const template = tm[1];
  const script = (text.match(/<script[^>]*>([\s\S]*?)<\/script>/) || ["", ""])[1];
  // 容器是否在文件内统一处理键盘（用于区分「真的没有」与「由祖先代劳」）
  const fileHandlesKeys = /keydown|keyup|onKeydown|handleKey|KeyboardEvent|event\.key/.test(
    template + script,
  );

  for (const t of openingTags(template)) {
    // 只看原生小写标签
    if (!/^[a-z][a-z0-9-]*$/.test(t.tag)) continue;
    const roleM = t.attrs.match(/(?::)?role\s*=\s*"([^"]*)"/);
    if (!roleM || !ROLES.has(roleM[1])) continue;
    scanned++;

    // 豁免 1：原生可交互元素
    if (NATIVE_INTERACTIVE.has(t.tag)) continue;
    // 豁免 2：装饰性元素
    if (/(?:^|\s)aria-hidden\s*=\s*"true"/.test(t.attrs)) continue;

    const hasTabindex = /(?:^|\s)(?::)?tabindex\s*=/.test(t.attrs);
    const hasKey =
      /(?:^|\s)(?:@keydown|v-on:keydown|@keyup|v-on:keyup|@keypress)(?:\.\w+)*(?![\w-])\s*=/.test(
        t.attrs,
      );

    if (hasTabindex && hasKey) continue;

    const missing = [!hasTabindex && "tabindex", !hasKey && "keydown"].filter(Boolean).join(" / ");
    const entry = { rel, line: t.line, tag: t.tag, missing, fileHandlesKeys };
    if (!hasTabindex) problems.push(entry);
    else deferred.push(entry);
  }
}

function report(list, title) {
  if (!list.length) return;
  console.error(`\n${title}`);
  for (const p of list) {
    console.error(`  ${p.rel}:${p.line}  <${p.tag}>  缺 ${p.missing}`);
    if (p.fileHandlesKeys) {
      console.error(
        "    （文件内有键盘处理逻辑 —— 若确实由容器统一处理，请给元素补 role 说明或改用原生 button）",
      );
    }
  }
}

if (problems.length === 0 && deferred.length === 0) {
  console.log(
    `✅ Interactive-role guard passed（${scanned} 个 role=button/link 元素，键盘均可达）`,
  );
  process.exit(0);
}

console.error(`❌ Interactive-role guard failed：`);
report(problems, "【错误】无 tabindex —— 键盘完全无法聚焦：");
report(deferred, "【错误】有 tabindex 但无 keydown —— 可聚焦、回车/空格无效：");
console.error(
  '\n修法：`<span role="button" tabindex="0" @click="fn" @keydown.enter.prevent="fn" @keydown.space.prevent="fn">`',
);
process.exit(1);
