# useConfig 全局配置

`useConfig` 是全局配置组合式函数，提供对组件库主题、尺寸、语言等全局配置的读写能力。

## 类型定义

```typescript
function useConfig(): UseConfigReturn;

interface UseConfigReturn {
  config: ComputedRef<YdAdminConfig>;
  updateConfig: (partial: Partial<YdAdminConfig>) => void;
  resetConfig: () => void;
}
```

## 基本用法

```vue
<script setup lang="ts">
import { useConfig } from "yd-admin";

const { config, updateConfig } = useConfig();

// 更新全局主题
updateConfig({ theme: "dark" });

// 更新全局尺寸
updateConfig({ size: "small" });
</script>
```

## 配置选项

`YdAdminConfig` 支持以下字段：

| 字段        | 类型                                       | 默认值     | 说明         |
| ----------- | ------------------------------------------ | ---------- | ------------ |
| `theme`     | `'light' \| 'dark'`                        | `'light'`  | 主题模式     |
| `size`      | `'mini' \| 'small' \| 'medium' \| 'large'` | `'medium'` | 全局组件尺寸 |
| `locale`    | `'zh-CN' \| 'en-US'`                       | `'zh-CN'`  | 语言         |
| `direction` | `'ltr' \| 'rtl'`                           | `'ltr'`    | 文字方向     |

## 与 ConfigProvider 的关系

`useConfig` 与 `<YdConfigProvider>` 共享同一份配置状态：

- 在 `ConfigProvider` 子树内调用 `useConfig`，优先读取该 Provider 的配置
- 在子树外调用，读取全局默认配置
- `updateConfig` 调用在 Provider 内只影响该子树

## 相关组件

- [ConfigProvider 全局配置](./config-provider)
