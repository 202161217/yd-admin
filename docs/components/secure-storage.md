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

## 工作原理

1. Store 创建时，插件检查其 `$id` 是否在配置列表中
2. 若匹配，从对应存储（localStorage/sessionStorage）读取加密数据并解密后恢复
3. 注册 `$subscribe` 监听，state 变化 300ms 防抖后自动加密保存
4. Store 销毁时自动清理未完成的保存定时器（`$$secureStorageDispose`）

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
