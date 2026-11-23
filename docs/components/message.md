# Message 消息

全局消息提示。

## 用法

```js
import { Message } from "yd-admin";
Message.success("操作成功");
```

## 方法

| 方法名  | 说明                                           |
| ------- | ---------------------------------------------- |
| success | 成功消息                                       |
| error   | 错误消息                                       |
| warning | 警告消息                                       |
| info    | 提示                                           |
| config  | 设置全局默认值（`top` / `duration`），就地合并 |
| destroy | 立即销毁当前所有消息实例                       |

> 每个方法都接受字符串或对象：`Message.success("已保存")` 等价于 `Message.success({ content: "已保存" })`。

## 选项

| 选项     | 类型                                          | 默认    | 说明                                                           |
| -------- | --------------------------------------------- | ------- | -------------------------------------------------------------- |
| content  | `string`                                      | `""`    | 消息正文                                                       |
| variant  | `"info" \| "success" \| "warning" \| "error"` | `info`  | 语义变体（决定图标与配色）                                     |
| duration | `number`                                      | `3000`  | 自动关闭毫秒数，`0` 表示不自动关闭；非有限值 / 负数回落 `3000` |
| closable | `boolean`                                     | `false` | 是否显示右上角关闭按钮                                         |
| offset   | `number`                                      | `0`     | 顶部堆叠基准（px，内部重排写入）；非有限值回落 `0`             |

`Message.config()` 的 `duration` 只影响之后创建的消息；`top` 在下次消息销毁触发重排时生效。

## 说明

- 支持对象调用 `Message.info({ content, variant })`，`variant` 取值 `info/success/warning/error`；旧 `type` 参数已废弃，过渡期仍可用
- 没有 `Message.loading()`——需要常驻提示时用 `duration: 0` 再手动关闭
- 每条消息独立挂载到一个 `div`，容器在消息销毁时自动移除
- 支持链式调用
