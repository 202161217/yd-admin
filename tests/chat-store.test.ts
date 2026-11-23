/**
 * 会话 store（R16）测试：CRUD、activeId 语义、持久化开关、加密落盘、导入导出。
 *
 * ## 为什么**不 mock** `secure-storage`，走真实实现
 *
 * `vi.mock("../src/utils/secure-storage")` 在本环境**是生效的**（vite 会归一模块 id，
 * 无扩展名 barrel 与 store 侧的 `"../../utils/secure-storage/index.js"` 解析到同一模块；
 * 探针实证 `secureLocal.setItem === mocks.setItem` 为 `true`、store 的写入确实进了 mock）。
 * 但本文件刻意**不用**它，走真实实现（与 `secure-storage.test.ts` 一致），因为：
 *
 * 1. 能真正验证「**加密**落盘」这条安全约束——密文里不该出现明文（mock 掉就只剩「调了几次」）；
 * 2. 「数据损坏」类用例需要真实的解密 / 结构校验行为，mock 掉就测不到（非密文会被
 *    `secureLocal.getItem` 解密失败后 removeItem 并返回 null，走的是另一条分支）。
 *
 * ⚠️ 若日后改成 mock：mock 的 `setItem` **必须真的写入**（或把 `waitForPersisted` 换成
 * 等 mock 调用）。用 `vi.fn()` 空实现会让所有「等落盘」的用例超时——这正是本文件最初
 * 14 例失败的根因，**与模块解析无关**。
 *
 * ## ⚠️ 不要用 `vi.spyOn(Storage.prototype, ...)` 来统计/拦截本 store 的落盘
 *
 * 实测（happy-dom）：`Storage.prototype.setItem` 是一个 **bound function**
 * （`localStorage.setItem.name === "bound setItem"`，且 `localStorage.setItem !==
 * Storage.prototype.setItem`）。于是原型 spy 只能拦到**测试文件自己**发起的
 * `localStorage.setItem(...)`，**拦不到 `secureLocal` 内部发起的写入**——store 照写不误、
 * spy 计数恒为 0。表现为「明明落盘了，却断言只写了一次 → 得到 0 次」。
 *
 * 反过来，`vi.spyOn(localStorage, "setItem")` 虽然能拦到，但 `vi.restoreAllMocks()`
 * 在本环境**恢复不掉**实例上的 spy，会泄漏到同文件后续用例（实测：前一个用例的
 * `throw` 实现让后面的用例集体失败）。
 *
 * 结论——本文件的两条准则：
 * 1. **要计数/验证「只写一次」**：用**观测断言**（密文是否变化，见「防抖」用例）。
 * 2. **要制造失败**：`vi.spyOn(secureLocal, "setItem" | "getItem")` + `mockRejectedValue`，
 *    **只 mock、不 pass-through**（pass-through spy 会吞掉调用、静默不落盘）。
 */
import { describe, test, expect, vi, afterEach, beforeEach, beforeAll } from "vite-plus/test";
import { createPinia, setActivePinia } from "pinia";
import { CHAT_STORE_STORAGE_KEY, useChatStore } from "../src/stores/chat";
import type { AiChatMessage } from "../src/types/ai-message";
import {
  AI_CHAT_SESSION_FORMAT,
  AI_CHAT_SESSION_VERSION,
  parseChatSnapshot,
} from "../src/types/ai-session";
import { secureLocal, setStorageEncryptionKey } from "../src/utils/secure-storage";

// ⚠️ 加密链路要求 `VITE_CRYPTO_SALT`：`src/utils/crypto.ts` 的 `getCryptoSalt()`
// 在未配置时直接抛错，而 `secure-storage` 的 `setItem` 会**静默吞掉**该异常
// （`catch` 里只 warn）→ 表现为「写入成功但读回 null、零报错」，本文件所有
// 「等落盘」用例都会因此超时或断言失败。
//
// 此前靠仓库根目录 `.env` 提供，而 `.env` 被 gitignore 排除：本地有文件才绿、CI 必然红。
// ⚠️ 必须放在**模块顶层且在 `beforeAll` 之前**——下面的 `beforeAll` 会预热加密链路
// （真实发起一次 AES-GCM 写入），若此时 salt 还没 stub，预热本身就抛错、白跑。
// 本文件 `afterEach` 只调 `vi.restoreAllMocks()`，不会清理 env stub，故顶层设置足够。
vi.stubEnv("VITE_CRYPTO_SALT", "vitest-crypto-salt");

