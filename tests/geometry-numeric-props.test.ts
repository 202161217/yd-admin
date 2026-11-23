/**
 * 脏数值进入**几何 / 布局 / 计时**运算时的归一（第三批）。
 *
 * 前两批（`virtual-scroll-numeric-props*.test.ts` / `numeric-prop-arithmetic.test.ts`）
 * 覆盖的是「数值参与除法、钳制、循环」；这批的目标是**渲染产物本身**：
 * SVG path、`transform`、内联 `style`、canvas API 参数、`setTimeout` 延时。
 *
 * 共同点依旧：**脏值不抛异常，只是静默产出非法值**，浏览器按规范丢弃该声明/属性，
 * 于是表格空白、饼图消失、分隔条无法拖动、验证码空白 —— 控制台一行红字都没有。
 *
 * 实测（修复前）：
 *
 * | 组件               | 脏输入                   | 后果                                                        |
 * | ------------------ | ------------------------ | ----------------------------------------------------------- |
 * | `YdChartPie`       | `innerRadius=NaN`        | path 变成 `LNaN,NaN ANaN,NaN`，**所有扇区一起消失**          |
 * | `YdChartDonut`     | `innerRadius=NaN`        | 同上；`Infinity` 产出 `LInfinity,-Infinity`                  |
 * | `YdChartDonut`     | `innerRadius=1.5`        | 内圈半径超出外圈（无任何夹取）                               |
 * | `YdChartTree`      | `padding=NaN`            | `translate(NaN, NaN)` + 矩形 `NaNxNaN`，**整张树图消失**      |
 * | `YdChartTree`      | `padding=null`           | `translate(null, null)`（非法属性值）                        |
 * | `YdChartBar`       | `barWidth=NaN`           | 每根柱子宽 `NaN`，**整个系列消失**（坐标轴照常）              |
 * | `YdSplit`          | `dividerThickness=NaN`   | `dividerStyle` 的 `width` 被丢弃 → **分隔条无法拖动**         |
 * | `YdSplit`          | `dividerThickness=null`  | `calc(50% - 0px)`：`Number(null) === 0` 的经典陷阱            |
 * | `YdAgentStatusBar` | `progress=NaN`           | `width: NaN%` 被丢弃 → 块级元素撑满 → **显示 100% 完成**      |
 * | `YdInlineCitation` | `index=NaN`              | 正文渲染字面量 **`[NaN]`**，`select` 事件也带 NaN             |
 * | `YdMessageActions` | `versionCount=Infinity`  | 标签渲染 **`1/Infinity`**，且"下一版"永远可点                 |
 * | `YdCopilot`        | `width=null`             | CSS 变量注入 `nullpx`（非法长度，抽屉宽度回落）               |
 * | `YdIcon`           | `rotate=Infinity`        | `rotate(Infinitydeg)` 整条 `transform` 被丢弃                 |
 * | `YdAvatar`         | `size=-20`               | `width: -20px` 被接受 → 元素塌陷，头像消失                    |
 * | `YdChatBubble`     | `avatarSize=-20`         | 同上，且脏值还会流进 `YdAvatar.size`                          |
 * | `YdCaptcha`        | `ttl=Infinity`           | `setTimeout` 收窄为 **1ms** → 验证码立即失效                  |
 * | `YdCaptcha`        | `fontSize=NaN`           | `ctx.font = "NaNpx Arial"` 非法 → 字符按 10px 绘制            |
 */
