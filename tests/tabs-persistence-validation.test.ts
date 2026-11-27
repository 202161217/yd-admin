/**
 * `YdTabs` 持久化读回的运行时校验。
 *
 * `secureLocal.getItem<TabItem[]>` 的泛型只是**编译期断言** —— 存储里完全可能是
 * 旧版本结构、被篡改的条目、手动写入的 `"oops"`。修复前 `loadTabs` 直接把它当
 * `TabItem[]` 返回，`tabs.vue` 又直接赋给 `internalTabs`，而 `mergedTabs` 的
 * `.find((tab) => tab.key === …)` 与 tab-bar 的渲染都假定每项非空。
 *
 * 实测（修复前）：
 * - 存储为 `[null]` ⇒ `YdTabs` 挂载崩溃（渲染出空 DOM，2 条 errorHandler 事件）
 * - 存储为 `"oops"` ⇒ 未处理的 `TypeError: list.find is not a function`
 */
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";

const storedValue: { current: unknown } = { current: null };

vi.mock("../src/utils/secure-storage", () => ({
  secureLocal: {
    getItem: vi.fn(async () => storedValue.current),
    setItem: vi.fn(async () => {}),
  },
  secureSession: { getItem: vi.fn(async () => null), setItem: vi.fn(async () => {}) },
}));

import YdTabs from "../src/components/navigation/tabs/tabs.vue";
import { useTabPersistence } from "../src/composables/use-tab-persistence";

afterEach(() => {
  vi.restoreAllMocks();
  storedValue.current = null;
  document.body.innerHTML = "";
});

async function mountWithStorage(value: unknown) {
  storedValue.current = value;
  const errors: unknown[] = [];
  const w = mount(YdTabs, {
    props: { storageKey: "k", modelTabs: [] },
    global: { config: { errorHandler: (e: unknown) => errors.push(e) } },
  });
  await nextTick();
  await new Promise((r) => setTimeout(r, 60));
  await nextTick();
  return { w, errors };
}

describe("YdTabs 持久化 — 脏数据不崩", () => {
  test("存储为合法数组时正常还原（正对照）", async () => {
    const { w, errors } = await mountWithStorage([
      { key: "a", label: "A" },
      { key: "b", label: "B" },
    ]);
    try {
      expect(errors).toHaveLength(0);
      const tabs = w.findAll('[role="tab"]');
      expect(tabs).toHaveLength(2);
      expect(tabs[0]!.text()).toContain("A");
    } finally {
      w.unmount();
    }
  });

  test("[null] 不再让组件挂载崩溃", async () => {
    const { w, errors } = await mountWithStorage([null]);
    try {
      expect(errors).toHaveLength(0);
      expect(w.find(".yd-tabs").exists()).toBe(true);
      expect(w.findAll('[role="tab"]')).toHaveLength(0);
    } finally {
      w.unmount();
    }
  });

  test("缺少 key / label 的条目被丢弃，合法的保留", async () => {
    const { w, errors } = await mountWithStorage([
      { label: "NoKey" },
      { key: "only-key" },
      { key: "ok", label: "OK" },
      42,
      "str",
    ]);
    try {
      expect(errors).toHaveLength(0);
      const tabs = w.findAll('[role="tab"]');
      expect(tabs).toHaveLength(1);
      expect(tabs[0]!.text()).toContain("OK");
    } finally {
      w.unmount();
    }
  });

  test("非数组（字符串 / 对象 / 数字）一律当作没有持久化数据", async () => {
    for (const bad of ["oops", { key: "a", label: "A" }, 42, true]) {
      const { w, errors } = await mountWithStorage(bad);
      try {
        expect(errors).toHaveLength(0);
        expect(w.find(".yd-tabs").exists()).toBe(true);
        expect(w.findAll('[role="tab"]')).toHaveLength(0);
      } finally {
        w.unmount();
      }
    }
  });
});

describe("useTabPersistence.loadTabs — 契约", () => {
  test("无 storageKey 直接返回 null，不读存储", async () => {
    const api = useTabPersistence({ storageKey: "" });
    expect(await api.loadTabs()).toBeNull();
  });

  test("全部条目都不合法时返回 null（而非空数组）", async () => {
    storedValue.current = [null, {}, "x"];
    const api = useTabPersistence({ storageKey: "k" });
    expect(await api.loadTabs()).toBeNull();
  });

  test("合法条目原样返回，顺序不变", async () => {
    storedValue.current = [
      { key: "a", label: "A" },
      { key: "b", label: "B" },
    ];
    const api = useTabPersistence({ storageKey: "k" });
    expect(await api.loadTabs()).toEqual([
      { key: "a", label: "A" },
      { key: "b", label: "B" },
    ]);
  });
});
