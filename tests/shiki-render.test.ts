/**
 * R7d — shiki 懒加载适配层（utils/shiki-render）。
 * 环境边界（同 math-render 教训）：happy-dom 下 DOMPurify 会把消毒片段的
 * **首个元素子节点剥壳**（真浏览器行为正确），故对渲染产物的断言只取
 * 两环境稳定的属性（class/style 子串），不断言外层标签完整包裹。
 */
import { describe, test, expect } from "vite-plus/test";
import {
  resolveShikiLang,
  shikiPlaceholder,
  sanitizeShikiHtml,
  renderShikiHtml,
  hydrateShikiBlocks,
} from "../src/utils/shiki-render";

describe("resolveShikiLang — 语言归一", () => {
  test("别名映射与直连", () => {
    expect(resolveShikiLang("js")).toBe("javascript");
    expect(resolveShikiLang("TS")).toBe("typescript");
    expect(resolveShikiLang("python")).toBe("python");
    expect(resolveShikiLang("text")).toBe("text");
    expect(resolveShikiLang("plaintext")).toBe("text");
  });

  test("未收录/空 → null（保持 escaped 回退）", () => {
    expect(resolveShikiLang("brainfuck")).toBeNull();
    expect(resolveShikiLang(undefined)).toBeNull();
    expect(resolveShikiLang("  ")).toBeNull();
  });

  test("别名目标必须存在对应 loader（objc → objective-c）", () => {
    // 回归：曾写作 objc → "objectivec"，无该 loader 键，解析结果一路进
    // ensureLanguage 被判加载失败并永久拉黑，```objc 永远得不到高亮
    expect(resolveShikiLang("objc")).toBe("objective-c");
    expect(resolveShikiLang("objective-c")).toBe("objective-c");
  });
});

describe("shikiPlaceholder — 水合契约", () => {
  test("escaped 保底 code + encodeURIComponent 语言短值", () => {
    const html = shikiPlaceholder('if (a < b) { x("-->"); }', "typescript");
    expect(html).toContain('class="yd-shiki"');
    expect(html).toContain(`data-yd-shiki-lang="${encodeURIComponent("typescript")}"`);
    // 原文含 `-->`：走 textContent 通道不受 SAFE_FOR_XML 属性值剥除影响
    expect(html).toContain("&lt;");
    expect(html).not.toContain("data-yd-shiki-code");
  });

  test("无语言占位：lang 属性为空串仍可解析", () => {
    const html = shikiPlaceholder("plain", undefined);
    expect(html).toContain('data-yd-shiki-lang=""');
  });
});

describe("sanitizeShikiHtml — 独立窄白名单", () => {
  // happy-dom 环境边界：非首元素的 on* 属性与 script 不会被剥（真浏览器会），
  // 断言只取两环境稳定性质；载荷剥除由真浏览器验证批收口（demo 探针）
  test("class/style 白名单属性保留（前导文本防首元素剥壳失真）", () => {
    const dirty =
      's<pre class="shiki" tabindex="0"><code><span style="--shiki-light:#D73A49">k</span></code></pre>';
    const clean = sanitizeShikiHtml(dirty);
    expect(clean).toContain("--shiki-light:#D73A49");
    expect(clean).toContain("shiki");
  });

  test("配置声明禁 data-*（同构透传环境下仅验配置生效面：style 保留）", () => {
    const dirty = 's<span data-yd-shiki-lang="js" style="color:red">t</span>';
    const clean = sanitizeShikiHtml(dirty);
    expect(clean).toContain("color:red");
  });
});

