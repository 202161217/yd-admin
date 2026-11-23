# useChatStore 会话持久化

`useChatStore` 是一个 **pinia setup store**，负责**多条**会话的归属、落盘与导入导出：会话列表、当前会话、消息快照、加密持久化（默认关闭）、JSON 导入导出。

## 与 `useChat` 的关系：并列，不互相包

|        | `useChat`                                        | `useChatStore`                              |
| ------ | ------------------------------------------------ | ------------------------------------------- |
| 管什么 | **一条**对话的消息流转（流式、重试、版本、中止） | **多条**对话的列表 / 归属 / 落盘 / 导入导出 |
| 依赖   | 零 pinia 依赖                                    | 需要 pinia                                  |
| 入口   | 主 barrel `yd-admin`                             | 子路径 `yd-admin/stores/chat`               |

两者**不嵌套**，接线由消费方完成。这样做的原因：

1. `useChat` 保持零 pinia 依赖——它现在不 import pinia，将来也不该；
2. pinia store 里跑流式副作用（定时器 / `AbortController` / 订阅）很难测，而 `useChat` 的测试已经覆盖得很细；
3. 消费方经常只用其一（只做单会话，或只做会话列表）。

> pinia 在 `peerDependenciesMeta` 里是 `optional: true`。主 barrel 对 pinia 只有 `import type`，产物里没有 `from "pinia"` 的运行时 import——**不装 pinia 也能用本库的组件**。若把 `defineStore` 挂进主 barrel，这条就断了。因此本模块单独作为子路径入口发布。

## 基本用法

```ts
import { createPinia } from "pinia";
import { useChatStore } from "yd-admin/stores/chat";

app.use(createPinia());

const store = useChatStore();

// 持久化**默认关闭**，必须显式开启（见下方「安全约束」）
await store.enablePersistence({ key: "yd-chat-sessions", debounce: 300 });

const session = store.createSession(); // 新建并设为当前会话
store.setMessages(session.id, []);
```

与 `useChat` 接线（把单会话的消息镜像进 store）：

```ts
import { watch } from "vue";
import { useChat } from "yd-admin";
import { useChatStore } from "yd-admin/stores/chat";

const store = useChatStore();
const session = store.createSession();

const chat = useChat({ request });

watch(chat.messages, (messages) => {
  store.setMessages(session.id, messages);
});
```

## 安全约束

| 约束                        | 落地方式                                                                                       |
| --------------------------- | ---------------------------------------------------------------------------------------------- |
| 持久化**默认关闭**          | 只有显式调用 `enablePersistence()` 才建立 `watch` 订阅；没调用过时不持有任何订阅、不写任何东西 |
| **绝不明文**写 localStorage | 一律走 `secureLocal`（AES-GCM）。测试断言密文里不出现会话标题 / 正文 / id                      |
| 关闭后不再写                | `disablePersistence()` 既取消挂起的防抖定时器，也**作废在途写入**（见下）                      |
| 运行时状态不入库            | 审批挂起点 `interrupt` 被剥掉，`pending` / `streaming` 状态落盘时归一为 `aborted`              |
| 失效附件 URL 不入库         | `data:` 一律剥离；`blob:` 保留原串但打 `expired: true` 标记                                    |

**关于「作废在途写入」**：`secureLocal.setItem` 内部要做 AES-GCM，是**异步**的。落盘期间用户可能已经关掉持久化——此时这次写入必须撤销，否则「关了之后还写了一次」会变成一个很难被发现的隐私问题。实现上用一个自增的 `saveEpoch` 代次号：`saveNow` 发起前记下当前代次，落盘后若代次已变则 `secureLocal.removeItem()` 把这次写入撤掉。

## 状态

| 名称                 | 类型              | 说明                                          |
| -------------------- | ----------------- | --------------------------------------------- |
| `sessions`           | `AiChatSession[]` | 全部会话，按创建顺序                          |
| `activeId`           | `string`          | 当前会话 id。**空串**表示「没有选中任何会话」 |
| `persistenceEnabled` | `boolean`         | 持久化是否已开启（默认 `false`）              |

## 计算属性

| 名称            | 类型                    | 说明                                   |
| --------------- | ----------------------- | -------------------------------------- |
| `activeSession` | `AiChatSession \| null` | `activeId` 对应的会话；悬空时为 `null` |
| `sessionCount`  | `number`                | 会话总数                               |

