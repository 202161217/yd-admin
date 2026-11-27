/**
 * `initSecureStorage()` 是消费者持久化的唯一启动入口 —— 它整体 reject 等于全库持久化失效。
 *
 * 缺陷形态（第二百二十三轮）：安全的存储初始化依赖两个**安全上下文门槛成员**，
 * 而它们各自有一条裸调用：
 *
 * ① `crypto.randomUUID`（local 的 dynamic 分支）：与 `crypto.subtle` 同为 `[SecureContext]`，
 *    在 HTTP 内网页面里 `crypto` 存在、`randomUUID` 却是 `undefined` ⇒ `TypeError`。
 * ② `crypto.subtle.generateKey`（session 的 dynamic 分支，经 `generateSessionKey()`）：
 *    非安全上下文里 `crypto.subtle` 整个是 `undefined`。
 *
 * 两者都发生在 `initSecureStorage()` 里，而 `secureStoragePlugin` 是 fire-and-forget
 * `void initSecureStorage().catch(console.error)` ⇒ **插件初始化失败、所有 store 的
 * 持久化一起静默失效**，控制台只有一条 error。
 *
 * 同族正确写法当时就在隔壁：`src/types/ai-message.ts` 的 `createAiChatId()` 写了
 * `typeof crypto.randomUUID === "function"`，`src/utils/core.ts` 的 `generateId()`
 * 用 `getRandomValues` 兜底，`storage.ts` 的 `isCryptoCapable()` 早已把「能力缺失」
 * 当成一等状态 —— 只有 init 路径一处没跟上。
 *
 * 更严重的一条：`CryptoAdapter.generateKey?()` 在此前**全库零调用点**。文档把自定义适配器
 * 宣传为 Web Crypto 的替代品（专为没有 Web Crypto 的宿主准备），但注入适配器后
 * init 仍在 `crypto.subtle` 处崩 —— 适配器只覆盖了 encrypt/decrypt，生成密钥那一半没接上。
 */
import { describe, test, expect, vi, afterEach } from "vite-plus/test";

const SALT = "init-capability-salt-0123456789";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
});

/**
 * 直接改真实 `crypto` 对象上的单个属性。
 * ⚠️ 不能替换整个 `crypto` 对象（`Object.create(proto)` + 拷贝方法）：Web Crypto 的方法
 * 依赖内部槽位，拷贝出来的对象一调用就抛 `Value of "this" must be of type Crypto` ——
 * 那样「能力缺失」与「探针自己坏了」长得一模一样（首版探针正是这样误报了三档全红）。
 */
function patchCrypto(pairs: Record<string, unknown>) {
  const real = globalThis.crypto;
  const saved = new Map<string, PropertyDescriptor>();
  for (const [k, v] of Object.entries(pairs)) {
    saved.set(
      k,
      Object.getOwnPropertyDescriptor(real, k) ?? { value: (real as never)[k], configurable: true },
    );
    Object.defineProperty(real, k, { value: v, configurable: true, writable: true });
  }
  return () => {
    for (const [k, d] of saved) Object.defineProperty(real, k, d);
  };
}

/** 一个不依赖 Web Crypto 的适配器（crypto-js 形态），`generateKey` 返回字符串 */
const fakeAdapter = {
  encrypt: async (data: string, key: string) => `enc:${key}:${data}`,
  decrypt: async (data: string, key: string) =>
    data.startsWith(`enc:${key}:`) ? data.slice(key.length + 5) : null,
  generateKey: async () => "adapter-generated-key",
};

async function boot(adapter?: typeof fakeAdapter) {
  vi.stubEnv("VITE_STORAGE_KEY", "");
  vi.stubEnv("VITE_SESSION_STORAGE_KEY", "");
  vi.stubEnv("VITE_CRYPTO_SALT", SALT);
  const kr = await import("../src/utils/secure-storage/key-resolver");
  const st = await import("../src/utils/secure-storage/storage");
  await kr.initSecureStorage(adapter ? { crypto: adapter } : undefined);
  return { kr, st };
}

