/**
 * 顶层块增量切分器单测（R6.1）：边界规则 + 增量/全量等价 + 尾块闭合判定。
 */
import { describe, expect, test } from "vite-plus/test";
import { createStreamingBlockSplitter } from "../src/utils/streaming-block-split";

function splitAll(md: string) {
  const split = createStreamingBlockSplitter();
  return split(md);
}

function blocksOf(md: string): string[] {
  const { starts } = splitAll(md);
  return starts.map((s, i) => md.slice(s, starts[i + 1] ?? md.length));
}

describe("createStreamingBlockSplitter 块边界", () => {
  test("空文档无块", () => {
    expect(splitAll("").starts).toEqual([]);
    expect(splitAll("\n\n").starts).toEqual([]);
  });

  test("空行分隔的段落各成一块", () => {
    const md = "para one\n\npara two\n\npara three\n";
    expect(blocksOf(md)).toEqual(["para one\n\n", "para two\n\n", "para three\n"]);
  });

  test("setext 风险行（---）不误切：与段落同块", () => {
    const md = "Title\n---\n";
    expect(blocksOf(md)).toEqual(["Title\n---\n"]);
  });

  test("ATX 标题无空行也打断段落", () => {
    const md = "para\n# head\n";
    expect(blocksOf(md)).toEqual(["para\n", "# head\n"]);
  });

  test("紧凑列表为单块；loose 列表跨空行合并", () => {
    expect(blocksOf("- a\n- b\n")).toEqual(["- a\n- b\n"]);
    expect(blocksOf("- a\n\n- b\n")).toEqual(["- a\n\n- b\n"]);
  });

  test("列表后顶格空行+普通段落开新块；缩进内容留在列表块", () => {
    expect(blocksOf("- a\n\nplain after\n")).toEqual(["- a\n\n", "plain after\n"]);
    expect(blocksOf("- a\n\n  indent\n")).toEqual(["- a\n\n  indent\n"]);
  });

  test("多段引用合并为单一 blockquote 块", () => {
    expect(blocksOf("> one\n\n> two\n")).toEqual(["> one\n\n> two\n"]);
  });

  test("围栏内部空行/伪标题不切块，闭合后新行开新块", () => {
    const md = "```\n# not heading\n\nstill code\n```\nafter\n";
    expect(blocksOf(md)).toEqual(["```\n# not heading\n\nstill code\n```\n", "after\n"]);
  });

  test("未闭合围栏吞并后续内容为单个尾块", () => {
    const md = "intro\n\n```js\nconst a=1\n";
    expect(blocksOf(md)).toEqual(["intro\n\n", "```js\nconst a=1\n"]);
  });

  test("围栏 ~~~ 与 ``` 不互相闭合", () => {
    const md = "```\n~~~\n```";
    const { starts } = splitAll(md + "\n");
    expect(starts).toEqual([0]);
  });
});

describe("createStreamingBlockSplitter 增量语义", () => {
  const corpus = [
    "# H\n\npara one\n\npara two\n\n- a\n- b\n\n  cont\n\n> quote\n\n```js\nx\n```\n\ntail\n",
    "para\n# head\nplain\n\n- x\n\n- y\n\n> q1\n\n> q2\n",
    "```py\n\n\n# c\n```\n\nafter\n",
  ];

  test("逐字符喂入与整体喂入的块起点一致", () => {
    for (const md of corpus) {
      const inc = createStreamingBlockSplitter();
      let last = { starts: [] as number[], tailClosed: false };
      for (let i = 1; i <= md.length; i++) last = inc(md.slice(0, i));
      expect(last.starts).toEqual(splitAll(md).starts);
    }
  });

  test("块起点序列单调不减且无重复", () => {
    const inc = createStreamingBlockSplitter();
    const md = corpus[0];
    let prev: number[] = [];
    for (let i = 1; i <= md.length; i++) {
      const { starts } = inc(md.slice(0, i));
      expect(starts.length).toBeGreaterThanOrEqual(prev.length);
      expect(starts.slice(0, prev.length)).toEqual(prev);
      prev = starts;
    }
  });

  test("未完成最后一行不过早提交起点，行结束才提交", () => {
    const inc = createStreamingBlockSplitter();
    // 半行 "```" 不参与判定：起点必须等该行以 \n 收尾
    expect(inc("para\n\n```").starts).toEqual([0]);
    expect(inc("para\n\n```\n").starts).toEqual([0, 6]);
    // 相同文本重复调用幂等，不重复提交
    expect(inc("para\n\n```\n").starts).toEqual([0, 6]);
  });

  test("文本变短视为换流并重置", () => {
    const inc = createStreamingBlockSplitter();
    inc("long enough document\n\nsecond block\n");
    const fresh = inc("new\n");
    expect(fresh.starts).toEqual([0]);
  });
});

describe("createStreamingBlockSplitter tailClosed", () => {
  test("段落以空行收尾 → 已闭合", () => {
    expect(splitAll("para\n\n").tailClosed).toBe(true);
  });
  test("段落以单换行收尾 → 未闭合（可能续行）", () => {
    expect(splitAll("para\n").tailClosed).toBe(false);
  });
  test("列表/引用空行后仍可能延续 → 未闭合", () => {
    expect(splitAll("- a\n\n").tailClosed).toBe(false);
    expect(splitAll("> q\n\n").tailClosed).toBe(false);
  });
  test("未闭合围栏 → 未闭合", () => {
    expect(splitAll("```\ncode\n").tailClosed).toBe(false);
  });
  test("叶子块（ATX 标题 / 已闭合围栏）以换行收尾即闭合", () => {
    expect(splitAll("para\n# head\n").tailClosed).toBe(true);
    expect(splitAll("```\nx\n```\n").tailClosed).toBe(true);
  });
});
