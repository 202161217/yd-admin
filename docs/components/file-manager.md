# YdFileManager / YdFolder

文件管理器：左侧文件树（可折叠）+ 右侧卡片网格，悬停浮出下载 / 重命名 / 删除操作。

进入文件夹后顶部出现**面包屑**（含「返回上级」按钮），卡片与树节点带**选中态**（`is-selected` + `aria-pressed`），返回上级时保留刚离开的文件夹为选中项。

## 用法

```vue
<YdFileManager :data="files" @download="onDownload" @rename="onRename" @remove="onRemove" />
```

```ts
import type { FileItem } from "yd-admin";

const files: FileItem[] = [
  {
    id: "f1",
    name: "src",
    type: "folder",
    children: [{ id: "f1-1", name: "index.ts", type: "file", size: 120 }],
  },
];
```

## Props

| 属性       | 类型         | 说明                                     |
| ---------- | ------------ | ---------------------------------------- |
| data       | `FileItem[]` | 文件树数据                               |
| title      | `string`     | 标题（为空时不渲染标题栏）               |
| uploadable | `boolean`    | 是否显示上传入口（默认 `false`）         |
| accept     | `string`     | 文件选择器的 accept（如 `image/*,.pdf`） |

## Events

`select` / `download` / `rename` / `remove`，均携带 `FileItem`。

## 事件

| 事件     | 参数                                        | 说明                                                     |
| -------- | ------------------------------------------- | -------------------------------------------------------- |
| select   | `(node: FileItem)`                          | 选中文件/文件夹（子节点点击会冒泡携带被点节点）          |
| download | `(node: FileItem)`                          | 触发下载                                                 |
| rename   | `(node: FileItem)`                          | 触发重命名                                               |
| remove   | `(node: FileItem)`                          | 触发删除                                                 |
| upload   | `(files: File[], target: FileItem \| null)` | 选择待上传文件；`target` 为当前所在文件夹（根为 `null`） |
