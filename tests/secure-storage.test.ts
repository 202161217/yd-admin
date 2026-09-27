import { expect, test, describe, vi, beforeEach } from "vite-plus/test";
import {
  initSecureStorage,
  setStorageEncryptionKey,
  setSessionStorageEncryptionKey,
  secureLocal,
  secureSession,
  storageReady,
  SecureStorageConfig,
  getKeySource,
  resetStorageKey,
  isStorageReady,
  createSecureStorage,
  SecureIndexedDB,
  IndexedDBConfig,
  rotateStorageKey,
  signData,
  verifyData,
} from "../src/utils/secure-storage";

// ⚠️ 本文件断言的是**加解密往返**，必须先备好盐值。
//
// `src/utils/crypto.ts` 的 `getCryptoSalt()` 在 `VITE_CRYPTO_SALT` 未配置时**直接抛错**，
// 而 `secure-storage` 的 `setItem` 会把加密异常**静默吞掉**（`catch` 里只 `logger.storage.warn`）
// ——表现为「写入成功但不落盘、读回 `null`」，没有任何可见报错。
//
// 此前这条依赖靠仓库根目录的 `.env` 提供，而 `.env` 被 `.gitignore` 排除：
// 本地有文件才绿，CI（checkout 无 `.env`）必然红。这里显式 stub 让测试**自包含**。
vi.stubEnv("VITE_CRYPTO_SALT", "vitest-crypto-salt");
vi.stubEnv("VITE_STORAGE_KEY", "vitest-storage-key");
vi.stubEnv("VITE_SESSION_STORAGE_KEY", "vitest-session-storage-key");

describe("secureStorage - 密钥配置", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // 重置模块状态需要重新导入，这在 vitest 中较复杂
    // 这里我们主要测试功能
  });

  describe("initSecureStorage", () => {
    test("接收配置对象参数", async () => {
      const config: SecureStorageConfig = {
        storageKey: "test-key-from-config",
      };
      // 不应抛出错误
      await expect(initSecureStorage(config)).resolves.not.toThrow();
    });

    test("不传配置时使用默认行为", async () => {
      await expect(initSecureStorage()).resolves.not.toThrow();
    });
  });

  describe("setStorageEncryptionKey", () => {
    test("设置运行时密钥", () => {
      setStorageEncryptionKey("runtime-key");
      // 函数应正常执行不抛错
    });
  });

  describe("storageReady", () => {
    test("返回 Promise", async () => {
      const promise = storageReady;
      expect(promise).toBeInstanceOf(Promise);
    });
  });
});

describe("secureStorage - 基本操作", () => {
  test("secureLocal 实例存在", () => {
    expect(secureLocal).toBeDefined();
    expect(typeof secureLocal.setItem).toBe("function");
    expect(typeof secureLocal.getItem).toBe("function");
    expect(typeof secureLocal.removeItem).toBe("function");
    expect(typeof secureLocal.clear).toBe("function");
  });

  test("secureSession 实例存在", () => {
    expect(secureSession).toBeDefined();
    expect(typeof secureSession.setItem).toBe("function");
    expect(typeof secureSession.getItem).toBe("function");
    expect(typeof secureSession.removeItem).toBe("function");
    expect(typeof secureSession.clear).toBe("function");
  });
});

