import { describe, it, expect } from "vite-plus/test";
import {
  fixBrokenMarkdown,
  createStreamingMarkdownProcessor,
} from "../src/utils/streaming-markdown";
import { escapeHtml } from "../src/utils/escape-html";

describe("fixBrokenMarkdown", () => {
  it("不修改已闭合的代码块", () => {
    const input = "```js\nconst a = 1;\n```";
    expect(fixBrokenMarkdown(input)).toBe(input);
  });

  it("补齐未闭合的代码块", () => {
    const input = "```js\nconst a = 1;";
    expect(fixBrokenMarkdown(input)).toBe(`${input}\n\`\`\``);
  });

  it("补齐未闭合的行内代码", () => {
    const input = "this is `inline";
    expect(fixBrokenMarkdown(input)).toBe(`${input}\``);
  });

  it("补齐未闭合的链接", () => {
    const input = "click [here";
    expect(fixBrokenMarkdown(input)).toBe(`${input}]( )`);
  });

  it("不修改已闭合的链接", () => {
    const input = "click [here](https://example.com)";
    expect(fixBrokenMarkdown(input)).toBe(input);
  });

  it("清理未完结的引用行", () => {
    const input = "line1\n>";
    expect(fixBrokenMarkdown(input)).toBe("line1\n");
  });

  it("保留以换行结尾的引用", () => {
    const input = "line1\n>\n";
    expect(fixBrokenMarkdown(input)).toBe(input);
  });

  it("空字符串原样返回", () => {
    expect(fixBrokenMarkdown("")).toBe("");
  });
});

describe("fixBrokenMarkdown 增量处理等价性", () => {
  it("增量分块拼接结果与单次全量调用结果完全一致 — 简单代码块", () => {
    const tokens = ["```", "js\n", "const ", "a = ", "1;", "\n```"];
    const full = tokens.join("");

    const processor = createStreamingMarkdownProcessor();
    let accumulated = "";
    let incremental = "";
    for (const token of tokens) {
      accumulated += token;
      incremental = processor(accumulated);
    }

    expect(incremental).toBe(fixBrokenMarkdown(full));
  });

  it("增量分块拼接结果与单次全量调用结果完全一致 — 未闭合代码块", () => {
    const tokens = ["```", "js\n", "con", "st a = 1"];
    const full = tokens.join("");

    const processor = createStreamingMarkdownProcessor();
    let accumulated = "";
    let incremental = "";
    for (const token of tokens) {
      accumulated += token;
      incremental = processor(accumulated);
    }

    expect(incremental).toBe(fixBrokenMarkdown(full));
  });

  it("增量分块拼接结果与单次全量调用结果完全一致 — 边界 token 跨 chunk", () => {
    // ``` 跨 chunk 边界：第一个 chunk 末尾是 `，第二个 chunk 开头是 ``
    const tokens = ["`hello` ``", "js\ncode"];
    const full = tokens.join("");

    const processor = createStreamingMarkdownProcessor();
    let accumulated = "";
    let incremental = "";
    for (const token of tokens) {
      accumulated += token;
      incremental = processor(accumulated);
    }

    expect(incremental).toBe(fixBrokenMarkdown(full));
  });

  it("增量分块拼接结果与单次全量调用结果完全一致 — 未闭合链接]( 跨 chunk", () => {
    const tokens = ["click [", "here", "(https://ex"];
    const full = tokens.join("");

    const processor = createStreamingMarkdownProcessor();
    let accumulated = "";
    let incremental = "";
    for (const token of tokens) {
      accumulated += token;
      incremental = processor(accumulated);
    }

    expect(incremental).toBe(fixBrokenMarkdown(full));
  });

  it("增量分块拼接结果与单次全量调用结果完全一致 — 行内反引号跨 chunk", () => {
    const tokens = ["this is `", "in", "line code"];
    const full = tokens.join("");

    const processor = createStreamingMarkdownProcessor();
    let accumulated = "";
    let incremental = "";
    for (const token of tokens) {
      accumulated += token;
      incremental = processor(accumulated);
    }

    expect(incremental).toBe(fixBrokenMarkdown(full));
  });

  it("增量分块拼接结果与单次全量调用结果完全一致 — 混合多种结构", () => {
    const tokens = [
      "# ",
      "Title\n\n",
      "This is `inl",
      "ine` code.\n\n",
      "```js\n",
      "const fn = () => {\n",
      "  console.log(`hello w",
      "orld`);\n",
      "};\n",
    ];
    const full = tokens.join("");

    const processor = createStreamingMarkdownProcessor();
    let accumulated = "";
    let incremental = "";
    for (const token of tokens) {
      accumulated += token;
      incremental = processor(accumulated);
    }

    expect(incremental).toBe(fixBrokenMarkdown(full));
  });
});

describe("escapeHtml", () => {
  it("转义 HTML 特殊字符", () => {
    expect(escapeHtml('<script>alert("x")</script>')).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
    );
  });

  it("普通文本原样返回", () => {
    expect(escapeHtml("hello world")).toBe("hello world");
  });

  it("单引号与 & 均转义", () => {
    expect(escapeHtml("a'b & c")).toBe("a&#39;b &amp; c");
  });
});