## 会话 CRUD

| 方法                           | 返回                    | 说明                                                                                                            |
| ------------------------------ | ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| `findSession(id)`              | `AiChatSession \| null` | 按 id 取会话。返回的是 **store 内的响应式引用**，可就地改（改了记得 `touch()`）                                 |
| `touch(id)`                    | `boolean`               | 更新 `updatedAt`。会话列表按更新时间排序时需要                                                                  |
| `createSession(overrides?)`    | `AiChatSession`         | 新建并设为当前会话。返回的同样是 store 内的引用                                                                 |
| `deleteSession(id)`            | `boolean`               | 删除。删的是当前会话时 `activeId` 落到相邻会话（优先后一个，没有则前一个）；删空了置空串                        |
| `renameSession(id, title)`     | `boolean`               | 重命名。空串表示恢复「未命名」，由消费方显示占位                                                                |
| `setActiveSession(id)`         | `boolean`               | 切换当前会话。id 不存在时返回 `false` 且不改动状态（传空串表示取消选中）                                        |
| `setMessages(id, messages)`    | `boolean`               | **整份替换**消息。这是与 `useChat` 的主要接缝。标题为空时自动用首条 user 消息推导，用户手动改过就不再覆盖       |
| `appendMessages(id, messages)` | `boolean`               | 追加消息。多会话并发写入时比 `setMessages` 更安全                                                               |
| `updateSession(id, patch)`     | `boolean`               | 局部更新元信息（`title` / `createdAt` / `updatedAt`）。**不接受 `messages`**，避免与 `setMessages` 形成两条路径 |
| `clearAll()`                   | `void`                  | 清空全部会话（只清内存，不动存储）                                                                              |

## 持久化

| 方法                          | 返回               | 说明                                                                                   |
| ----------------------------- | ------------------ | -------------------------------------------------------------------------------------- |
| `enablePersistence(options?)` | `Promise<boolean>` | 开启持久化。返回**是否从存储中恢复了数据**。重复调用返回 `false` 且不重建订阅          |
| `disablePersistence()`        | `void`             | 关闭持久化并取消挂起 / 在途写入。**不删除**已落盘数据                                  |
| `restoreFromStorage()`        | `Promise<boolean>` | 显式从存储恢复（与开关解耦，未开启时也可调用）。数据损坏一律当作没有数据并告警，不抛错 |
| `saveNow()`                   | `Promise<void>`    | 立即落盘，不等防抖。持久化未开启时是 no-op                                             |
| `clearPersisted()`            | `Promise<void>`    | 删除已落盘数据，**不影响内存中的会话**                                                 |

`enablePersistence` 选项：

| 选项       | 类型      | 默认                 | 说明                                                                                                                                          |
| ---------- | --------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`      | `string`  | `"yd-chat-sessions"` | 存储键名（`CHAT_STORE_STORAGE_KEY`）                                                                                                          |
| `debounce` | `number`  | `300`                | 写入防抖毫秒数（`CHAT_STORE_SAVE_DEBOUNCE`）。流式期间消息高频变化，逐次落盘会拖慢主线程。`NaN` / `Infinity` / 负数回落 `300`；`0` 表示不防抖 |
| `restore`  | `boolean` | `true`               | 开启时是否立刻恢复。设 `false` 表示「只开写入、不要旧数据」                                                                                   |

> **为什么不用 `secureStoragePlugin`**：插件的模型是「在 store 名单里就自动持久化」，没有运行时开关，且保存的是 `{ ...store.$state }` 全量——运行时字段与派生状态也会一起进去。而本 store 的安全约束是「持久化默认关闭」，必须是显式 action 才能开。加密链路仍是同一套。

## 导入 / 导出

| 方法                            | 返回                             | 说明                                                                        |
| ------------------------------- | -------------------------------- | --------------------------------------------------------------------------- |
| `exportSessions()`              | `string`                         | 导出为 JSON 文本。含清洗：审批挂起点与失效附件 URL 不入文件                 |
| `exportSnapshot()`              | `AiChatSessionSnapshot`          | 导出为持久化快照结构（含 `activeId`），一般只在测试 / 调试时直接使用        |
| `importSessions(raw, options?)` | `Promise<ChatStoreImportResult>` | 导入。**失败不抛异常**，走 `{ ok: false, error }`；导入后立即落盘，不等防抖 |

`importSessions` 的 `mode`：

- `replace`（默认）：整份替换现有会话；
- `merge`：按 id 覆盖 + 新增，重复导入同一文件保持幂等。

失败原因码（`AiChatSessionParseError`）：`invalid-json` / `invalid-shape` / `format-mismatch` / `version-unsupported`。

## 下载导出文件

`YdChatPage` 的 `export-messages` 事件只派发**文本**，不做任何副作用——这是组件层一贯的约定（组件不碰 `window`、不碰 DOM 下载，单测里就不必 mock 一堆浏览器 API）。「默认实现」落在 `downloadChatExport`：

```vue
<script setup>
import { YdChatPage, downloadChatExport } from "yd-admin";
</script>