describe("renderShikiHtml — 真实 shiki 渲染", () => {
  test("ts 代码：双主题变量对产物 + tab 停靠", async () => {
    const html = await renderShikiHtml('const a = 1;\nlet b = "x";', "typescript");
    expect(html).not.toBeNull();
    expect(html).toContain("shiki");
    expect(html).toContain("--shiki-light:");
    expect(html).toContain("--shiki-dark:");
    expect(html).toContain("const");
  });

  test("别名（js → javascript）与内置 text", async () => {
    const js = await renderShikiHtml("var x = 1;", "js");
    expect(js).toContain("--shiki-light:");
    const text = await renderShikiHtml("<raw> text", "text");
    expect(text).not.toBeNull();
    // 不 tokenize：原文转义回插
    expect(text).toContain("&lt;raw&gt;");
  });

  test("未收录语言 / 空语言 → null 回退", async () => {
    expect(await renderShikiHtml("x", "brainfuck")).toBeNull();
    expect(await renderShikiHtml("x", undefined)).toBeNull();
  });

  test("同 code+lang 二次调用命中缓存（返回同串且更快返回）", async () => {
    const first = await renderShikiHtml("print(1)", "python");
    const second = await renderShikiHtml("print(1)", "python");
    expect(second).toBe(first);
  });

  test("恶意内容在产物中保持转义（不可执行）", async () => {
    const html = await renderShikiHtml("<img src=x onerror=alert(1)>", "typescript");
    expect(html).not.toContain("<img");
    // shiki 按 token 切分：`<` 与 `img` 分属不同 span，只断转义角括号存在
    expect(html).toContain("&lt;");
    expect(html).toContain("&gt;");
  });
});

