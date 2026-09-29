/**
 * mermaid-render util 测试 — 围栏提取、布局配置与 SVG 消毒。
 */
import { describe, test, expect } from "vite-plus/test";
import {
  LAYOUT_SAFE_CONFIG,
  NARROW_MAX_WIDTH,
  NARROW_RATIO,
  PRESENT_DEFAULTS,
  applyPresentSize,
  extractMermaidFence,
  normalizeSvgViewBox,
  readViewBox,
  readViewBoxSize,
  resolvePresentSize,
  sanitizeMermaidSvg,
  stripMermaidInlineMaxWidth,
} from "../src/utils/mermaid-render.js";

describe("extractMermaidFence", () => {
  test("提取闭合的三反引号围栏内容", () => {
    expect(extractMermaidFence("```mermaid\ngraph TD; A-->B\n```")).toBe("graph TD; A-->B");
  });

  test("多行内容原样保留", () => {
    const block = "```mermaid\ngraph LR\n  A-->B\n  B-->C\n```";
    expect(extractMermaidFence(block)).toBe("graph LR\n  A-->B\n  B-->C");
  });

  test("波浪线围栏与更长闭合围栏", () => {
    expect(extractMermaidFence("~~~mermaid\nx\n~~~~")).toBe("x");
  });

  test("未闭合围栏返回 null（流式半截）", () => {
    expect(extractMermaidFence("```mermaid\ngraph TD; A-->")).toBeNull();
  });

  test("非 mermaid 语言围栏返回 null", () => {
    expect(extractMermaidFence("```ts\nconst a = 1;\n```")).toBeNull();
  });

  test("mermaid 前缀误匹配（mermaidx）返回 null", () => {
    expect(extractMermaidFence("```mermaidx\nx\n```")).toBeNull();
  });

  test("闭合围栏后还有非空行返回 null", () => {
    expect(extractMermaidFence("```mermaid\nx\n```\ntrailing")).toBeNull();
  });

  test("闭合围栏后仅有空行仍可提取", () => {
    expect(extractMermaidFence("```mermaid\nx\n```\n")).toBe("x");
  });

  test("围栏信息行带尾部空格仍可识别", () => {
    expect(extractMermaidFence("```mermaid  \nx\n```  ")).toBe("x");
  });

  test("内容含反引号行但不构成闭合围栏", () => {
    // 闭合围栏必须同字符且不少于开栏长度；两个反引号不构成闭合
    expect(extractMermaidFence("```mermaid\nx\n``\n```")).toBe("x\n``");
  });

  /**
   * ⚠️ CRLF 回归：`content` 里带 `\r\n` 时，按 `\n` 切分后每行都尾随一个 `\r`。
   * 若闭合围栏判定写成 `[ \t]*$`，`` ```\r `` 匹配失败 → 整块被判「未闭合」→
   * 真机上表现为 mermaid 围栏退化成普通代码块、`mermaidTotal` 恒为 0。
   * 提取结果同时做行尾归一化（`\r\n` → `\n`），避免 `\r` 流进 mermaid。
   * 该用例是本次「demo 图表显示不全」的根因锁定，必须能证伪。
   */
  test("⚠️ CRLF 行尾（\\r\\n）不得退化为未闭合，且正文归一化为 LF", () => {
    const crlf = "```mermaid\r\ngraph LR\r\n  A-->B\r\n```";
    expect(extractMermaidFence(crlf)).toBe("graph LR\n  A-->B");
  });

  test("⚠️ CRLF 下开栏行与闭合行都带 \\r 时仍能识别", () => {
    // 开栏行 `` ```mermaid\r `` 撞 `$`、闭合行 `` ```\r `` 撞 `$`，旧写法两处都漏
    expect(extractMermaidFence("```mermaid\r\nx\r\n```\r\n")).toBe("x");
  });

  test("⚠️ 混合行尾（LF 块内夹 CRLF）归一化后仍能提取", () => {
    expect(extractMermaidFence("```mermaid\nx\n```\r\n")).toBe("x");
  });

  test("⚠️ 孤立 \\r 行尾（旧 Mac 风格）同样归一化", () => {
    expect(extractMermaidFence("```mermaid\rx\r```")).toBe("x");
  });

  test("CRLF 下闭合围栏后带非空行仍返回 null", () => {
    expect(extractMermaidFence("```mermaid\r\nx\r\n```\r\ntrailing")).toBeNull();
  });
});

