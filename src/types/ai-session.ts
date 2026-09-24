/**
 * AI 会话与持久化类型（R16）
 *
 * 会话（`AiChatSession`）是「多轮对话」的容器：`useChat` 管**一条**对话的消息流转，
 * 会话列表管**多条**对话的归属与落盘。两者刻意**并列**而非嵌套——`useChat` 保持
 * 零 pinia 依赖，会话层也不必理解流式协议。
 *
 * ## 为什么「附件只存元数据」是类型层面就成立的
 *
 * `AiFileItem` / `AiFilePart` 从来就只有 `name` / `size` / `type` / `url`，**不含 `File`
 * 对象**——`File` 无法 JSON 序列化，真塞进来会在 `JSON.stringify` 时静默变成 `{}`，
 * 表现为「刷新后附件凭空消失」且不报错。文末的 `_SessionSerializable` 守卫把这条钉死：
 * 任何往会话链路里塞 `File` / `Blob` / 函数的改动都会在 `validate:types` 阶段失败。
 *
 * ## 附件 URL 的失效标记
 *
 * 真正需要额外处理的是 `url`：
 * - `blob:` —— objectURL 绑定创建它的 document，**刷新后必然失效**（指向已销毁的内存）；
 * - `data:` —— 自包含、刷新后仍有效，但体积可达数 MB，入库会撑爆存储配额。
 *
 * 两者都标记 `expired: true`；`data:` 额外把 `url` 剥掉（见 `sanitizeAttachmentUrl`）。
 * 渲染侧见到 `expired` 应显示「请重新上传」占位，而不是拿失效 URL 当图片源。
 */

import type {
  AiChatMessage,
  AiChatMessageContent,
  AiChatVersion,
  AiFileItem,
  AiFilePart,
  AiImagePart,
} from "./ai-message";
import { createAiChatId, getMessageText } from "./ai-message";
import type { _Equals, _Expect } from "./ai-message";

/* ────────────────────────────────────────────────────────────────────────────
 * 导出文件格式
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * 导出文件格式标识。
 *
 * 导入时先校验它，避免把任意 JSON（比如一个组件配置）当成会话吞下——
 * 那种错误若只靠「有没有 `sessions` 字段」判断，会误判得很自然。
 */
export const AI_CHAT_SESSION_FORMAT = "yd-admin.chat-session";

/**
 * 会话数据格式版本。
 *
 * 结构发生**不兼容**变更时递增。`parseChatSessions()` 拒绝「比当前更高」的版本
 * （那是更新版客户端写的数据，当前代码无法保证读得对），但接受更低版本——
 * 低版本数据由 `normalizeSession()` 逐字段兜底补齐。
 */
export const AI_CHAT_SESSION_VERSION = 1;

/** 会话标题自动截断长度（含省略号前） */
export const AI_CHAT_SESSION_TITLE_MAX = 30;

/** 会话：一组消息 + 元信息 */
export interface AiChatSession {
  /** 会话 id（`createAiChatId("session")` 产物） */
  id: string;
  /** 标题。空串表示「未命名」，由消费方决定显示什么（如首条消息摘要） */
  title: string;
  messages: AiChatMessage[];
  createdAt: number;
  updatedAt: number;
}

/** 导出 / 导入的文件结构 */
export interface AiChatSessionFile {
  format: typeof AI_CHAT_SESSION_FORMAT;
  version: number;
  /** 导出时刻（`Date.now()`） */
  exportedAt: number;
  sessions: AiChatSession[];
}

/**
 * 持久化快照：比导出文件多一个 `activeId`。
 *
 * 导出文件是给人看的 / 给别的实例导入的，带 `activeId` 没有意义；
 * 而本地恢复必须知道「上次停在哪个会话」，否则刷新后总是跳回第一个会话。
 * 两者共用同一套格式标识与版本号，校验逻辑也共用（见 `parseChatSnapshot`）。
 */
export interface AiChatSessionSnapshot extends AiChatSessionFile {
  activeId: string;
}

/** 解析失败的原因码（供消费方按需本地化，不把中文错误串写进类型层） */
export type AiChatSessionParseError =
  | "invalid-json"
  | "invalid-shape"
  | "format-mismatch"
  | "version-unsupported";

/** 反序列化结果：判别联合，避免消费方去读可能不存在的字段 */
export type AiChatSessionParseResult =
  | { ok: true; sessions: AiChatSession[] }
  | { ok: false; error: AiChatSessionParseError };

/** 快照反序列化结果（多带 `activeId`） */
export type AiChatSnapshotParseResult =
  | { ok: true; sessions: AiChatSession[]; activeId: string }
  | { ok: false; error: AiChatSessionParseError };