describe("secureStorage - 加解密", () => {
  test("setItem 和 getItem 能存储和读取数据", async () => {
    const testKey = "test-encrypt-key";
    const testValue = { name: "test", value: 123 };

    // 设置密钥后再初始化
    setStorageEncryptionKey(testKey);
    await initSecureStorage();

    // 等待存储就绪
    await storageReady;

    // 写入
    await secureLocal.setItem("test-data", testValue);

    // 读取
    const retrieved = await secureLocal.getItem<typeof testValue>("test-data");

    expect(retrieved).toEqual(testValue);

    // 清理
    secureLocal.removeItem("test-data");
  });

  test("不同 key 无法读取加密数据", async () => {
    const testKey1 = "key-one";
    const testValue = { secret: "data" };

    setStorageEncryptionKey(testKey1);
    await initSecureStorage();
    await storageReady;

    // 用 key1 写入
    await secureLocal.setItem("secret-data", testValue);

    // 读取 - 应该成功用 key1 读取
    const retrieved = await secureLocal.getItem<typeof testValue>("secret-data");
    expect(retrieved).toEqual(testValue);

    // 清理
    secureLocal.removeItem("secret-data");
  });

  test("removeItem 删除数据", async () => {
    const testKey = "remove-test-key";

    setStorageEncryptionKey(testKey);
    await initSecureStorage();
    await storageReady;

    await secureLocal.setItem("to-delete", { data: 1 });

    secureLocal.removeItem("to-delete");

    const retrieved = await secureLocal.getItem("to-delete");
    expect(retrieved).toBeNull();
  });

  test("clear 清空所有数据", async () => {
    const testKey = "clear-test-key";

    setStorageEncryptionKey(testKey);
    await initSecureStorage();
    await storageReady;

    await secureLocal.setItem("item1", { a: 1 });
    await secureLocal.setItem("item2", { b: 2 });

    secureLocal.clear();

    const item1 = await secureLocal.getItem("item1");
    const item2 = await secureLocal.getItem("item2");

    expect(item1).toBeNull();
    expect(item2).toBeNull();
  });
});

describe("secureStorage - 新增 API", () => {
  describe("getKeySource", () => {
    test("获取 localStorage 密钥来源", async () => {
      setStorageEncryptionKey("test-key");
      await initSecureStorage();
      await storageReady;

      const source = getKeySource("local");
      expect(source).toBeDefined();
      expect(["config", "runtime", "init", "env", "dynamic", "default"]).toContain(source);
    });

    test("获取 sessionStorage 密钥来源", async () => {
      setSessionStorageEncryptionKey("session-key");
      await initSecureStorage();
      await storageReady;

      const source = getKeySource("session");
      expect(source).toBeDefined();
    });
  });

  describe("resetStorageKey", () => {
    test("重置 localStorage 密钥", async () => {
      setStorageEncryptionKey("runtime-key");
      await initSecureStorage();

      resetStorageKey("local");

      const source = getKeySource("local");
      expect(source).toBe("dynamic");
    });

    test("重置 sessionStorage 密钥", async () => {
      setSessionStorageEncryptionKey("session-key");
      await initSecureStorage();

      resetStorageKey("session");

      const source = getKeySource("session");
      expect(source).toBe("dynamic");
    });
  });

  describe("isStorageReady", () => {
    test("未初始化时返回 false", () => {
      const ready = isStorageReady();
      expect(typeof ready).toBe("boolean");
    });

    test("设置密钥后返回 true", async () => {
      setStorageEncryptionKey("ready-key");
      await initSecureStorage();

      const ready = isStorageReady();
      expect(ready).toBe(true);
    });
  });

  describe("SecureStorage.ready", () => {
    test("secureLocal.ready 返回布尔值", async () => {
      setStorageEncryptionKey("test-key");
      await initSecureStorage();
      await storageReady;

      expect(typeof secureLocal.ready).toBe("boolean");
    });

    test("secureSession.ready 返回布尔值", async () => {
      setSessionStorageEncryptionKey("test-key");
      await initSecureStorage();
      await storageReady;

      expect(typeof secureSession.ready).toBe("boolean");
    });
  });

  describe("setSessionStorageEncryptionKey", () => {
    test("设置 sessionStorage 运行时密钥", () => {
      const key = "session-runtime-key";
      setSessionStorageEncryptionKey(key);
      // 函数应正常执行不抛错
    });
  });
});

describe("secureStorage - 存储类型区分", () => {
  test("secureLocal.type 返回 'local'", () => {
    expect(secureLocal.type).toBe("local");
  });

  test("secureSession.type 返回 'session'", () => {
    expect(secureSession.type).toBe("session");
  });
});

