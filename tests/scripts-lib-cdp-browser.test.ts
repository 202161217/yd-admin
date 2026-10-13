/**
 * scripts/lib/cdp-browser.mjs 契约测试。
 *
 * 为什么值得单测：这个模块是真机探针的**共用启动层**，它的缺陷形态全部是静默的 ——
 *   ① `on()` 注册端少一行 → 监听永不注册，页面异常被静默吞掉（连报错都没有）；
 *   ② `assertGlobals` 缺位 → 连到残留实例的旧页面只会以 `window.__xxx is not a function`
 *      暴露，会被误判成「被测实现坏了」。
 *
 * ⚠️ 用例 ① 的判别力来自「多个 handler + 不同 method」双轴：只测「第一次注册不抛」
 * 抓不到「把整行删掉」这种变体；只测一个 method 抓不到「map 键写错」。
 *
 * ⚠️ 派发链路一律走**真实** `Cdp.connect`（把全局 WebSocket 换成假的），
 * 不自己抄一份 `socket.onmessage = ...` —— 否则测的是副本，副本漂移即失效。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
// @ts-expect-error —— 被测对象是 scripts/ 下的 .mjs 工具模块，不在 tsconfig include 内
import { Cdp, assertGlobals } from "../scripts/lib/cdp-browser.mjs";
// @ts-expect-error —— 同上
import {
  extractSanitizerConfig,
  namedFunctionBody,
  sanitizeFnSource,
  stripComments,
} from "../scripts/lib/mermaid-sanitize-config.mjs";

/** 假 WebSocket：只实现 Cdp.connect 用到的成员，并在构造后自动触发 onopen */
class FakeWebSocket {
  sent: Array<Record<string, unknown>> = [];
  onopen: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  closed = false;
  constructor(public url: string) {
    queueMicrotask(() => this.onopen?.());
  }
  send(raw: string) {
    this.sent.push(JSON.parse(raw));
  }
  close() {
    this.closed = true;
  }
  /** 测试侧入口：向链路投递一条 CDP 消息 */
  emit(msg: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(msg) });
  }
}

const RealWebSocket = globalThis.WebSocket;
afterEach(() => {
  globalThis.WebSocket = RealWebSocket;
});

async function connectFake() {
  globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
  const cdp = await Cdp.connect("ws://127.0.0.1:0/devtools/page/FAKE");
  return { cdp, socket: (cdp as unknown as { socket: FakeWebSocket }).socket };
}

describe("Cdp.on：注册与派遣", () => {
  test("首个 handler 注册即入列（不抛、不进 else 分支）", () => {
    const cdp = new Cdp({});
    expect(() => cdp.on("Runtime.exceptionThrown", () => {})).not.toThrow();
    // 直接查内部表：防止「if 判断写反」导致看起来不抛、其实没入列
    expect(
      (cdp as unknown as { listeners: Map<string, unknown[]> }).listeners.has(
        "Runtime.exceptionThrown",
      ),
    ).toBe(true);
  });

  test("同一 method 的多个 handler 按注册顺序全部收到", async () => {
    const { cdp, socket } = await connectFake();
    const order: string[] = [];
    cdp.on("A", () => order.push("first"));
    cdp.on("A", () => order.push("second"));
    cdp.on("B", () => order.push("other-method"));
    socket.emit({ method: "A", params: { n: 1 } });
    expect(order).toEqual(["first", "second"]);
    // 反向确认：第二次投递不重复、不串台
    socket.emit({ method: "A", params: { n: 2 } });
    expect(order).toEqual(["first", "second", "first", "second"]);
    expect(order).not.toContain("other-method");
  });

  test("handler 收到的是 CDP params 原文", async () => {
    const { cdp, socket } = await connectFake();
    let got: unknown = null;
    cdp.on("Runtime.exceptionThrown", (p) => {
      got = p;
    });
    const params = { exceptionDetails: { text: "boom" } };
    socket.emit({ method: "Runtime.exceptionThrown", params });
    expect(got).toEqual(params);
  });

  test("无 handler 的 method 不抛", async () => {
    const { socket } = await connectFake();
    expect(() => socket.emit({ method: "Nobody", params: {} })).not.toThrow();
  });

  test("响应消息不会误触发监听（id 与 method 分流正确）", async () => {
    const { cdp, socket } = await connectFake();
    let fired = 0;
    cdp.on("Runtime.consoleAPICalled", () => fired++);
    // 第 1 号 send 的响应：只该走 pending，不该被当成 event
    socket.emit({ id: 1, result: { ok: true } });
    expect(fired).toBe(0);
  });
});