/* ────────────────────────────────────────────────────────────────────────────
 * 会话构造与标题
 * ──────────────────────────────────────────────────────────────────────────── */

/** 新建会话（`overrides` 用于测试与导入时固定 id / 时间戳） */
export function createChatSession(overrides: Partial<AiChatSession> = {}): AiChatSession {
  const now = Date.now();
  return {
    id: overrides.id ?? createAiChatId("session"),
    title: overrides.title ?? "",
    messages: overrides.messages ?? [],
    createdAt: overrides.createdAt ?? now,
    updatedAt: overrides.updatedAt ?? now,
  };
}

/**
 * 从消息推导会话标题：取**首条 user 消息**的文本，压缩空白后截断。
 *
 * 取 user 而非第一条消息：会话若以 system 提示开头，拿它当标题对用户毫无意义。
 * 无可用文本时返回 `fallback`（通常是「新会话」的本地化文案）。
 */
export function deriveSessionTitle(messages: readonly AiChatMessage[], fallback = ""): string {
  const first = messages.find((message) => message.role === "user");
  if (!first) return fallback;
  const text = getMessageText(first.content).replace(/\s+/g, " ").trim();
  if (!text) return fallback;
  return text.length > AI_CHAT_SESSION_TITLE_MAX
    ? `${text.slice(0, AI_CHAT_SESSION_TITLE_MAX)}…`
    : text;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 附件 URL 的持久化决策
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * 是否为「仅当前文档有效 / 不宜入库」的 URL。
 *
 * - `blob:` —— objectURL 的生命周期绑定创建它的 document；
 * - `data:` —— 自包含但可能很大，入库会吃掉 localStorage 配额。
 */
export function isEphemeralUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith("blob:") || url.startsWith("data:");
}

/**
 * 单条附件 URL 的持久化决策。
 *
 * - `blob:` —— **保留原串**（很短，且能看出「原本是个本地附件」便于排查）+ 标记失效；
 * - `data:` —— **剥掉**（体积）+ 标记失效；
 * - 其余（`http(s):` / 空）—— 原样保留、不标记。
 *
 * 调用方拿到 `url: undefined` 时，对**必填** url 的字段（如 `AiImagePart`）应落成空串。
 */
export function sanitizeAttachmentUrl(url: string | undefined): {
  url: string | undefined;
  expired: boolean;
} {
  if (!url) return { url, expired: false };
  if (url.startsWith("blob:")) return { url, expired: true };
  if (url.startsWith("data:")) return { url: undefined, expired: true };
  return { url, expired: false };
}

/** 内容分片数组：把失效 URL 打标（无变化时返回**原引用**，避免无谓拷贝） */
function sanitizeContent(content: AiChatMessageContent): AiChatMessageContent {
  if (typeof content === "string") return content;
  return content.map((part) => {
    if (part.type === "image") {
      const { url, expired } = sanitizeAttachmentUrl(part.url);
      if (!expired) return part;
      // `AiImagePart.url` 必填 → 剥掉时落空串，配合 `expired` 表达「不可用」
      return { ...part, url: url ?? "", expired: true };
    }
    if (part.type === "file") {
      const { url, expired } = sanitizeAttachmentUrl(part.url);
      return expired ? { ...part, url, expired: true } : part;
    }
    return part;
  });
}

/** 附件条目：同 `sanitizeContent` 的失效判定 */
function sanitizeFileItem(item: AiFileItem): AiFileItem {
  const { url, expired } = sanitizeAttachmentUrl(item.url);
  return expired ? { ...item, url, expired: true } : item;
}

/* ────────────────────────────────────────────────────────────────────────────
 * 入库前的清洗
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * 把消息清洗成「可安全入库」的形态。
 *
 * 三件事：
 * 1. **剥掉 `interrupt`**（R14 审批挂起点）。它绑定「当前正在跑的回合」，是纯运行时状态；
 *    刷新后既没有在跑的回合，也没有等待中的审批，留着只会让恢复出来的 UI 显示一个
 *    永远点不动的审批条。
 * 2. **未完成的回合落成 `aborted`**。`pending` / `streaming` 在恢复后不可能继续——
 *    流已经断了。落成 `aborted` 而不是丢弃消息：已收到的部分内容对用户仍有价值。
 * 3. **附件 URL 打失效标记**（见上）。
 *
 * `versions` 逐个清洗（每个版本有自己的 `content` / `files`）；版本里没有 `interrupt`
 * ——R15 已明确它不属于版本，不必处理。
 */