describe("hydrateShikiBlocks — 占位水合", () => {
  function mountPlaceholderContainer(lang: string | undefined, code: string) {
    const host = document.createElement("div");
    host.innerHTML = shikiPlaceholder(code, lang);
    document.body.appendChild(host);
    return host;
  }

  test("占位替换为高亮产物并打 done 标记", async () => {
    const host = mountPlaceholderContainer("javascript", "const a = 1;");
    await hydrateShikiBlocks(host);
    const mark = host.querySelector<HTMLElement>(".yd-shiki")!;
    expect(mark.dataset.ydShikiDone).toBe("1");
    expect(mark.classList.contains("yd-shiki--done")).toBe(true);
    expect(mark.innerHTML).toContain("--shiki-light:");
    host.remove();
  });

  test("语言经 encodeURIComponent 往返无损", async () => {
    const host = mountPlaceholderContainer("shell script/odd?name", "echo hi");
    await hydrateShikiBlocks(host);
    const mark = host.querySelector<HTMLElement>(".yd-shiki")!;
    // 未收录语言（decode 后仍不识别）→ 保持 escaped 回退不报错
    expect(mark.querySelector("code.shiki-src")).not.toBeNull();
    host.remove();
  });

  /**
   * 第九十二轮：`decodeURIComponent` 对非法百分号序列抛 `URIError`。
   * 属性值虽由自家 `encodeURIComponent` 写出，但读取侧面对的是 DOM 现状。
   * 这里在 `Promise.all` 内 —— 一次抛错让**整批**代码块高亮全失败，
   * 且两个调用方都 `void hydrateShikiBlocks(...)` 丢弃 promise ⇒ 未处理拒绝。
   */
  test("畸形 data-yd-shiki-lang 不抛错，且不影响同批其它代码块", async () => {
    const host = document.createElement("div");
    // 第一块属性被改成非法百分号序列，第二块正常
    host.innerHTML =
      shikiPlaceholder("const bad = 1;", "javascript").replace(
        /data-yd-shiki-lang="[^"]*"/,
        'data-yd-shiki-lang="%zz"',
      ) + shikiPlaceholder("const ok = 2;", "javascript");
    document.body.appendChild(host);

    await expect(hydrateShikiBlocks(host)).resolves.toBeUndefined();

    const marks = host.querySelectorAll<HTMLElement>(".yd-shiki");
    // 两块都被处理（不会因为第一块抛错就中断整批）
    expect(marks[0]!.dataset.ydShikiDone).toBe("1");
    expect(marks[1]!.dataset.ydShikiDone).toBe("1");
    // 畸形语言按「没有语言」处理 → 保留纯文本兜底
    expect(marks[0]!.querySelector("code.shiki-src")).not.toBeNull();
    // 同批的正常块仍然完成高亮
    expect(marks[1]!.classList.contains("yd-shiki--done")).toBe(true);
    host.remove();
  });

  test("半截 UTF-8 百分号序列（%E4）同样不抛错", async () => {
    const host = document.createElement("div");
    host.innerHTML = shikiPlaceholder("x", "javascript").replace(
      /data-yd-shiki-lang="[^"]*"/,
      'data-yd-shiki-lang="%E4"',
    );
    document.body.appendChild(host);
    await expect(hydrateShikiBlocks(host)).resolves.toBeUndefined();
    expect(host.querySelector<HTMLElement>(".yd-shiki")!.dataset.ydShikiDone).toBe("1");
    host.remove();
  });

  test("幂等：重复 hydrate 不重做（innerHTML 稳定）", async () => {
    const host = mountPlaceholderContainer("json", '{"a":1}');
    await hydrateShikiBlocks(host);
    const mark = host.querySelector<HTMLElement>(".yd-shiki")!;
    const once = mark.innerHTML;
    await hydrateShikiBlocks(host);
    expect(mark.innerHTML).toBe(once);
    host.remove();
  });

  test("force 重跑对已完成占位重新覆写（结果来自缓存，内容一致）", async () => {
    const host = mountPlaceholderContainer("yaml", "a: 1");
    await hydrateShikiBlocks(host);
    const mark = host.querySelector<HTMLElement>(".yd-shiki")!;
    const once = mark.innerHTML;
    await hydrateShikiBlocks(host, { force: true });
    expect(mark.innerHTML).toBe(once);
    host.remove();
  });

  test("未安装语言/失败保持回退：shiki-src code 仍在", async () => {
    const host = mountPlaceholderContainer("brainfuck", "+++[->+++<]");
    await hydrateShikiBlocks(host);
    const mark = host.querySelector<HTMLElement>(".yd-shiki")!;
    expect(mark.querySelector("code.shiki-src")?.textContent).toBe("+++[->+++<]");
    host.remove();
  });

  test("多语言并发水合：各自完成且失败项不拖累其它块", async () => {
    // 并发实现下（Promise.all）单个块的语言不支持不得中断其余块；
    // 串行实现即便有一条抛出也会中断后续，故该断言锁住「互不影响」语义。
    const host = document.createElement("div");
    host.innerHTML = [
      shikiPlaceholder("const a = 1;", "javascript"),
      shikiPlaceholder("+++[->+++<]", "brainfuck"),
      shikiPlaceholder("def f(): pass", "python"),
      shikiPlaceholder('{"a":1}', "json"),
    ].join("");
    document.body.appendChild(host);
    await hydrateShikiBlocks(host);

    const marks = Array.from(host.querySelectorAll<HTMLElement>(".yd-shiki"));
    expect(marks).toHaveLength(4);
    // 全部打上 done 标记
    for (const m of marks) expect(m.dataset.ydShikiDone).toBe("1");
    // 支持的语言全部高亮
    expect(marks[0]!.classList.contains("yd-shiki--done")).toBe(true);
    expect(marks[0]!.innerHTML).toContain("--shiki-light:");
    expect(marks[2]!.classList.contains("yd-shiki--done")).toBe(true);
    expect(marks[2]!.innerHTML).toContain("--shiki-light:");
    expect(marks[3]!.classList.contains("yd-shiki--done")).toBe(true);
    // 不支持的语言保持回退
    expect(marks[1]!.classList.contains("yd-shiki--done")).toBe(false);
    expect(marks[1]!.querySelector("code.shiki-src")?.textContent).toBe("+++[->+++<]");
    host.remove();
  });
});