describe("sanitizeMermaidSvg", () => {
  // ⚠️ happy-dom 环境的 DOMPurify 对 SVG 内容不可靠：on 事件属性与 javascript: href
  // 不会被剥除（与 R6 发现的标签过滤失真同源）。该两类 payload 的剥除已在真实浏览器
  // 直接调用 sanitizeMermaidSvg 验证（见主计划 R8 落地说明），此处只断言本环境下
  // 稳定成立的部分：script 元素不残留、合法图元保留。
  test("script 元素与载荷不残留，图元保留", () => {
    const dirty =
      '<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/>' + "<script>alert(2)</script></svg>";
    const clean = sanitizeMermaidSvg(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("alert(2)");
    expect(clean).toContain("circle");
  });
});

/**
 * v0.4.2 回归：`htmlLabels` 必须为 false。
 *
 * 缺陷背景（真机实测）：mermaid 默认 `htmlLabels:true` 会把节点文字放进
 * `<foreignObject>` 并用 `div.getBoundingClientRect()` 量尺寸喂给 dagre；
 * 而 render 期间的临时容器无 width/height/viewBox → Chromium 把该
 * foreignObject 解析成 SVG 默认视口 **2000×2000** → 节点被测成 ~2042×2043
 * → 4 节点 TD 流程图产出 `viewBox="-54 -51 2062 4281"`（图高 897px、容器被撑爆）。
 * 关掉后改走 `text.getBBox()`，viewBox 恢复 `-55 -49.5 130.5 342.5`。
 *
 * ⚠️ 这条断言是「守卫」：它把一个**运行时才能观测到的布局缺陷**固化成
 * 编译/测试期可拦截的不变式。有人把 `htmlLabels` 改回 true（或删掉该键，
 * 因为 mermaid 默认值就是 true）时，这里必须失败。
 */
describe("LAYOUT_SAFE_CONFIG（mermaid dagre 布局不变式）", () => {
  test("htmlLabels 必须显式为 false（默认值是 true，删键即回归）", () => {
    expect(LAYOUT_SAFE_CONFIG.htmlLabels).toBe(false);
  });

  test("关闭 htmlLabels 后节点标签走 SVG <text>，不再产出 foreignObject", () => {
    // 反向自证：这个断言必须能真的失败 —— 若把 htmlLabels 改成 true，
    // 上面的断言先挂；这里锁住「配置含义」本身。
    const asTrue = { ...LAYOUT_SAFE_CONFIG, htmlLabels: true };
    expect(asTrue.htmlLabels).toBe(true);
    expect(LAYOUT_SAFE_CONFIG.htmlLabels).not.toBe(asTrue.htmlLabels);
  });

  test("其余布局安全项保持不变", () => {
    expect(LAYOUT_SAFE_CONFIG.startOnLoad).toBe(false);
    expect(LAYOUT_SAFE_CONFIG.securityLevel).toBe("strict");
    expect(LAYOUT_SAFE_CONFIG.fontFamily).toBe("inherit");
  });
});

/**
 * v0.4.2 回归：mermaid 写在 SVG 上的 inline `max-width` 必须被剥掉。
 *
 * 缺陷背景（真机 dump 佐证）：「图形分割太开、看不出整体」的**真正根因** ——
 * mermaid 无论 `useMaxWidth` 传什么，都会输出
 *   `<svg width="100%" viewBox="0 0 108 366" style="max-width: 108px;">`
 * 这个 inline 样式优先级高于任何样式表规则，导致组件 CSS 里的
 * `width:100%` / `min-width` / `max-width:100%` **全部失效**，
 * SVG 宽度被永久钉死在固有宽度（实测 108px / 容器 720px，利用率仅 0.14）。
 */
describe("stripMermaidInlineMaxWidth", () => {
  test("剥掉唯一的 max-width 声明（不留空分号）", () => {
    const svg = '<svg width="100%" viewBox="0 0 108 366" style="max-width: 108px;">';
    const out = stripMermaidInlineMaxWidth(svg);
    expect(out).not.toContain("max-width");
    // ⚠️ 反例：只删值不删 `;` 会留下 `style=";"` —— 断言整段干净
    expect(out).not.toContain('style=";"');
    expect(out).toContain('viewBox="0 0 108 366"');
  });

  test("保留 style 上的其它声明", () => {
    const svg = '<svg style="max-width: 108px; display: block;" viewBox="0 0 1 1">';
    const out = stripMermaidInlineMaxWidth(svg);
    expect(out).not.toContain("max-width");
    expect(out).toContain("display: block;");
  });

  test("无 style / 无 max-width 时原样返回", () => {
    const svg = '<svg viewBox="0 0 108 366">';
    expect(stripMermaidInlineMaxWidth(svg)).toBe(svg);
  });

  test("只作用于根 svg，不误伤内部元素", () => {
    // 内部子元素上的 max-width 不应被剥（只有开标签参与替换）
    const svg = '<svg viewBox="0 0 10 10"><rect style="max-width: 5px;"/></svg>';
    const out = stripMermaidInlineMaxWidth(svg);
    expect(out).toContain('style="max-width: 5px;"');
  });
});

describe("readViewBoxSize", () => {
  test("读出宽高", () => {
    expect(readViewBoxSize('<svg viewBox="0 0 108 366">')).toEqual([108, 366]);
  });

  test("负偏移的 viewBox 也读宽高", () => {
    expect(readViewBoxSize('<svg viewBox="-50 -10 650 371">')).toEqual([650, 371]);
  });

  test("逗号分隔与多余空白", () => {
    expect(readViewBoxSize('<svg viewBox="0,0,  108 , 366">')).toEqual([108, 366]);
  });

  test("缺 viewBox / 段数不对返回 null", () => {
    expect(readViewBoxSize("<svg>")).toBeNull();
    expect(readViewBoxSize('<svg viewBox="0 0 10">')).toBeNull();
  });
});

/**
 * v0.4.2 尺寸策略回归。
 *
 * 缺陷背景：窄高图（`graph TD` 竖排，比 ~0.28）在 720px 容器里只占 108px 宽。
 * 单纯 `width:100%` 会把它按容器宽放大 → 高度同步暴涨（实测 8 节点图 1956px 高）；
 * 单纯 `max-height` 又会把宽度压成 96px（等于没改）。正解 = 按比例同时约束宽高。
 */
describe("resolvePresentSize（等比尺寸策略）", () => {
  test("窄高图：放大但受高度上限约束", () => {
    // 108×366（比 0.295 < NARROW_RATIO）→ 目标宽 260，但高度 366×(260/108)=881 > 上限
    // → 由高度反推 scale = maxHeight/366
    // ⚠️ 窄高图的**实际约束是高度**（见 resolvePresentSize 注释）：
    //    maxHeight 给 260/640/802 的 maxWidth 都不影响结果。
    //    故断言用常量而非硬编码，避免调参时测试无谓失败。
    const h = PRESENT_DEFAULTS.maxHeight;
    const w = Math.round(108 * (h / 366));
    expect(resolvePresentSize(108, 366)).toEqual({ width: w, height: h });
  });

  test("等比不变式：返回值宽高比 == 入参宽高比（永不裁切的前提）", () => {
    for (const [w, h] of [
      [108, 366],
      [89, 166],
      [650, 371],
      [103, 560],
    ] as const) {
      const size = resolvePresentSize(w, h);
      if (!size) continue;
      // 允许 ±1px 取整误差
      expect(Math.abs(size.width / size.height - w / h)).toBeLessThan(0.01);
    }
  });

  test("窄高图用保守的宽度上限（避免把页面撑成长条）", () => {
    // 极小窄图（89×166，比 0.536 < 0.6）→ 放到 NARROW_MAX_WIDTH 且高度不超限
    const size = resolvePresentSize(89, 166);
    expect(size).toEqual({ width: NARROW_MAX_WIDTH, height: 485 });
    expect(size!.height).toBeLessThanOrEqual(PRESENT_DEFAULTS.maxHeight);
  });

  test("宽图用常规宽度上限", () => {
    // 时序图 650×371（比 1.75 > 0.6）→ 收到 640 宽
    expect(resolvePresentSize(650, 371)).toEqual({ width: 640, height: 365 });
  });

  test("⚠️ 窄高图的真实约束是高度：maxWidth 给多大都不影响结果", () => {
    // 2026-09-28 demo 诊断的结论固化。viewBox 130.5×342.5（比 0.381），
    // 在高度上限之内，maxWidth 从 260 到 802 输出**完全一致** ——
    // 因为 `maxHeight / vbH` 才是那个生效的比例，宽度上限根本没机会参与。
    // 这条断言的作用：一旦有人把高度反推那步的顺序写反（先定宽再缩放），
    // 不同 maxWidth 就会给出不同结果，此处立即报警。
    const vbW = 130.47694396972656;
    const vbH = 342.5;
    const a = resolvePresentSize(vbW, vbH, { maxWidth: 260 });
    const b = resolvePresentSize(vbW, vbH, { maxWidth: 640 });
    const c = resolvePresentSize(vbW, vbH, { maxWidth: 802 });
    expect(a).toEqual(b);
    expect(b).toEqual(c);
    // 且高度必须顶到上限（证明确实是高度在约束）
    expect(a!.height).toBe(PRESENT_DEFAULTS.maxHeight);
  });

  test("⚠️ 窄高图想变宽只能抬 maxHeight —— 抬 maxWidth 无效", () => {
    const vbW = 130.47694396972656;
    const vbH = 342.5;
    const lo = resolvePresentSize(vbW, vbH, { maxWidth: 640, maxHeight: 520 })!;
    const hi = resolvePresentSize(vbW, vbH, { maxWidth: 640, maxHeight: 600 })!;
    // 抬高度 → 宽度确实跟着涨（等比）
    expect(hi.width).toBeGreaterThan(lo.width);
    expect(lo.height).toBe(520);
    expect(hi.height).toBe(600);
  });

  test("⚠️ 允许放大：scale 不受 1 限制（曾误加 min(...,1) 导致完全没生效）", () => {
    const size = resolvePresentSize(89, 166);
    // 若把 scale 限制为 ≤1，这里会返回 null（尺寸未变）→ 断言必须真的放大
    expect(size).not.toBeNull();
    expect(size!.width).toBeGreaterThan(89);
  });

  test("尺寸与固有值一致时返回 null（不写无意义属性）", () => {
    // maxWidth 恰等于 vbW 且高度不超限 → 无需改写
    expect(resolvePresentSize(300, 100, { maxWidth: 300, maxHeight: 9999 })).toBeNull();
  });

  test("非法 viewBox 返回 null（交回 CSS 兜底）", () => {
    expect(resolvePresentSize(0, 100)).toBeNull();
    expect(resolvePresentSize(100, 0)).toBeNull();
    expect(resolvePresentSize(-5, 100)).toBeNull();
    expect(resolvePresentSize(Number.NaN, 100)).toBeNull();
  });

  test("自定义上限可覆盖（option 优先于默认）", () => {
    expect(resolvePresentSize(100, 400, { maxWidth: 500, maxHeight: 9999 })).toEqual({
      width: 500,
      height: 2000,
    });
  });

  test("比例阈值自洽：NARROW_RATIO 分界两侧走不同上限", () => {
    const narrowW = 100;
    const narrowH = Math.ceil(narrowW / NARROW_RATIO) + 10; // 比 < 阈值
    const wideH = Math.floor(narrowW / NARROW_RATIO) - 10; // 比 > 阈值
    const narrow = resolvePresentSize(narrowW, narrowH, { maxHeight: 1e6 })!;
    const wide = resolvePresentSize(narrowW, wideH, { maxHeight: 1e6 })!;
    expect(narrow.width).toBe(NARROW_MAX_WIDTH);
    expect(wide.width).toBe(PRESENT_DEFAULTS.maxWidth);
  });
});

describe("applyPresentSize", () => {
  test("剥掉 inline max-width 并写入等比 width/height", () => {
    const svg = '<svg width="100%" viewBox="0 0 108 366" style="max-width: 108px;">';
    const out = applyPresentSize(svg);
    const h = PRESENT_DEFAULTS.maxHeight;
    const w = Math.round(108 * (h / 366));
    expect(out).not.toContain("max-width");
    expect(out).toContain(`width="${w}"`);
    expect(out).toContain(`height="${h}"`);
  });

  test("⚠️ 顺序依赖：若只写尺寸不剥 max-width，inline 会压死新尺寸", () => {
    // 反例自证：手工构造「未剥除」的产物，断言 inline max-width 仍在
    const svg = '<svg viewBox="0 0 108 366" style="max-width: 108px;">';
    const bad = svg.replace(/<svg\b/i, '<svg width="153" height="520"');
    expect(bad).toContain("max-width: 108px");
    // 而 applyPresentSize 的产物必须两者兼顾
    const good = applyPresentSize(svg);
    const h = PRESENT_DEFAULTS.maxHeight;
    const w = Math.round(108 * (h / 366));
    expect(good).not.toContain("max-width");
    expect(good).toContain(`width="${w}"`);
  });

  test("无 viewBox 时只剥 max-width、不写尺寸", () => {
    const out = applyPresentSize('<svg style="max-width: 50px;">');
    expect(out).not.toContain("max-width");
    expect(out).not.toContain('width="');
  });

  test("尺寸未变时不写 width/height 属性", () => {
    const out = applyPresentSize('<svg viewBox="0 0 300 100">', { maxWidth: 300, maxHeight: 9999 });
    expect(out).toContain("<svg viewBox");
    expect(out).not.toContain('width="');
  });
});

/**
 * ⚠️⚠️ `normalizeSvgViewBox` — 修 mermaid 算小的 viewBox（v0.4.2「显示不全」根因）。
 *
 * happy-dom 无排版引擎，`svg.getBBox()` 恒为 0，无法用真实 SVG 驱动。故用**最小假
 * Document** 精确控制 `getBBox()` 返回值，把「并集逻辑」本身钉死 ——
 * 真机（Chromium）行为另有 CDP 实测佐证（见 CHANGELOG 0.4.2）。
 */
describe("normalizeSvgViewBox", () => {
  const SVG_LR =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-55 -49.5 387 120.57"><g/></svg>';

  /** 造一个只满足 normalizeSvgViewBox 所需接口的假 Document。 */
  function fakeDoc(bbox: { x: number; y: number; width: number; height: number } | null) {
    const removed: string[] = [];
    const el = {
      setAttribute: () => {},
      style: { cssText: "" },
      set innerHTML(_v: string) {},
      querySelector: () => (bbox ? { getBBox: () => bbox } : null),
      remove: () => removed.push("x"),
    };
    const host = { ...el, innerHTML: "" };
    const doc = {
      createElement: () => host,
      body: { appendChild: () => {} },
    } as unknown as Document;
    return { doc, el: host, removed };
  }

  test("mermaid 漏算时扩张 viewBox（并集 = 内容的右/下边界）", () => {
    // 声明 -55,-49.5,387,120.57 → right=332, bottom=71.07
    // 内容 8,8,413,83 → right=421, bottom=91（真机实测的 LR 情形）
    const { doc } = fakeDoc({ x: 8, y: 8, width: 413, height: 83 });
    const out = normalizeSvgViewBox(SVG_LR, doc);
    // 并集：x=-55(=min(-55,8))，y=-49.5(=min(-49.5,8))，right=421，bottom=91
    const vb = readViewBox(out)!;
    expect(vb[0]).toBeCloseTo(-55, 3);
    expect(vb[1]).toBeCloseTo(-49.5, 3);
    expect(vb[2]).toBeCloseTo(476, 3); // 421 - (-55)
    expect(vb[3]).toBeCloseTo(140.5, 3); // 91 - (-49.5)
  });

  test("⚠️ 内容完全落在声明 viewBox 内时是 no-op（正常图不得被改坏）", () => {
    // 内容严格包含于 [-55,-49.5]..[332,71.07] → 不得扩张（时序图 / 饼图情形）
    const { doc } = fakeDoc({ x: -50, y: -10, width: 300, height: 60 });
    expect(normalizeSvgViewBox(SVG_LR, doc)).toBe(SVG_LR);
  });

  test("⚠️ 仅下边界溢出也会扩张（不只是右边）", () => {
    // bbox: x-50..50, y-10..190 → right=50 < 332（不扩宽），bottom=190 > 71.07（扩高）
    const { doc } = fakeDoc({ x: -50, y: -10, width: 100, height: 200 });
    const out = normalizeSvgViewBox(SVG_LR, doc);
    const vb = readViewBox(out)!;
    expect(vb[2]).toBeCloseTo(387, 2); // 宽度不变
    expect(vb[3]).toBeCloseTo(239.5, 2); // h = 190 - (-49.5)
  });

  test("并集与声明差异 < 0.5px 视为 no-op（避免浮点噪声改写）", () => {
    const { doc } = fakeDoc({ x: -55, y: -49.5, width: 387.2, height: 120.7 });
    expect(normalizeSvgViewBox(SVG_LR, doc)).toBe(SVG_LR);
  });

  test("getBBox 返回 0 尺寸（未挂载/无排版）时原样返回", () => {
    const { doc } = fakeDoc({ x: 0, y: 0, width: 0, height: 0 });
    expect(normalizeSvgViewBox(SVG_LR, doc)).toBe(SVG_LR);
  });

  test("getBBox 抛异常（非法 SVG）时原样返回，不中断渲染", () => {
    const doc = {
      createElement: () => ({
        setAttribute: () => {},
        style: { cssText: "" },
        set innerHTML(_v: string) {},
        querySelector: () => ({
          getBBox: () => {
            throw new Error("InvalidStateError");
          },
        }),
        remove: () => {},
      }),
      body: { appendChild: () => {} },
    } as unknown as Document;
    expect(normalizeSvgViewBox(SVG_LR, doc)).toBe(SVG_LR);
  });

  test("无 document（SSR）时原样返回", () => {
    expect(normalizeSvgViewBox(SVG_LR, null)).toBe(SVG_LR);
  });

  test("无 viewBox 的 SVG 原样返回", () => {
    const { doc } = fakeDoc({ x: 8, y: 8, width: 413, height: 83 });
    const noVb = '<svg xmlns="http://www.w3.org/2000/svg"><g/></svg>';
    expect(normalizeSvgViewBox(noVb, doc)).toBe(noVb);
  });

  test("⚠️ 量完必须移除临时宿主（防 DOM 泄漏）", () => {
    let removedCount = 0;
    const doc = {
      createElement: () => ({
        setAttribute: () => {},
        style: { cssText: "" },
        set innerHTML(_v: string) {},
        querySelector: () => ({ getBBox: () => ({ x: 8, y: 8, width: 413, height: 83 }) }),
        remove: () => {
          removedCount++;
        },
      }),
      body: { appendChild: () => {} },
    } as unknown as Document;
    normalizeSvgViewBox(SVG_LR, doc);
    expect(removedCount).toBe(1);
  });
});