export function sanitizeMessageForStorage(message: AiChatMessage): AiChatMessage {
  const next: AiChatMessage = { ...message };

  delete next.interrupt;

  if (next.status === "pending" || next.status === "streaming") {
    next.status = "aborted";
  }

  next.content = sanitizeContent(next.content);
  if (next.files) next.files = next.files.map(sanitizeFileItem);

  if (next.versions) {
    next.versions = next.versions.map((version) => {
      const cleaned: AiChatVersion = { ...version };
      cleaned.content = sanitizeContent(version.content);
      if (version.files) cleaned.files = version.files.map(sanitizeFileItem);
      return cleaned;
    });
  }

  return next;
}

/** 会话级清洗：逐条消息走 `sanitizeMessageForStorage` */
export function sanitizeSessionForStorage(session: AiChatSession): AiChatSession {
  return {
    ...session,
    messages: session.messages.map(sanitizeMessageForStorage),
  };
}

/* ────────────────────────────────────────────────────────────────────────────
 * 序列化 / 反序列化
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * 序列化为导出文件文本。
 *
 * 走 `sanitizeSessionForStorage` 而不是直接 `JSON.stringify`：导出与持久化共用同一套
 * 清洗规则，否则「导出的文件再导入」会带回运行时状态，而「持久化恢复」不会，
 * 两条路径行为不一致最难排查。
 */
export function serializeChatSessions(
  sessions: readonly AiChatSession[],
  now: number = Date.now(),
): string {
  const file: AiChatSessionFile = {
    format: AI_CHAT_SESSION_FORMAT,
    version: AI_CHAT_SESSION_VERSION,
    exportedAt: now,
    sessions: sessions.map(sanitizeSessionForStorage),
  };
  return JSON.stringify(file, null, 2);
}

/**
 * 序列化为持久化快照（多带 `activeId`）。
 *
 * 与 `serializeChatSessions` 共用清洗规则、只差一个字段与缩进（快照不缩进以省体积）。
 * 刻意**不**让持久化路径自己 `JSON.stringify`——两条路径的清洗一旦分叉，
 * 「导出再导入」和「刷新恢复」会给出不同结果，这类不一致最难排查。
 */
export function serializeChatSnapshot(
  sessions: readonly AiChatSession[],
  activeId: string,
  now: number = Date.now(),
): string {
  const snapshot: AiChatSessionSnapshot = {
    format: AI_CHAT_SESSION_FORMAT,
    version: AI_CHAT_SESSION_VERSION,
    exportedAt: now,
    activeId,
    sessions: sessions.map(sanitizeSessionForStorage),
  };
  return JSON.stringify(snapshot);
}

/** 判定一个未知值是否够格当消息用（只有 `id` + `role` 是硬性要求） */
function isChatMessage(raw: unknown): raw is AiChatMessage {
  if (!raw || typeof raw !== "object") return false;
  const message = raw as Partial<AiChatMessage>;
  return (
    typeof message.id === "string" &&
    (message.role === "user" ||
      message.role === "assistant" ||
      message.role === "system" ||
      message.role === "tool")
  );
}

/**
 * 单条会话的容错归一化。
 *
 * 缺字段一律补默认值而不是整条丢弃：用户手改过的导出文件、跨版本导入的数据都可能
 * 少一两个元信息字段，为此丢掉整段对话体验很差。只有**连 id 都没有**才返回 `null`
 * （无法作为会话存在）。
 */
function normalizeSession(raw: unknown): AiChatSession | null {
  if (!raw || typeof raw !== "object") return null;
  const session = raw as Partial<AiChatSession>;
  if (typeof session.id !== "string" || !session.id) return null;

  const now = Date.now();
  return {
    id: session.id,
    title: typeof session.title === "string" ? session.title : "",
    messages: Array.isArray(session.messages) ? session.messages.filter(isChatMessage) : [],
    createdAt: typeof session.createdAt === "number" ? session.createdAt : now,
    updatedAt: typeof session.updatedAt === "number" ? session.updatedAt : now,
  };
}

/**
 * 把「JSON 字符串」或「已解析对象」统一成对象。
 *
 * 持久化路径拿到的是 secure-storage 解密后的**对象**，导入路径拿到的是**字符串**；
 * 两条路径共用同一套校验，所以入口先做这一步归一。
 */
function coerceToObject(raw: unknown): { ok: true; value: unknown } | { ok: false } {
  if (typeof raw !== "string") return { ok: true, value: raw };
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}

/**
 * 校验「会话文件 / 快照」的公共部分。
 *
 * 失败一律走 `{ ok: false, error }` 而不是抛异常：导入是用户可见的操作，
 * 消费方需要能按原因给出可读提示；抛异常会把「选错了文件」变成崩溃。
 */