type ChatStore = ReturnType<typeof useChatStore>;
/** 本用例创建过的全部 store —— `afterEach` 逐个关掉持久化，防跨用例定时器泄漏 */
const createdStores: ChatStore[] = [];

/** 测试用加密密钥（`secureLocal` 的 AES-GCM 需要先有密钥才能写入） */
const TEST_KEY = "test-key-chat-store";

/**
 * 创建 store 并登记。
 *
 * ⚠️ 一个用例里常常要创建**多个** store（先造种子数据，再新建实例验证恢复）。
 * 只记住最后一个，会让先前那些的防抖定时器活到**后续用例**里落地 ——
 * 表现为「这个用例明明没开持久化，存储里却有数据」。
 */
function setupStore(): ChatStore {
  const instance = useChatStore();
  createdStores.push(instance);
  return instance;
}

function msg(overrides: Partial<AiChatMessage> = {}): AiChatMessage {
  return { id: "m1", role: "user", content: "你好", ...overrides };
}

/** 轮询等待条件成立（真实定时器下比固定 sleep 稳，且失败时能立刻暴露） */
async function waitFor(cond: () => boolean, timeout = 3000): Promise<void> {
  const start = Date.now();
  while (!cond()) {
    if (Date.now() - start > timeout) throw new Error("waitFor 超时：条件始终未成立");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 在 `windowMs` 内轮询采样落盘密文，返回**出现过多少个不同的值**。
 *
 * 为什么这样数写入次数：AES-GCM 每次加密都用**新的随机 IV**，所以每次写入产出的密文都不同
 * ——「不同密文的个数」就是「写入次数」的可观测下界。比 `Storage.prototype` spy 可靠
 * （原型 spy 拦不到 `secureLocal` 的内部调用，见文件头），也不受 pass-through spy
 * 吞调用的影响。
 *
 * ⚠️ 采样间隔必须**小于**被观测写入之间的最小间隔，否则两次写入会落在同一次采样里被漏掉。
 * 所以调用方要把「错误实现下会产生的写入」在时间上拉开（见「防抖」用例的改动节奏）。
 */
async function sampleDistinctWrites(windowMs: number, intervalMs = 5): Promise<Set<string>> {
  const seen = new Set<string>();
  const deadline = Date.now() + windowMs;
  while (Date.now() < deadline) {
    const raw = storedRaw();
    if (raw !== null) seen.add(raw);
    await sleep(intervalMs);
  }
  return seen;
}

function storedRaw(key: string = CHAT_STORE_STORAGE_KEY): string | null {
  return localStorage.getItem(key);
}

/** 等落盘完成并返回密文 */
async function waitForPersisted(key: string = CHAT_STORE_STORAGE_KEY): Promise<string> {
  await waitFor(() => storedRaw(key) !== null);
  return storedRaw(key) as string;
}

/**
 * 读回并解析落盘快照。
 *
 * 注意 store 存进去的是**序列化后的 JSON 字符串**，`secureLocal.getItem` 原样返回它，
 * 所以这里必须再走一次 `parseChatSnapshot`（而不是直接当成对象用）。
 */
async function readPersistedSnapshot() {
  const raw = await secureLocal.getItem<unknown>(CHAT_STORE_STORAGE_KEY);
  const result = parseChatSnapshot(raw);
  if (!result.ok) throw new Error(`落盘内容无法解析：${result.error}`);
  return result;
}

beforeEach(() => {
  setActivePinia(createPinia());
  localStorage.clear();
  setStorageEncryptionKey(TEST_KEY);
});

/**
 * 预热加密链路（**必需**）。
 *
 * 实测：本环境**首次** AES-GCM 写入要 **~760ms**（密钥派生 + WebCrypto 初始化），
 * 之后每次只要 2~3ms。不预热的话，「采样窗口内数不同密文个数」这类**依赖精确时序**的
 * 断言会被这一次性开销整段吃掉——采样窗口里一个写入都看不到，用例假失败。
 * （这也解释了本文件历史上那些「明明功能正常却断言不到」的诡异失败。）
 */
beforeAll(async () => {
  setStorageEncryptionKey(TEST_KEY);
  await secureLocal.setItem("__crypto_warmup__", 1);
  localStorage.clear();
});

afterEach(async () => {
  // ⚠️ 必须**逐个**显式关掉：否则挂起的防抖定时器会在**后续用例**里落地，
  // 让「未写入」类断言间歇性失败（R14 已在 secure-storage 上踩过）。
  for (const instance of createdStores) instance.disablePersistence();
  createdStores.length = 0;
  vi.restoreAllMocks();

  // 等在途的异步写入收尾，再**反复**清空直到确实干净。
  //
  // 为什么要反复：`secureLocal.setItem` 内部的 AES-GCM 是异步的，用例结束时可能
  // 还有一次写入没落盘；`disablePersistence()` 会让它在落盘后自行撤销（见 store 的
  // `saveEpoch`），而撤销本身也是异步的。只 clear 一次的话，那次写入会落在
  // **下一个用例**的 beforeEach 之后 —— 表现为「这个用例明明没开持久化，存储里却有
  // 数据」，或者 `waitFor(() => storedRaw() !== null)` 被残留数据提前满足、
  // 于是 spy 计数为 0。
  const deadline = Date.now() + 300;
  localStorage.clear();
  while (localStorage.length > 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    localStorage.clear();
  }
});

describe("chat store / 默认状态", () => {
  test("会话为空、无 activeId、持久化关闭", () => {
    const s = setupStore();
    expect(s.sessions).toEqual([]);
    expect(s.activeId).toBe("");
    expect(s.activeSession).toBeNull();
    expect(s.sessionCount).toBe(0);
    expect(s.persistenceEnabled).toBe(false);
  });
});

describe("chat store / 会话 CRUD", () => {
  test("createSession 追加并设为当前会话", () => {
    const s = setupStore();
    const first = s.createSession();
    const second = s.createSession();

    expect(s.sessionCount).toBe(2);
    expect(s.sessions.map((x) => x.id)).toEqual([first.id, second.id]);
    expect(s.activeId).toBe(second.id);
    expect(s.activeSession?.id).toBe(second.id);
  });

  test("createSession 返回的是 store 内的那个对象（引用相等）", () => {
    const s = setupStore();
    const session = s.createSession();
    // 直接返回 `createChatSession()` 的产物时这里会失败：两者引用不等，
    // 调用方就地改返回值不会反映到 store（改了但界面/持久化没反应，且不报错）
    expect(s.findSession(session.id)).toBe(session);

    session.title = "就地改标题";
    expect(s.sessions[0]?.title).toBe("就地改标题");
  });

  test("createSession 接受 overrides", () => {
    const s = setupStore();
    const session = s.createSession({ id: "fixed", title: "预设标题" });
    expect(session.id).toBe("fixed");
    expect(session.title).toBe("预设标题");
  });

  test("deleteSession 删非当前会话时 activeId 不变", () => {
    const s = setupStore();
    const a = s.createSession();
    const b = s.createSession();
    s.createSession();
    s.setActiveSession(a.id);

    expect(s.deleteSession(b.id)).toBe(true);
    expect(s.activeId).toBe(a.id);
    expect(s.sessionCount).toBe(2);
  });

  test("删除当前会话 → activeId 落到后一个", () => {
    const s = setupStore();
    s.createSession();
    const middle = s.createSession();
    const last = s.createSession();
    s.setActiveSession(middle.id);

    s.deleteSession(middle.id);
    expect(s.activeId).toBe(last.id);
  });

  test("删除当前会话且它是最后一个 → activeId 落到前一个", () => {
    const s = setupStore();
    const first = s.createSession();
    const last = s.createSession();
    s.setActiveSession(last.id);

    s.deleteSession(last.id);
    expect(s.activeId).toBe(first.id);
  });

  test("删除唯一会话 → activeId 清空（不留悬空 id）", () => {
    const s = setupStore();
    const only = s.createSession();
    s.deleteSession(only.id);

    expect(s.activeId).toBe("");
    expect(s.activeSession).toBeNull();
  });

  test("deleteSession 未知 id 返回 false 且不改动", () => {
    const s = setupStore();
    s.createSession();
    expect(s.deleteSession("nope")).toBe(false);
    expect(s.sessionCount).toBe(1);
  });

  test("renameSession 更新标题与 updatedAt", () => {
    const s = setupStore();
    const session = s.createSession({ updatedAt: 1 });
    expect(s.renameSession(session.id, "新标题")).toBe(true);
    expect(session.title).toBe("新标题");
    expect(session.updatedAt).toBeGreaterThan(1);
  });

  test("renameSession 未知 id 返回 false", () => {
    const s = setupStore();
    expect(s.renameSession("nope", "x")).toBe(false);
  });

  test("updateSession 只接受元信息字段", () => {
    const s = setupStore();
    const session = s.createSession();
    expect(s.updateSession(session.id, { title: "T", createdAt: 5 })).toBe(true);
    expect(session.title).toBe("T");
    expect(session.createdAt).toBe(5);
  });

  test("touch 刷新 updatedAt", () => {
    const s = setupStore();
    const session = s.createSession({ updatedAt: 1 });
    expect(s.touch(session.id)).toBe(true);
    expect(session.updatedAt).toBeGreaterThan(1);
  });

  test("setActiveSession 校验存在性（空串用于清空选择）", () => {
    const s = setupStore();
    const session = s.createSession();

    expect(s.setActiveSession(session.id)).toBe(true);
    expect(s.setActiveSession("nope")).toBe(false);
    expect(s.activeId).toBe(session.id);
    expect(s.setActiveSession("")).toBe(true);
    expect(s.activeId).toBe("");
  });

  test("setMessages 替换消息并刷新 updatedAt", () => {
    const s = setupStore();
    const session = s.createSession({ updatedAt: 1 });
    expect(s.setMessages(session.id, [msg()])).toBe(true);
    expect(session.messages).toHaveLength(1);
    expect(session.updatedAt).toBeGreaterThan(1);
  });

  test("setMessages 在无标题时自动推导（取首条 user 消息）", () => {
    const s = setupStore();
    const session = s.createSession();
    s.setMessages(session.id, [
      msg({ role: "assistant", content: "先说" }),
      msg({ content: "帮我写测试" }),
    ]);
    expect(session.title).toBe("帮我写测试");
  });

  test("setMessages 不覆盖已有标题（用户改过的要保留）", () => {
    const s = setupStore();
    const session = s.createSession({ title: "我起的名字" });
    s.setMessages(session.id, [msg({ content: "别的文本" })]);
    expect(session.title).toBe("我起的名字");
  });

  test("setMessages 未知 id 返回 false", () => {
    const s = setupStore();
    expect(s.setMessages("nope", [])).toBe(false);
  });

  test("appendMessages 追加而不是替换", () => {
    const s = setupStore();
    const session = s.createSession();
    s.setMessages(session.id, [msg({ id: "a" })]);
    expect(s.appendMessages(session.id, [msg({ id: "b" }), msg({ id: "c" })])).toBe(true);
    expect(session.messages.map((m) => m.id)).toEqual(["a", "b", "c"]);
  });

  test("appendMessages 也会推导标题", () => {
    const s = setupStore();
    const session = s.createSession();
    s.appendMessages(session.id, [msg({ content: "追加的首条" })]);
    expect(session.title).toBe("追加的首条");
  });

  test("clearAll 清空会话与 activeId", () => {
    const s = setupStore();
    s.createSession();
    s.createSession();
    s.clearAll();
    expect(s.sessions).toEqual([]);
    expect(s.activeId).toBe("");
  });

  test("findSession 返回引用（就地改后能观察到）", () => {
    const s = setupStore();
    const session = s.createSession();
    expect(s.findSession(session.id)).toBe(session);
    expect(s.findSession("nope")).toBeNull();
  });
});

describe("chat store / 持久化默认关闭（安全约束）", () => {
  test("未调用 enablePersistence 时，任何改动都不写存储", async () => {
    const s = setupStore();

    s.createSession();
    s.setMessages(s.activeId, [msg()]);
    s.renameSession(s.activeId, "改名");
    // 等足防抖时长，确认没有任何写入发生
    await new Promise((resolve) => setTimeout(resolve, 80));

    expect(storedRaw()).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(s.persistenceEnabled).toBe(false);
  });

  test("未开启时 saveNow() 是 no-op", async () => {
    const s = setupStore();
    s.createSession();
    await s.saveNow();
    expect(storedRaw()).toBeNull();
  });

  test("未开启时 restoreFromStorage() 仍可显式调用（恢复与开关解耦）", async () => {
    // 先造一份真实落盘数据
    const seed = setupStore();
    await seed.enablePersistence({ restore: false, debounce: 0 });
    seed.createSession({ id: "s1", title: "恢复的会话" });
    await waitForPersisted();
    seed.disablePersistence();

    setActivePinia(createPinia());
    const fresh = setupStore();
    expect(await fresh.restoreFromStorage()).toBe(true);
    expect(fresh.sessionCount).toBe(1);
    expect(fresh.activeId).toBe("s1");
    expect(fresh.sessions[0]?.title).toBe("恢复的会话");
    // 恢复本身不应开启持久化
    expect(fresh.persistenceEnabled).toBe(false);
  });
});

describe("chat store / 持久化开启与加密落盘", () => {
  test("enablePersistence 后改动会写入加密存储（明文不出现在 localStorage）", async () => {
    const s = setupStore();
    expect(await s.enablePersistence({ restore: false, debounce: 0 })).toBe(false);
    expect(s.persistenceEnabled).toBe(true);

    const session = s.createSession({ id: "secret-session-id-9f3a", title: "机密会话标题" });
    s.setMessages(session.id, [msg({ content: "机密对话正文" })]);
    const raw = await waitForPersisted();

    // 加密约束：会话内容不得以明文形式出现在 localStorage。
    //
    // ⚠️ 探针串必须**够长且有辨识度**：密文是 base64，短串（如 `"s1"`、`"id"`）在几百个
    // 字符里几乎必然作为子串出现，那种断言会假失败——而且真正漏了明文也照样能通过。
    expect(raw).not.toContain("机密会话标题");
    expect(raw).not.toContain("机密对话正文");
    expect(raw).not.toContain("secret-session-id-9f3a");
  });

  test("持久化监听的是变更序号，不是深层遍历（2026-11-02 改造）", async () => {
    const s = setupStore();
    await s.enablePersistence({ restore: false, debounce: 0 });
    const session = s.createSession({ id: "dirty-1" });
    await waitForPersisted();
    // ⚠️ 先取基线，且要等 appendMessages 的那次写入**真正落盘**（密文变化），
    //    不能用 waitForPersisted —— 它只等「非 null」，第二次调用会立刻返回旧值。
    const beforeMethod = storedRaw();

    // 契约①：走 store 方法 → 触发保存
    s.appendMessages(session.id, [msg({ content: "method-write" })]);
    await waitFor(() => storedRaw() !== beforeMethod);
    const afterMethod = storedRaw();
    expect(afterMethod).not.toBe(beforeMethod);

    // 契约②：绕过方法直接改深层属性 → **不**触发保存（这是 deep watch 改计数器的
    // 明确取舍：以 store 方法为唯一写路径，避免流式期间每个 chunk 都全量遍历）
    const live = s.findSession(session.id)!;
    live.messages.push(msg({ content: "bypass-write" }));
    await new Promise((r) => setTimeout(r, 80));
    expect(storedRaw()).toBe(afterMethod);

    // 契约③：touch() 是手动信号出口 —— 绕过方法改完调它，保存恢复
    s.touch(session.id);
    await waitFor(() => storedRaw() !== afterMethod);
    expect(storedRaw()).not.toBe(afterMethod);
  });

  test("落盘数据可被 restoreFromStorage 还原（往返）", async () => {
    const s = setupStore();
    await s.enablePersistence({ restore: false, debounce: 0 });
    const session = s.createSession({ id: "s1", title: "往返" });
    s.setMessages(session.id, [
      msg({ content: "问题" }),
      msg({ id: "m2", role: "assistant", content: "回答" }),
    ]);
    await waitForPersisted();

    setActivePinia(createPinia());
    const fresh = setupStore();
    expect(await fresh.restoreFromStorage()).toBe(true);
    expect(fresh.activeId).toBe("s1");
    expect(fresh.sessions[0]?.messages.map((m) => m.content)).toEqual(["问题", "回答"]);
  });

  test("写入前经过清洗：interrupt 与未完成状态不进存储", async () => {
    const s = setupStore();
    await s.enablePersistence({ restore: false, debounce: 0 });
    const session = s.createSession({ id: "s1" });
    s.setMessages(session.id, [
      msg({ status: "streaming", interrupt: { toolCallId: "t", toolName: "search" } }),
    ]);
    await waitForPersisted();

    setActivePinia(createPinia());
    const fresh = setupStore();
    await fresh.restoreFromStorage();
    const restored = fresh.sessions[0]?.messages[0];
    expect(restored?.interrupt).toBeUndefined();
    expect(restored?.status).toBe("aborted");
  });

  test("防抖：连续改动只落盘一次", async () => {
    const s = setupStore();
    await s.enablePersistence({ restore: false, debounce: 50 });

    // 改动之间**刻意拉开 25ms**：若防抖失效（每次改动各起一个定时器），会在
    // t≈50 / 75 / 100 / 125 各写一次，四次写入间隔 25ms > 采样间隔 5ms，
    // 于是能被逐个采到。全部挤在同一个 tick 里的话，采样是分不出来的
    // （这也是最初用「密文是否稳定」判据时证伪不出来的原因）。
    const session = s.createSession();
    await sleep(25);
    s.setMessages(session.id, [msg()]);
    await sleep(25);
    s.renameSession(session.id, "A");
    await sleep(25);
    s.renameSession(session.id, "B");

    // 正确实现：只在最后一次改动后 50ms 写一次 → 全程只有 1 个不同密文
    const seen = await sampleDistinctWrites(400);
    expect(seen.size).toBe(1);

    // 而且这一次写入必须是**合并后的最终状态**，不是第一次改动时的快照——
    // 否则「只写一次」可以靠「后面的改动全丢了」来蒙混过关。
    const snapshot = await readPersistedSnapshot();
    expect(snapshot.sessions[0]?.title).toBe("B");
    expect(snapshot.sessions[0]?.messages).toHaveLength(1);
  });

  /**
   * ⚠️ 防抖时长必须归一，否则「限制写入频率」这层保护会被静默绕过。
   *
   * `options.debounce ?? 默认值` 只挡 `undefined`：`NaN` / `Infinity` / 负数都会进
   * `setTimeout`，浏览器把非法延时钳到 ≈0ms ⇒ **每次改动都立刻加密落盘**
   * （AES-GCM 异步）。流式输出时消息每帧都在变，主线程被加密循环占满，且无任何报错。
   * 观测点是密文变化次数（与上面「防抖」用例同口径）：真防抖下全程只有 1 份密文。
   */
  for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, -100]) {
    test(`debounce=${String(bad)} 回落到默认 300ms，连续改动只落盘一次`, async () => {
      const s = setupStore();
      await s.enablePersistence({ restore: false, debounce: bad });

      const session = s.createSession();
      await sleep(25);
      s.setMessages(session.id, [msg()]);
      await sleep(25);
      s.renameSession(session.id, "X");
      await sleep(25);
      s.renameSession(session.id, "Y");

      const seen = await sampleDistinctWrites(700);
      expect(seen.size).toBe(1);
      const snapshot = await readPersistedSnapshot();
      expect(snapshot.sessions[0]?.title).toBe("Y");
    });
  }

  test("debounce=0 保留为合法值（显式关闭防抖）", async () => {
    const s = setupStore();
    await s.enablePersistence({ restore: false, debounce: 0 });
    s.createSession();
    await waitForPersisted();
    expect(storedRaw()).not.toBeNull();
  });

  test("自定义存储键生效", async () => {
    const s = setupStore();
    await s.enablePersistence({ restore: false, debounce: 0, key: "my-key" });
    s.createSession();
    await waitForPersisted("my-key");
    expect(storedRaw(CHAT_STORE_STORAGE_KEY)).toBeNull();
  });

  test("重复 enablePersistence 返回 false，且不改动已生效的配置", async () => {
    const s = setupStore();
    expect(await s.enablePersistence({ restore: false, debounce: 0, key: "first-key" })).toBe(
      false,
    );
    expect(await s.enablePersistence({ restore: false, debounce: 0, key: "second-key" })).toBe(
      false,
    );
    expect(s.persistenceEnabled).toBe(true);

    s.createSession({ id: "s1" });
    await waitForPersisted("first-key");

    // 第二次调用必须在**改动 `storageKey` / `debounceMs` 之前**就提前返回——否则会话会被
    // 写到另一个键上，消费方看到的现象是「旧键的数据凭空消失、新键多出一份」。
    // 这是本条用例真正有判别力的断言：把 early-return 往下挪一行就会失败。
    expect(storedRaw("second-key")).toBeNull();
    expect(s.sessionCount).toBe(1);

    // 说明：这里**刻意不做**「数不同密文个数」那套断言。`scheduleSave` 共用同一个
    // `saveTimer`（后一次 `clearTimeout` 掉前一次），所以即便真的注册了两个 `watch`，
    // 也只会落盘一次——「重复订阅」在本实现下**没有可观测的行为差异**，
    // 硬凑一条断言只会得到一条永远为真、看不出回归的假护栏。
    // 真正的防线是 `enablePersistence` 开头那句 early-return，由上面的 `second-key` 断言守住。
  });

  test("enablePersistence 默认先恢复，返回是否恢复成功", async () => {
    const seed = setupStore();
    await seed.enablePersistence({ restore: false, debounce: 0 });
    seed.createSession({ id: "s1" });
    await waitForPersisted();
    seed.disablePersistence();

    setActivePinia(createPinia());
    const fresh = setupStore();
    expect(await fresh.enablePersistence({ debounce: 0 })).toBe(true);
    expect(fresh.sessionCount).toBe(1);
  });

  test("存储里没有数据时 enablePersistence 返回 false 但已开启", async () => {
    const s = setupStore();
    expect(await s.enablePersistence({ debounce: 0 })).toBe(false);
    expect(s.persistenceEnabled).toBe(true);
  });

  test("restore: false 时不读存储", async () => {
    const spy = vi.spyOn(secureLocal, "getItem");
    const s = setupStore();
    await s.enablePersistence({ restore: false, debounce: 0 });
    expect(spy).not.toHaveBeenCalled();
  });

  test("恢复时 activeId 悬空 → 落到第一个会话", async () => {
    // 直接写入一份 activeId 指向不存在会话的快照（外部改过 / 会话被单独删除过）
    await secureLocal.setItem(CHAT_STORE_STORAGE_KEY, {
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION,
      exportedAt: Date.now(),
      activeId: "已删除的会话",
      sessions: [
        { id: "s1", title: "", messages: [], createdAt: 1, updatedAt: 1 },
        { id: "s2", title: "", messages: [], createdAt: 2, updatedAt: 2 },
      ],
    });

    const s = setupStore();
    expect(await s.restoreFromStorage()).toBe(true);
    expect(s.sessions.map((x) => x.id)).toEqual(["s1", "s2"]);
    expect(s.activeId).toBe("s1");
  });

  test("存储内容无法解密 → 当作没有数据（不抛错、不清空现有会话）", async () => {
    const s = setupStore();
    s.createSession({ id: "existing" });

    // 非密文：`secureLocal.getItem` 解密失败会自行 removeItem 并返回 null，
    // 于是走「读不到数据」分支，**不会**走到 parseChatSnapshot 的结构告警
    localStorage.setItem(CHAT_STORE_STORAGE_KEY, "不是密文也不是 JSON");
    expect(await s.restoreFromStorage()).toBe(false);
    expect(s.sessions.map((x) => x.id)).toEqual(["existing"]);
  });

  test("存储内容能解密但结构不符 → 告警并忽略", async () => {
    const s = setupStore();
    s.createSession({ id: "existing" });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    // 用**真实加密**写一份「不是会话快照」的内容，才能走到结构校验分支
    await secureLocal.setItem(CHAT_STORE_STORAGE_KEY, { format: "别的东西", version: 1 });
    expect(await s.restoreFromStorage()).toBe(false);
    expect(warn).toHaveBeenCalled();
    expect(s.sessions.map((x) => x.id)).toEqual(["existing"]);

    warn.mockRestore();
  });

  test("读取抛错时安全降级（不把启动路径炸掉）", async () => {
    const s = setupStore();
    s.createSession({ id: "existing" });

    // 在**协作方**这一层注入失败：`secureLocal` 才是 store 真正的依赖边界。
    // 不用 `Storage.prototype` 的原因见文件头注释（原型 spy 拦不到 secureLocal 内部调用，
    // 断言会静默落空 → 看起来在测错误路径，实际什么都没测）。
    vi.spyOn(secureLocal, "getItem").mockRejectedValue(new Error("localStorage 不可用"));

    await expect(s.restoreFromStorage()).resolves.toBe(false);
    // 恢复失败不该清掉内存里已有的会话
    expect(s.sessions.map((x) => x.id)).toEqual(["existing"]);
  });

  test("写入抛错时安全降级（配额超限不打断对话）", async () => {
    const s = setupStore();
    await s.enablePersistence({ restore: false, debounce: 0 });
    vi.spyOn(secureLocal, "setItem").mockRejectedValue(new Error("配额超限"));

    s.createSession();
    await expect(s.saveNow()).resolves.toBeUndefined();
    // 失败也不该把 store 弄成「不可用」状态
    expect(s.persistenceEnabled).toBe(true);
    expect(s.sessionCount).toBe(1);

    // 依赖恢复后必须还能正常落盘 —— 否则「吞掉错误」可能掩盖了半途损坏的状态
    vi.restoreAllMocks();
    await s.saveNow();
    expect(storedRaw()).not.toBeNull();
  });

  test("disablePersistence 取消挂起中的写入（关了就不该再写）", async () => {
    const s = setupStore();
    await s.enablePersistence({ restore: false, debounce: 60 });

    s.createSession();
    s.disablePersistence();
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(storedRaw()).toBeNull();
    expect(s.persistenceEnabled).toBe(false);
  });

  test("关闭后再改动也不写", async () => {
    const s = setupStore();
    await s.enablePersistence({ restore: false, debounce: 0 });
    s.disablePersistence();

    s.createSession();
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(storedRaw()).toBeNull();
  });

  test("clearPersisted 删除落盘数据（不影响内存会话）", async () => {
    const s = setupStore();
    await s.enablePersistence({ restore: false, debounce: 0 });
    s.createSession();
    await waitForPersisted();

    await s.clearPersisted();
    expect(storedRaw()).toBeNull();
    expect(s.sessionCount).toBe(1);
  });

  test("saveNow 立即落盘（不等防抖）", async () => {
    const s = setupStore();
    // 防抖设得很长，只有 saveNow 能立即落盘
    await s.enablePersistence({ restore: false, debounce: 5000 });
    s.createSession({ id: "s1" });

    await s.saveNow();
    expect(storedRaw()).not.toBeNull();
  });
});

