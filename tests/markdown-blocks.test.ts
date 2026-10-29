/**
 * markdown 块切分与逐块渲染单测（P1）。
 *
 * ⚠️ **等价性无法在这里断言**：happy-dom 的 DOMPurify 会剥掉块级标签
 * （`<p>` / `<h1>` / `<ul>` / `<table>` 全丢，已独立复现：
 * `DOMPurify.sanitize("<h1>x</h1>", {ALLOWED_TAGS:["h1"]})` 返回 `"x"`），
 * 因此「逐块消毒拼接 === 整篇消毒」只能在真机验证
 * （`scripts/browser-verify-markdown-blocks.mjs`）。
 *
 * 这里断言的是**结构与语义**：分组边界、def 前置、key 唯一性、LRU 行为、
 * 缓存命中不重新 parse、块数护栏。文本层面对齐（拼接后的纯文本 === 整篇纯文本）。
 */
import { beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { Marked } from "marked";
import {
  buildMarkdownBlocks,
  createMarkdownBlockCache,
  extractHeadings,
  type MarkdownBlockCache,
} from "../src/utils/markdown-blocks";
import { createMathMarkedExtensions } from "../src/utils/math-render";

function makeMarked(withMath = false): Marked {
  const m = new Marked({ gfm: true, breaks: true });
  if (withMath) m.use({ extensions: createMathMarkedExtensions() });
  return m;
}

/** 把块 HTML 的标签剥掉，只留文本（happy-dom 消毒不保留块级标签，只能比文本） */
function textOf(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, "")
    .trim();
}

let marked: Marked;
let cache: MarkdownBlockCache;

beforeEach(() => {
  marked = makeMarked();
  cache = createMarkdownBlockCache();
});

const build = (src: string, mode = "p") => buildMarkdownBlocks(marked, src, cache, { mode });

describe("buildMarkdownBlocks — 分组边界", () => {
  test("空文档返回空数组", () => {
    expect(build("")).toEqual([]);
  });

  test("空行分隔的段落各成一块", () => {
    const blocks = build("one\n\ntwo\n\nthree\n");
    expect(blocks.length).toBe(3);
  });

  test("紧凑列表是单块（不按行拆）", () => {
    const blocks = build("- a\n- b\n- c\n");
    expect(blocks.length).toBe(1);
  });

  test("标题是独立块", () => {
    const blocks = build("# H1\n\npara\n\n## H2\n\npara2\n");
    expect(blocks.length).toBe(4);
  });

  test("围栏代码块是单块（内部空行不切）", () => {
    const blocks = build("```js\na\n\nb\n\nc\n```\n");
    expect(blocks.length).toBe(1);
  });

  test("表格是单块", () => {
    const blocks = build("| a | b |\n| - | - |\n| 1 | 2 |\n\nafter\n");
    expect(blocks.length).toBe(2);
  });

  test("html 块跨空行合并成一组（<div> … </div> 不被切开）", () => {
    // 这是「逐 token 消毒不等价」的核心用例：拆开会让 inside 逃出 div
    const blocks = build("<div>\n\ninside\n\n</div>\n\nafter\n");
    expect(blocks.length).toBe(2);
    // 第一块必须同时含开闭标签（happy-dom 剥标签，只能看文本里是否含 inside）
    expect(textOf(blocks[0]!.html)).toContain("inside");
    expect(textOf(blocks[1]!.html)).toContain("after");
  });

  test("<pre> 块跨空行合并", () => {
    const blocks = build("<pre>\n\na\n\n</pre>\n\nafter\n");
    expect(blocks.length).toBe(2);
    expect(textOf(blocks[0]!.html)).toContain("a");
  });

  test("嵌套 html 块按平衡归组，不提前断开", () => {
    const blocks = build("<div>\n\n<div>\n\nx\n\n</div>\n\ny\n\n</div>\n\nz\n");
    expect(blocks.length).toBe(2);
    expect(textOf(blocks[0]!.html)).toContain("x");
    expect(textOf(blocks[0]!.html)).toContain("y");
    expect(textOf(blocks[1]!.html)).toContain("z");
  });

  test("孤立的闭合标签不让分组失衡（不会吞掉后续全部内容）", () => {
    const blocks = build("para\n\n</div>\n\npara2\n");
    // 孤立闭合标签 → 平衡为负 → 立刻归组；para2 必须独立成块
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    expect(textOf(blocks.at(-1)!.html)).toContain("para2");
  });

  test("自闭合标签与空元素不影响平衡", () => {
    const blocks = build('<img src="/a.png">\n\n<br>\n\npara\n');
    expect(blocks.length).toBeGreaterThanOrEqual(2);
  });
});