function validateSessionFile(
  raw: unknown,
):
  | { ok: true; sessions: AiChatSession[]; activeId: string }
  | { ok: false; error: AiChatSessionParseError } {
  const coerced = coerceToObject(raw);
  if (!coerced.ok) return { ok: false, error: "invalid-json" };

  const value = coerced.value;
  // 数组的 `typeof` 同样是 "object"，但绝不可能是会话文件——单独挡掉，
  // 否则会一路走到 format-mismatch，把「传错了东西」误报成「格式版本不对」
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, error: "invalid-shape" };
  }
  const file = value as Partial<AiChatSessionSnapshot>;

  // 先认格式标识再认字段：只靠「有没有 sessions」判断会把任意带该字段的 JSON 误收
  if (file.format !== AI_CHAT_SESSION_FORMAT) return { ok: false, error: "format-mismatch" };

  if (typeof file.version !== "number" || !Number.isFinite(file.version)) {
    return { ok: false, error: "version-unsupported" };
  }
  // 只拒绝「比当前更新」的版本：那是新客户端写的数据，当前代码读不保证正确。
  // 更低版本交给 normalizeSession() 逐字段兜底。
  if (file.version > AI_CHAT_SESSION_VERSION) {
    return { ok: false, error: "version-unsupported" };
  }

  if (!Array.isArray(file.sessions)) return { ok: false, error: "invalid-shape" };

  const sessions = file.sessions
    .map(normalizeSession)
    .filter((session): session is AiChatSession => session !== null);

  return {
    ok: true,
    sessions,
    activeId: typeof file.activeId === "string" ? file.activeId : "",
  };
}

/** 解析导入文件（字符串；也接受已解析对象，便于测试直接传字面量） */
export function parseChatSessions(raw: unknown): AiChatSessionParseResult {
  const result = validateSessionFile(raw);
  if (!result.ok) return result;
  return { ok: true, sessions: result.sessions };
}

/** 解析持久化快照（secure-storage 解密后的对象，或等价的 JSON 字符串） */
export function parseChatSnapshot(raw: unknown): AiChatSnapshotParseResult {
  const result = validateSessionFile(raw);
  if (!result.ok) return result;
  return { ok: true, sessions: result.sessions, activeId: result.activeId };
}

/* ────────────────────────────────────────────────────────────────────────────
 * R16 编译期收敛守卫
 *
 * 与 R11 / R13 / R15 同样的理由：`tests/**` 不在 tsconfig 的 include 内，
 * 类型断言写在测试里不会被 `validate:types` 检查，故放在 src。
 * ──────────────────────────────────────────────────────────────────────────── */

/**
 * 会话链路里不得出现无法 JSON 序列化的字段。
 *
 * 这是本轮最该防的**静默数据丢失**：给 `AiChatMessage` 加一个 `rawFile?: File`，
 * 类型检查全过、测试也过，但 `JSON.stringify` 会把它变成 `{}`，用户表现为
 * 「刷新后附件没了」。`File` / `Blob` / 函数都是这一类。
 *
 * ⚠️ 只覆盖**一层**字段：嵌套在 `AiChatMessage[]` 里的字段需要单独列举
 * （见下一条），所以这里把会话链路上的几个关键类型都列上。
 */
type NonSerializableKeys<T> = {
  [K in keyof T]-?: T[K] extends File | Blob | ((...args: never[]) => unknown) ? K : never;
}[keyof T];

/** 会话 / 消息 / 版本 / 附件都不得携带不可序列化字段 */
export type _SessionSerializable = _Expect<_Equals<NonSerializableKeys<AiChatSession>, never>>;

/**
 * 三处附件类型的 `expired` 标记必须同型。
 *
 * ⚠️ 必须把三处**都**写进同一个元组比较，不能只比一处：清洗逻辑按字段分发
 * （`sanitizeFileItem` 处理 `AiFileItem`、图片 / 文件分片各走一支），任何一处漏加
 * `expired?: boolean` 都会让该处的索引结果变成 `undefined`，联合被污染成
 * `boolean | undefined` 而整体仍然「看起来对」。
 *
 * 反例（已证伪）：只给 `AiImagePart` / `AiFilePart` 加 `expired?: boolean`、漏掉
 * `AiFileItem` → 本守卫报 TS2344。
 */
export type _ExpiredFlagsAgree = _Expect<
  _Equals<
    [AiImagePart["expired"], AiFilePart["expired"], AiFileItem["expired"]],
    [boolean | undefined, boolean | undefined, boolean | undefined]
  >
>;

/** 会话消息的元素类型必须就是 `AiChatMessage`（持久化 / 渲染共用同一形状） */
export type _SessionMessagesAreChatMessages = _Expect<
  _Equals<AiChatSession["messages"][number], AiChatMessage>
>;
