/**
 * 会话 store（R16）
 *
 * ## 与 `useChat` 的关系：并列，不互相包
 *
 * `useChat` 管**一条**对话的消息流转（流式、重试、版本），本 store 管**多条**对话的
 * 归属、落盘与导入导出。两者不嵌套，原因有三：
 *
 * 1. `useChat` 保持**零 pinia 依赖**——它现在不 import pinia，将来也不该；
 * 2. pinia store 里跑流式副作用（定时器 / AbortController / 订阅）很难测，
 *    而 `useChat` 的测试已经覆盖得很细；
 * 3. 消费方经常只用其一（只做单会话，或只做会话列表）。
 *
 * 接线由消费方完成（watch `useChat().messages` → `store.setMessages(activeId, messages)`），
 * 见 `docs/components/chat-store.md`。
 *
 * ## 为什么不复用 `secureStoragePlugin`
 *
 * 插件的模型是「**在 store 名单里就自动持久化**」，没有运行时开关，且它保存的是
 * `{ ...store.$state }` 全量——我们不需要的东西（运行时字段、派生状态）也会一起进去。
 * 而 R16 的安全约束是「**持久化默认关闭**」，必须是显式 action 才能开。
 * 所以本 store 自己调 `secureLocal`，加密链路仍然是同一套（AES-GCM）。
 *
 * ## 为什么 pinia 是「运行时可选」而本 store 走子路径导出
 *
 * pinia 在 `peerDependenciesMeta` 里是 `optional: true`。主 barrel（`yd-admin`）目前
 * 对 pinia 只有 `import type`，产物里没有 `from "pinia"` 的运行时 import——也就是说
 * **不装 pinia 也能用本库的组件**。若把 `defineStore` 挂进主 barrel，这条就断了。
 * 因此本模块单独作为 `yd-admin/stores/chat` 子路径入口发布，主 barrel 不导出它。
 */

import { computed, ref, watch, type WatchStopHandle } from "vue";
import { defineStore } from "pinia";
import type { AiChatMessage } from "../../types/ai-message.js";
import {
  AI_CHAT_SESSION_FORMAT,
  AI_CHAT_SESSION_VERSION,
  createChatSession,
  deriveSessionTitle,
  parseChatSnapshot,
  parseChatSessions,
  sanitizeSessionForStorage,
  serializeChatSnapshot,
  serializeChatSessions,
  type AiChatSession,
  type AiChatSessionParseError,
  type AiChatSessionSnapshot,
} from "../../types/ai-session.js";
import { secureLocal } from "../../utils/secure-storage/index.js";

/** 默认存储键（加密后写入 localStorage 的键名） */
export const CHAT_STORE_STORAGE_KEY = "yd-chat-sessions";

/** 默认写入防抖（毫秒）。流式期间消息高频变化，逐次落盘会拖慢主线程 */
export const CHAT_STORE_SAVE_DEBOUNCE = 300;

/** 持久化选项 */
export interface ChatStorePersistenceOptions {
  /** 存储键名，默认 `CHAT_STORE_STORAGE_KEY` */
  key?: string;
  /** 写入防抖毫秒数，默认 `CHAT_STORE_SAVE_DEBOUNCE` */
  debounce?: number;
  /** 开启时是否立刻从存储恢复，默认 `true`。设 `false` 表示「只开写入、不要旧数据」 */
  restore?: boolean;
}

/** 导入选项 */
export interface ChatStoreImportOptions {
  /**
   * - `replace`（默认）：整份替换现有会话；
   * - `merge`：按 id 覆盖 + 新增，重复导入同一文件保持幂等。
   */
  mode?: "replace" | "merge";
}

/** 导入结果 */
export interface ChatStoreImportResult {
  ok: boolean;
  /** 实际读入的会话条数（`replace` 为文件内条数，`merge` 为文件内条数） */
  imported: number;
  /** `ok: false` 时给出原因码 */
  error?: AiChatSessionParseError;
}