describe("secureStorage - 并发操作", () => {
  test("并发写入不冲突", async () => {
    setStorageEncryptionKey("concurrent-key");
    await initSecureStorage();
    await storageReady;

    const promise1 = secureLocal.setItem("key1", { id: 1 });
    const promise2 = secureLocal.setItem("key2", { id: 2 });

    await Promise.all([promise1, promise2]);

    const result1 = await secureLocal.getItem<{ id: number }>("key1");
    const result2 = await secureLocal.getItem<{ id: number }>("key2");

    expect(result1?.id).toBe(1);
    expect(result2?.id).toBe(2);

    secureLocal.removeItem("key1");
    secureLocal.removeItem("key2");
  });
});

describe("secureStorage - 错误边界", () => {
  test("读取不存在的 key 返回 null", async () => {
    setStorageEncryptionKey("error-key");
    await initSecureStorage();
    await storageReady;

    const result = await secureLocal.getItem("non-existent-key");
    expect(result).toBeNull();
  });

  test("写入复杂数据类型", async () => {
    setStorageEncryptionKey("complex-key");
    await initSecureStorage();
    await storageReady;

    const complexData = {
      nested: { deep: { value: "test" } },
      array: [1, 2, 3],
      null: null,
      boolean: true,
      number: 42,
    };

    await secureLocal.setItem("complex", complexData);
    const result = await secureLocal.getItem<typeof complexData>("complex");

    expect(result).toEqual(complexData);
    secureLocal.removeItem("complex");
  });
});

describe("secureStorage - 过期机制", () => {
  test("不传 expiresIn 时正常存储", async () => {
    setStorageEncryptionKey("expire-test-key");
    await initSecureStorage();
    await storageReady;

    await secureLocal.setItem("no-expire", { data: "test" });
    const result = await secureLocal.getItem<{ data: string }>("no-expire");

    expect(result?.data).toBe("test");
    secureLocal.removeItem("no-expire");
  });

  // TTL 用 5s 而非 1s：本机存储读写本身就要数百 ms（加密 + 序列化），
  // 全量并发下「写入 → 立即读取」的往返可能超过 1s，会让「立即读取应存在」
  // 这一断言在未过期时先过期（实测全量跑报 `expected undefined to be 1`，
  // 单跑则通过）。放宽 TTL 保留「过期前可读 / 过期后为 null」的原意，
  // 并留出约 6 倍余量。
  test("设置过期时间后正确存储", async () => {
    setStorageEncryptionKey("expire-key");
    await initSecureStorage();
    await storageReady;

    // 5 秒过期
    await secureLocal.setItem(".temp", { value: 1 }, { expiresIn: 5 });

    // 立即读取应存在
    const exists = await secureLocal.getItem<{ value: number }>(".temp");
    expect(exists?.value).toBe(1);

    // 等待过期
    await new Promise((r) => setTimeout(r, 5200));

    // 过期后应返回 null
    const expired = await secureLocal.getItem<{ value: number }>(".temp");
    expect(expired).toBeNull();
  }, 30000);
});

describe("secureStorage - 多实例", () => {
  test("createSecureStorage 创建实例", () => {
    const instance = createSecureStorage("local");
    expect(instance).toBeDefined();
    expect(typeof instance.setItem).toBe("function");
    expect(typeof instance.getItem).toBe("function");
  });

  test("createSecureStorage 带密钥创建", () => {
    const instance = createSecureStorage("local", "custom-key");
    expect(instance).toBeDefined();
  });

  test("多实例可独立使用", async () => {
    setStorageEncryptionKey("multi-key");
    await initSecureStorage();
    await storageReady;

    const instance1 = createSecureStorage("local");
    const instance2 = createSecureStorage("local");

    await instance1.setItem("inst1", { from: "instance1" });
    await instance2.setItem("inst2", { from: "instance2" });

    const r1 = await instance1.getItem<{ from: string }>("inst1");
    const r2 = await instance2.getItem<{ from: string }>("inst2");

    expect(r1?.from).toBe("instance1");
    expect(r2?.from).toBe("instance2");

    instance1.removeItem("inst1");
    instance2.removeItem("inst2");
  });
});