import { describe, test, expect, afterEach, beforeEach, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import ChartPie from "../src/components/data-display/chart/chart-pie.vue";
import ChartDonut from "../src/components/data-display/chart/chart-donut.vue";
import ChartTree from "../src/components/data-display/chart/chart-tree.vue";
import ChartBar from "../src/components/data-display/chart/chart-bar.vue";
import Split from "../src/components/layout/split/split.vue";
import AgentStatusBar from "../src/components/base/agent-status-bar/agent-status-bar.vue";
import InlineCitation from "../src/components/base/inline-citation/inline-citation.vue";
import MessageActions from "../src/components/base/message-actions/message-actions.vue";
import Copilot from "../src/components/base/copilot/copilot.vue";
import Icon from "../src/components/base/icon/icon.vue";
import Avatar from "../src/components/base/avatar/avatar.vue";
import ChatBubble from "../src/components/base/chat-bubble/chat-bubble.vue";
import Captcha from "../src/components/base/captcha/captcha.vue";

afterEach(() => {
  document.body.innerHTML = "";
});

const DIRTY = [
  ["0", 0],
  ["NaN", Number.NaN],
  ["Infinity", Number.POSITIVE_INFINITY],
  ["-20", -20],
  ["null", null],
  ["undefined", undefined],
] as const;

/** 挂载并等异步子组件（图表在 onMounted 后才渲染图形）落定 */
async function render(comp: unknown, props: Record<string, unknown>): Promise<string> {
  const w = mount(comp as never, { props: props as never, attachTo: document.body });
  await nextTick();
  await new Promise((r) => setTimeout(r, 30));
  const html = w.html();
  w.unmount();
  return html;
}

const PIE_DATA = [
  { label: "A", value: 10 },
  { label: "B", value: 20 },
];

describe("YdChartPie / YdChartDonut — innerRadius 脏值不进 SVG path", () => {
  /** 取所有 path 的 d 属性（扇区路径） */
  function paths(html: string): string[] {
    return [...html.matchAll(/<path[^>]*\bd="([^"]*)"/g)].map((m) => m[1]);
  }

  test("正对照：默认饼图有真实扇区路径", async () => {
    const html = await render(ChartPie, { data: PIE_DATA });
    const d = paths(html);
    expect(d.length).toBeGreaterThan(0);
    // 只断言"不含非法数值"，不锁死具体的 M/A 指令格式 ——
    // 首段坐标可能是 `-2.38e-14`、终结符可能是 `L0,0`，锁格式会随几何微调误报。
    expect(d.filter((p) => /NaN|Infinity|undefined|null/.test(p))).toEqual([]);
  });

  for (const [label, value] of DIRTY) {
    test(`YdChartPie innerRadius=${label} 的 path 不含非法数值`, async () => {
      const html = await render(ChartPie, { data: PIE_DATA, innerRadius: value });
      const d = paths(html);
      // 未修复时：NaN 直接进入 `L` / `A` 指令，浏览器丢弃整条 path（图空白）
      expect(d.length).toBeGreaterThan(0);
      expect(d.filter((p) => /NaN|Infinity|undefined|null/.test(p))).toEqual([]);
    });
  }

  for (const [label, value] of DIRTY) {
    test(`YdChartDonut innerRadius=${label} 的 path 不含非法数值`, async () => {
      const html = await render(ChartDonut, { data: PIE_DATA, innerRadius: value });
      const d = paths(html);
      expect(d.length).toBeGreaterThan(0);
      expect(d.filter((p) => /NaN|Infinity|undefined|null/.test(p))).toEqual([]);
    });
  }

  test("YdChartDonut innerRadius=0.6 正常生效（内圈半径 = 外圈 × 0.6）", async () => {
    const html = await render(ChartDonut, { data: PIE_DATA, innerRadius: 0.6 });
    const d = paths(html);
    // 内圈弧指令 `A<r>,<r>` 的 r 应严格小于外圈 130
    const inner = d[0]?.match(/A([\d.]+),[\d.]+ 0 \d 1/);
    expect(inner).not.toBeNull();
    expect(Number(inner?.[1])).toBeCloseTo(130 * 0.6, 0);
  });

  test("YdChartDonut innerRadius=1.5 被夹到外圈内（不外扩）", async () => {
    const html = await render(ChartDonut, { data: PIE_DATA, innerRadius: 1.5 });
    const d = paths(html);
    const inner = d[0]?.match(/A([\d.]+),[\d.]+ 0 \d 1/);
    // 未修复时：内圈 195 > 外圈 130，环带反向穿透
    expect(Number(inner?.[1])).toBeLessThanOrEqual(130 * 0.9 + 0.5);
  });
});

describe("YdChartTree — padding 脏值不进根 transform", () => {
  const TREE = { name: "root", children: [{ name: "c1", value: 10 }] };

  function rootTransform(html: string): string | undefined {
    return html.match(/<g transform="([^"]*)"/)?.[1];
  }

  test("正对照：默认 translate(10, 10) 且矩形有实数宽高", async () => {
    const html = await render(ChartTree, { data: TREE });
    expect(rootTransform(html)).toBe("translate(10, 10)");
    const rect = html.match(/<rect[^>]*\bwidth="([^"]*)"/);
    expect(rect?.[1]).not.toMatch(/NaN|Infinity|null/);
  });

  for (const [label, value] of DIRTY) {
    test(`padding=${label} 的根 transform 与矩形宽高均合法`, async () => {
      const html = await render(ChartTree, { data: TREE, padding: value });
      const t = rootTransform(html);
      expect(t).toBeDefined();
      // 未修复时：NaN → "translate(NaN, NaN)" 整棵树移出画布；null → "translate(null, null)"
      expect(t).not.toMatch(/NaN|Infinity|null|undefined/);
      const rect = html.match(/<rect[^>]*\bwidth="([^"]*)"/);
      if (rect) {
        expect(rect[1]).not.toMatch(/NaN|Infinity|null|undefined/);
        expect(Number(rect[1])).toBeGreaterThan(0);
      }
    });
  }

  test("padding=20 正常生效（translate 跟着变）", async () => {
    const html = await render(ChartTree, { data: TREE, padding: 20 });
    expect(rootTransform(html)).toBe("translate(20, 20)");
  });
});

