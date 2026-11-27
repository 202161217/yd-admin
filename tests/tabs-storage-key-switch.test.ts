/**
 * `YdTabs` 在 `storageKey` 变化时的读回语义。
 *
 * `loadTabs` 是异步的（解密 + 可选解压），而 `storageKey` 是可变的 prop。
 * 修复前有两处静默缺陷，均无报错、`vue-tsc` 全绿：
 * 1. **迟到覆盖**：A→B 时旧键 A 的读回可能晚于 B 返回，把新键刚渲染的标签页盖回 A 的内容。
 * 2. **旧键残留**：切到没有存档的键时，`if (stored && stored.length > 0)` 不赋任何值，
 *    界面停留旧键的标签页（而不是回落到 `items`）。
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";

type PendingRead = { key: string; resolve: (v: unknown) => void };
let pending: PendingRead[] = [];

vi.mock("../src/utils/secure-storage", () => ({
  secureLocal: {
    getItem: vi.fn(
      (key: string) =>
        new Promise((resolve) => {
          pending.push({ key, resolve });
        }),
    ),
    setItem: vi.fn(async () => {}),
  },
  secureSession: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => {}) },
}));

import YdTabs from "../src/components/navigation/tabs/tabs.vue";

const flush = async () => {
  await new Promise((r) => setTimeout(r, 20));
  await nextTick();
};

const labels = (w: ReturnType<typeof mount>) => w.findAll('[role="tab"]').map((t) => t.text());

afterEach(() => {
  pending = [];
  vi.restoreAllMocks();
});

describe("YdTabs storageKey 切换", () => {
  test("迟到的旧键读回不得覆盖新键内容", async () => {
    pending = [];
    const w = mount(YdTabs, { props: { storageKey: "A", modelTabs: [] } });
    await nextTick();
    expect(pending.map((p) => p.key)).toEqual(["A"]);

    await w.setProps({ storageKey: "B" });
    await nextTick();
    // 正对照：B 先返回时界面确实换成 B 的内容（否则后面的断言是空验证）
    pending.find((p) => p.key === "B")!.resolve([{ key: "b1", label: "B1" }]);
    await flush();
    expect(labels(w)).toEqual(["B1"]);

    pending.find((p) => p.key === "A")!.resolve([{ key: "a1", label: "A1" }]);
    await flush();
    expect(labels(w)).toEqual(["B1"]);
    w.unmount();
  });

  test("切到无存档的键时回落到 items，不保留旧键标签页", async () => {
    pending = [];
    const w = mount(YdTabs, {
      props: {
        storageKey: "A",
        modelTabs: [],
        items: [{ key: "i1", label: "Item1" }],
      },
    });
    await nextTick();
    pending.find((p) => p.key === "A")!.resolve([{ key: "a1", label: "A1" }]);
    await flush();
    // 正对照：A 的存档确实生效
    expect(labels(w)).toEqual(["A1"]);

    await w.setProps({ storageKey: "B" });
    await nextTick();
    pending.find((p) => p.key === "B")!.resolve(null);
    await flush();
    expect(labels(w)).toEqual(["Item1"]);
    w.unmount();
  });

  test("storageKey 置空时回落到 items，不再发读请求", async () => {
    pending = [];
    const w = mount(YdTabs, {
      props: {
        storageKey: "A",
        modelTabs: [],
        items: [{ key: "i1", label: "Item1" }],
      },
    });
    await nextTick();
    pending.find((p) => p.key === "A")!.resolve([{ key: "a1", label: "A1" }]);
    await flush();
    expect(labels(w)).toEqual(["A1"]);

    const before = pending.length;
    await w.setProps({ storageKey: "" });
    await nextTick();
    expect(pending.length).toBe(before);
    expect(labels(w)).toEqual(["Item1"]);
    w.unmount();
  });

  test("新键有存档时正常采用（正对照）", async () => {
    pending = [];
    const w = mount(YdTabs, {
      props: {
        storageKey: "A",
        modelTabs: [],
        items: [{ key: "i1", label: "Item1" }],
      },
    });
    await nextTick();
    pending.find((p) => p.key === "A")!.resolve(null);
    await flush();
    expect(labels(w)).toEqual(["Item1"]);

    await w.setProps({ storageKey: "B" });
    await nextTick();
    pending.find((p) => p.key === "B")!.resolve([{ key: "b1", label: "B1" }]);
    await flush();
    expect(labels(w)).toEqual(["B1"]);
    w.unmount();
  });
});
