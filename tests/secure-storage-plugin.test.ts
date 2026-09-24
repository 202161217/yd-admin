/**
 * secureStoragePlugin (Pinia 安全存储插件) 测试。
 * 通过 vi.mock 隔离真实加密模块，聚焦插件逻辑。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";
import { createPinia, defineStore, setActivePinia } from "pinia";
import { createApp } from "vue";
import { flushPromises } from "@vue/test-utils";
import { secureStoragePlugin } from "../src/stores/plugins/secure-storage";

const mocks = vi.hoisted(() => ({
  localGetItem: vi.fn(),
  localSetItem: vi.fn(),
  sessionGetItem: vi.fn(),
  sessionSetItem: vi.fn(),
  initSecureStorage: vi.fn(),
}));

vi.mock("../src/utils/secure-storage", () => ({
  secureLocal: {
    getItem: mocks.localGetItem,
    setItem: mocks.localSetItem,
    removeItem: vi.fn(),
    clear: vi.fn(),
  },
  secureSession: {
    getItem: mocks.sessionGetItem,
    setItem: mocks.sessionSetItem,
    removeItem: vi.fn(),
    clear: vi.fn(),
  },
  initSecureStorage: mocks.initSecureStorage,
  storageReady: Promise.resolve(),
  signData: vi.fn(),
  verifyData: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  mocks.localGetItem.mockResolvedValue(null);
  mocks.sessionGetItem.mockResolvedValue(null);
  mocks.localSetItem.mockResolvedValue(undefined);
  mocks.sessionSetItem.mockResolvedValue(undefined);
  mocks.initSecureStorage.mockResolvedValue(undefined);
});

function setupPinia(stores?: { local?: string[]; session?: string[] }) {
  const pinia = createPinia();
  pinia.use(secureStoragePlugin({ stores }));
  const app = createApp({});
  app.use(pinia);
  setActivePinia(pinia);
  return pinia;
}

/**
 * 取消该 store 上挂起的防抖写入。
 *
 * ⚠️ 插件在「水合完成」时也会触发一次订阅（状态被整体替换），从而排入一个 **300ms**
 * 防抖保存——即使值没变。若用例在这个定时器到期前就结束，它会在**后续用例**里凭空调用
 * `localSetItem`，让 `not.toHaveBeenCalled()` 类断言间歇性失败（实测报出的 payload
 * `{ count: 5 }` 正是上一个用例的水合值）。
 *
 * 用例 1→3 平时只需十几毫秒，定时器还没到期；但全量并发下文件内相邻用例的总耗时会
 * 超过 300ms，于是这个真实定时器恰好落在用例 3 的断言窗口里——这就是它「只在全量跑时偶发」
 * 的原因。插件已提供 `$$secureStorageDispose`，用后即清即可确定性消除。
 */
function disposeStore(store: object) {
  (store as { $$secureStorageDispose?: () => void }).$$secureStorageDispose?.();
}

