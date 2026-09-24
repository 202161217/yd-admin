/**
 * useTabPersistence 测试 — secureLocal 持久化，storageKey 守卫与失败降级。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";
import { flushPromises } from "@vue/test-utils";

vi.mock("../src/utils/secure-storage", () => ({
  secureLocal: {
    setItem: vi.fn(),
    getItem: vi.fn(),
  },
}));

import { secureLocal } from "../src/utils/secure-storage";
import { useTabPersistence } from "../src/composables/use-tab-persistence";

const getItemMock = () => vi.mocked(secureLocal["getItem"]);
const setItemMock = () => vi.mocked(secureLocal["setItem"]);

const tabs = [
  { key: "t1", title: "Tab 1", name: "tab1" },
  { key: "t2", title: "Tab 2", name: "tab2" },
];

beforeEach(() => {
  vi.clearAllMocks();
  getItemMock().mockResolvedValue(tabs);
  setItemMock().mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("useTabPersistence — saveTabs", () => {
  test("skips persistence when no storageKey", async () => {
    const { saveTabs } = useTabPersistence({});
    saveTabs(tabs);
    await flushPromises();
    expect(setItemMock()).not.toHaveBeenCalled();
  });

  test("saves tabs under the storageKey", async () => {
    const { saveTabs } = useTabPersistence({ storageKey: "yd:tabs" });
    saveTabs(tabs);
    expect(setItemMock()).toHaveBeenCalledWith("yd:tabs", tabs);
  });

  test("does not throw when persistence fails", async () => {
    setItemMock().mockRejectedValue(new Error("quota"));
    const { saveTabs } = useTabPersistence({ storageKey: "yd:tabs" });
    expect(() => saveTabs(tabs)).not.toThrow();
    await flushPromises();
  });
});

describe("useTabPersistence — loadTabs", () => {
  test("returns null when no storageKey", async () => {
    const { loadTabs } = useTabPersistence({});
    expect(await loadTabs()).toBeNull();
  });

  test("loads tabs from the storageKey", async () => {
    const { loadTabs } = useTabPersistence({ storageKey: "yd:tabs" });
    expect(await loadTabs()).toEqual(tabs);
    expect(getItemMock()).toHaveBeenCalledWith("yd:tabs");
  });

  test("returns null when loading fails", async () => {
    getItemMock().mockRejectedValue(new Error("corrupt"));
    const { loadTabs } = useTabPersistence({ storageKey: "yd:tabs" });
    expect(await loadTabs()).toBeNull();
  });
});
