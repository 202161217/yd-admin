/**
 * R8 KaTeX — 数学扩展占位输出、tex 提取、真 katex 渲染缓存与产物消毒。
 * katex 以 devDependency 安装（optional peer），本套测试走真实 katex。
 *
 * ℹ️ 历史：happy-dom 的坏 DOMPurify 曾把片段里「第一个元素子节点」整体脱壳
 * （标签与属性丢失、子节点上提），于是 inline 产物只剩 span.katex-html。
 * 该失真已由 `sanitize-html` 兜底层修复（第一百四十二轮：按 DOMPurify 的
 * KEEP_CONTENT 语义上提子节点、只删标签），现在两种环境的产物形状一致。
 */
import { describe, expect, test, vi } from "vite-plus/test";
import { Marked } from "marked";
import {
  createMathMarkedExtensions,
  extractTex,
  hydrateMathMarks,
  renderMathHtmlCached,
  sanitizeKatexHtml,
} from "../src/utils/math-render.js";

function parseWithMath(src: string): string {
  const m = new Marked({ gfm: true, breaks: true });
  m.use({ extensions: createMathMarkedExtensions() });
  return m.parse(src) as string;
}

describe("createMathMarkedExtensions — 定界符解析（占位输出）", () => {
  test("行内 $..$ 输出 .yd-md-math 占位，回退 code 保留定界原文", () => {
    const html = parseWithMath("能量 $E=mc^2$ 守恒");
    expect(html).toContain('<span class="yd-md-math">');
    expect(html).toContain('<code class="yd-md-math-src">$E=mc^2$</code>');
    expect(html).not.toContain("yd-md-math--display");
  });

  test("块级 $$..$$ 与 \\[..\\] 输出 display 占位", () => {
    const block = parseWithMath("$$\n\\frac{a}{b}\n$$");
    expect(block).toContain('<div class="yd-md-math yd-md-math--display">');
    const bracket = parseWithMath("\\[\nx+y\n\\]");
    expect(bracket).toContain("yd-md-math--display");
  });

  test("行内 \\(..\\) 是 inline 模式（非 display）", () => {
    const html = parseWithMath("设 \\(a+b\\) 为和");
    expect(html).toContain('<span class="yd-md-math">');
    expect(html).not.toContain("yd-md-math--display");
  });

  test("货币文本不误伤：`$5 和 $6` 不产占位", () => {
    const html = parseWithMath("cost $5 and $6 total");
    expect(html).not.toContain("yd-md-math");
    expect(html).toContain("$5 and $6");
  });

  test("未闭合定界符（流式半截）不产占位", () => {
    const html = parseWithMath("$$\n\\alpha + \\beta");
    expect(html).not.toContain("yd-md-math");
  });

  test("块级定界符必须在行首，段落中部 `5$$` 不断块", () => {
    const html = parseWithMath("price 5$$ and 6$$ total");
    expect(html).not.toContain("yd-md-math--display");
  });

  test("tex 含 HTML 特殊字符时占位内为转义文本", () => {
    const html = parseWithMath("$a<b \\wedge c>d$");
    expect(html).toContain("&lt;");
    expect(html).not.toContain("<img");
  });
});

describe("extractTex — 水合读回剥除定界符", () => {
  test("四种定界形式都能还原纯 tex", () => {
    expect(extractTex("$x^2$")).toBe("x^2");
    expect(extractTex("$$\nx\n$$")).toBe("x");
    expect(extractTex("\\[\ny\n\\]")).toBe("y");
    expect(extractTex("\\(z\\)")).toBe("z");
  });
  test("无定界原文原样返回（trim）", () => {
    expect(extractTex("  a  ")).toBe("a");
  });
});

describe("renderMathHtmlCached — 真 katex 渲染 + 缓存 + 消毒", () => {
  test("inline 渲染产出 katex span", async () => {
    const html = await renderMathHtmlCached("x^2", false);
    expect(html).toContain("katex");
  });

  test("display 渲染保留 katex-display 外壳与内层 katex 根", async () => {
    const html = await renderMathHtmlCached("\\frac{1}{2}", true);
    expect(html).toContain('class="katex"');
    expect(html).toContain("mfrac");
  });

  test("同 tex 二次调用命中缓存（同串）", async () => {
    const first = await renderMathHtmlCached("a_1 + a_2", false);
    const second = await renderMathHtmlCached("a_1 + a_2", false);
    expect(second).toBe(first);
  });

  test("display 与 inline 同 tex 不互相污染缓存", async () => {
    const inline = await renderMathHtmlCached("c", false);
    const display = await renderMathHtmlCached("c", true);
    expect(inline).not.toBe(display);
    // 两种模式都保留 katex 根（sanitizeKatexHtml 的白名单含 span/class）；
    // 差异只在 display 多一层 katex-display 外壳 —— 与真实浏览器产物一致。
    expect(display).toContain('class="katex"');
    expect(display).toContain("katex-display");
    expect(inline).toContain('class="katex"');
    expect(inline).not.toContain("katex-display");
  });

  test("throwOnError=false：非法宏不抛错，产出错误回退", async () => {
    const html = await renderMathHtmlCached("\\bogusmacro{x}", false);
    expect(typeof html).toBe("string");
    expect(html.length).toBeGreaterThan(0);
  });
});

