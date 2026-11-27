/**
 * 第 213 轮：secure-storage 的「三套口径」与「不 settle」缺陷。
 *
 * 四处缺陷共用一条判据 —— **判据必须直接用即将拿去加密/读取的那份状态**，
 * 不能另列一份看起来等价、实际漏掉某条来源的清单：
 *
 * ① `setItem` 的 session 前置判据只认 `sessionKey` / `globalSessionStorageKey`，
 *    漏掉 `getEnvSessionKey()` —— 只有 env 密钥的部署里 `ready === true`，
 *    但每条写入都被静默丢弃（resolve 且不落盘）。
 * ② 同一条判据对 local 分支**完全不存在**：`VITE_STORAGE_KEY` 缺失且未 init 时
 *    `getCurrentKey()` 返回 `""`，`deriveKey("")` 派生出一把「人人持有的钥匙」，
 *    另一个同样无密钥的实例能原样读回明文（与 key-resolver 的「宁可读不到，
 *    也不要假加密」直接冲突）。
 * ③ `getCurrentKey()` 的 session 分支把 `globalSessionStorageKey` 嵌在
 *    `sessionKeyIsString` 里，而该标志只由 `initSecureStorage()` 置位 ——
 *    `createSecureStorage("session", key)` / `setSessionStorageEncryptionKey()`
 *    设的密钥在「只调公开 API、不 init」的路径上完全不参与加密（第 212 轮
 *    local 侧缺陷 A 的同形残留）。
 * ④ `SecureIndexedDB` 的三处：构造/`get key()` 漏 `globalLocalStorageKey`、
 *    `getItem` 只接 `request.onerror` 没接 `tx.onerror`/`onabort`（事务级中止时
 *    Promise 永不 settle，`await` 挂死且无诊断）、`open()` 无 `onblocked`。
 */
import { describe, test, expect, vi, beforeEach, afterEach } from "vite-plus/test";

const SALT = "round213-salt-0123456789";

beforeEach(() => {
  vi.stubEnv("VITE_CRYPTO_SALT", SALT);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
});

async function boot() {
  vi.resetModules();
  const cryptoMod = await import("../src/utils/crypto");
  cryptoMod.setServerSalt(SALT);
  const kr = await import("../src/utils/secure-storage/key-resolver");
  const st = await import("../src/utils/secure-storage/storage");
  return { kr, st };
}

describe("缺陷 ①：session 只有 env 密钥时写入不得被静默丢弃", () => {
  test("ready 为 true 时 setItem 必须真的落盘并可读回", async () => {
    vi.stubEnv("VITE_SESSION_STORAGE_KEY", "SESSION-ENV-KEY");
    const { st } = await boot();
    expect(st.secureSession.ready, "前提：env 密钥应被视为就绪").toBe(true);

    await st.secureSession.setItem("env-session", { v: 7 });
    expect(sessionStorage.getItem("env-session"), "就绪却未落盘 = 静默丢弃").toBeTruthy();
    expect(await st.secureSession.getItem("env-session")).toEqual({ v: 7 });
  });

  test("对照：密钥完全缺失时必须拒绝，且不落盘", async () => {
    vi.stubEnv("VITE_SESSION_STORAGE_KEY", "");
    const { st } = await boot();
    await expect(st.secureSession.setItem("no-key", { v: 1 })).rejects.toThrow(/key not ready/);
    expect(sessionStorage.getItem("no-key")).toBeNull();
  });
});

describe("缺陷 ②：local 无密钥时不得用空密码「假加密」", () => {
  test("未 init 且无 env 密钥时必须拒绝写入", async () => {
    vi.stubEnv("VITE_STORAGE_KEY", "");
    const { st } = await boot();
    expect(st.secureLocal.ready).toBe(false);
    await expect(st.secureLocal.setItem("empty-key", { secret: "S" })).rejects.toThrow(
      /key not ready/,
    );
    expect(localStorage.getItem("empty-key"), "拒绝时不得留下任何产物").toBeNull();
  });

  test("对照：正常配置密钥后写入成功", async () => {
    const { kr, st } = await boot();
    kr.setStorageEncryptionKey("REAL-KEY");
    await st.secureLocal.setItem("real", { v: 2 });
    expect(await st.secureLocal.getItem("real")).toEqual({ v: 2 });
  });
});