describe("secureStoragePlugin", () => {
  /**
   * 这条用例锁定「水合 → 排入防抖写回」这一事实，也就是上面 `disposeStore()` 要清理的定时器。
   *
   * 它不是「期望的正确行为」（把刚读出来的值再写回去是多余的），而是**现状的护栏**：
   * 一旦有人改掉这个写回，本用例会失败，从而提醒他重新审视
   * 「用例结束时是否还有挂起的防抖定时器会泄漏到后续用例」。
   */
  test("水合后会排入一次防抖写回（disposeStore 清理的就是它）", async () => {
    vi.useFakeTimers();
    mocks.localGetItem.mockResolvedValue({ count: 5 });
    setupPinia({ local: ["cfg"] });
    const useCfg = defineStore("cfg", { state: () => ({ count: 0 }) });
    const store = useCfg();
    await flushPromises();

    vi.advanceTimersByTime(400);
    await flushPromises();

    expect(mocks.localSetItem).toHaveBeenCalledWith("cfg", { count: 5 });
    disposeStore(store);
  });

  test("restores matching local store state on init", async () => {
    mocks.localGetItem.mockResolvedValue({ count: 5 });
    setupPinia({ local: ["cfg"] });

    const useCfg = defineStore("cfg", { state: () => ({ count: 0 }) });
    const store = useCfg();
    await flushPromises();

    expect(mocks.localGetItem).toHaveBeenCalledWith("cfg");
    expect(store.count).toBe(5);

    disposeStore(store);
  });

  test("restores session store after storageReady", async () => {
    mocks.sessionGetItem.mockResolvedValue({ token: "abc" });
    setupPinia({ session: ["auth"] });

    const useAuth = defineStore("auth", { state: () => ({ token: "" }) });
    const store = useAuth();
    await flushPromises();

    expect(mocks.sessionGetItem).toHaveBeenCalledWith("auth");
    expect(store.token).toBe("abc");

    disposeStore(store);
  });

  test("saves mutations to local storage after debounce", async () => {
    vi.useFakeTimers();
    setupPinia({ local: ["cfg"] });

    const useCfg = defineStore("cfg", { state: () => ({ count: 0 }) });
    const store = useCfg();
    await flushPromises();

    store.count = 7;
    await flushPromises();
    vi.advanceTimersByTime(300);
    await flushPromises();

    expect(mocks.localSetItem).toHaveBeenCalledWith("cfg", { count: 7 });
  });

  test("stores outside the config are not touched", async () => {
    vi.useFakeTimers();
    setupPinia({ local: ["cfg"] });

    const useOther = defineStore("other", { state: () => ({ n: 0 }) });
    const store = useOther();
    await flushPromises();

    expect(mocks.localGetItem).not.toHaveBeenCalled();
    store.n = 1;
    await flushPromises();
    vi.advanceTimersByTime(500);
    await flushPromises();
    expect(mocks.localSetItem).not.toHaveBeenCalled();
    expect((store as unknown as Record<string, unknown>).$$secureStorageDispose).toBeUndefined();
  });

  test("default stores use config and preferences (local) and user/auth (session)", async () => {
    const pinia = createPinia();
    pinia.use(secureStoragePlugin());
    const app = createApp({});
    app.use(pinia);
    setActivePinia(pinia);

    const usePrefs = defineStore("preferences", { state: () => ({ theme: "light" }) });
    const prefs = usePrefs();
    await flushPromises();
    expect(mocks.localGetItem).toHaveBeenCalledWith("preferences");
    expect(prefs.theme).toBe("light");

    const useUser = defineStore("user", { state: () => ({ name: "" }) });
    const user = useUser();
    await flushPromises();
    expect(mocks.sessionGetItem).toHaveBeenCalledWith("user");

    disposeStore(prefs);
    disposeStore(user);
  });

  test("dispose stops further saves", async () => {
    vi.useFakeTimers();
    setupPinia({ local: ["cfg"] });

    const useCfg = defineStore("cfg", { state: () => ({ count: 0 }) });
    const store = useCfg();
    await flushPromises();

    (store as unknown as { $$secureStorageDispose(): void }).$$secureStorageDispose();
    store.count = 9;
    await flushPromises();
    vi.advanceTimersByTime(500);
    await flushPromises();

    expect(mocks.localSetItem).not.toHaveBeenCalled();
  });

  test("initSecureStorage receives crypto adapter and debug flag", () => {
    const adapter = { encrypt: vi.fn(), decrypt: vi.fn() };
    secureStoragePlugin({ crypto: adapter, debug: true });
    expect(mocks.initSecureStorage).toHaveBeenCalledWith({ crypto: adapter, debug: true });
  });

  test("logs when initSecureStorage fails", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.initSecureStorage.mockRejectedValueOnce(new Error("boom"));
    secureStoragePlugin({ crypto: { encrypt: vi.fn(), decrypt: vi.fn() } });
    await flushPromises();
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  test("logs when saving a store fails", async () => {
    vi.useFakeTimers();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.localSetItem.mockRejectedValueOnce(new Error("quota"));
    setupPinia({ local: ["cfg"] });

    const useCfg = defineStore("cfg", { state: () => ({ count: 0 }) });
    const store = useCfg();
    await flushPromises();

    store.count = 1;
    await flushPromises();
    vi.advanceTimersByTime(300);
    await flushPromises();

    expect(consoleError).toHaveBeenCalledWith(
      expect.stringContaining("failed to save store"),
      expect.anything(),
    );
    consoleError.mockRestore();
  });
});