<template>
  <YdChatPage @export-messages="(format, payload) => downloadChatExport(payload, { format })" />
</template>
```

| 参数 / 选项        | 类型                   | 说明                                                         |
| ------------------ | ---------------------- | ------------------------------------------------------------ |
| `payload`          | `string`               | 要下载的文本                                                 |
| `options.format`   | `"json" \| "markdown"` | 决定扩展名与 MIME，默认 `json`                               |
| `options.filename` | `string`               | 自定义文件名（不含路径）。缺省按时间戳生成，并做非法字符清理 |

无 `document` / `URL.createObjectURL` 的环境（SSR、部分测试环境）返回 `false` 而**不抛错**——导出是次要操作，不该把整个页面拖崩。`sanitizeFilename` 会替换 `/ : * ? " < > |` 与控制字符（消费方常拿会话标题当文件名，而标题来自用户输入）。

## 存储格式与版本

| 常量                        | 值                        | 说明                                                       |
| --------------------------- | ------------------------- | ---------------------------------------------------------- |
| `AI_CHAT_SESSION_FORMAT`    | `"yd-admin.chat-session"` | 格式标识。不匹配 → `format-mismatch`                       |
| `AI_CHAT_SESSION_VERSION`   | `1`                       | 版本号。比当前新 → `version-unsupported`（**不尝试猜测**） |
| `AI_CHAT_SESSION_TITLE_MAX` | `30`                      | 自动推导标题的最大长度，超出截断并补 `…`                   |

会话标题的推导（`deriveSessionTitle`）：取**首条 user 消息**的文本、压缩空白、超长截断；没有 user 消息或文本为空时返回 fallback（默认空串）。

## 附件与失效标记

`AiImagePart` / `AiFilePart` / `AiFileItem` 上的 `expired?: boolean` 表示「这个 URL 在当前会话里已经取不到了」，由落盘清洗阶段写入，供 UI 显示占位而不是显示裂图：

| 原 URL                | 落盘后                                   | 理由                                                                                         |
| --------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------- |
| `blob:`               | 保留原串 + `expired: true`               | objectURL 的生命周期绑定创建它的 document，刷新后必然失效，但保留原串便于调试 / 短期内存恢复 |
| `data:`               | **剥离**（`undefined`）+ `expired: true` | base64 体积可能极大，且等价于把文件内容写进存储                                              |
| 其它（`http(s):` 等） | 原样保留                                 | 可跨会话复用                                                                                 |

`File` / `Blob` 对象本身**从不入库**，只存元数据。这一点由 `src/types/ai-session.ts` 里的编译期守卫 `_SessionSerializable` 兜住——会话链路上一旦混入 `File` / `Blob` / 函数，类型检查就会失败。

## 注意事项

- **`createSession` / `findSession` 返回的是 store 内的响应式代理**，不是原始对象。不要把它们和 `createChatSession()` 的产物做 `===` 比较，也不要把返回值当成「游离副本」去改。
- **`activeId` 悬空是有害状态**。`deleteSession` / `restoreFromStorage` / `importSessions` 都会校验并落回一个真实存在的会话——留一个指向已删会话的 `activeId` 会让 `activeSession` 恒为 `null`，UI 表现为「消息区空白但列表还在」。
- **`restoreFromStorage` 与开关解耦**：未开启持久化时也可以显式调用来读一次数据。
- 存储里的数据是**加密**的，直接读 `localStorage` 得到的是密文；排查问题请走 `restoreFromStorage()` 或 `secureLocal.getItem()`。
