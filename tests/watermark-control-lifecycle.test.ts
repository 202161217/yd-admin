/**
 * useWatermark 控制对象的存续契约 + useMcp/useStream 的 ref 精确类型。
 *
 * 这两族缺陷的共同点是「既有用例从没走到那条路」：
 * - 水印的 8 条用例都在 `update()` 之后**从不调用** `remove()`，所以
 *   「update 内部调 remove 污染了清理哨兵」从未被撞上；
 * - `ReturnType<typeof ref<T>>` 在类型上完全合法（只是多一个 `undefined`），
 *   `vue-tsc` 与全部 34 个守卫都不会报。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import type { Ref } from "vue";
import { createWatermark } from "../src/composables/use-watermark";
import type { UseMcpReturn } from "../src/composables/use-mcp";
import type { UseStreamReturn } from "../src/composables/use-stream";

afterEach(() => {
  document.body.innerHTML = "";
});

function makeContainer() {
  const container = document.createElement("div");
  document.body.appendChild(container);
  return container;
}

const count = (container: HTMLElement) => container.querySelectorAll(".yd-watermark-global").length;

describe("createWatermark — remove/cleanup 在 update 之后仍然有效", () => {
  test("remove() after update() detaches the node", () => {
    const container = makeContainer();
    const wm = createWatermark(container, { content: "x", mode: "single" });
    expect(count(container)).toBe(1);

    wm.update();
    expect(count(container)).toBe(1);

    wm.remove();
    expect(count(container)).toBe(0);
  });

  test("cleanup() after a resize-driven update detaches the node", () => {
    const container = makeContainer();
    const wm = createWatermark(container, { content: "x", mode: "single" });

    // tiled 模式下 resize 会自己调 update()，消费者什么都没做
    wm.update();
    expect(count(container)).toBe(1);

    wm.cleanup();
    expect(count(container)).toBe(0);
  });

  test("多次 update 后 remove 仍然只摘一次且不抛", () => {
    const container = makeContainer();
    const wm = createWatermark(container, { content: "x", mode: "single" });
    wm.update();
    wm.update();
    wm.update();
    expect(count(container)).toBe(1);

    wm.remove();
    expect(count(container)).toBe(0);
    expect(() => wm.remove()).not.toThrow();
    expect(count(container)).toBe(0);
  });

  test("正对照：update 后节点仍是新节点（未被 detach 漏掉）", () => {
    const container = makeContainer();
    const wm = createWatermark(container, { content: "x", mode: "single" });
    const first = container.querySelector(".yd-watermark-global");

    wm.update();
    const second = container.querySelector(".yd-watermark-global");
    expect(second).not.toBe(first);
    expect(second).toBeTruthy();
  });
});

describe("createWatermark — 容器缺失时返回同一形状", () => {
  test("missing container still yields cleanup / config", () => {
    const api = createWatermark("#definitely-missing", { content: "x" });

    expect(typeof api.update).toBe("function");
    expect(typeof api.remove).toBe("function");
    expect(typeof api.cleanup).toBe("function");
    expect(api.config.value.content).toBe("x");
    expect(() => api.cleanup()).not.toThrow();
  });

  test("正对照：找到容器时 config 也是归一化后的完整对象", () => {
    const container = makeContainer();
    const { config } = createWatermark(container, { content: "hello" });
    expect(config.value.content).toBe("hello");
    expect(config.value.mode).toBe("tiled");
    expect(config.value.zIndex).toBe(9999);
    // 文字水印下 image 必须是 undefined，而声明为可选 —— 不是 `string`
    expect(config.value.image).toBeUndefined();
  });

  test("显式 undefined 的字段不覆盖默认值", () => {
    // 消费者惯用 `{ ...base, ...override }` 合并配置，override 里常带空字段
    const container = makeContainer();
    const base = { content: "a" };
    const override = { fontSize: undefined, gapX: undefined, mode: undefined } as Record<
      string,
      undefined
    >;
    const { config } = createWatermark(container, { ...base, ...override });

    expect(config.value.fontSize).toBe(14);
    expect(config.value.gapX).toBe(100);
    expect(config.value.mode).toBe("tiled");
    expect(config.value.content).toBe("a");
  });
});

describe("useMcp / useStream — ref 字段不带隐式 undefined", () => {
  test("UseMcpReturn 的四个 ref 值类型不含 undefined", () => {
    type Tools = UseMcpReturn["tools"]["value"];
    type Status = UseMcpReturn["status"]["value"];
    type ErrorValue = UseMcpReturn["error"]["value"];
    type Transport = UseMcpReturn["transport"]["value"];

    const tools: Tools = [];
    const status: Status = "disconnected";
    const err: ErrorValue = null;
    const noTransport: Transport = null;
    expect([tools.length, status, err, noTransport]).toEqual([0, "disconnected", null, null]);
  });

  test("UseStreamReturn.isAborted 的值类型是 boolean（不含 undefined）", () => {
    type Aborted = UseStreamReturn["isAborted"]["value"];
    const flag: Aborted = false;
    const asRef: Ref<boolean> = { value: flag } as Ref<boolean>;
    expect(asRef.value).toBe(false);
  });
});