describe("YdChartBar — barWidth 脏值不让整组柱子消失", () => {
  const props = {
    categories: ["A", "B"],
    series: [{ name: "s1", data: [10, 20] }],
  };

  function barRects(html: string): string[] {
    return [...html.matchAll(/<rect[^>]*\bwidth="([^"]*)"/g)].map((m) => m[1]);
  }

  test("正对照：默认柱宽是有限正数", async () => {
    const html = await render(ChartBar, props);
    const w = barRects(html);
    expect(w.length).toBeGreaterThan(0);
    expect(w.every((v) => Number.isFinite(Number(v)) && Number(v) > 0)).toBe(true);
  });

  for (const [label, value] of DIRTY) {
    test(`barWidth=${label} 的柱宽全部是有限正数`, async () => {
      const html = await render(ChartBar, { ...props, barWidth: value });
      const w = barRects(html);
      // 未修复时：NaN → 每根柱子 width="NaN"，系列整体不可见
      expect(w.length).toBeGreaterThan(0);
      expect(w.filter((v) => !(Number.isFinite(Number(v)) && Number(v) > 0))).toEqual([]);
    });
  }

  test("barWidth=12 正常生效（柱子比默认窄）", async () => {
    const narrow = barRects(await render(ChartBar, { ...props, barWidth: 12 }));
    const wide = barRects(await render(ChartBar, { ...props, barWidth: 60 }));
    expect(Number(narrow[0])).toBeLessThan(Number(wide[0]));
  });
});

describe("YdSplit — dividerThickness 脏值不让分隔条消失", () => {
  function dividerStyle(html: string): string {
    return html.match(/<div class="yd-split__divider[^"]*"[^>]*style="([^"]*)"/)?.[1] ?? "";
  }
  function firstPaneStyle(html: string): string {
    return html.match(/<div class="yd-split__pane"[^>]*style="([^"]*)"/)?.[1] ?? "";
  }

  test("正对照：默认 thickness=6 时分隔条有 6px 宽", async () => {
    const html = await render(Split, {});
    expect(dividerStyle(html)).toContain("width: 6px");
    expect(firstPaneStyle(html)).toContain("calc(50% - 3px)");
  });

  for (const [label, value] of DIRTY) {
    test(`dividerThickness=${label} 时分隔条仍有可拖拽宽度`, async () => {
      const html = await render(Split, { dividerThickness: value });
      const style = dividerStyle(html);
      // 未修复时：NaN / Infinity / null 让 width 声明整条消失 → 分隔条 0 宽、无法拖拽
      const m = style.match(/width:\s*([^;]+)/);
      expect(m).not.toBeNull();
      expect(m?.[1]).not.toMatch(/NaN|Infinity|null|undefined/);
      expect(Number.parseFloat(m?.[1] ?? "0")).toBeGreaterThan(0);
      // 面板宽度的 calc 扣减同样不能出现非法值
      expect(firstPaneStyle(html)).not.toMatch(/NaN|Infinity|null|undefined/);
    });
  }

  test("dividerThickness=10 正常生效", async () => {
    const html = await render(Split, { dividerThickness: 10 });
    expect(dividerStyle(html)).toContain("width: 10px");
    expect(firstPaneStyle(html)).toContain("calc(50% - 5px)");
  });
});