describe("Cdp.send：请求 / 响应配对", () => {
  test("id 自增且按 id 分发结果", async () => {
    const { cdp, socket } = await connectFake();
    const p1 = cdp.send("Runtime.evaluate", { expression: "1" });
    const p2 = cdp.send("Runtime.evaluate", { expression: "2" });
    expect(socket.sent.map((m) => m.id)).toEqual([1, 2]);
    socket.emit({ id: 2, result: { result: { value: "second" } } });
    socket.emit({ id: 1, result: { result: { value: "first" } } });
    await expect(p1).resolves.toEqual({ result: { value: "first" } });
    await expect(p2).resolves.toEqual({ result: { value: "second" } });
  });

  test("CDP error 以异常上浮", async () => {
    const { cdp, socket } = await connectFake();
    const p = cdp.send("Nope");
    socket.emit({ id: 1, error: { message: "no such method" } });
    await expect(p).rejects.toThrow("no such method");
  });

  test("close 关闭底层 socket", async () => {
    const { cdp, socket } = await connectFake();
    cdp.close();
    expect(socket.closed).toBe(true);
  });
});

describe("assertGlobals：落地校验", () => {
  test("全部存在即静默通过", async () => {
    // __mermaid 是 object（默认导出），写成 function 期望会误报 —— 实测踩过
    const cdp = {
      eval: async (e: string) => (e.includes("__mermaid") ? "object" : "function"),
    };
    await expect(
      assertGlobals(cdp, { __setup: "function", __mermaid: "object" }, "setup"),
    ).resolves.toBeUndefined();
  });

  test("数组形式默认期望 function", async () => {
    const cdp = { eval: async () => "function" };
    await expect(assertGlobals(cdp, ["__setup"], "setup")).resolves.toBeUndefined();
  });

  test("缺失时报错并提示「连到残留实例」", async () => {
    const cdp = { eval: async () => "undefined" };
    await expect(assertGlobals(cdp, ["__setup"], "setup")).rejects.toThrow(/残留的 Edge 实例/);
  });

  test("类型不符也报错（object 被当成 function 期望时不可放过）", async () => {
    const cdp = { eval: async (e: string) => (e.includes("__mermaid") ? "object" : "function") };
    await expect(
      assertGlobals(cdp, { __mermaid: "function", __setup: "function" }, "setup"),
    ).rejects.toThrow(/__mermaid\(object，期望 function\)/);
  });
});

describe("stripComments：字符串保护", () => {
  test("不把字符串里的 // 与 /* */ 当注释", () => {
    expect(stripComments('const s = "http://x{";')).toBe('const s = "http://x{";');
    expect(stripComments("const t = `a//b/*c*/`;")).toBe("const t = `a//b/*c*/`;");
  });

  test("真注释被剥掉（含花括号，喂饱式攻击无效）", () => {
    expect(stripComments("a // { 假\n b")).toBe("a \n b");
    expect(stripComments("a /* { } */ b")).toBe("a  b");
  });

  test("源码里的 svg role 注释确实被剥", () => {
    // 仓库存量教训：注释里写着 `<svg role="graphics-document document">`，
    // 不剥的话「源码里有没有 role」会被注释本身喂饱。
    const src = '// <svg role="graphics-document document">\nconst a = 1;';
    expect(stripComments(src)).not.toContain("role");
  });
});

describe("extractSanitizerConfig：被测配置必须来自源码", () => {
  test("读真实源码并提出 svg 档 + role", () => {
    const { config, sourcePath } = extractSanitizerConfig();
    expect(sourcePath).toMatch(/src[\\/]utils[\\/]mermaid-render\.ts$/);
    expect(config.USE_PROFILES.svg).toBe(true);
    expect(config.USE_PROFILES.svgFilters).toBe(true);
    // 收窄的核心不变量：html 档**未打开**（DOMPurify 只在 `=== true` 时才加 html 标签集）
    expect(config.USE_PROFILES.html).not.toBe(true);
    expect(config.ADD_ATTR).toContain("role");
  });

  test("函数体锚点随重构漂移时必须失败，不许静默取空", () => {
    // 等价输入走同一条链：函数改名 → namedFunctionBody 返回 null → extractSanitizerConfig throw
    expect(namedFunctionBody("function other() {}", "sanitizeMermaidSvg")).toBeNull();
  });
});

describe("sanitizeFnSource：注入的必须是配置对象", () => {
  test("生成物把 config 序列化成对象字面量，不是字符串", () => {
    const src = sanitizeFnSource("__prod", { USE_PROFILES: { svg: true }, ADD_ATTR: ["role"] });
    // 关键判据：第二个实参是 `{...}` 而不是 `"{...}"`
    expect(src).toContain("window.__purify.sanitize(svg, {");
    expect(src).not.toMatch(/sanitize\(svg,\s*"/);
  });

  test("注入字面量与 config 逐字段一致", () => {
    const config = { USE_PROFILES: { svg: true, svgFilters: true }, ADD_ATTR: ["role"] };
    const src = sanitizeFnSource("__prod", config);
    expect(src).toContain(JSON.stringify(config));
    // 在页内那一侧还原：参数形态是对象而非字符串
    const injected = new Function(
      `window.__purify = { sanitize: (svg, cfg) => ({ svg, cfg }) }; ${src}; return window.__purify.sanitize("x", ${JSON.stringify(config)});`,
    )();
    expect(injected.cfg).toEqual(config);
    expect(typeof injected.cfg).toBe("object");
  });
});