describe("缺陷 ③：只调公开 API 的 session 密钥必须真的生效", () => {
  test("createSecureStorage('session', key) 的密钥参与加密", async () => {
    const { st } = await boot();
    const store = st.createSecureStorage("session", "SESSION-KEY-A");
    await store.setItem("s-secret", { secret: "topsecret" });
    expect(await store.getItem("s-secret"), "前提：同一密钥必须读得出").toEqual({
      secret: "topsecret",
    });

    // 换一个密钥的实例 —— 缺陷版会用 env/空串派生的同一把钥匙解出明文
    const { st: st2 } = await boot();
    const other = st2.createSecureStorage("session", "SESSION-KEY-B");
    expect(await other.getItem("s-secret")).toBeNull();
  });

  test("setSessionStorageEncryptionKey 同样生效", async () => {
    const { kr, st } = await boot();
    kr.setSessionStorageEncryptionKey("API-SESSION-KEY");
    await st.secureSession.setItem("api-session", { v: 1 });
    expect(await st.secureSession.getItem("api-session")).toEqual({ v: 1 });
  });
});

describe("缺陷 ④：SecureIndexedDB 密钥口径与不 settle", () => {
  test("构造与 get key() 都要读到公开 API 设置的密钥", async () => {
    vi.stubEnv("VITE_STORAGE_KEY", "");
    const { kr, st } = await boot();
    kr.setStorageEncryptionKey("PUBLIC-API-KEY");
    const db = new st.SecureIndexedDB();
    expect(db.key, "公开 API 的密钥不得被忽略").toBe("PUBLIC-API-KEY");
  });

  test("getItem 遇到事务级中止必须 reject，不得永久 pending", async () => {
    let txOnErrorFn: (() => void) | null = null;
    const mockTx: Record<string, unknown> = {
      objectStore: vi.fn(() => ({ get: vi.fn(() => ({})) })),
      error: new Error("tx-abort"),
    };
    Object.defineProperty(mockTx, "onerror", {
      get() {
        return txOnErrorFn;
      },
      set(fn: (() => void) | null) {
        txOnErrorFn = fn;
        // 关键：请求既不 success 也不 error，只有事务中止
        if (fn) setTimeout(() => fn(), 0);
      },
      configurable: true,
    });
    (globalThis as Record<string, unknown>).indexedDB = {
      open: vi.fn(() => {
        const req: Record<string, unknown> = {
          result: {
            objectStoreNames: { contains: () => true },
            transaction: vi.fn(() => mockTx),
            close: vi.fn(),
          },
        };
        setTimeout(() => (req.onsuccess as (e: Event) => void)?.(new Event("success")), 0);
        return req;
      }),
    };
    const { st } = await boot();
    const db = new st.SecureIndexedDB({ dbName: "tx-abort-db", storeName: "s" });

    const outcome = await Promise.race([
      db.getItem("k").then(
        () => "settled",
        () => "settled",
      ),
      new Promise<string>((r) => setTimeout(() => r("PENDING"), 300)),
    ]);
    expect(outcome, "事务级错误必须让 Promise settle").toBe("settled");
  });

  test("open() 遇到 onblocked 必须 reject，不得永久 pending", async () => {
    (globalThis as Record<string, unknown>).indexedDB = {
      open: vi.fn(() => {
        const req: Record<string, unknown> = {};
        setTimeout(() => (req.onblocked as (e: Event) => void)?.(new Event("blocked")), 0);
        return req;
      }),
    };
    const { st } = await boot();
    const db = new st.SecureIndexedDB({ dbName: "blocked-db", storeName: "s" });

    const outcome = await Promise.race([
      db.open().then(
        () => "settled",
        () => "settled",
      ),
      new Promise<string>((r) => setTimeout(() => r("PENDING"), 300)),
    ]);
    expect(outcome, "onblocked 必须让 open() settle").toBe("settled");
  });

  test("无密钥时 setItem 必须拒绝，不得用空串「假加密」", async () => {
    vi.stubEnv("VITE_STORAGE_KEY", "");
    const store = new Map<string, unknown>();
    (globalThis as Record<string, unknown>).indexedDB = {
      open: vi.fn(() => {
        const req: Record<string, unknown> = {
          result: {
            objectStoreNames: { contains: () => true },
            transaction: vi.fn(() => {
              // 必须真的触发 oncomplete：否则缺陷版（无守卫、照常写入）的 Promise
              // 永不 settle，用例会以超时变红 —— 红在装置上而不是预期断言上。
              const tx: Record<string, unknown> = {
                objectStore: vi.fn(() => ({
                  put: vi.fn((rec: { key: string; value: unknown }) =>
                    store.set(rec.key, rec.value),
                  ),
                })),
                oncomplete: null,
                onerror: null,
              };
              setTimeout(() => (tx.oncomplete as (() => void) | null)?.(), 0);
              return tx;
            }),
            close: vi.fn(),
          },
        };
        setTimeout(() => (req.onsuccess as (e: Event) => void)?.(new Event("success")), 0);
        return req;
      }),
    };
    const { st } = await boot();
    const db = new st.SecureIndexedDB({ dbName: "no-key-db", storeName: "s", key: "" });

    await expect(db.setItem("secret", { secret: "S" })).rejects.toThrow(/key not ready/);
    expect(store.size, "拒绝时不得留下任何产物").toBe(0);
  });

  test("对照：正常读写路径仍然工作", async () => {
    const store = new Map<string, unknown>();
    const mockTx = {
      objectStore: vi.fn(() => ({
        put: vi.fn((rec: { key: string; value: unknown }) => store.set(rec.key, rec.value)),
        get: vi.fn(() => ({})),
        delete: vi.fn(),
      })),
      oncomplete: null as (() => void) | null,
      onerror: null,
    };
    (globalThis as Record<string, unknown>).indexedDB = {
      open: vi.fn(() => {
        const req: Record<string, unknown> = {
          result: {
            objectStoreNames: { contains: () => true },
            transaction: vi.fn(() => {
              setTimeout(() => mockTx.oncomplete?.(), 0);
              return mockTx;
            }),
            close: vi.fn(),
          },
        };
        setTimeout(() => (req.onsuccess as (e: Event) => void)?.(new Event("success")), 0);
        return req;
      }),
    };
    const { st } = await boot();
    const db = new st.SecureIndexedDB({ dbName: "ok-db", storeName: "s", key: "IDB-KEY" });
    await expect(db.setItem("k", { v: 3 })).resolves.toBeUndefined();
    expect(store.size).toBe(1);
  });
});