export const useChatStore = defineStore("yd-chat", () => {
  /** 全部会话（按创建顺序） */
  const sessions = ref<AiChatSession[]>([]);
  /** 当前会话 id。空串表示「没有选中任何会话」 */
  const activeId = ref("");
  /** 持久化是否已开启（默认 **关闭**） */
  const persistenceEnabled = ref(false);

  let stopPersistence: WatchStopHandle | null = null;
  let saveTimer: ReturnType<typeof setTimeout> | null = null;
  /** 写入代次：关闭持久化 / 清空数据时递增，用来作废「已发起但尚未落盘」的写入 */
  let saveEpoch = 0;
  let storageKey = CHAT_STORE_STORAGE_KEY;
  let debounceMs = CHAT_STORE_SAVE_DEBOUNCE;

  const activeSession = computed<AiChatSession | null>(
    () => sessions.value.find((session) => session.id === activeId.value) ?? null,
  );
  const sessionCount = computed(() => sessions.value.length);

  /** 按 id 取会话（返回**引用**，调用方可就地改；改了记得 `touch()`） */
  function findSession(id: string): AiChatSession | null {
    return sessions.value.find((session) => session.id === id) ?? null;
  }

  /** 更新 `updatedAt`（会话列表按更新时间排序时需要） */
  function touch(id: string): boolean {
    const session = findSession(id);
    if (!session) return false;
    session.updatedAt = Date.now();
    markDirty();
    return true;
  }

  /* ────────────────────────────────────────────────────────────────────────
   * 变更信号（持久化用）
   *
   * ⚠️ 为什么不用 `watch([sessions, activeId], …, { deep: true })`（2026-11-02 改造）：
   *   `sessions` 是 `ref<AiChatSession[]>` 深度响应式，每个会话挂全部 messages。
   *   流式输出时每个 chunk 都替换一次 `session.messages`，deep watch 每次触发都会
   *   **重新遍历全部会话 × 全部消息**去重建依赖 —— 防抖只挡住了序列化，挡不住遍历。
   *   长历史（多会话 × 几百条消息）下这是可感知的主线程开销。
   *
   *   现在改为**显式版本计数器**：所有写路径（CRUD / setMessages / appendMessages /
   *   updateSession / 清空 / 导入恢复）在改完后调 `markDirty()`，watch 只监听这个
   *   数字（O(1)）。代价是「绕过 store 方法直接改对象不会触发保存」—— 但 store 的
   *   设计本就以方法为唯一写路径（见 `findSession` 的注释），且 `touch()` 提供了
   *   手动信号出口。
   * ──────────────────────────────────────────────────────────────────────── */

  /** 变更序号：任何会改变待持久化内容的操作都应递增它 */
  const persistVersion = ref(0);

  /** 标记「数据已变更，需要持久化」 */
  function markDirty(): void {
    persistVersion.value++;
  }

  /* ────────────────────────────────────────────────────────────────────────
   * 会话 CRUD
   * ──────────────────────────────────────────────────────────────────────── */

  /** 新建会话并设为当前会话 */
  function createSession(overrides: Partial<AiChatSession> = {}): AiChatSession {
    sessions.value.push(createChatSession(overrides));
    // ⚠️ 必须返回 **store 内**那个对象（响应式代理），而不是 `createChatSession()`
    // 刚造出来的原始对象：`sessions.value` 是深度响应式的，`findSession()` / 模板
    // 拿到的都是代理，两者引用不等会让 `store.findSession(s.id) === s` 这类判断失败，
    // 也会让「把返回值传给别人改」与「store 内的值」看起来是两份数据。
    const session = sessions.value[sessions.value.length - 1];
    if (!session) return createChatSession(overrides);
    activeId.value = session.id;
    markDirty();
    return session;
  }

  /**
   * 删除会话。
   *
   * 删掉**当前**会话时把 `activeId` 落到相邻会话（优先后一个，没有则前一个）；
   * 删空了就置空串——留一个指向已删会话的 `activeId` 会让 `activeSession` 恒为 `null`，
   * UI 表现为「消息区空白但列表还在」，很难排查。
   */
  function deleteSession(id: string): boolean {
    const index = sessions.value.findIndex((session) => session.id === id);
    if (index < 0) return false;

    sessions.value.splice(index, 1);

    if (activeId.value === id) {
      activeId.value = sessions.value[index]?.id ?? sessions.value[index - 1]?.id ?? "";
    }
    markDirty();
    return true;
  }

  /** 重命名会话（空串表示恢复「未命名」，交由消费方显示占位） */
  function renameSession(id: string, title: string): boolean {
    const session = findSession(id);
    if (!session) return false;
    session.title = title;
    session.updatedAt = Date.now();
    markDirty();
    return true;
  }

  /** 切换当前会话（id 不存在时返回 `false` 且不改动状态） */
  function setActiveSession(id: string): boolean {
    if (id !== "" && !findSession(id)) return false;
    activeId.value = id;
    markDirty();
    return true;
  }

  /**
   * 整份替换某会话的消息。
   *
   * 这是与 `useChat` 的**主要接缝**：`watch(() => chat.messages.value, ...)` 后调它。
   * 会话还没有标题时自动用首条 user 消息推导——用户手动改过标题就不再覆盖。
   */
  function setMessages(id: string, messages: AiChatMessage[]): boolean {
    const session = findSession(id);
    if (!session) return false;
    session.messages = messages;
    session.updatedAt = Date.now();
    if (!session.title) session.title = deriveSessionTitle(messages);
    markDirty();
    return true;
  }

  /** 追加消息（多会话并发写入时比 `setMessages` 更安全） */
  function appendMessages(id: string, messages: readonly AiChatMessage[]): boolean {
    const session = findSession(id);
    if (!session) return false;
    session.messages.push(...messages);
    session.updatedAt = Date.now();
    if (!session.title) session.title = deriveSessionTitle(session.messages);
    markDirty();
    return true;
  }

  /** 局部更新会话元信息（不接受 `messages`，避免与 `setMessages` 两条路径） */
  function updateSession(
    id: string,
    patch: Partial<Pick<AiChatSession, "title" | "createdAt" | "updatedAt">>,
  ): boolean {
    const session = findSession(id);
    if (!session) return false;
    Object.assign(session, patch);
    markDirty();
    return true;
  }

  /** 清空全部会话 */
  function clearAll(): void {
    sessions.value = [];
    activeId.value = "";
    markDirty();
  }

  /* ────────────────────────────────────────────────────────────────────────
   * 持久化（默认关闭）
   * ──────────────────────────────────────────────────────────────────────── */

  /** 立即写一份快照到加密存储（不等防抖）。持久化未开启时是 no-op */
  async function saveNow(): Promise<void> {
    if (!persistenceEnabled.value) return;
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }

    const epoch = saveEpoch;
    const payload = serializeChatSnapshot(sessions.value, activeId.value);
    try {
      await secureLocal.setItem(storageKey, payload);
      // `secureLocal.setItem` 内部要做 AES-GCM，是**异步**的。落盘期间用户可能已经关掉
      // 持久化或清空了数据——此时这次写入必须撤销，否则「关了之后还写了一次」会变成
      // 一个很难被发现的隐私问题（测试里也会表现为跨用例的幽灵数据）。
      if (epoch !== saveEpoch) secureLocal.removeItem(storageKey);
    } catch (error) {
      // 配额超限 / 隐私模式禁用 localStorage 等：不能把用户的对话流程打断
      console.error(`[yd-admin] useChatStore: 会话持久化失败（键 "${storageKey}"）`, error);
    }
  }

  /** 排入一次防抖写入 */
  function scheduleSave(): void {
    if (!persistenceEnabled.value) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      void saveNow();
    }, debounceMs);
  }

  /**
   * 从加密存储恢复。
   *
   * 数据损坏（解密失败 / 结构不符 / 版本过新）一律**当作没有数据**并告警，
   * 而不是抛给调用方：恢复发生在启动路径上，抛异常等于白屏。
   *
   * `activeId` 必须校验确实存在于会话列表里——持久化数据被外部改过、或某个会话
   * 在上次会话中被单独删除过，都可能留下悬空 id。
   */
  async function restoreFromStorage(): Promise<boolean> {
    try {
      const raw = await secureLocal.getItem<unknown>(storageKey);
      if (!raw) return false;

      const result = parseChatSnapshot(raw);
      if (!result.ok) {
        console.warn(`[yd-admin] useChatStore: 忽略无法解析的会话数据（${result.error}）`);
        return false;
      }

      sessions.value = result.sessions;
      activeId.value = result.sessions.some((session) => session.id === result.activeId)
        ? result.activeId
        : (result.sessions[0]?.id ?? "");
      return true;
    } catch (error) {
      console.error(`[yd-admin] useChatStore: 会话恢复失败（键 "${storageKey}"）`, error);
      return false;
    }
  }

  /**
   * 开启持久化（**默认关闭，必须显式调用**）。
   *
   * 安全约束：会话内容可能包含用户隐私，因此绝不明文写 localStorage，一律走
   * `secureLocal`（AES-GCM）。开启后才建立 `watch` 订阅——这就是「默认关闭」的落地方式：
   * 没调用过本方法时，store 不持有任何订阅，也不会写任何东西。
   *
   * @returns 是否从存储中恢复了数据
   */
  async function enablePersistence(options: ChatStorePersistenceOptions = {}): Promise<boolean> {
    if (persistenceEnabled.value) return false;

    storageKey = options.key ?? CHAT_STORE_STORAGE_KEY;
    /**
     * ⚠️ `debounce` 必须归一：`options.debounce ?? 默认值` 只挡 `undefined`，
     * 而 `NaN` / `Infinity` / 负数都会原样传进 `setTimeout` —— 浏览器把非法延时
     * 钳到 ≈0ms，于是**每一次 `markDirty()` 都立刻加密落盘**（AES-GCM，异步）。
     * 流式输出时消息每帧都在变，等于把主线程交给加密循环，且全程无报错。
     * `0` 保留为合法值（显式关闭防抖，语义等同下一个宏任务）。
     */
    const rawDebounce = options.debounce;
    debounceMs =
      typeof rawDebounce === "number" && Number.isFinite(rawDebounce) && rawDebounce >= 0
        ? rawDebounce
        : CHAT_STORE_SAVE_DEBOUNCE;
    persistenceEnabled.value = true;

    let restored = false;
    if (options.restore !== false) {
      restored = await restoreFromStorage();
    }

    // 只监听变更序号（O(1)），不再 deep watch 整个会话库 ——
    // 见文件上方 `persistVersion` / `markDirty()` 的说明。
    stopPersistence = watch(persistVersion, () => scheduleSave());
    return restored;
  }

  /**
   * 关闭持久化。
   *
   * 会**取消**挂起中的防抖写入——「关了之后还写了一次」是很难被发现的隐私问题。
   * 已落盘的数据不会删除（删除请显式 `clearPersisted()`）。
   */
  function disablePersistence(): void {
    persistenceEnabled.value = false;
    // 作废在途写入：`saveNow` 落盘后会据此把这次写入撤掉（见其注释）
    saveEpoch += 1;
    stopPersistence?.();
    stopPersistence = null;
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
  }

  /** 删除已落盘的会话数据（不影响内存中的会话） */
  async function clearPersisted(): Promise<void> {
    saveEpoch += 1;
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    try {
      secureLocal.removeItem(storageKey);
    } catch (error) {
      console.error(`[yd-admin] useChatStore: 清除持久化数据失败（键 "${storageKey}"）`, error);
    }
  }

  /* ────────────────────────────────────────────────────────────────────────
   * 导入 / 导出
   * ──────────────────────────────────────────────────────────────────────── */

  /** 导出为文件文本（JSON）。含清洗：运行时状态（审批挂起点）与失效附件 URL 不入文件 */
  function exportSessions(): string {
    return serializeChatSessions(sessions.value);
  }

  /** 导出为持久化快照结构（含 `activeId`），一般只在测试 / 调试时直接使用 */
  function exportSnapshot(): AiChatSessionSnapshot {
    return {
      format: AI_CHAT_SESSION_FORMAT,
      version: AI_CHAT_SESSION_VERSION,
      exportedAt: Date.now(),
      activeId: activeId.value,
      sessions: sessions.value.map(sanitizeSessionForStorage),
    };
  }

  /**
   * 导入会话。
   *
   * 失败不抛异常，走 `{ ok: false, error }`：导入是用户可见操作（选了文件），
   * 需要按原因给出可读提示。
   */
  async function importSessions(
    raw: unknown,
    options: ChatStoreImportOptions = {},
  ): Promise<ChatStoreImportResult> {
    const result = parseChatSessions(raw);
    if (!result.ok) return { ok: false, imported: 0, error: result.error };
    if (result.sessions.length === 0) return { ok: true, imported: 0 };

    if ((options.mode ?? "replace") === "replace") {
      sessions.value = result.sessions;
      activeId.value = result.sessions[0]?.id ?? "";
    } else {
      // merge 用 Map 按 id 去重：重复导入同一文件不会产生重复会话
      const byId = new Map(sessions.value.map((session) => [session.id, session]));
      for (const session of result.sessions) byId.set(session.id, session);
      sessions.value = [...byId.values()];
      if (!sessions.value.some((session) => session.id === activeId.value)) {
        activeId.value = sessions.value[0]?.id ?? "";
      }
    }

    // 导入是显式动作，不等防抖——用户点了「导入」就该立刻落盘
    markDirty();
    await saveNow();
    return { ok: true, imported: result.sessions.length };
  }

  return {
    // 状态
    sessions,
    activeId,
    persistenceEnabled,
    activeSession,
    sessionCount,
    // 会话 CRUD
    findSession,
    touch,
    createSession,
    deleteSession,
    renameSession,
    setActiveSession,
    setMessages,
    appendMessages,
    updateSession,
    clearAll,
    // 持久化
    enablePersistence,
    disablePersistence,
    restoreFromStorage,
    saveNow,
    clearPersisted,
    // 导入导出
    exportSessions,
    exportSnapshot,
    importSessions,
  };
});
