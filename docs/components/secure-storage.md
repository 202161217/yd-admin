# secureStoragePlugin 加密存储

`secureStoragePlugin` 是 Pinia 加密存储插件，自动将指定 Store 的数据加密持久化到 `localStorage` 或 `sessionStorage`。

加密方案默认使用 **Web Crypto API AES-GCM 256 位**，也支持自定义加密适配器。

## 导入方式

```typescript
import { secureStoragePlugin, initSecureStorage } from "yd-admin";
```

## 基本用法

### 注册插件

```typescript
import { createPinia } from "pinia";
import { secureStoragePlugin } from "yd-admin";

const pinia = createPinia();
pinia.use(secureStoragePlugin());
```

### 使用 Store

注册后，名为 `config`、`preferences`、`user`、`auth` 的 Store 会自动加密持久化：

```typescript
import { defineStore } from "pinia";

export const useConfigStore = defineStore("config", {
  state: () => ({
    theme: "light",
    language: "zh-CN",
  }),
});
```

上述 `config` Store 的每次 state 变化都会在 300ms 防抖后自动加密保存到 `localStorage`。默认规则：

| Store ID      | 存储位置       |
| ------------- | -------------- |
| `config`      | localStorage   |
| `preferences` | localStorage   |
| `user`        | sessionStorage |
| `auth`        | sessionStorage |

### 初始化密钥

```typescript
import { initSecureStorage } from "yd-admin";

// 应用启动时初始化（默认使用 Web Crypto API）
await initSecureStorage();
```

### 运行时密钥的作用域

`setStorageEncryptionKey()` / `setSessionStorageEncryptionKey()` 与 `createSecureStorage(type, key)` 的 `key` 参数写入的是**模块级运行时密钥**，不是实例私有密钥：同 `type` 的既有单例（`secureLocal` / `secureSession`）和之后创建的实例都会使用它。因此传入 `key` 会让单例读不回此前用旧密钥写入的记录。需要隔离数据时用不同的 `storageKey`（键名前缀），不要靠换密钥 —— 换密钥等于让旧数据不可读。

## 自定义配置

### 指定加密 Store

```typescript
pinia.use(
  secureStoragePlugin({
    stores: {
      local: ["config", "preferences", "settings"], // 加密到 localStorage
      session: ["userInfo", "sessionKey", "token"], // 加密到 sessionStorage
    },
  }),
);
```

### 自定义加密适配器（CryptoJS 示例）

```typescript
import CryptoJS from "crypto-js";
import { createCryptoJsAdapter } from "yd-admin";
import { secureStoragePlugin, initSecureStorage } from "yd-admin";

// 创建 CryptoJS 适配器
const adapter = createCryptoJsAdapter(CryptoJS);

// 传入插件
pinia.use(
  secureStoragePlugin({
    crypto: adapter,
    stores: {
      local: ["config"],
      session: ["user"],
    },
    debug: true, // 启用调试日志
  }),
);

// 初始化时传入同一适配器
await initSecureStorage({ crypto: adapter });
```

## API 参考

### SecureStoragePluginOptions

```typescript
interface SecureStoragePluginOptions {
  /** 自定义加密适配器（默认 Web Crypto API AES-GCM 256） */
  crypto?: CryptoAdapter;
  /** 需要加密的 Store 配置 */
  stores?: {
    local?: string[]; // localStorage Store ID 列表
    session?: string[]; // sessionStorage Store ID 列表
  };
  /** 是否启用调试日志 */
  debug?: boolean;
}
```

### initSecureStorage

```typescript
function initSecureStorage(options?: { crypto?: CryptoAdapter; debug?: boolean }): Promise<void>;
```

用于在应用启动时初始化加密密钥。如果使用默认 Web Crypto API，会自动生成/派生密钥。如果提供了自定义适配器，需传入同一实例。

**非安全上下文（HTTP 页面 / 沙箱 iframe）会 reject**：`crypto.subtle` 只在安全上下文可用，而字符串密钥也要经 `deriveKey` → `crypto.subtle.digest` 派生。既没有 `crypto.subtle`、适配器也没有实现 `generateKey()` 时会明确抛错并指出两条出路（换 HTTPS / localhost，或注入带 `generateKey()` 的适配器）—— 而不是「初始化成功、每次 `setItem` 才在加密阶段失败」。`secureStoragePlugin` 对本函数是 fire-and-forget，因此这项 reject 务必自行接住。

## 工作原理

1. Store 创建时，插件检查其 `$id` 是否在配置列表中
2. 若匹配，从对应存储（localStorage/sessionStorage）读取加密数据并解密后恢复
3. 注册 `$subscribe` 监听，state 变化 300ms 防抖后自动加密保存
4. Store 销毁时自动清理未完成的保存定时器（`$$secureStorageDispose`）

## 失败语义

`secureLocal` / `secureSession` / `createSecureStorage()` 实例的两个方法对失败的处理**方向不同**，两者都是有意为之：

| 场景                                                   | `setItem`  | `getItem`                 |
| ------------------------------------------------------ | ---------- | ------------------------- |
| 盐值未配置 / 无 `crypto.subtle` / 配额超限             | **reject** | 返回 `null`               |
| 密钥未就绪（未 `initSecureStorage()` 且无相应 env 键） | **reject** | 返回 `null`               |
| 密文确实损坏（解析或解密失败，且能力正常）             | —          | 返回 `null`，删除条目     |
| 本环境缺少 `crypto.subtle`（HTTP 页面 / 沙箱 iframe）  | **reject** | 返回 `null`，**保留条目** |
| 条目已过期                                             | —          | 返回 `null`，删除条目     |

**写入失败必须 reject**：加密链路的每一次失败若被静默吞掉，「写入成功」与「什么都没落盘」在调用方看来完全一致。调用 `setItem` 时请带 `try/catch` 或 `.catch`。

**空密钥不是「无密钥」**：`deriveKey("")` 会派生出一把确定的、人人可解的 AES 密钥。因此密钥缺失时**拒绝写入**，而不是用空串假装加密 —— 宁可写不进去，也不要产出一份看起来加密、实际公开的数据。`SecureIndexedDB` 的 `setItem` 遵循同一口径（密钥缺失即 reject，不落盘）。

**能力缺失不销毁数据**：`crypto.subtle` 只在安全上下文（HTTPS / localhost）可用。非安全上下文里读不出合法记录时**保留条目**并按「读不到」返回 `null` —— 换回 HTTPS 仍能解出原文。这与「密文确实损坏」的清理是两条路径，不要合并。

## 完整示例

```typescript
import { createApp } from "vue";
import { createPinia } from "pinia";
import { secureStoragePlugin, initSecureStorage } from "yd-admin";

const app = createApp(App);
const pinia = createPinia();

pinia.use(
  secureStoragePlugin({
    stores: {
      local: ["config"],
      session: ["user"],
    },
  }),
);

app.use(pinia);

// 密钥初始化
await initSecureStorage();

app.mount("#app");
```

## 相关

- [YdRouter 路由管理](./yd-router)