describe("sanitizeKatexHtml — katex 产物白名单", () => {
  // 前导文本哨兵：防止后续再引入「首个元素被脱壳」类失真时，用例因整段消失而误判
  test("保留 span/class/style（katex 布局依赖内联 style）", () => {
    const html = sanitizeKatexHtml('s<span class="katex" style="height:0.5em;">x</span>');
    expect(html).toContain('class="katex"');
    expect(html).toContain("style=");
  });

  test("script 载荷不残留（svg 通道，同 mermaid 用例形态）", () => {
    // happy-dom 对 HTML 命名空间内的裸 script 不剥（R8 已记录的失真）；
    // svg 子树内的 script 剥离两种环境稳定成立，真浏览器全量剥除见浏览器验证。
    const html = sanitizeKatexHtml(
      '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h1"/>' +
        "<script>alert(2)</script></svg>",
    );
    expect(html).not.toContain("alert(2)");
    expect(html).toContain("path");
  });
});

describe("hydrateMathMarks — DOM 水合", () => {
  test("占位被替换为 katex 渲染结果且带 done 标记不重复水合", async () => {
    const host = document.createElement("div");
    host.innerHTML = '<span class="yd-md-math"><code class="yd-md-math-src">$x^2$</code></span>';
    await hydrateMathMarks(host);
    // 修复后 katex 根保留；katex-html 是更内层的稳定锚点（两处都在才说明水合完整）
    expect(host.querySelector(".katex-html")).toBeTruthy();
    expect(host.querySelector(".yd-md-math-src")).toBeFalsy();
    expect(host.querySelector(".yd-md-math")?.dataset.ydMathDone).toBe("1");
    const hydrated = host.innerHTML;
    await hydrateMathMarks(host);
    expect(host.innerHTML).toBe(hydrated);
  });

  test("display 占位水合保留内层 katex 根", async () => {
    const host = document.createElement("div");
    host.innerHTML =
      '<div class="yd-md-math yd-md-math--display"><code class="yd-md-math-src">$$y$$</code></div>';
    await hydrateMathMarks(host);
    // display 产物双层壳只脱外层，内层 katex 根存活
    expect(host.querySelector(".katex")).toBeTruthy();
  });

  test("空占位保持原样", async () => {
    const host = document.createElement("div");
    host.innerHTML = '<span class="yd-md-math"><code class="yd-md-math-src"></code></span>';
    await hydrateMathMarks(host);
    expect(host.querySelector(".katex-html")).toBeFalsy();
  });
});

describe("loadKatex — 样式导入失败不应拖垮 katex 本体", () => {
  test("CSS 导入 reject 时 renderMathHtmlCached 仍能产出 katex HTML", async () => {
    vi.resetModules();
    // 纯 Node / SSR 下 `import("*.css")` 必然抛 ERR_UNKNOWN_FILE_EXTENSION。
    // 此前它与 katex 本体并列走 Promise.all，导致「katex 可安装但无 CSS」被误判为
    // 「katex 不可用」，公式整块退化为源码文本。
    vi.doMock("katex/dist/katex.min.css", () => {
      throw new Error("ERR_UNKNOWN_FILE_EXTENSION");
    });
    const mod = await import("../src/utils/math-render.js");
    const html = await mod.renderMathHtmlCached("a^2+b^2", false);
    expect(html).toContain("katex");
    vi.doUnmock("katex/dist/katex.min.css");
    vi.resetModules();
  });

  test("katex 本体确实不可用时仍然 reject（对照，防止守卫过宽）", async () => {
    vi.resetModules();
    vi.doMock("katex", () => {
      throw new Error("katex missing");
    });
    const mod = await import("../src/utils/math-render.js");
    await expect(mod.renderMathHtmlCached("x", false)).rejects.toBeDefined();
    vi.doUnmock("katex");
    vi.resetModules();
  });
});