describe("buildMarkdownBlocks — ref 定义前置", () => {
  test("定义在后、引用在前：引用能解析（def 对所有块可见）", () => {
    const blocks = build("见 [foo] 引用。\n\n[foo]: https://example.com\n");
    const joined = blocks.map((b) => b.html).join("");
    // def 渲染为空串，不能出现可见的 "[foo]:"
    expect(joined).not.toContain("[foo]:");
    expect(joined).toContain("https://example.com");
  });

  test("定义在前、引用在后：同样能解析", () => {
    const blocks = build("[foo]: https://example.com\n\n见 [foo] 引用。\n");
    expect(blocks.map((b) => b.html).join("")).toContain("https://example.com");
  });

  test("多个定义 + 标题属性", () => {
    const blocks = build('[a] [b]\n\n[a]: /1\n[b]: /2 "T"\n');
    const joined = blocks.map((b) => b.html).join("");
    expect(joined).toContain("/1");
    expect(joined).toContain("/2");
    expect(joined).not.toContain("[a]:");
  });

  test("无 def 时不额外前置任何东西", () => {
    const withDefs = build("[a]: /1\n\npara\n");
    const withoutDefs = build("para\n");
    // 两个文档的块数应一致（def 不占块）
    expect(withDefs.length).toBe(withoutDefs.length);
  });
});