describe("initSecureStorage — 能力门槛成员缺失不得让初始化整体 reject", () => {
  test("缺 crypto.randomUUID（有 subtle）：local dynamic 必须仍能生成密钥", async () => {
    const restore = patchCrypto({ randomUUID: undefined });
    try {
      const { kr } = await boot();
      expect(kr.getKeySource("local"), "前提：本条走的必须是 dynamic 分支").toBe("dynamic");
      expect(kr.localStorageKey, "缺 randomUUID 也必须得到非空密钥").toBeTruthy();
      expect(kr.localStorageKey!.startsWith("dev-")).toBe(true);
      expect(kr.localStorageKey, "不能退化成空串密钥（可被任何人解密）").not.toBe("dev-");
    } finally {
      restore();
    }
  });

  test("缺 crypto.randomUUID 时仍能真正完成一次加解密往返", async () => {
    const restore = patchCrypto({ randomUUID: undefined });
    try {
      const { st } = await boot();
      const store = st.createSecureStorage("local");
      await store.setItem("insecure-context", { ok: true });
      expect(localStorage.getItem("insecure-context"), "前提：密文必须真的落盘").toBeTruthy();
      expect(await store.getItem("insecure-context")).toEqual({ ok: true });
    } finally {
      restore();
    }
  });

  test("缺 crypto.subtle 但注入适配器：init 成功且 session 用适配器生成的字符串密钥", async () => {
    const restore = patchCrypto({ subtle: undefined });
    try {
      const { kr } = await boot(fakeAdapter);
      expect(kr.getKeySource("session"), "前提：session 走的必须是 dynamic 分支").toBe("dynamic");
      expect(kr.globalSessionStorageKey, "适配器的 generateKey 必须被调用").toBe(
        "adapter-generated-key",
      );
      expect(kr.sessionKey).toBeNull();
      // 字符串密钥必须同时置 isString，否则 getCurrentKey() 拿到 null 而拒绝写入
      expect(kr.sessionKeyIsString).toBe(true);
    } finally {
      restore();
    }
  });

  test("缺 crypto.subtle 且注入适配器时，session 的加解密由适配器完成", async () => {
    const restore = patchCrypto({ subtle: undefined });
    try {
      const { st } = await boot(fakeAdapter);
      const store = st.createSecureStorage("session");
      await store.setItem("adapter-session", { token: "abc" });
      const raw = sessionStorage.getItem("adapter-session");
      expect(raw, "前提：适配器路径必须真的写入").toBeTruthy();
      // 适配器的信封形态：`enc:<key>:<json>` —— 前缀里的 key 证明用的是适配器生成的字符串密钥
      expect(raw!.startsWith("enc:adapter-generated-key:"), "必须由适配器加密").toBe(true);
      const payload = raw!.slice("enc:adapter-generated-key:".length);
      expect(JSON.parse(payload).data, "载荷必须是加密前的原始对象").toEqual({ token: "abc" });
      expect(await store.getItem("adapter-session")).toEqual({ token: "abc" });
    } finally {
      restore();
    }
  });

  test("缺 crypto.subtle 且无适配器：明确报错并指引两条出路，而不是 TypeError", async () => {
    const restore = patchCrypto({ subtle: undefined });
    try {
      await expect(boot(), "无 Web Crypto 又无适配器时必须明确失败").rejects.toThrow(
        /crypto\.subtle is unavailable/,
      );
      await expect(boot()).rejects.toThrow(/custom crypto adapter/);
    } finally {
      restore();
    }
  });

  test("正对照：能力齐备时 session 仍生成 CryptoKey（不被适配器分支改写）", async () => {
    const { kr } = await boot();
    expect(kr.getKeySource("session")).toBe("dynamic");
    expect(kr.sessionKeyIsString, "有 subtle 时必须走 CryptoKey 路径").toBe(false);
    expect(kr.sessionKey).not.toBeNull();
    expect(kr.globalSessionStorageKey, "有 subtle 时不应写字符串密钥").toBeNull();
  });

  test("正对照：能力齐备时 local 仍优先用 randomUUID 的 UUID 形态", async () => {
    const { kr } = await boot();
    expect(kr.localStorageKey).toMatch(/^dev-[0-9a-f]{8}-[0-9a-f]{4}-/);
  });
});