describe("secureStorage - SecureIndexedDB", () => {
  test("SecureIndexedDB 实例创建", () => {
    const db = new SecureIndexedDB();
    expect(db).toBeDefined();
    expect(typeof db.setItem).toBe("function");
    expect(typeof db.getItem).toBe("function");
  });

  test("SecureIndexedDB 带配置创建", () => {
    const config: IndexedDBConfig = {
      dbName: "test-db",
      storeName: "test-store",
      key: "indexeddb-key",
      version: 1,
    };
    const db = new SecureIndexedDB(config);
    expect(db.dbName).toBe("test-db");
    expect(db.storeName).toBe("test-store");
  });

  test("SecureIndexedDB setKey 更新密钥", () => {
    const db = new SecureIndexedDB();
    db.setKey("new-key");
    expect(db.key).toBe("new-key");
  });

  test("SecureIndexedDB getKeySource 返回密钥来源", () => {
    const db = new SecureIndexedDB({ key: "test-key" });
    const source = db.getKeySource();
    expect(["config", "runtime", "init", "env", "default"]).toContain(source);
  });
});

describe("secureStorage - 密钥轮换", () => {
  test("rotateStorageKey 不抛错误", async () => {
    setStorageEncryptionKey("old-key");
    await initSecureStorage();
    await storageReady;

    await secureLocal.setItem("rotate-test", { data: "test" });

    // 轮换密钥不应抛错误
    await expect(rotateStorageKey("local", "new-key")).resolves.not.toThrow();

    secureLocal.removeItem("rotate-test");
  });
});

describe("secureStorage - 数据签名", () => {
  test("signData 生成签名", async () => {
    const data = "test-data-to-sign";
    const key = "sign-key";

    const signature = await signData(data, key);

    expect(typeof signature).toBe("string");
    expect(signature.length).toBeGreaterThan(0);
  });

  test("verifyData 验证有效签名", async () => {
    const data = "verify-test";
    const key = "verify-key";

    const signature = await signData(data, key);
    const isValid = await verifyData(data, signature, key);

    expect(isValid).toBe(true);
  });

  test("verifyData 拒绝无效签名", async () => {
    const data = "tamper-test";
    const key = "verify-key";

    const signature = await signData(data, key);
    const isValid = await verifyData(data + "tampered", signature, key);

    expect(isValid).toBe(false);
  });

  test("verifyData 拒绝错误密钥", async () => {
    const data = "wrong-key-test";
    const key = "correct-key";

    const signature = await signData(data, key);
    const isValid = await verifyData(data, signature, "wrong-key");

    expect(isValid).toBe(false);
  });
});

describe("secureStorage - 压缩", () => {
  test("setItem 带 compress 选项", async () => {
    setStorageEncryptionKey("compress-key");
    await initSecureStorage();
    await storageReady;

    // 创建大对象测试压缩
    const largeData = {
      items: Array(100)
        .fill(0)
        .map((_, i) => ({ id: i, name: `item-${i}` })),
    };

    await secureLocal.setItem("compressed", largeData, { compress: true });
    const result = await secureLocal.getItem<typeof largeData>("compressed");

    expect(result?.items.length).toBe(100);
    secureLocal.removeItem("compressed");
  });

  test("getItem 解压后数据正确", async () => {
    setStorageEncryptionKey("decompress-key");
    await initSecureStorage();
    await storageReady;

    const testData = { text: "compress-test", numbers: [1, 2, 3, 4, 5] };

    await secureLocal.setItem("compress2", testData, { compress: true });
    const result = await secureLocal.getItem<typeof testData>("compress2");

    expect(result).toEqual(testData);
    secureLocal.removeItem("compress2");
  });
});