/**
 * 缺陷 ⑦ 的边界：`createSecureStorage(type, key)` 的 `key` 是**模块级运行时密钥**，
 * 不是实例私有密钥。
 *
 * 语义本身是既定契约（`secure-storage-extended.test.ts` 的
 * 「createSecureStorage with a session key sets the runtime key」直接断言
 * `getKeySource(type) === "runtime"`），但 JSDoc 与 docs 此前都只说
 * 「independent instance / independent encryption key」—— 消费者按字面理解
 * 会以为「换个密钥就得到隔离的命名空间」，实际后果是**同 type 的既有单例
 * 从此读不回自己先前写入的记录**（实测：`secureLocal` 读旧键得 `null`、
 * 读新实例刚写的键得明文）。
 *
 * 这两条用例把文档承诺的副作用固定下来：换密钥的代价是旧数据不可读。
 */
describe("运行时密钥作用域：换密钥 = 旧记录不可读（文档契约）", () => {
  test("createSecureStorage 传 key 后，同 type 单例读不回旧密钥写入的记录", async () => {
    const { kr, st } = await boot();
    kr.setStorageEncryptionKey("OLD-KEY");
    await st.secureLocal.setItem("legacy", { who: "old" });
    expect(await st.secureLocal.getItem("legacy"), "前提：旧密钥下必须读得出").toEqual({
      who: "old",
    });

    st.createSecureStorage("local", "NEW-KEY");
    expect(await st.secureLocal.getItem("legacy"), "换密钥后旧记录必须不再可读").toBeNull();
  });

  test("同 type 单例能读到实例刚写入的记录 —— 证明密钥是共享的，不是实例私有", async () => {
    const { st } = await boot();
    const scoped = st.createSecureStorage("local", "SHARED-KEY");
    await scoped.setItem("from-instance", { who: "scoped" });

    expect(
      await st.secureLocal.getItem("from-instance"),
      "若密钥真是实例私有，单例不该解得出这条记录",
    ).toEqual({ who: "scoped" });
  });

  test("对照：不传 key 时单例的既有记录不受影响", async () => {
    const { kr, st } = await boot();
    kr.setStorageEncryptionKey("STABLE-KEY");
    await st.secureLocal.setItem("stable", { v: 1 });

    st.createSecureStorage("local");
    expect(await st.secureLocal.getItem("stable")).toEqual({ v: 1 });
  });
});