describe("YdAgentStatusBar — progress 脏值不伪装成 100%", () => {
  function barWidth(html: string): string | undefined {
    return html.match(
      /class="yd-agent-status-bar__progress-bar[^"]*"[^>]*style="width:\s*([^";]*)/,
    )?.[1];
  }

  test("正对照：progress=50 → width: 50%", async () => {
    const html = await render(AgentStatusBar, { status: "running", progress: 50 });
    expect(barWidth(html)).toBe("50%");
  });

  test("progress=NaN 时必须写出显式宽度（否则块级元素撑满 = 假 100%）", async () => {
    const html = await render(AgentStatusBar, { status: "running", progress: Number.NaN });
    // 未修复时：`width: NaN%` 被浏览器丢弃，进度条作为块级元素自动撑满轨道
    const w = barWidth(html);
    expect(w).toBeDefined();
    expect(w).not.toMatch(/NaN|undefined|null/);
  });

  for (const [label, value] of DIRTY) {
    test(`progress=${label} 的宽度声明合法`, async () => {
      const html = await render(AgentStatusBar, { status: "running", progress: value });
      const w = barWidth(html);
      if (w !== undefined) {
        expect(w).not.toMatch(/NaN|Infinity|undefined|null/);
        const n = Number.parseFloat(w);
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(100);
      }
    });
  }

  test("progress=150 夹到 100、-50 夹到 0", async () => {
    expect(barWidth(await render(AgentStatusBar, { status: "running", progress: 150 }))).toBe(
      "100%",
    );
    expect(barWidth(await render(AgentStatusBar, { status: "running", progress: -50 }))).toBe("0%");
  });
});

describe("YdInlineCitation — index 脏值不上屏", () => {
  function text(html: string): string {
    return html.match(/yd-inline-citation__text[^>]*>([^<]*)</)?.[1] ?? "";
  }

  test("正对照：index=3 渲染 [3]", async () => {
    expect(text(await render(InlineCitation, { index: 3 }))).toBe("[3]");
  });

  for (const [label, value] of DIRTY) {
    test(`index=${label} 不渲染出非数字字面量`, async () => {
      const t = text(await render(InlineCitation, { index: value }));
      // 未修复时：NaN → "[NaN]"、Infinity → "[Infinity]" 直接显示在正文里
      expect(t).toMatch(/^\[\d+\]$/);
    });
  }

  test("select 事件携带归一后的序号（不再是原始脏值）", async () => {
    // 不传 url 时触发元素是 <button>（传了 url 才是 <a>）
    const w = mount(InlineCitation as never, {
      props: { index: Number.NaN } as never,
      attachTo: document.body,
    });
    await nextTick();
    const trigger = w.find(".yd-inline-citation__button");
    expect(trigger.exists()).toBe(true);
    await trigger.trigger("click");
    const ev = w.emitted("select");
    expect(ev).toBeDefined();
    // 未修复时：消费者拿到 NaN 去索引来源数组 → undefined
    expect(typeof ev?.[0]?.[0]).toBe("number");
    expect(Number.isFinite(ev?.[0]?.[0] as number)).toBe(true);
    w.unmount();
  });
});

describe("YdMessageActions — versionCount=Infinity 不渲染 1/Infinity", () => {
  async function renderActions(props: Record<string, unknown>): Promise<string> {
    return render(MessageActions, { content: "hi", ...props });
  }

  test("正对照：versionCount=3 → 1/3", async () => {
    const html = await renderActions({ versionCount: 3 });
    expect(html).toContain("1/3");
  });

  for (const [label, value] of DIRTY) {
    test(`versionCount=${label} 的标签不含非有限字面量`, async () => {
      const html = await renderActions({ versionCount: value });
      // 未修复时：Infinity → "1/Infinity"；且"下一版"按钮永不禁用
      const m = html.match(/__version-label[^>]*>([\s\S]*?)</);
      if (m) {
        expect(m[1]).not.toMatch(/NaN|Infinity|undefined/);
      }
      expect(html).not.toMatch(/\d+\/(NaN|Infinity)/);
    });
  }

  test("versionCount=Infinity 时下一版按钮应当是禁用的（没有无限多版本）", async () => {
    const html = await renderActions({ versionCount: Number.POSITIVE_INFINITY });
    // 未修复时：`resolvedVersionIndex >= Infinity - 1` 恒假 → 按钮永远可点
    const nextBtn = html.match(/<button[^>]*aria-label="[^"]*下一版[^"]*"[^>]*>/);
    if (nextBtn) {
      expect(nextBtn[0]).toContain("disabled");
    }
  });
});

describe("YdCopilot — width 脏值不注入非法 CSS 变量", () => {
  function cssVar(): string | null {
    const drawer = document.body.querySelector(".yd-copilot__drawer");
    return drawer ? (drawer as HTMLElement).getAttribute("style") : null;
  }

  async function mountCopilot(width: unknown): Promise<string | null> {
    const w = mount(Copilot as never, {
      props: { modelValue: true, width } as never,
      attachTo: document.body,
    });
    await nextTick();
    await new Promise((r) => setTimeout(r, 30));
    const s = cssVar();
    w.unmount();
    return s;
  }

  test("正对照：width=420 → 420px", async () => {
    expect(await mountCopilot(420)).toContain("420px");
  });

  for (const [label, value] of DIRTY) {
    test(`width=${label} 注入的 CSS 变量是有限正长度`, async () => {
      const s = await mountCopilot(value);
      if (s) {
        // 未修复时：null → "nullpx"、NaN → "NaNpx"、Infinity → "Infinitypx"
        expect(s).not.toMatch(/NaN|Infinity|null|undefined/);
        const m = s.match(/--yd-copilot-width:\s*(\d+(?:\.\d+)?)px/);
        expect(m).not.toBeNull();
        expect(Number(m?.[1])).toBeGreaterThan(0);
      }
    });
  }
});

describe("YdIcon — rotate / size 脏值不产生非法 transform", () => {
  function style(html: string): string {
    return html.match(/class="yd-icon"[^>]*style="([^"]*)"/)?.[1] ?? "";
  }

  test("正对照：rotate=90 → rotate(90deg)", async () => {
    expect(style(await render(Icon, { name: "close", rotate: 90 }))).toContain("rotate(90deg)");
  });

  for (const [label, value] of DIRTY) {
    test(`rotate=${label} 的 transform 不含非法角度`, async () => {
      const s = style(await render(Icon, { name: "close", rotate: value }));
      // 未修复时：Infinity → "rotate(Infinitydeg)"，整条 transform 声明被浏览器丢弃
      expect(s).not.toMatch(/rotate\((NaN|Infinity|null|undefined)/);
    });
  }

  for (const [label, value] of DIRTY) {
    test(`size=${label} 的宽高是有限正长度`, async () => {
      const s = style(await render(Icon, { name: "close", size: value }));
      const m = s.match(/width:\s*(\d+(?:\.\d+)?)px/);
      // 未修复时：0 / -20 → "0px" / "-20px"，图标塌陷
      expect(m).not.toBeNull();
      expect(Number(m?.[1])).toBeGreaterThan(0);
    });
  }

  test("rotate=-20 / size=24 正常生效", async () => {
    const s = style(await render(Icon, { name: "close", rotate: -20, size: 24 }));
    expect(s).toContain("rotate(-20deg)");
    expect(s).toContain("width: 24px");
  });
});

describe("YdAvatar / YdChatBubble — 数值尺寸脏值不让元素塌陷", () => {
  function avatarStyle(html: string): string {
    return html.match(/class="yd-avatar[^"]*"[^>]*style="([^"]*)"/)?.[1] ?? "";
  }

  test("YdAvatar 正对照：size=40 → 40px", async () => {
    expect(avatarStyle(await render(Avatar, { text: "AB", size: 40 }))).toContain("width: 40px");
  });

  for (const [label, value] of DIRTY) {
    test(`YdAvatar size=${label} 不写出非法/负尺寸`, async () => {
      const s = avatarStyle(await render(Avatar, { text: "AB", size: value }));
      // 未修复时：-20 → "width: -20px"（浏览器接受但元素塌陷）
      expect(s).not.toMatch(/NaN|Infinity|-?\d*px/);
      const m = s.match(/width:\s*([\d.]+)px/);
      if (m) expect(Number(m[1])).toBeGreaterThan(0);
    });
  }

  test("YdChatBubble 正对照：avatarSize=40 → 40px", async () => {
    expect(avatarStyle(await render(ChatBubble, { content: "hi", avatarSize: 40 }))).toContain(
      "width: 40px",
    );
  });

  for (const [label, value] of DIRTY) {
    test(`YdChatBubble avatarSize=${label} 不写出非法/负尺寸`, async () => {
      const s = avatarStyle(await render(ChatBubble, { content: "hi", avatarSize: value }));
      expect(s).not.toMatch(/NaN|Infinity|-\d+px/);
      const m = s.match(/width:\s*([\d.]+)px/);
      if (m) expect(Number(m[1])).toBeGreaterThan(0);
    });
  }
});

describe("YdCaptcha — ttl / 画布尺寸脏值归一", () => {
  // happy-dom 没有 2d context；不 mock 则 `draw()` 在 getContext 处早退，
  // 连 startTtlTimer 都到不了，ttl 断言会永远看到"没排定时器"。
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      font: "",
      textBaseline: "",
      fillRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      arc: vi.fn(),
      fill: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      fillText: vi.fn(),
    } as never);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /**
   * 记录延时并**转发给原生定时器**。
   * 不能返回假 id 就完事 —— `render()` 自身依赖 `setTimeout` 等待图表落定，
   * 一旦全局被替换成不执行回调的桩，整条用例会永久挂起（实测 7 分钟不返回）。
   */
  function captureTimeouts(): { delays: number[] } {
    const delays: number[] = [];
    const original = globalThis.setTimeout;
    vi.spyOn(globalThis, "setTimeout").mockImplementation(((fn: never, ms: never) => {
      delays.push(Number(ms));
      return original(fn, ms);
    }) as never);
    return { delays };
  }

  test("正对照：ttl=5 → 5000ms 延时", async () => {
    const cap = captureTimeouts();
    await render(Captcha, { mode: "client", ttl: 5 });
    expect(cap.delays).toContain(5000);
  });

  for (const [label, value] of DIRTY) {
    test(`ttl=${label} 不会产生会被运行时收窄成 1ms 的延时`, async () => {
      const cap = captureTimeouts();
      await render(Captcha, { mode: "client", ttl: value });
      // 未修复时：Infinity / NaN 被 setTimeout 收窄为 1ms → 验证码立即失效
      for (const d of cap.delays) {
        expect(Number.isFinite(d)).toBe(true);
        expect(d).toBeGreaterThan(1);
        expect(d).toBeLessThanOrEqual(2 ** 31 - 1);
      }
    });
  }

  test("ttl=Infinity 视为不过期（不排任何有限定时器）", async () => {
    const cap = captureTimeouts();
    await render(Captcha, { mode: "client", ttl: Number.POSITIVE_INFINITY });
    // 未修复时：排入一个 1ms 定时器，验证码立刻被清空
    expect(cap.delays.filter((d) => d <= 1)).toEqual([]);
  });

  function canvasAttrs(html: string): { w?: string; h?: string } {
    const m = html.match(/<canvas[^>]*\bwidth="([^"]*)"[^>]*\bheight="([^"]*)"/);
    return { w: m?.[1], h: m?.[2] };
  }

  test("正对照：默认画布 120x40", async () => {
    const { w, h } = canvasAttrs(await render(Captcha, { mode: "client" }));
    expect(w).toBe("120");
    expect(h).toBe("40");
  });

  for (const [label, value] of DIRTY) {
    test(`width=${label} 时画布宽高仍是有限正数`, async () => {
      const { w, h } = canvasAttrs(await render(Captcha, { mode: "client", width: value }));
      // 未修复时：NaN 让 fillRect 静默不绘制；负值让 canvas 属性归 0
      expect(w).not.toMatch(/NaN|Infinity|null|undefined/);
      expect(h).not.toMatch(/NaN|Infinity|null|undefined/);
      expect(Number(w)).toBeGreaterThan(0);
      expect(Number(h)).toBeGreaterThan(0);
    });
  }
});