describe("chat store / 导入导出", () => {
  test("exportSessions ↔ importSessions 往返", async () => {
    const s = setupStore();
    const a = s.createSession({ id: "s1", title: "A" });
    s.setMessages(a.id, [msg({ content: "问题" })]);
    s.createSession({ id: "s2", title: "B" });

    const text = s.exportSessions();

    s.clearAll();
    expect(s.sessionCount).toBe(0);

    const result = await s.importSessions(text);
    expect(result).toEqual({ ok: true, imported: 2 });
    expect(s.sessions.map((x) => x.id)).toEqual(["s1", "s2"]);
    expect(s.sessions[0]?.title).toBe("A");
    expect(s.activeId).toBe("s1");
  });

  test("importSessions 失败返回原因码（不抛错）", async () => {
    const s = setupStore();
    expect(await s.importSessions("{不是 json")).toEqual({
      ok: false,
      imported: 0,
      error: "invalid-json",
    });
    expect(await s.importSessions(JSON.stringify({ format: "x" }))).toEqual({
      ok: false,
      imported: 0,
      error: "format-mismatch",
    });
    expect(s.sessionCount).toBe(0);
  });

  test("导入空会话文件：ok 但 imported 为 0，不动现有数据", async () => {
    const s = setupStore();
    s.createSession({ id: "existing" });
    const result = await s.importSessions(
      JSON.stringify({
        format: AI_CHAT_SESSION_FORMAT,
        version: AI_CHAT_SESSION_VERSION,
        sessions: [],
      }),
    );
    expect(result).toEqual({ ok: true, imported: 0 });
    expect(s.sessions.map((x) => x.id)).toEqual(["existing"]);
  });

  test("replace 模式整份替换", async () => {
    const s = setupStore();
    s.createSession({ id: "old" });
    await s.importSessions(
      JSON.stringify({
        format: AI_CHAT_SESSION_FORMAT,
        version: AI_CHAT_SESSION_VERSION,
        sessions: [{ id: "new", messages: [] }],
      }),
    );
    expect(s.sessions.map((x) => x.id)).toEqual(["new"]);
  });

  test("merge 模式按 id 去重（重复导入同一文件保持幂等）", async () => {
    const s = setupStore();
    s.createSession({ id: "existing", title: "原有" });
    const text = JSON.stringify({
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION,
      sessions: [
        { id: "existing", title: "文件里的", messages: [] },
        { id: "added", messages: [] },
      ],
    });

    await s.importSessions(text, { mode: "merge" });
    await s.importSessions(text, { mode: "merge" });

    expect(s.sessions.map((x) => x.id).sort()).toEqual(["added", "existing"]);
    expect(s.findSession("existing")?.title).toBe("文件里的");
  });

  test("导入后立即落盘（不等防抖）", async () => {
    const s = setupStore();
    // 防抖很长，导入必须自己触发一次立即落盘
    await s.enablePersistence({ restore: false, debounce: 5000 });

    await s.importSessions(
      JSON.stringify({
        format: AI_CHAT_SESSION_FORMAT,
        version: AI_CHAT_SESSION_VERSION,
        sessions: [{ id: "imported", messages: [] }],
      }),
    );

    expect(storedRaw()).not.toBeNull();
  });

  test("exportSnapshot 带 activeId 且已清洗", () => {
    const s = setupStore();
    const session = s.createSession({ id: "s1" });
    s.setMessages(session.id, [msg({ status: "streaming" })]);

    const snapshot = s.exportSnapshot();
    expect(snapshot.format).toBe(AI_CHAT_SESSION_FORMAT);
    expect(snapshot.version).toBe(AI_CHAT_SESSION_VERSION);
    expect(snapshot.activeId).toBe("s1");
    expect(snapshot.sessions[0]?.messages[0]?.status).toBe("aborted");
  });
});