describe("buildMarkdownBlocks — key 与缓存", () => {
  test("同文重复块产生不同 key（Vue key 不能冲突）", () => {
    const blocks = build("same\n\nsame\n\nsame\n");
    expect(blocks.length).toBe(3);
    const keys = new Set(blocks.map((b) => b.key));
    expect(keys.size).toBe(3);
  });

  test("同文重复块共享缓存内容（html 相同）", () => {
    const blocks = build("same\n\nsame\n");
    expect(blocks[0]!.html).toBe(blocks[1]!.html);
  });

  test("mode 位进缓存键：换 mode 不复用旧产物", () => {
    const plain = build("```ts\nconst a = 1;\n```\n", "plain");
    const highlighted = build("```ts\nconst a = 1;\n```\n", "hl");
    // key 必须不同（mode 位参与），否则关高亮后仍会拿到高亮产物
    expect(plain[0]!.key).not.toBe(highlighted[0]!.key);
  });

  test("第二次调用命中缓存，不重新 parse", () => {
    const spy = vi.spyOn(marked, "parser");
    build("one\n\ntwo\n\nthree\n");
    const firstCount = spy.mock.calls.length;
    expect(firstCount).toBeGreaterThan(0);
    spy.mockClear();
    build("one\n\ntwo\n\nthree\n");
    expect(spy).not.toHaveBeenCalled();
  });

  test("只重新 parse 内容变化的那一块", () => {
    build("one\n\ntwo\n\nthree\n");
    const spy = vi.spyOn(marked, "parser");
    build("one\n\ntwo\n\nthree changed\n");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  test("末尾追加只重算尾部两块（不是全篇）", () => {
    // 为什么是 2 而不是 1：追加空行+新块后，原来最后一块的 raw 尾随换行会被吃掉
    // （`"two\n"` → `"two"`），所以它的缓存键变了、要重算一次。
    // 这是有意的取舍：把尾随换行从键里剥掉能让它命中，但 `<div>x</div>\n` 与
    // `<div>x</div>` 的渲染结果**确实不同**（尾随换行会保留在 html 里），
    // 剥掉就是拿正确性换一次 parse。多算一块是更安全的代价。
    build("one\n\ntwo\n");
    const spy = vi.spyOn(marked, "parser");
    build("one\n\ntwo\n\nthree\n");
    expect(spy.mock.calls.length).toBeLessThanOrEqual(2);
    expect(spy.mock.calls.length).toBeGreaterThanOrEqual(1);
  });

  test("LRU 满员时逐出最久未用项", () => {
    const small = createMarkdownBlockCache();
    // cacheLimit=2：三块文档只能留住最后两块
    buildMarkdownBlocks(marked, "aa\n\nbb\n\ncc\n", small, { mode: "p", cacheLimit: 2 });
    expect(small.size).toBe(2);
    // 键格式 `mode \0 type \0 raw \0 组长度 \0 出现序号`；
    // raw 带不带尾随换行取决于是否是末块，所以按段取而不是字符串包含
    const raws = [...small.keys()].map((k) => k.split("\u0000")[2]?.trim());
    expect(raws).not.toContain("aa");
    expect(raws).toContain("bb");
    expect(raws).toContain("cc");
  });

  test("命中会续期：刚访问过的块不被逐出", () => {
    const small = createMarkdownBlockCache();
    buildMarkdownBlocks(marked, "aa\n\nbb\n", small, { mode: "p", cacheLimit: 2 });
    // 再次访问同一文档 → 两块都被续期到队尾（顺序：aa, bb）
    buildMarkdownBlocks(marked, "aa\n\nbb\n", small, { mode: "p", cacheLimit: 2 });
    // 插入 cc：逐出队首 aa（而不是 bb）
    buildMarkdownBlocks(marked, "aa\n\nbb\n\ncc\n", small, { mode: "p", cacheLimit: 2 });
    const raws = [...small.keys()].map((k) => k.split("\u0000")[2]?.trim());
    expect(raws).not.toContain("aa");
    expect(raws).toContain("bb");
  });
});

describe("buildMarkdownBlocks — 块数护栏", () => {
  test("超过 maxBlocks 返回 null（调用方退回整篇渲染）", () => {
    const many = Array.from({ length: 10 }, (_, i) => `para ${i}`).join("\n\n");
    const blocks = buildMarkdownBlocks(marked, many, cache, { mode: "p", maxBlocks: 5 });
    // null 与 [] 语义不同：[] 是「文档确实没有可见块」，null 是「切不动」
    expect(blocks).toBeNull();
  });

  test("空文档返回 [] 而不是 null（有可见块与切不动要能区分）", () => {
    expect(buildMarkdownBlocks(marked, "", cache, { mode: "p" })).toEqual([]);
    expect(buildMarkdownBlocks(marked, "\n\n\n", cache, { mode: "p" })).toEqual([]);
    // 只有 link 定义 → 没有可见块，也是 []
    expect(buildMarkdownBlocks(marked, "[a]: /1\n", cache, { mode: "p" })).toEqual([]);
  });

  test("恰好等于 maxBlocks 时正常返回", () => {
    const many = Array.from({ length: 5 }, (_, i) => `para ${i}`).join("\n\n");
    const blocks = buildMarkdownBlocks(marked, many, cache, { mode: "p", maxBlocks: 5 });
    expect(blocks?.length).toBe(5);
  });
});

describe("buildMarkdownBlocks — 与整篇解析的文本一致性", () => {
  const corpus: Record<string, string> = {
    "标题+段落": "# T\n\npara **bold**\n",
    列表: "- a\n- b\n",
    任务列表: "- [ ] t\n- [x] d\n",
    表格: "| a | b |\n| - | - |\n| 1 | 2 |\n",
    围栏: "```ts\nconst a = 1;\n```\n",
    引用: "> q\n\n> q2\n",
    缩进码: "    code1\n    code2\n",
    混合: "# T\n\npara\n\n- a\n- b\n\n```\ncode\n```\n\n> q\n\n| a |\n| - |\n| 1 |\n",
    未闭合围栏: "intro\n\n```js\nconst a=1\n",
  };

  for (const [name, doc] of Object.entries(corpus)) {
    test(`${name}：拼接后的纯文本 === 整篇解析的纯文本`, () => {
      const blocks = build(doc);
      const blockText = textOf(blocks.map((b) => b.html).join(""));
      const fullText = textOf(marked.parse(doc) as string);
      expect(blockText).toBe(fullText);
    });
  }

  test("math 扩展下同样成立", () => {
    const m = makeMarked(true);
    const doc = "行内 $x^2$ 公式\n\n$$\ny = mx+b\n$$\n\n尾段\n";
    const blocks = buildMarkdownBlocks(m, doc, createMarkdownBlockCache(), { mode: "p" });
    const blockText = textOf(blocks.map((b) => b.html).join(""));
    const fullText = textOf(m.parse(doc) as string);
    expect(blockText).toBe(fullText);
  });
});

describe("extractHeadings", () => {
  test("提取标题 id / 文本 / 层级", () => {
    const html = '<h1 id="a">Alpha</h1><h2 id="b">Beta</h2>';
    expect(extractHeadings(html)).toEqual([
      { level: 1, id: "a", text: "Alpha" },
      { level: 2, id: "b", text: "Beta" },
    ]);
  });

  test("标题内含行内标签时文本被剥标签", () => {
    const html = '<h2 id="x">A <code>b</code></h2>';
    expect(extractHeadings(html)[0]!.text).toBe("A b");
  });

  test("无标题返回空数组（且不做无谓正则）", () => {
    expect(extractHeadings("<p>no heading</p>")).toEqual([]);
  });

  test("多次调用不残留 lastIndex（正则复用安全）", () => {
    const html = '<h1 id="a">A</h1>';
    expect(extractHeadings(html).length).toBe(1);
    expect(extractHeadings(html).length).toBe(1);
  });
});
