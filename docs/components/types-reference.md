# 类型系统参考

YD Admin 提供完整的 TypeScript 类型系统，覆盖组件 Props、回调事件、表单、数据、AI 消息等各维度。

## 导入方式

所有类型从根入口统一导入：

```typescript
import type { ComponentSize, TableColumn, AiChatMessage } from "yd-admin";
```

## 基础类型

| 类型                 | 说明                                                                                     |
| -------------------- | ---------------------------------------------------------------------------------------- |
| `ComponentSize`      | `'mini' \| 'small' \| 'medium' \| 'large'`                                               |
| `ComponentVariant`   | `'primary' \| 'secondary' \| 'outline' \| 'ghost' \| 'danger' \| 'warning' \| 'success'` |
| `Alignment`          | `'start' \| 'center' \| 'end'`                                                           |
| `Direction`          | `'horizontal' \| 'vertical'`                                                             |
| `TextDirection`      | `'ltr' \| 'rtl'`                                                                         |
| `BaseComponentProps` | 所有组件的通用基础 Props 类型                                                            |

### 基础 Props 接口

```typescript
interface BaseComponentProps {
  size?: ComponentSize;
  disabled?: boolean;
  readonly?: boolean;
  loading?: boolean;
}
```

## 工具类型

| 类型                 | 说明         |
| -------------------- | ------------ |
| `DeepPartial<T>`     | 深度可选     |
| `DeepRequired<T>`    | 深度必填     |
| `DeepReadonly<T>`    | 深度只读     |
| `ArrayElement<T>`    | 数组元素类型 |
| `NonEmptyArray<T>`   | 非空数组     |
| `KeyValuePair<K, V>` | 键值对       |
| `Recordable<K, V>`   | 可索引对象   |

## 数据相关类型

### TreeNode

```typescript
interface TreeNode<T = any> {
  id: string | number;
  label: string;
  children?: TreeNode<T>[];
  disabled?: boolean;
  checked?: boolean;
  expanded?: boolean;
  icon?: string;
  raw?: T; // 原始数据
}
```

### TableColumn

```typescript
interface TableColumn<T = any> {
  key: string;
  title: string;
  width?: number | string;
  fixed?: "left" | "right";
  sortable?: boolean;
  filterable?: boolean;
  render?: (row: T, index: number) => VNode;
}
```

### Pagination 相关

```typescript
interface PaginationParams {
  page: number;
  pageSize: number;
}

interface PaginationResult {
  total: number;
  page: number;
  pageSize: number;
}

interface PaginationConfig {
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  showSizePicker?: boolean;
  showQuickJumper?: boolean;
}
```

## 选择类型

```typescript
interface SelectOption<T = any> {
  label: string;
  value: T;
  disabled?: boolean;
  icon?: string;
  tag?: string;
  raw?: any;
}

interface SelectGroup<T = any> {
  label: string;
  options: SelectOption<T>[];
}
```

## 表单类型

```typescript
interface FormValue {
  [key: string]: any;
}

interface FormModel {
  [key: string]: any;
}

interface FormRuleExtra {
  trigger?: "change" | "blur" | string[];
}

interface FormError {
  field: string;
  message: string;
}

type FormStatus = "valid" | "invalid" | "validating";
```

## 浮层配置类型

```typescript
interface ModalConfig {
  title?: string;
  width?: number | string;
  closable?: boolean;
  maskClosable?: boolean;
  footer?: boolean;
}

interface DrawerConfig {
  title?: string;
  width?: number | string;
  placement?: "left" | "right" | "top" | "bottom";
  closable?: boolean;
}

interface MessageConfig {
  content: string;
  type?: "info" | "success" | "warning" | "error";
  duration?: number;
  closable?: boolean;
}
```

## 组件实例类型

组件实例类型用于 `ref` 和模板引用：

```vue
<script setup lang="ts">
import type { TableInstance, ModalInstance } from "yd-admin";

const tableRef = ref<TableInstance>();
const modalRef = ref<ModalInstance>();

// 调用实例方法
tableRef.value?.scrollTo(100);
modalRef.value?.open();
</script>
```

可用实例类型：

| 类型                   | 对应组件     |
| ---------------------- | ------------ |
| `InputInstance`        | Input        |
| `SelectInstance`       | Select       |
| `TableInstance`        | Table        |
| `ModalInstance`        | Modal        |
| `DrawerInstance`       | Drawer       |
| `TreeInstance`         | Tree         |
| `TabsInstance`         | Tabs         |
| `DropdownInstance`     | Dropdown     |
| `UploadInstance`       | Upload       |
| `LoadingBarInstance`   | LoadingBar   |
| `CalendarInstance`     | Calendar     |
| `ConversationInstance` | Conversation |

## AI 类型

YD Admin 提供完整的 AI 对话类型系统，涵盖消息、会话、流式分块和工具调用。详细文档见 [AI 消息类型](/ai/) 和 [AI 会话持久化](/components/use-chat)。

### AiChatMessage

```typescript
interface AiChatMessage {
  id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: AiChatMessageContent;
  status: AiChatMessageStatus;
  versions?: AiChatVersion[];
  activeVersionIndex?: number;
  createdAt: number;
}
```

### AiNodeStatus

```typescript
type AiNodeStatus =
  | "idle"
  | "pending"
  | "loading"
  | "streaming"
  | "done"
  | "error"
  | "cancelled"
  | "blocked";
```

## 主题 Token 类型

```typescript
interface ThemeTokens {
  // 颜色
  "--yd-color-primary": string;
  "--yd-color-success": string;
  "--yd-color-warning": string;
  "--yd-color-danger": string;
  "--yd-color-info": string;
  // 文字
  "--yd-text-color": string;
  "--yd-text-color-secondary": string;
  "--yd-text-color-disabled": string;
  // 背景
  "--yd-bg-color": string;
  "--yd-bg-color-page": string;
  "--yd-bg-color-container": string;
  // 圆角
  "--yd-border-radius": string;
  "--yd-border-radius-small": string;
  // 间距
  "--yd-spacing": string;
  "--yd-spacing-small": string;
}
```
